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

// Get meet photos
router.get('/:meetId/photos', async (req, res) => {
  try {
    const { meetId } = req.params;
    console.log('Fetching photos for meet:', meetId);

    const meetDoc = await db.collection('meet_data_collection').doc(meetId).get();
    if (!meetDoc.exists) {
      return res.status(404).json({ error: 'Meet not found' });
    }

    const meetData = meetDoc.data();
    let folderPath = meetData.storage?.folder_path;
    
    if (!folderPath) {
      console.log('No folder path found for meet');
      return res.json([]); // Return empty array if no folder path
    }

    // Clean up the folder path
    folderPath = folderPath
      .replace('gs://', '')
      .replace(`${BUCKET_NAME}/`, '')
      .replace(/^\/+|\/+$/g, '');

    console.log('Cleaned folder path:', folderPath);

    // List all files in the folder
    const bucket = storage.bucket(BUCKET_NAME);
    const [files] = await bucket.getFiles({ prefix: folderPath });

    console.log(`Found ${files.length} files in folder`);

    // Generate signed URLs for each file
    const photos = await Promise.all(
      files
        .filter(file => {
          const isImage = /\.(jpg|jpeg|png|gif)$/i.test(file.name);
          const isFile = !file.name.endsWith('/');
          return isImage && isFile;
        })
        .map(async (file) => {
          try {
            const url = await generateSignedUrl(file.name);
            return {
              id: file.name,
              filename: file.name.split('/').pop(),
              storage_path: file.name,
              url,
              uploaded_at: file.metadata.timeCreated,
              contentType: file.metadata.contentType
            };
          } catch (err) {
            console.error(`Error processing file ${file.name}:`, err);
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

// Upload photos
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

    // Get the meet document
    const meetDoc = await db.collection('meet_data_collection').doc(meetId).get();
    if (!meetDoc.exists) {
      return res.status(404).json({ error: 'Meet not found' });
    }

    const meetData = meetDoc.data();
    let folderPath = meetData.storage?.folder_path;

    if (!folderPath) {
      return res.status(400).json({ error: 'No storage folder configured for this meet' });
    }

    // Clean up the folder path
    folderPath = folderPath
      .replace('gs://', '')
      .replace(`${BUCKET_NAME}/`, '')
      .replace(/^\/+|\/+$/g, '');

    const bucket = storage.bucket(BUCKET_NAME);
    const uploadPromises = uploadedFiles.map(async (file, index) => {
      try {
        // Use custom name if provided, otherwise generate one
        let fileName;
        if (customNames[index]) {
          // Clean up custom name and add timestamp to ensure uniqueness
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

        // Upload with metadata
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

        // Add to Firestore
        const photoDoc = await db.collection('meet_data_collection')
          .doc(meetId)
          .collection('photos')
          .add({
            storage_path: filePath,
            filename: fileName,
            original_name: file.originalname,
            custom_name: customNames[index] || null,
            uploaded_at: new Date().toISOString(),
            mime_type: file.mimetype,
            size: file.size,
            url: signedUrl
          });

        return {
          id: photoDoc.id,
          filename: fileName,
          original_name: file.originalname,
          custom_name: customNames[index] || null,
          url: signedUrl,
          uploaded_at: new Date().toISOString()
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