// photo_athlete_linker.js
import express from 'express';
import { db } from '../config/firebase.js';
import admin from 'firebase-admin';

async function sanitizeTeamName(teamName) {
  return teamName ? teamName.toLowerCase().replace(/[^a-z0-9-_]/g, '_') : 'unknown_team';
}

async function findAthleteByBibInMeet(meetId, bibNumber) {
  
  try {
    console.log(`Looking for athlete with bib ${bibNumber} in meet ${meetId}`);
    
    // Get the entry from meet_data_collection
    const entriesRef = db.collection('meet_data_collection')
      .doc(meetId)
      .collection('entries');
    
    const entrySnapshot = await entriesRef
      .where('athlete.competition_number', '==', bibNumber)
      .limit(1)
      .get();

    if (entrySnapshot.empty) {
      console.log(`No entry found for bib ${bibNumber}`);
      return null;
    }

    const entryData = entrySnapshot.docs[0].data();
    console.log('Found entry:', entryData);

    // Generate athlete document ID
    const firstName = entryData.athlete.first_name.toLowerCase().trim();
    const lastName = entryData.athlete.last_name.toLowerCase().trim();
    const teamName = await sanitizeTeamName(entryData.team.name);
    const athleteDocId = `${firstName}_${lastName}_${teamName}`.replace(/[^a-z0-9_]/g, '_');

    // Find athlete in team collection
    const athleteDoc = await db.collection('teams')
      .doc(teamName)
      .collection('athletes')
      .doc(athleteDocId)
      .get();

    if (!athleteDoc.exists) {
      console.log(`No athlete document found for ID: ${athleteDocId}`);
      return null;
    }

    return {
      teamName,
      athleteDocId,
      athleteData: athleteDoc.data(),
      entryData
    };

  } catch (error) {
    console.error('Error finding athlete:', error);
    return null;
  }
}

async function updateAthletePhotoHistory(teamName, athleteDocId, photoData) {
  try {
    console.log(`Updating photo history for athlete ${athleteDocId} in team ${teamName}`);
    
    const athleteRef = db.collection('teams')
      .doc(teamName)
      .collection('athletes')
      .doc(athleteDocId);

    // Get current competition history
    const athleteDoc = await athleteRef.get();
    const athleteData = athleteDoc.data();
    const competitionHistory = athleteData.competition_history || {};
    const entries = competitionHistory.entries || [];

    // Find or create entry for this meet
    let meetEntry = entries.find(entry => entry.meet_id === photoData.meet_id);
    if (!meetEntry) {
      meetEntry = {
        meet_id: photoData.meet_id,
        meet_ref: db.collection('meet_data_collection').doc(photoData.meet_id),
        bib_number: photoData.linked_bib,
        photos: []
      };
      entries.push(meetEntry);
    }

    // Add photo if not already present
    const photoExists = meetEntry.photos.some(photo => 
      photo.storage_path === photoData.storage_path
    );

    if (!photoExists) {
      const photoInfo = {
        storage_path: photoData.storage_path,
        detected_at: photoData.detected_at,
        confidence: photoData.detections.find(d => 
          d.bib_number.toString() === photoData.linked_bib.toString()
        )?.confidence || 1.0,
        photo_id: photoData.photo_id,
        image_name: photoData.image_name
      };

      meetEntry.photos.push(photoInfo);

      // Update the athlete document
      await athleteRef.update({
        'competition_history.entries': entries,
        'system_info.last_updated': new Date().toISOString()
      });

      console.log(`Added photo ${photoData.image_name} to athlete ${athleteDocId}`);
      return true;
    }

    console.log(`Photo ${photoData.image_name} already exists for athlete ${athleteDocId}`);
    return false;

  } catch (error) {
    console.error('Error updating athlete photo history:', error);
    return false;
  }
}

async function linkPhotosToAthletes(meetId, processedPhotos) {
  try {
    console.log(`Linking photos to athletes for meet ${meetId}`);
    console.log('Processed photos:', processedPhotos);

    const results = {
      total_processed: processedPhotos.length,
      successful_links: 0,
      failed_links: 0,
      details: []
    };

    for (const photoData of processedPhotos) {
      const photoResult = {
        photo_id: photoData.photo_id,
        image_name: photoData.image_name,
        linked_athletes: 0,
        errors: []
      };

      // Process each bib number detection
      if (photoData.detections && Array.isArray(photoData.detections)) {
        for (const detection of photoData.detections) {
          try {
            const athlete = await findAthleteByBibInMeet(
              meetId, 
              detection.bib_number
            );

            if (athlete) {
              const photoUpdateData = {
                ...photoData,
                linked_bib: detection.bib_number
              };

              const updated = await updateAthletePhotoHistory(
                athlete.teamName,
                athlete.athleteDocId,
                photoUpdateData
              );

              if (updated) {
                photoResult.linked_athletes++;

                // Update the photo metadata to mark as linked
                await db.collection('picture_metadata')
                  .doc(meetId)
                  .collection('images')
                  .doc(photoData.photo_id)
                  .update({
                    linked: true,
                    linked_at: new Date().toISOString(),
                    linked_athletes: admin.firestore.FieldValue.increment(1)
                  });
              }
            } else {
              photoResult.errors.push(
                `No athlete found for bib ${detection.bib_number}`
              );
            }
          } catch (error) {
            photoResult.errors.push(
              `Error processing bib ${detection.bib_number}: ${error.message}`
            );
          }
        }
      }

      if (photoResult.linked_athletes > 0) {
        results.successful_links++;
      } else {
        results.failed_links++;
      }
      results.details.push(photoResult);
    }

    return results;

  } catch (error) {
    console.error('Error linking photos to athletes:', error);
    throw error;
  }
}

// Create router
const router = express.Router();

// Add route to manually trigger linking for a meet
router.post('/meet/:meetId/link-photos', async (req, res) => {
  try {
    const { meetId } = req.params;
    
    // Get all processed photos for the meet
    const photosSnapshot = await db.collection('picture_metadata')
      .doc(meetId)
      .collection('images')
      .where('processed', '==', true)
      .get();

    const processedPhotos = photosSnapshot.docs.map(doc => ({
      photo_id: doc.id,
      ...doc.data()
    }));

    const results = await linkPhotosToAthletes(meetId, processedPhotos);
    res.json(results);

  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ 
      error: 'Internal server error', 
      details: error.message 
    });
  }
});

export {
  linkPhotosToAthletes,
  router as photoLinkerRouter
};