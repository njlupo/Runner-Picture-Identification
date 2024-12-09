import express from 'express';
import { db } from '../config/firebase.js';

const router = express.Router();



// Get picture metadata for a specific meet
router.get('/:meetId', async (req, res) => {
  try {
    const { meetId } = req.params;
    console.log('Fetching picture metadata for meet:', meetId);

    const imagesRef = db.collection('picture_metadata')
      .doc(meetId)
      .collection('images');

    const imagesSnapshot = await imagesRef.get();
    
    if (imagesSnapshot.empty) {
      return res.json({ message: 'No images found', data: [] });
    }

    const imagesData = [];
    imagesSnapshot.forEach(doc => {
      imagesData.push({
        id: doc.id,
        ...doc.data()
      });
    });

    res.json({
      message: 'Successfully retrieved picture metadata',
      data: imagesData
    });

  } catch (error) {
    console.error('Error fetching picture metadata:', error);
    res.status(500).json({
      error: 'Failed to fetch picture metadata',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});


router.put('/:meetId/:imageId', async (req, res) => {
  try {
    const { meetId, imageId } = req.params;
    const updateData = req.body;
    
    console.log('Update data received:', updateData);
    console.log(`Updating metadata for image ${imageId} in meet ${meetId}`);

    // Reference to the specific image document using the image ID
    const imageRef = db.collection('picture_metadata')
      .doc(meetId)
      .collection('images')
      .doc(imageId);

    const doc = await imageRef.get();
    
    const baseMetadata = {
      image_name: updateData.image_name || '',
      processed: updateData.processed || false,
      detections: updateData.detections || [],
      detected_at: updateData.detected_at || null,
      storage_path: updateData.storage_path || null // Preserve storage path
    };

    if (!doc.exists) {
      // If document doesn't exist, create it with all required fields
      await imageRef.set({
        ...baseMetadata,
        created_at: new Date().toISOString(),
        last_updated: new Date().toISOString()
      });
    } else {
      // If document exists, update only the provided fields
      await imageRef.update({
        ...updateData,
        last_updated: new Date().toISOString()
      });
    }

    console.log('Successfully updated/created metadata');
    res.json({
      message: 'Successfully updated picture metadata',
      id: imageId
    });

  } catch (error) {
    console.error('Error updating picture metadata:', error);
    res.status(500).json({
      error: 'Failed to update picture metadata',
      details: error.message
    });
  }
});

// Delete picture metadata
router.delete('/:meetId/:imageId', async (req, res) => {
  try {
    const { meetId, imageId } = req.params;

    console.log(`Deleting metadata for image ${imageId} in meet ${meetId}`);

    // Reference to the specific image document
    const imageRef = db.collection('picture_metadata')
      .doc(meetId)
      .collection('images')
      .doc(imageId);

    // Check if document exists
    const doc = await imageRef.get();
    if (!doc.exists) {
      return res.status(404).json({ error: 'Image metadata not found' });
    }

    // Delete the document
    await imageRef.delete();

    res.json({
      message: 'Successfully deleted picture metadata',
      id: imageId
    });

  } catch (error) {
    console.error('Error deleting picture metadata:', error);
    res.status(500).json({
      error: 'Failed to delete picture metadata',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

export default router;