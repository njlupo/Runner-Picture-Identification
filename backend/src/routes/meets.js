import express from 'express';
import { db, storage } from '../config/firebase.js';
import { deleteMeet } from './meet_delete.js';  // Import the deleteMeet function

const router = express.Router();

const generateSignedUrl = async (storagePath) => {
  try {
    // Extract bucket name from the storage path
    const [bucketName, ...pathParts] = storagePath.split('/');
    const filePath = pathParts.join('/');
    
    // Get bucket with explicit name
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
    // If there's a source file, generate a signed URL for it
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

const getMeets = async (req, res) => {
  try {
    console.log('Attempting to fetch meets...');
    const meetsRef = db.collection('meet_data_collection');
    const snapshot = await meetsRef.get();
    
    console.log(`Found ${snapshot.size} meets:`);
    const meets = [];

    for (const doc of snapshot.docs) {
      const meetData = doc.data();
      console.log(`- Meet: ${meetData.meet_info?.name || 'Unknown'}`);
      console.log(`  Date: ${meetData.meet_info?.date || 'Unknown'}`);
      console.log(`  Total Athletes: ${meetData.stats?.total_athletes || 0}`);
      console.log(`  Storage Path: ${meetData.storage?.folder_path || 'None'}`);
      console.log('---');

      // Process the meet data (generate signed URLs)
      const processedData = await processMeetData(meetData);
      meets.push({
        id: doc.id,
        ...processedData
      });
    }

    // Only send response if we're being called as a route
    if (res) {
      res.json(meets);
    }
  } catch (error) {
    console.error('Error:', error);
    if (res) {
      res.status(500).json({ 
        error: 'Internal server error', 
        details: process.env.NODE_ENV === 'development' ? error.message : undefined 
      });
    }
  }
};

// GET endpoint for fetching meets
router.get('/', getMeets);

// DELETE endpoint for removing a meet
router.delete('/:meetId', async (req, res) => {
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

// If running directly (node meets.js), just run the fetch function
if (process.argv[1].endsWith('meets.js')) {
  getMeets();
}

export default router;