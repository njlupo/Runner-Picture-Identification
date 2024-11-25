import express from 'express';
import { db } from '../config/firebase.js';

const router = express.Router();

// Get picture metadata for a specific meet
router.get('/:meetId', async (req, res) => {
  try {
    const { meetId } = req.params;
    console.log('Fetching picture metadata for meet:', meetId);

    // Reference to the images collection for this meet
    const imagesRef = db.collection('picture_metadata')
      .doc(meetId)
      .collection('images');

    // Get all images and their metadata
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

// Update picture metadata
router.put('/:meetId/:imageId', async (req, res) => {
  try {
    const { meetId, imageId } = req.params;
    const updateData = req.body;

    console.log(`Updating metadata for image ${imageId} in meet ${meetId}`);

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

    // Update the document
    await imageRef.update({
      ...updateData,
      last_updated: new Date().toISOString()
    });

    res.json({
      message: 'Successfully updated picture metadata',
      id: imageId
    });

  } catch (error) {
    console.error('Error updating picture metadata:', error);
    res.status(500).json({
      error: 'Failed to update picture metadata',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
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