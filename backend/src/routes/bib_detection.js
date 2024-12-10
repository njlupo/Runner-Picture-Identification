// bib_detection.js
import express from 'express';
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import admin from 'firebase-admin';
import { Storage } from '@google-cloud/storage';
import fs from 'fs/promises';
import os from 'os';
import crypto from 'crypto';

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Firebase initialization (assuming it's already initialized in your app)
const bucket = admin.storage().bucket();
const db = admin.firestore();

// Generate temporary file path
async function createTempFile(prefix) {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
  return path.join(tempDir, 'data.json');
}

// Clean up temporary files
async function cleanupTemp(filePath) {
  try {
    await fs.unlink(filePath);
    await fs.rmdir(path.dirname(filePath));
  } catch (error) {
    console.error('Error cleaning up temp files:', error);
  }
}

// Batch upload results to Firestore
async function batchUploadResults(meetId, results) {
  const batch = db.batch();
  let count = 0;
  const BATCH_SIZE = 500;

  try {
    // Update meet document
    const meetRef = db.collection('picture_metadata').doc(meetId);
    const processedCount = Object.keys(results).length;

    if (!(await meetRef.get()).exists) {
      batch.set(meetRef, {
        folder_name: meetId,
        created_at: new Date().toISOString(),
        last_updated: new Date().toISOString(),
        processed_images: processedCount
      });
    } else {
      batch.update(meetRef, {
        last_updated: new Date().toISOString(),
        processed_images: admin.firestore.FieldValue.increment(processedCount)
      });
    }
    count++;

    // Process individual results
    for (const [imagePath, detections] of Object.entries(results)) {
      const photoId = imagePath.split('/').pop().replace(/\.[^/.]+$/, '');
      const docRef = meetRef.collection('images').doc(photoId);

      const metadata = {
        image_name: path.basename(imagePath),
        storage_path: imagePath,
        detected_at: new Date().toISOString(),
        meet_id: meetId,
        detections: detections.map(num => ({
          bib_number: num,
          confidence: 1.0 // Default confidence if not provided
        })),
        processed: true
      };

      batch.set(docRef, metadata);
      count++;

      if (count >= BATCH_SIZE) {
        await batch.commit();
        batch = db.batch();
        count = 0;
      }
    }

    if (count > 0) {
      await batch.commit();
    }
  } catch (error) {
    console.error('Error in batch upload:', error);
    throw error;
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

router.post('/api/meet/:id/detect-bibs', async (req, res) => {
  let tempFilePath = null;
  
  try {
    const { photoPaths, photoIds } = req.body;
    const meetId = req.params.id;

    console.log('Starting bib detection for meet:', meetId);
    console.log('Photo paths:', photoPaths);
    console.log('Photo IDs:', photoIds);

    // Input validation
    if (!photoIds || !Array.isArray(photoIds) || photoIds.length === 0) {
      return res.status(400).json({ error: 'Invalid photo IDs provided' });
    }

    // Filter out null or undefined paths
    const validPaths = photoPaths?.filter(path => path != null) || [];
    const validIds = photoIds.filter((_, index) => photoPaths[index] != null);

    if (validPaths.length === 0) {
      return res.status(400).json({ error: 'No valid photo paths provided' });
    }

    if (validPaths.length !== validIds.length) {
      return res.status(400).json({ error: 'Mismatch between valid photo paths and IDs' });
    }

    // Download images in batches
    const BATCH_SIZE = 50;
    let allResults = {};

    for (let i = 0; i < validPaths.length; i += BATCH_SIZE) {
      const batchPaths = validPaths.slice(i, i + BATCH_SIZE);
      const batchIds = validIds.slice(i, i + BATCH_SIZE);
      
      // Download batch
      const downloads = await downloadImages(batchPaths);

      // Prepare image data
      const imageData = downloads.map((download, index) => ({
        data: download.buffer ? download.buffer.toString('base64') : null,
        path: batchPaths[index],
        id: batchIds[index]
      })).filter(item => item.data !== null);

      if (imageData.length === 0) {
        throw new Error('No valid image data available for processing');
      }

      // Create temporary file for image data
      tempFilePath = await createTempFile('bib-detection-');
      await fs.writeFile(tempFilePath, JSON.stringify(imageData));

      // Process batch with Python
      const pythonProcess = spawn('python', [
        path.join(__dirname, '..', '..', 'bib_detection', 'image_router.py'),
        '--meet-id', meetId,
        '--data-file', tempFilePath
      ]);

      const result = await new Promise((resolve, reject) => {
        let dataString = '';
        let errorString = '';

        pythonProcess.stdout.on('data', (data) => {
          console.log('Python stdout:', data.toString());
          dataString += data.toString();
        });

        pythonProcess.stderr.on('data', (data) => {
          console.log('Python stderr:', data.toString());
          errorString += data.toString();
        });

        pythonProcess.on('close', async (code) => {
          // Clean up temp file
          await cleanupTemp(tempFilePath);
          tempFilePath = null;

          console.log('Python process exited with code:', code);
          
          if (code !== 0) {
            reject(new Error(`Python process error: ${errorString}`));
            return;
          }

          try {
            const jsonStart = dataString.indexOf('{');
            const jsonEnd = dataString.lastIndexOf('}');
            
            if (jsonStart === -1 || jsonEnd === -1) {
              reject(new Error('No valid JSON data found in output'));
              return;
            }
            
            const jsonString = dataString.substring(jsonStart, jsonEnd + 1);
            const batchResults = JSON.parse(jsonString);
            
            if (!batchResults.success) {
              reject(new Error(batchResults.error || 'Unknown error in Python processing'));
              return;
            }

            // Transform results to match expected format for Firestore
            const firestoreResults = {};
            for (const [path, result] of Object.entries(batchResults.results)) {
              firestoreResults[path] = result.numbers;
            }
            
            // Upload results to Firestore
            await batchUploadResults(meetId, firestoreResults);
            
            resolve(batchResults);
          } catch (e) {
            reject(e);
          }
        });

        pythonProcess.on('error', reject);
      });

      // Merge batch results
      allResults = { ...allResults, ...result.results };
    }

    res.json({
      success: true,
      meet_id: meetId,
      results: allResults
    });

  } catch (error) {
    console.error('Route error:', error);
    // Clean up temp file if it exists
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