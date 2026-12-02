// bib_detection.js
import express from 'express';
import { requireAdmin } from '../middleware/auth.js';
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import admin from 'firebase-admin';
import fs from 'fs/promises';
import os from 'os';
import { linkPhotosToAthletes } from './photo_athlete_linker.js';
import '../config/firebase.js'; // ensure firebase-admin is initialized before use

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Resolve Python scripts directory path
const PYTHON_SCRIPTS_DIR = path.join(__dirname, '..', '..', 'bib_detection');
// `python` doesn't exist on macOS by default; allow override via PYTHON_BIN
const PYTHON_BIN = process.env.PYTHON_BIN || 'python3';

// Firebase initialization
const bucket = admin.storage().bucket();
const db = admin.firestore();

// Verify Python scripts exist at startup
async function verifyPythonScripts() {
  const requiredScripts = ['image_router.py', 'small_image_processing.py'];
  for (const script of requiredScripts) {
    const scriptPath = path.join(PYTHON_SCRIPTS_DIR, script);
    try {
      await fs.access(scriptPath);
      console.log(`Found Python script: ${scriptPath}`);
    } catch (error) {
      console.error(`Missing required Python script: ${scriptPath}`);
      throw new Error(`Required Python script not found: ${script}`);
    }
  }
}

// Verify scripts on module load
// (log only — a missing script should break bib detection, not the whole API)
verifyPythonScripts().catch(error => {
  console.error('Error verifying Python scripts (bib detection will fail):', error.message);
});

// Generate temporary file path
async function createTempFile(prefix) {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
  return path.join(tempDir, 'data.json');
}

// Clean up temporary files
async function cleanupTemp(filePath) {
  try {
    if (filePath) {
      await fs.unlink(filePath);
      await fs.rmdir(path.dirname(filePath));
    }
  } catch (error) {
    console.error('Error cleaning up temp files:', error);
  }
}

// Download images from Firebase Storage with enhanced error handling
async function downloadImages(paths) {
  const downloads = [];
  for (const path of paths) {
    try {
      console.log('Downloading image:', path);
      const blob = bucket.file(path);
      const [buffer] = await blob.download();
      
      if (!buffer) {
        console.error(`No buffer received for ${path}`);
        downloads.push({ 
          path, 
          error: 'No data received from storage',
          buffer: null 
        });
        continue;
      }

      console.log(`Successfully downloaded ${path}, buffer size: ${buffer.length}`);
      downloads.push({ path, buffer });
    } catch (error) {
      console.error(`Error downloading ${path}:`, error);
      downloads.push({ 
        path, 
        error: error.message,
        buffer: null 
      });
    }
  }
  return downloads;
}

// Process and store detection results
async function batchUploadResults(meetId, results) {
  try {
    const BATCH_SIZE = 500;
    const meetRef = db.collection('picture_metadata').doc(meetId);
    const processedCount = Object.keys(results).length;

    // Update meet metadata
    let batch = db.batch();
    const meetDoc = await meetRef.get();
    
    if (!meetDoc.exists) {
      batch.set(meetRef, {
        folder_name: meetId,
        created_at: new Date().toISOString(),
        last_updated: new Date().toISOString(),
        processed_images: processedCount,
        total_detections: 0
      });
    } else {
      batch.update(meetRef, {
        last_updated: new Date().toISOString(),
        processed_images: admin.firestore.FieldValue.increment(processedCount)
      });
    }
    await batch.commit();

    // Process detection results
    const processedPhotos = [];
    const entries = Object.entries(results);
    
    for (let i = 0; i < entries.length; i += BATCH_SIZE) {
      batch = db.batch();
      
      const batchEntries = entries.slice(i, i + BATCH_SIZE);
      for (const [imagePath, result] of batchEntries) {
        try {
          const photoId = result.photo_id || imagePath.split('/').pop().replace(/\.[^/.]+$/, '');
          const docRef = meetRef.collection('images').doc(photoId);

          const metadata = {
            image_name: path.basename(imagePath),
            storage_path: imagePath,
            photo_id: photoId,
            detected_at: new Date().toISOString(),
            meet_id: meetId,
            detections: Array.isArray(result.numbers) ? result.numbers.map(num => ({
              bib_number: num,
              confidence: (result.confidence_scores && result.confidence_scores[num]) || 1.0
            })) : [],
            processed: true,
            error: result.error || null
          };

          batch.set(docRef, metadata);
          processedPhotos.push(metadata);

        } catch (error) {
          console.error(`Error processing result for ${imagePath}:`, error);
          continue;
        }
      }

      await batch.commit();
    }

    // Link photos to athletes
    console.log('Linking processed photos to athletes...');
    return await linkPhotosToAthletes(meetId, processedPhotos);

  } catch (error) {
    console.error('Error in batch upload:', error);
    throw error;
  }
}

// Process python results
async function processPythonOutput(dataString) {
  const jsonStart = dataString.indexOf('{');
  const jsonEnd = dataString.lastIndexOf('}');
  
  if (jsonStart === -1 || jsonEnd === -1) {
    throw new Error('Invalid JSON response from Python');
  }
  
  const jsonString = dataString.substring(jsonStart, jsonEnd + 1);
  
  try {
    const results = JSON.parse(jsonString);
    if (!results.success) {
      throw new Error(results.error || 'Processing failed');
    }
    return results;
  } catch (error) {
    console.error('Error parsing Python output:', error);
    throw error;
  }
}

// Main route handler
router.post('/api/meet/:id/detect-bibs', requireAdmin, async (req, res) => {
  let tempFilePath = null;
  
  try {
    const { photoPaths, photoIds } = req.body;
    const meetId = req.params.id;

    console.log('Starting bib detection and athlete linking for meet:', meetId);
    console.log('Number of photos to process:', photoPaths?.length);
    
    // Input validation
    if (!photoIds?.length || !photoPaths?.length) {
      return res.status(400).json({ error: 'Missing required photo paths or IDs' });
    }

    const validPaths = photoPaths.filter(path => path != null);
    const validIds = photoIds.filter((_, index) => photoPaths[index] != null);

    if (validPaths.length === 0) {
      return res.status(400).json({ error: 'No valid photo paths provided' });
    }

    if (validPaths.length !== validIds.length) {
      return res.status(400).json({ error: 'Mismatch between paths and IDs' });
    }

    // Process in batches
    const BATCH_SIZE = 50;
    let allResults = {};
    const batchErrors = []; // surfaced to the client so failures aren't silent
    let allLinkingResults = {
      total_processed: 0,
      successful_links: 0,
      failed_links: 0,
      details: []
    };

    for (let i = 0; i < validPaths.length; i += BATCH_SIZE) {
      const batchPaths = validPaths.slice(i, i + BATCH_SIZE);
      const batchIds = validIds.slice(i, i + BATCH_SIZE);
      
      // Download batch
      console.log(`Processing batch ${Math.floor(i/BATCH_SIZE) + 1}, size: ${batchPaths.length}`);
      const downloads = await downloadImages(batchPaths);
      
      // Process successful downloads only
      const imageData = downloads
        .map((download, index) => {
          if (!download.buffer) {
            console.log(`Skipping ${batchPaths[index]} due to missing buffer`);
            return null;
          }
          return {
            data: download.buffer.toString('base64'),
            path: batchPaths[index],
            id: batchIds[index]
          };
        })
        .filter(item => item !== null);

      if (imageData.length === 0) {
        console.log('Skipping empty batch - no valid images to process');
        continue;
      }

      console.log(`Processing ${imageData.length} valid images`);

      try {
        // Create temp file for Python processing
        tempFilePath = await createTempFile('bib-detection-');
        await fs.writeFile(tempFilePath, JSON.stringify(imageData));

        // Process with Python
        const pythonScriptPath = path.join(PYTHON_SCRIPTS_DIR, 'image_router.py');
        console.log('Executing Python script:', pythonScriptPath);
        
        const result = await new Promise((resolve, reject) => {
          const pythonProcess = spawn(PYTHON_BIN, [
            pythonScriptPath,
            '--meet-id', meetId,
            '--data-file', tempFilePath
          ], { cwd: PYTHON_SCRIPTS_DIR });

          let dataString = '';
          let errorString = '';

          pythonProcess.stdout.on('data', (data) => {
            dataString += data.toString();
            console.log('Python stdout:', data.toString());
          });

          pythonProcess.stderr.on('data', (data) => {
            errorString += data.toString();
            console.error('Python stderr:', data.toString());
          });

          pythonProcess.on('close', async (code) => {
            try {
              await cleanupTemp(tempFilePath);
              tempFilePath = null;

              if (code !== 0) {
                return reject(new Error(`Python process error: ${errorString}`));
              }

              const results = await processPythonOutput(dataString);
              resolve(results);
            } catch (error) {
              reject(error);
            }
          });

          pythonProcess.on('error', (error) => {
            console.error('Python process error:', error);
            reject(error);
          });
        });

        if (!result.success) {
          throw new Error(result.error || 'Python processing failed');
        }

        // Upload results and link athletes
        const linkingResults = await batchUploadResults(meetId, result.results);
        
        // Merge results
        allResults = { ...allResults, ...result.results };
        allLinkingResults.total_processed += linkingResults.total_processed;
        allLinkingResults.successful_links += linkingResults.successful_links;
        allLinkingResults.failed_links += linkingResults.failed_links;
        allLinkingResults.details.push(...linkingResults.details);
        
      } catch (error) {
        console.error('Error processing batch:', error);
        batchErrors.push({ batch_size: imageData.length, error: error.message });
        if (tempFilePath) {
          await cleanupTemp(tempFilePath);
          tempFilePath = null;
        }
      }
    }

    // Check results
    if (Object.keys(allResults).length === 0) {
      return res.status(500).json({
        error: 'Processing failed for all images',
        details: batchErrors.length
          ? batchErrors.map(e => e.error).join('\n---\n')
          : 'No images were processed',
        batch_errors: batchErrors
      });
    }

    // Send response
    res.json({
      success: true,
      meet_id: meetId,
      detection_results: allResults,
      linking_results: allLinkingResults,
      total_processed: Object.keys(allResults).length,
      batch_errors: batchErrors
    });

  } catch (error) {
    console.error('Route error:', error);
    
    if (tempFilePath) {
      await cleanupTemp(tempFilePath);
    }
    
    res.status(500).json({ 
      error: 'Internal server error',
      details: error.message
    });
  }
});

export default router;