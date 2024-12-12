import express from 'express';
import { db, storage } from '../config/firebase.js';

const router = express.Router();

// Helper function to clean up photo references from athletes
async function cleanupPhotoFromAthletes(meetId, photoId) {
  try {
    console.log(`Cleaning up photo ${photoId} references from meet ${meetId}`);
    
    // Get all teams
    const teamsSnapshot = await db.collection('teams').get();
    
    for (const teamDoc of teamsSnapshot.docs) {
      const teamId = teamDoc.id;
      const athletesSnapshot = await db.collection('teams')
        .doc(teamId)
        .collection('athletes')
        .get();
      
      for (const athleteDoc of athletesSnapshot.docs) {
        const athleteData = athleteDoc.data();
        const entries = athleteData.competition_history?.entries || [];
        let updated = false;
        
        // Update entries for this meet
        const updatedEntries = entries.map(entry => {
          if (entry.meet_id === meetId) {
            // Filter out the deleted photo
            const updatedPhotos = entry.photos.filter(photo => 
              photo.photo_id !== photoId
            );
            
            if (updatedPhotos.length !== entry.photos.length) {
              updated = true;
              return { ...entry, photos: updatedPhotos };
            }
          }
          return entry;
        })
        // Remove entries with no photos
        .filter(entry => entry.photos.length > 0);
        
        // Only update if changes were made
        if (updated) {
          await athleteDoc.ref.update({
            'competition_history.entries': updatedEntries,
            'system_info.last_updated': new Date().toISOString()
          });
        }
      }
    }
  } catch (error) {
    console.error('Error cleaning up photo references:', error);
    throw error;
  }
}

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

// Update/create picture metadata
router.put('/:meetId/:imageId', async (req, res) => {
  try {
    const { meetId, imageId } = req.params;
    const updateData = req.body;
    
    console.log('Update data received:', updateData);
    console.log(`Updating metadata for image ${imageId} in meet ${meetId}`);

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
      storage_path: updateData.storage_path || null
    };

    if (!doc.exists) {
      await imageRef.set({
        ...baseMetadata,
        created_at: new Date().toISOString(),
        last_updated: new Date().toISOString()
      });
    } else {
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

// Delete picture and its metadata
router.delete('/:meetId/:imageId', async (req, res) => {
  try {
    const { meetId, imageId } = req.params;
    const { storagePath } = req.body;

    console.log('Delete request received:', {
      meetId,
      imageId,
      storagePath
    });

    // First check if the document exists
    const imageRef = db.collection('picture_metadata')
      .doc(meetId)
      .collection('images')
      .doc(imageId);

    const doc = await imageRef.get();
    if (!doc.exists) {
      return res.status(404).json({
        error: 'Photo metadata not found',
        details: `No metadata found for photo ${imageId} in meet ${meetId}`
      });
    }

    // First cleanup athlete references
    await cleanupPhotoFromAthletes(meetId, imageId);

    // Delete from Firebase Storage if path provided
    if (storagePath) {
      try {
        const bucket = storage.bucket('bib-identification.appspot.com');
        // Clean the storage path - remove bucket name if present
        const cleanPath = storagePath.replace(/^bib-identification.appspot.com\/?/, '');
        console.log('Attempting to delete file:', cleanPath);
        
        await bucket.file(cleanPath).delete().catch(error => {
          // Log the error but don't fail the whole operation
          console.warn('Storage deletion warning:', error.message);
        });
        
        console.log('Successfully deleted from storage:', cleanPath);
      } catch (storageError) {
        console.error('Error in storage deletion:', storageError);
        // Don't throw the error, continue with metadata deletion
      }
    }

    // Delete metadata from Firestore
    await imageRef.delete();
    console.log('Successfully deleted metadata');

    res.json({
      message: 'Successfully deleted photo and cleaned up all references',
      id: imageId
    });

  } catch (error) {
    console.error('Error in delete operation:', error);
    res.status(500).json({
      error: 'Failed to delete photo',
      details: error.message
    });
  }
});

export default router;