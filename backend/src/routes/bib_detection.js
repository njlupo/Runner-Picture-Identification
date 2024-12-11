// bib_detection.js
import express from 'express';
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import admin from 'firebase-admin';
import { Storage } from '@google-cloud/storage';
import fs from 'fs/promises';
import os from 'os';

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Resolve Python scripts directory path
const PYTHON_SCRIPTS_DIR = path.join(__dirname, '..', '..', 'bib_detection');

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
verifyPythonScripts().catch(error => {
  console.error('Error verifying Python scripts:', error);
  process.exit(1);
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

// Download images from Firebase Storage
async function downloadImages(paths) {
  const downloads = [];
  for (const path of paths) {
    try {
      const blob = bucket.file(path);
      const [buffer] = await blob.download();
      downloads.push({ path, buffer });
    } catch (error) {
      console.error(`Error downloading ${path}:`, error);
      downloads.push({ path, error });
    }
  }
  return downloads;
}

// Enhanced batch upload to Firestore
async function batchUploadResults(meetId, results) {
  try {
    const BATCH_SIZE = 500;
    const meetRef = db.collection('picture_metadata').doc(meetId);
    const processedCount = Object.keys(results).length;

    // Update meet metadata first in a separate batch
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

    // Process individual results in batches
    const entries = Object.entries(results);
    for (let i = 0; i < entries.length; i += BATCH_SIZE) {
      batch = db.batch(); // Create new batch for each chunk
      
      const batchEntries = entries.slice(i, i + BATCH_SIZE);
      for (const [imagePath, result] of batchEntries) {
        try {
          const photoId = result.photo_id || imagePath.split('/').pop().replace(/\.[^/.]+$/, '');
          const docRef = meetRef.collection('images').doc(photoId);

          // Prepare metadata with enhanced error checking
          const metadata = {
            image_name: path.basename(imagePath),
            storage_path: imagePath,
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
        } catch (error) {
          console.error(`Error processing result for ${imagePath}:`, error);
          continue;
        }
      }

      // Commit the batch
      await batch.commit();
    }

    return true;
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
  const results = JSON.parse(jsonString);
  
  if (!results.success) {
    throw new Error(results.error || 'Processing failed');
  }
  
  return results;
}

// Main route handler
router.post('/api/meet/:id/detect-bibs', async (req, res) => {
  let tempFilePath = null;
  
  try {
    const { photoPaths, photoIds } = req.body;
    const meetId = req.params.id;

    console.log('Starting bib detection for meet:', meetId);
    
    // Enhanced input validation
    if (!photoIds?.length || !photoPaths?.length) {
      return res.status(400).json({ error: 'Missing required photo paths or IDs' });
    }

    // Filter out invalid paths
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

    for (let i = 0; i < validPaths.length; i += BATCH_SIZE) {
      const batchPaths = validPaths.slice(i, i + BATCH_SIZE);
      const batchIds = validIds.slice(i, i + BATCH_SIZE);
      
      // Download batch
      const downloads = await downloadImages(batchPaths);

      // Prepare image data
      const imageData = downloads
        .map((download, index) => ({
          data: download.buffer ? download.buffer.toString('base64') : null,
          path: batchPaths[index],
          id: batchIds[index]
        }))
        .filter(item => item.data !== null);

      if (imageData.length === 0) {
        console.log('Skipping empty batch');
        continue;
      }

      // Create temporary file for current batch
      tempFilePath = await createTempFile('bib-detection-');
      await fs.writeFile(tempFilePath, JSON.stringify(imageData));

      try {
        // Process with Python
        const pythonScriptPath = path.join(PYTHON_SCRIPTS_DIR, 'image_router.py');
        console.log('Executing Python script:', pythonScriptPath);
        
        const pythonProcess = spawn('python', [
          pythonScriptPath,
          '--meet-id', meetId,
          '--data-file', tempFilePath
        ]);

        const result = await new Promise((resolve, reject) => {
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

        // Upload results to Firestore
        await batchUploadResults(meetId, result.results);
        
        // Merge batch results
        allResults = { ...allResults, ...result.results };
        
      } catch (error) {
        console.error('Error processing batch:', error);
        // Continue with next batch instead of failing completely
        if (tempFilePath) {
          await cleanupTemp(tempFilePath);
          tempFilePath = null;
        }
      }
    }

    // Check if we processed any results
    if (Object.keys(allResults).length === 0) {
      return res.status(500).json({
        error: 'Processing failed for all images',
        details: 'No successful results were generated'
      });
    }

    // Send response
    res.json({
      success: true,
      meet_id: meetId,
      results: allResults,
      total_processed: Object.keys(allResults).length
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