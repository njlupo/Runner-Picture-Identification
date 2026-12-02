import express from 'express';
import { requireAdmin } from '../middleware/auth.js';
import { db, storage } from '../config/firebase.js';
import { deleteMeet } from './meet_delete.js';

const router = express.Router();

const generateSignedUrl = async (storagePath) => {
  try {
    const [bucketName, ...pathParts] = storagePath.split('/');
    const filePath = pathParts.join('/');
    const bucket = storage.bucket(bucketName);
    
    const [url] = await bucket.file(filePath).getSignedUrl({
      version: 'v4',
      action: 'read',
      expires: Date.now() + 3600 * 1000, // 1 hour
    });
    return url;
  } catch (error) {
    console.error(`Error generating signed URL for ${storagePath}:`, error);
    return null;
  }
};

const processMeetData = async (meetData) => {
  try {
    if (meetData.storage?.source_file && meetData.storage?.folder_path) {
      const storagePath = `${meetData.storage.folder_path}/${meetData.storage.source_file}`;
      console.log('Generating signed URL for:', storagePath);
      meetData.storage.source_file_url = await generateSignedUrl(storagePath);
    }
    return meetData;
  } catch (error) {
    console.error('Error processing meet data:', error);
    return meetData;
  }
};

// Get all meets
router.get('/', async (req, res) => {
  try {
    console.log('Attempting to fetch meets...');
    const meetsRef = db.collection('meet_data_collection');
    const snapshot = await meetsRef.get();
    
    const meets = [];
    for (const doc of snapshot.docs) {
      const meetData = doc.data();
      const processedData = await processMeetData(meetData);
      meets.push({
        id: doc.id,
        ...processedData
      });
    }

    res.json(meets);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ 
      error: 'Internal server error', 
      details: process.env.NODE_ENV === 'development' ? error.message : undefined 
    });
  }
});

// DELETE a meet
router.delete('/:meetId', requireAdmin, async (req, res) => {
  try {
    const { meetId } = req.params;
    console.log(`Received delete request for meet ID: ${meetId}`);
    
    await deleteMeet(meetId);
    
    res.json({ message: 'Meet deleted successfully' });
  } catch (error) {
    console.error('Error in DELETE /api/meets/:meetId:', error);
    res.status(500).json({ 
      error: 'Failed to delete meet',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined 
    });
  }
});

export default router;