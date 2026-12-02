import express from 'express';
import { requireAdmin } from '../middleware/auth.js';
import { db, storage } from '../config/firebase.js';

const router = express.Router();

async function cleanupPhotoFromAthletes(meetId, photoId) {
  try {
    console.log(`\nCleaning up photo ${photoId} references from meet ${meetId}`);
    let athletesUpdated = 0;

    // Get all teams - use known team IDs
    const knownTeams = ['team_one']; // Add other team IDs as needed
    console.log(`Processing ${knownTeams.length} teams`);

    for (const teamId of knownTeams) {
      console.log(`\nProcessing team: ${teamId}`);
      
      // Get athletes in the team
      const athletesSnapshot = await db.collection('teams')
        .doc(teamId)
        .collection('athletes')
        .get();

      console.log(`Found ${athletesSnapshot.size} athletes in team ${teamId}`);

      for (const athleteDoc of athletesSnapshot.docs) {
        const athleteData = athleteDoc.data();
        const entries = athleteData.competition_history?.entries || [];
        let updated = false;

        // Find any entries for this meet
        const updatedEntries = entries.map(entry => {
          if (entry.meet_id === meetId) {
            // Filter out the deleted photo
            const updatedPhotos = entry.photos.filter(photo => 
              photo.photo_id !== photoId
            );

            // Check if we removed any photos
            if (updatedPhotos.length !== entry.photos.length) {
              updated = true;
              // If no photos left, return null to filter out the entry
              return updatedPhotos.length > 0 ? { ...entry, photos: updatedPhotos } : null;
            }
          }
          return entry;
        }).filter(entry => entry !== null); // Remove any null entries

        // Only update if changes were made
        if (updated) {
          console.log(`Updating athlete: ${athleteDoc.id}`);
          await athleteDoc.ref.update({
            'competition_history.entries': updatedEntries,
            'system_info.last_updated': new Date().toISOString(),
            // Clear last_processed_meet if this was the last photo from that meet
            ...(updatedEntries.every(entry => entry.meet_id !== meetId) ? {
              'system_info.last_processed_meet': ''
            } : {})
          });
          athletesUpdated++;
          console.log(`Successfully updated athlete ${athleteDoc.id}`);
        }
      }
    }

    console.log(`\nCompleted athlete cleanup. Updated ${athletesUpdated} athletes.`);
  } catch (error) {
    console.error('\nError cleaning up photo references:', error);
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
router.put('/:meetId/:imageId', requireAdmin, async (req, res) => {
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

router.delete('/:meetId/:imageId', requireAdmin, async (req, res) => {
  try {
    const { meetId, imageId } = req.params;
    const { storagePath, photoId, detections } = req.body;

    console.log('Delete request received:', {
      meetId,
      imageId,
      storagePath,
      photoId,
      detections
    });

    // Check if the document exists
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

    // Cleanup athlete references first
    console.log('Starting athlete reference cleanup');
    await cleanupPhotoFromAthletes(meetId, imageId);

    // After athlete cleanup is done, delete from storage if path provided
    if (storagePath) {
      try {
        const bucket = storage.bucket('bib-identification.appspot.com');
        // Clean the storage path
        const cleanPath = storagePath.replace(/^bib-identification.appspot.com\/?/, '');
        console.log('Attempting to delete file:', cleanPath);
        
        await bucket.file(cleanPath).delete().catch(error => {
          console.warn('Storage deletion warning:', error.message);
        });
        
        console.log('Successfully deleted from storage:', cleanPath);
      } catch (storageError) {
        console.error('Error in storage deletion:', storageError);
      }
    }

    // Finally delete metadata from Firestore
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