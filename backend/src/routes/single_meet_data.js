import express from 'express';
import { requireAdmin } from '../middleware/auth.js';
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

// In single_meet_data.js

router.get('/:meetId', async (req, res) => {
  try {
    const meetId = decodeURIComponent(req.params.meetId);
    console.log('Fetching meet data for ID:', meetId);

    // Get main meet document
    const meetDoc = await db.collection('meet_data_collection').doc(meetId).get();
    
    if (!meetDoc.exists) {
      console.log('Meet document not found');
      return res.status(404).json({ 
        error: 'Meet not found',
        details: `No meet found with ID: ${meetId}`
      });
    }

    const meetData = meetDoc.data();
    console.log('Base meet data:', meetData);

    const response = {
      id: meetDoc.id,
      meet_info: meetData.meet_info || {},
      storage: meetData.storage || {}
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

// Upload photos
router.post('/:meetId/photos', requireAdmin, upload.array('photos'), async (req, res) => {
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
// Add this to single_meet_data.js
router.get('/:meetId/csv', async (req, res) => {
  try {
    const { meetId } = req.params;
    
    // Get meet document
    const meetDoc = await db.collection('meet_data_collection').doc(meetId).get();
    if (!meetDoc.exists) {
      return res.status(404).json({ error: 'Meet not found' });
    }

    const meetData = meetDoc.data();
    if (!meetData.storage?.source_file || !meetData.storage?.folder_path) {
      return res.status(400).json({ error: 'No CSV file configured for this meet' });
    }

    // Get the bucket and file reference
    const bucket = storage.bucket(BUCKET_NAME);
    const storagePath = `${meetData.storage.folder_path}/${meetData.storage.source_file}`
      .replace(`${BUCKET_NAME}/`, '');
    
    const file = bucket.file(storagePath);
    
    // Set response headers
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${meetData.storage.source_file}"`);

    // Stream the file directly to the response
    const stream = file.createReadStream();
    stream.pipe(res);

    stream.on('error', (error) => {
      console.error('Error streaming CSV:', error);
      // Only send error if headers haven't been sent
      if (!res.headersSent) {
        res.status(500).json({ error: 'Error streaming CSV file' });
      }
    });

  } catch (error) {
    console.error('Error fetching CSV:', error);
    res.status(500).json({ 
      error: 'Failed to fetch CSV',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined 
    });
  }
});
// Add route to refresh CSV URL if needed
router.post('/:meetId/refresh-csv-url', requireAdmin, async (req, res) => {
  try {
    const { meetId } = req.params;
    
    const meetDoc = await db.collection('meet_data_collection').doc(meetId).get();
    if (!meetDoc.exists) {
      return res.status(404).json({ error: 'Meet not found' });
    }

    const meetData = meetDoc.data();
    if (!meetData.storage?.source_file || !meetData.storage?.folder_path) {
      return res.status(400).json({ error: 'No CSV file configured for this meet' });
    }

    const storagePath = `${meetData.storage.folder_path}/${meetData.storage.source_file}`;
    const newUrl = await generateSignedUrl(storagePath);

    if (!newUrl) {
      return res.status(500).json({ error: 'Failed to generate new signed URL' });
    }

    res.json({ url: newUrl });
  } catch (error) {
    console.error('Error refreshing CSV URL:', error);
    res.status(500).json({
      error: 'Failed to refresh CSV URL',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

export default router;