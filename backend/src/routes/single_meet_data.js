import express from 'express';
import { db, storage } from '../config/firebase.js';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';

const router = express.Router();
const upload = multer({ memory: true });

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

// Get single meet data
router.get('/:meetId', async (req, res) => {
  try {
    const { meetId } = req.params;
    console.log('Fetching meet data for ID:', meetId);

    // Get main meet document
    const meetDoc = await db.collection('meet_data_collection').doc(meetId).get();
    if (!meetDoc.exists) {
      console.log('Meet document not found');
      return res.status(404).json({ error: 'Meet not found' });
    }

    const meetData = meetDoc.data();
    console.log('Base meet data:', meetData);

    // Get entries subcollection
    console.log('Fetching entries...');
    const entriesPath = `meet_data_collection/${meetId}/entries`;
    console.log('Entries path:', entriesPath);
    
    const entriesRef = await db.collection(entriesPath).get();

    const entries = [];
    entriesRef.forEach(doc => {
      // Log the entry ID and data
      console.log('Entry ID:', doc.id);
      console.log('Entry data:', doc.data());
      
      // Parse the entry ID to get athlete info if needed
      // Assuming format: A123_1 where A123 is athlete ID and 1 is event number
      const [athlete_id, event_number] = doc.id.split('_');
      
      entries.push({
        id: doc.id,
        athlete_id,
        event_number,
        ...doc.data()
      });
    });

    console.log(`Found ${entries.length} entries`);

    // Get results grouped by division and event
    const resultsRef = await db.collection('meet_data_collection')
      .doc(meetId)
      .collection('results')
      .get();

    const results = [];
    resultsRef.forEach(doc => {
      results.push(doc.data());
    });

    // Group results by division and event
    const groupedResults = results.reduce((acc, result) => {
      const division = result.division || 'Unspecified';
      const event = result.event || 'Unspecified';
      
      if (!acc[division]) {
        acc[division] = {};
      }
      if (!acc[division][event]) {
        acc[division][event] = [];
      }
      
      acc[division][event].push(result);
      return acc;
    }, {});

    // Calculate stats
    let stats = {
      total_athletes: 0,
      total_entries: 0,
      events_count: 0,
      divisions_count: 0,
      entries_by_event: {},
      entries_by_division: {}
    };

    if (entries.length > 0) {
      const uniqueAthletes = new Set(entries.map(entry => entry.athlete_id));
      const uniqueEvents = new Set(entries.map(entry => entry.event));
      const uniqueDivisions = new Set(entries.map(entry => entry.division));

      stats = {
        total_athletes: uniqueAthletes.size,
        total_entries: entries.length,
        events_count: uniqueEvents.size,
        divisions_count: uniqueDivisions.size,
        entries_by_event: entries.reduce((acc, entry) => {
          if (entry.event) {
            acc[entry.event] = (acc[entry.event] || 0) + 1;
          }
          return acc;
        }, {}),
        entries_by_division: entries.reduce((acc, entry) => {
          if (entry.division) {
            acc[entry.division] = (acc[entry.division] || 0) + 1;
          }
          return acc;
        }, {})
      };
    }

    // Process storage URLs if present
    if (meetData.storage?.source_file && meetData.storage?.folder_path) {
      const storagePath = `${meetData.storage.folder_path}/${meetData.storage.source_file}`;
      meetData.storage.source_file_url = await generateSignedUrl(storagePath);
    }

    console.log('Calculated stats:', stats);

    // Combine everything into a comprehensive response
    const response = {
      id: meetDoc.id,
      meet_info: meetData.meet_info || {},
      storage: meetData.storage || {},
      entries,
      results: groupedResults,
      detailed_stats: stats
    };

    console.log('Sending response');
    res.json(response);
  } catch (error) {
    console.error('Error in GET /:meetId:', error);
    res.status(500).json({ 
      error: 'Internal server error', 
      details: process.env.NODE_ENV === 'development' ? error.message : undefined 
    });
  }
});

// Get meet photos
router.get('/:meetId/photos', async (req, res) => {
  try {
    const { meetId } = req.params;
    const photosRef = await db.collection('meet_data_collection')
      .doc(meetId)
      .collection('photos')
      .get();

    const photos = [];
    for (const doc of photosRef.docs) {
      const photoData = doc.data();
      if (photoData.storage_path) {
        const url = await generateSignedUrl(photoData.storage_path);
        photos.push({
          id: doc.id,
          url,
          ...photoData
        });
      }
    }

    res.json(photos);
  } catch (error) {
    console.error('Error fetching meet photos:', error);
    res.status(500).json({ 
      error: 'Internal server error', 
      details: process.env.NODE_ENV === 'development' ? error.message : undefined 
    });
  }
});

// Upload meet photos
router.post('/:meetId/photos', upload.array('photos'), async (req, res) => {
  try {
    const { meetId } = req.params;
    const uploadedFiles = req.files;

    if (!uploadedFiles || uploadedFiles.length === 0) {
      return res.status(400).json({ error: 'No files uploaded' });
    }

    const bucket = storage.bucket();
    const uploadPromises = uploadedFiles.map(async (file) => {
      const fileName = `${uuidv4()}-${file.originalname}`;
      const filePath = `meets/${meetId}/photos/${fileName}`;
      const fileRef = bucket.file(filePath);

      await fileRef.save(file.buffer, {
        metadata: {
          contentType: file.mimetype
        }
      });

      const photoDoc = await db.collection('meet_data_collection')
        .doc(meetId)
        .collection('photos')
        .add({
          storage_path: filePath,
          filename: fileName,
          uploaded_at: new Date().toISOString(),
          mime_type: file.mimetype
        });

      return photoDoc.id;
    });

    await Promise.all(uploadPromises);
    res.json({ message: 'Photos uploaded successfully' });
  } catch (error) {
    console.error('Error uploading photos:', error);
    res.status(500).json({ 
      error: 'Failed to upload photos', 
      details: process.env.NODE_ENV === 'development' ? error.message : undefined 
    });
  }
});

export default router;