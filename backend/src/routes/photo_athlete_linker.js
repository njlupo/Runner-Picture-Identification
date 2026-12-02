// photo_athlete_linker.js
import express from 'express';
import { requireAdmin } from '../middleware/auth.js';
import { db } from '../config/firebase.js';
import { normalizeBib, bibLookupCandidates } from '../lib/bib.js';
import admin from 'firebase-admin';

async function sanitizeTeamName(teamName) {
  return teamName ? teamName.toLowerCase().replace(/[^a-z0-9-_]/g, '_') : 'unknown_team';
}

function generateAthleteId(firstName, lastName, teamCode) {
  // Take first character of first name, first 2 of last name, and team code
  const prefix = (firstName.charAt(0) + lastName.substring(0, 2)).toUpperCase();
  // Could add more logic here to ensure uniqueness
  return `${prefix}${teamCode}`;
}

async function createNewAthlete(teamName, athleteDocId, entryData, birthdate = null) {
  try {
    console.log(`Creating new athlete ${athleteDocId} in team ${teamName}`);
    
    const athleteRef = db.collection('teams')
      .doc(teamName)
      .collection('athletes')
      .doc(athleteDocId);

    const newAthleteData = {
      athlete_id: generateAthleteId(
        entryData.athlete.first_name,
        entryData.athlete.last_name,
        entryData.team.code || entryData.team.name.substring(0, 3).toUpperCase()
      ),
      athlete_key: `${athleteDocId}_${birthdate || 'unknown'}`,
      competition_history: {
        entries: []
      },
      personal_info: {
        first_name: entryData.athlete.first_name,
        last_name: entryData.athlete.last_name,
        birthdate: birthdate || '',
        gender: entryData.athlete.gender || ''
      },
      team_info: {
        team_name: entryData.team.name,
        team_code: entryData.team.code || entryData.team.name,
        team_city: entryData.team.city || '',
        team_state: entryData.team.state || ''
      },
      system_info: {
        created_at: new Date().toISOString(),
        last_updated: new Date().toISOString(),
        last_processed_meet: entryData.meet_id || ''
      },
      doc_id: athleteDocId
    };

    await athleteRef.set(newAthleteData);
    
    return {
      teamName,
      athleteDocId,
      athleteData: newAthleteData,
      entryData,
      isNewAthlete: true
    };

  } catch (error) {
    console.error('Error creating new athlete:', error);
    throw error;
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
        image_name: photoData.image_name,
        bib_number: photoData.linked_bib,
        meet_id: photoData.meet_id,
        meet_photo: true,
        public_url: `https://storage.googleapis.com/bib-identification.appspot.com/${photoData.storage_path}`
      };

      meetEntry.photos.push(photoInfo);

      // Update the athlete document
      await athleteRef.update({
        'competition_history.entries': entries,
        'system_info.last_updated': new Date().toISOString(),
        'system_info.last_processed_meet': photoData.meet_id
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

async function findAthleteByBibInMeet(meetId, bibNumber) {
  try {
    console.log(`Looking for athlete with bib ${bibNumber} in meet ${meetId}`);
    if (!normalizeBib(bibNumber)) return null;
    
    // Get the entry from meet_data_collection
    const entriesRef = db.collection('meet_data_collection')
      .doc(meetId)
      .collection('entries');
    
    const entrySnapshot = await entriesRef
      // Match "0123" / "123" / 123 alike (older imports stored bibs inconsistently)
      .where('athlete.competition_number', 'in', bibLookupCandidates(bibNumber))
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
    const athleteDocId = `${firstName}_${lastName}_${teamName}`;

    // Find athlete in team collection
    const athleteDoc = await db.collection('teams')
      .doc(teamName)
      .collection('athletes')
      .doc(athleteDocId)
      .get();

    // If athlete doesn't exist, create them
    if (!athleteDoc.exists) {
      console.log(`Creating new athlete document for ID: ${athleteDocId}`);
      // Add meet_id to entryData if not present
      entryData.meet_id = meetId;
      return await createNewAthlete(teamName, athleteDocId, entryData);
    }

    return {
      teamName,
      athleteDocId,
      athleteData: athleteDoc.data(),
      entryData,
      isNewAthlete: false
    };

  } catch (error) {
    console.error('Error finding/creating athlete:', error);
    return null;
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
      new_athletes_created: 0,
      details: []
    };

    for (const photoData of processedPhotos) {
      const photoResult = {
        photo_id: photoData.photo_id,
        image_name: photoData.image_name,
        linked_athletes: 0,
        new_athletes: 0,
        errors: []
      };

      // Process each bib number detection
      if (photoData.detections && Array.isArray(photoData.detections)) {
        for (const detection of photoData.detections) {
          try {
            detection.bib_number = normalizeBib(detection.bib_number);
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
                if (athlete.isNewAthlete) {
                  photoResult.new_athletes++;
                  results.new_athletes_created++;
                }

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
                `No entry found for bib ${detection.bib_number}`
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
router.post('/meet/:meetId/link-photos', requireAdmin, async (req, res) => {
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