// bib_detection.js
import express from 'express';
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import admin from 'firebase-admin';
import fs from 'fs/promises';
import os from 'os';
import { Worker } from 'worker_threads';
import cluster from 'cluster';
import { cpus } from 'os';

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Firebase initialization
const bucket = admin.storage().bucket();
const db = admin.firestore();

// Constants
const BATCH_SIZE = 50;
const NUM_WORKERS = Math.max(2, Math.min(cpus().length - 1, 4)); // Use 2-4 workers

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

// Optimized batch download of images
async function downloadImageBatch(paths) {
    const downloads = await Promise.all(
        paths.map(async (path) => {
            try {
                const blob = bucket.file(path);
                const [buffer] = await blob.download();
                return { path, buffer };
            } catch (error) {
                console.error(`Error downloading ${path}:`, error);
                return { path, error };
            }
        })
    );
    return downloads;
}

// Process batch results
async function processBatchResults(meetId, batchResults) {
    const batch = db.batch();
    let count = 0;
    const processedTime = new Date().toISOString();
    
    try {
        // Update meet document
        const meetRef = db.collection('picture_metadata').doc(meetId);
        const meetDoc = await meetRef.get();
        
        if (!meetDoc.exists) {
            batch.set(meetRef, {
                folder_name: meetId,
                created_at: processedTime,
                last_updated: processedTime,
                processed_images: batchResults.length
            });
        } else {
            batch.update(meetRef, {
                last_updated: processedTime,
                processed_images: admin.firestore.FieldValue.increment(batchResults.length)
            });
        }
        count++;

        // Process individual results
        for (const result of batchResults) {
            const { path, numbers, confidence_scores } = result;
            const photoId = path.split('/').pop().replace(/\.[^/.]+$/, '');
            
            batch.set(meetRef.collection('images').doc(photoId), {
                image_name: path.split('/').pop(),
                storage_path: path,
                detected_at: processedTime,
                meet_id: meetId,
                detections: numbers.map(num => ({
                    bib_number: num,
                    confidence: confidence_scores[num] || 1.0
                })),
                processed: true
            });
            
            count++;
            
            if (count >= 500) {
                await batch.commit();
                batch = db.batch();
                count = 0;
            }
        }
        
        if (count > 0) {
            await batch.commit();
        }
    } catch (error) {
        console.error('Error in batch processing:', error);
        throw error;
    }
}

// Process images in a worker thread
function processImagesInWorker(meetId, imageBatch) {
    return new Promise((resolve, reject) => {
        const worker = new Worker('./worker.js', {
            workerData: { meetId, imageBatch }
        });
        
        worker.on('message', resolve);
        worker.on('error', reject);
        worker.on('exit', (code) => {
            if (code !== 0) {
                reject(new Error(`Worker stopped with exit code ${code}`));
            }
        });
    });
}

router.post('/api/meet/:id/detect-bibs', async (req, res) => {
    let tempFilePath = null;
    
    try {
        const { photoPaths, photoIds } = req.body;
        const meetId = req.params.id;

        if (!photoIds?.length || !photoPaths?.length) {
            return res.status(400).json({ error: 'Invalid input data' });
        }

        // Filter valid paths and IDs
        const validPaths = photoPaths.filter(Boolean);
        const validIds = photoIds.filter((_, i) => photoPaths[i]);

        if (!validPaths.length) {
            return res.status(400).json({ error: 'No valid photo paths' });
        }

        // Process in batches using worker threads
        const results = {};
        for (let i = 0; i < validPaths.length; i += BATCH_SIZE) {
            const batchPaths = validPaths.slice(i, i + BATCH_SIZE);
            const batchIds = validIds.slice(i, i + BATCH_SIZE);
            
            // Download batch
            const downloads = await downloadImageBatch(batchPaths);
            
            // Prepare image data
            const imageData = downloads
                .filter(d => !d.error)
                .map((download, index) => ({
                    data: download.buffer.toString('base64'),
                    path: batchPaths[index],
                    id: batchIds[index]
                }));

            if (!imageData.length) continue;

            // Create temp file
            tempFilePath = await createTempFile('bib-detection-');
            await fs.writeFile(tempFilePath, JSON.stringify(imageData));

            // Process batch
            const pythonProcess = spawn('python', [
                path.join(__dirname, '..', '..', 'bib_detection', 'image_router.py'),
                '--meet-id', meetId,
                '--data-file', tempFilePath
            ]);

            const batchResults = await new Promise((resolve, reject) => {
                let dataString = '';
                
                pythonProcess.stdout.on('data', data => {
                    dataString += data.toString();
                });

                pythonProcess.stderr.on('data', data => {
                    console.error('Python stderr:', data.toString());
                });

                pythonProcess.on('close', async code => {
                    await cleanupTemp(tempFilePath);
                    tempFilePath = null;

                    if (code !== 0) {
                        reject(new Error('Python process failed'));
                        return;
                    }

                    try {
                        const jsonStart = dataString.indexOf('{');
                        const jsonEnd = dataString.lastIndexOf('}') + 1;
                        const jsonStr = dataString.slice(jsonStart, jsonEnd);
                        const result = JSON.parse(jsonStr);
                        
                        if (!result.success) {
                            reject(new Error(result.error || 'Unknown error'));
                            return;
                        }
                        
                        resolve(result);
                    } catch (e) {
                        reject(e);
                    }
                });
            });

            // Merge batch results
            Object.assign(results, batchResults.results);
            
            // Update Firestore
            await processBatchResults(meetId, Object.entries(batchResults.results).map(([path, data]) => ({
                path,
                numbers: data.numbers,
                confidence_scores: data.confidence_scores
            })));
        }

        res.json({
            success: true,
            meet_id: meetId,
            results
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