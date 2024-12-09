import express from 'express';
import { db, storage } from '../config/firebase.js';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';

const router = express.Router();
const upload = multer({ memory: true });
const BUCKET_NAME = 'bib-identification.appspot.com';

const generateSignedUrl = async (storagePath) => {
  try {
    console.log('Generating signed URL for path:', storagePath);
    const bucket = storage.bucket(BUCKET_NAME);
    
    // Clean up the storage path if needed
    const cleanPath = storagePath.replace(`${BUCKET_NAME}/`, '');
    
    const [url] = await bucket.file(cleanPath).getSignedUrl({
      version: 'v4',
      action: 'read',
      expires: Date.now() + 3600 * 1000, // 1 hour
    });
    console.log('Generated URL:', url);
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
      const [athlete_id, event_number] = doc.id.split('_');
      entries.push({
        id: doc.id,
        athlete_id,
        event_number,
        ...doc.data()
      });
    });

    // Calculate stats and prepare response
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

    const response = {
      id: meetDoc.id,
      meet_info: meetData.meet_info || {},
      storage: meetData.storage || {},
      entries,
      detailed_stats: stats
    };

    res.json(response);
  } catch (error) {
    console.error('Error in GET /:meetId:', error);
    res.status(500).json({ 
      error: 'Internal server error', 
      details: process.env.NODE_ENV === 'development' ? error.message : undefined 
    });
  }
});

// Get meet photos - Modified to use picture_metadata collection
router.get('/:meetId/photos', async (req, res) => {
  try {
    const { meetId } = req.params;
    console.log('Fetching photos for meet:', meetId);

    // Get meet data for storage path
    const meetDoc = await db.collection('meet_data_collection').doc(meetId).get();
    if (!meetDoc.exists) {
      return res.status(404).json({ error: 'Meet not found' });
    }

    const meetData = meetDoc.data();
    let folderPath = meetData.storage?.folder_path;
    
    if (!folderPath) {
      console.log('No folder path found for meet');
      return res.json([]); 
    }

    // Get images from picture_metadata collection
    const pictureMetadataRef = await db
      .collection('picture_metadata')
      .doc(meetId)
      .collection('images')
      .get();

    const photos = await Promise.all(
      pictureMetadataRef.docs.map(async (doc) => {
        const data = doc.data();
        try {
          // Generate signed URL for each photo
          const url = await generateSignedUrl(data.storage_path);
          return {
            id: doc.id,
            filename: data.image_name,
            storage_path: data.storage_path,
            url,
            uploaded_at: data.detected_at,
            detections: data.detections || [],
            processed: data.processed || false
          };
        } catch (err) {
          console.error(`Error processing photo ${doc.id}:`, err);
          return null;
        }
      })
    );

    const validPhotos = photos.filter(photo => photo !== null);
    console.log(`Sending ${validPhotos.length} photos`);
    res.json(validPhotos);

  } catch (error) {
    console.error('Error fetching photos:', error);
    res.status(500).json({ 
      error: 'Internal server error', 
      details: process.env.NODE_ENV === 'development' ? error.message : undefined 
    });
  }
});

// Upload photos - Modified to use picture_metadata collection
router.post('/:meetId/photos', upload.array('photos'), async (req, res) => {
  try {
    const { meetId } = req.params;
    const uploadedFiles = req.files;
    const customNames = req.body.photoNames ? 
      Array.isArray(req.body.photoNames) ? req.body.photoNames : [req.body.photoNames] 
      : [];

    if (!uploadedFiles || uploadedFiles.length === 0) {
      return res.status(400).json({ error: 'No files uploaded' });
    }

    const meetDoc = await db.collection('meet_data_collection').doc(meetId).get();
    if (!meetDoc.exists) {
      return res.status(404).json({ error: 'Meet not found' });
    }

    const meetData = meetDoc.data();
    let folderPath = meetData.storage?.folder_path;

    if (!folderPath) {
      return res.status(400).json({ error: 'No storage folder configured for this meet' });
    }

    folderPath = folderPath
      .replace('gs://', '')
      .replace(`${BUCKET_NAME}/`, '')
      .replace(/^\/+|\/+$/g, '');

    const bucket = storage.bucket(BUCKET_NAME);
    const uploadPromises = uploadedFiles.map(async (file, index) => {
      try {
        let fileName;
        if (customNames[index]) {
          const cleanName = customNames[index]
            .replace(/[^a-zA-Z0-9-_\.]/g, '_')
            .toLowerCase();
          const timestamp = Date.now();
          const fileExtension = file.originalname.split('.').pop().toLowerCase();
          fileName = `${timestamp}-${cleanName}.${fileExtension}`;
        } else {
          const timestamp = Date.now();
          const uniqueId = uuidv4().slice(0, 8);
          const fileExtension = file.originalname.split('.').pop().toLowerCase();
          fileName = `${timestamp}-${uniqueId}.${fileExtension}`;
        }

        const filePath = `${folderPath}/${fileName}`;
        const fileRef = bucket.file(filePath);

        console.log(`Uploading file: ${fileName} to path: ${filePath}`);

        // Upload the file to Firebase Storage
        await fileRef.save(file.buffer, {
          metadata: {
            contentType: file.mimetype,
            metadata: {
              originalName: file.originalname,
              customName: customNames[index] || null,
              uploadedAt: new Date().toISOString(),
              meetId: meetId
            }
          }
        });

        // Generate signed URL
        const [signedUrl] = await fileRef.getSignedUrl({
          version: 'v4',
          action: 'read',
          expires: Date.now() + 3600 * 1000
        });

        // Create a unique photo ID
        const photoId = uuidv4();

        // Add initial metadata to picture_metadata collection
        await db.collection('picture_metadata')
          .doc(meetId)
          .collection('images')
          .doc(photoId)
          .set({
            image_name: fileName,
            storage_path: filePath,
            photo_id: photoId,
            meet_id: meetId,
            detected_at: new Date().toISOString(),
            processed: false,
            detections: []
          });

        return {
          id: photoId,
          filename: fileName,
          storage_path: filePath,
          url: signedUrl
        };
      } catch (err) {
        console.error(`Error uploading file ${file.originalname}:`, err);
        throw err;
      }
    });

    const uploadedPhotos = await Promise.all(uploadPromises);
    console.log('All files uploaded successfully');
    res.json({
      message: 'Photos uploaded successfully',
      uploadedPhotos
    });

  } catch (error) {
    console.error('Error uploading photos:', error);
    res.status(500).json({
      error: 'Failed to upload photos',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

export default router;