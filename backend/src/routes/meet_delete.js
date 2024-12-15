import express from 'express';
import { db, storage } from '../config/firebase.js';

const router = express.Router();

async function cleanupMeetFromAthletes(meetId) {
  try {
    console.log(`\nStarting cleanup of meet ${meetId} references from all athletes`);
    let athletesUpdated = 0;
    
    // Get all teams using the correct collection path
    const teamsRef = db.collection('teams');
    console.log('Teams collection path:', teamsRef.path);
    
    // List specific teams we know exist
    const knownTeams = ['team_one']; // Add other team IDs as needed
    
    for (const teamId of knownTeams) {
      console.log(`\nProcessing team: ${teamId}`);
      const teamRef = teamsRef.doc(teamId);
      
      // Get all athletes in the team
      const athletesRef = teamRef.collection('athletes');
      console.log('Athletes collection path:', athletesRef.path);
      
      let athletesSnapshot;
      try {
        athletesSnapshot = await athletesRef.get();
        console.log(`Number of athletes found: ${athletesSnapshot.size}`);
      } catch (athletesError) {
        console.error(`Error fetching athletes for team ${teamId}:`, athletesError);
        continue;
      }
      
      if (!athletesSnapshot || athletesSnapshot.empty) {
        console.log(`No athletes found for team ${teamId}`);
        continue;
      }
      
      for (const athleteDoc of athletesSnapshot.docs) {
        const athleteData = athleteDoc.data();
        const entries = athleteData.competition_history?.entries || [];
        
        console.log(`Processing athlete: ${athleteDoc.id}`);
        console.log(`Number of entries found: ${entries.length}`);
        
        // Find any entries for this meet
        const meetEntries = entries.filter(entry => entry.meet_id === meetId);
        console.log(`Found ${meetEntries.length} entries for meet ${meetId}`);
        
        if (meetEntries.length > 0) {
          console.log(`Cleaning up meet data for athlete: ${athleteDoc.id}`);
          
          // Remove all entries for this meet
          const updatedEntries = entries.filter(entry => entry.meet_id !== meetId);
          
          // Prepare update object
          const updateData = {
            'competition_history.entries': updatedEntries,
            'system_info.last_updated': new Date().toISOString()
          };
          
          // Clear last_processed_meet if it matches the deleted meet
          if (athleteData.system_info?.last_processed_meet === meetId) {
            updateData['system_info.last_processed_meet'] = '';
          }
          
          try {
            // Update the athlete document
            await athleteDoc.ref.update(updateData);
            athletesUpdated++;
            console.log(`Successfully updated athlete ${athleteDoc.id}`);
          } catch (updateError) {
            console.error(`Error updating athlete ${athleteDoc.id}:`, updateError);
          }
        }
      }
    }
    
    console.log(`\nCompleted athlete cleanup. Updated ${athletesUpdated} athletes.`);
  } catch (error) {
    console.error('\nError cleaning up meet references from athletes:', error);
    throw error;
  }
}
async function deleteStorageFolder(folderPath) {
  try {
    console.log(`\nAttempting to delete storage folder: ${folderPath}`);
    
    const bucketName = 'bib-identification.appspot.com';
    // Clean the storage path - remove bucket name if present
    const prefix = folderPath.replace(`${bucketName}/`, '');
    const bucket = storage.bucket(bucketName);
    
    const [files] = await bucket.getFiles({ prefix });
    
    if (files.length === 0) {
      console.log('No files found in storage folder');
      return;
    }
    
    console.log(`Found ${files.length} files to delete`);
    
    const deletePromises = files.map(file => {
      console.log(`Deleting file: ${file.name}`);
      return file.delete();
    });
    
    await Promise.all(deletePromises);
    console.log(`Successfully deleted all ${files.length} files from ${folderPath}`);
  } catch (error) {
    console.error(`\nError deleting storage folder ${folderPath}:`, error);
    throw error;
  }
}

async function deletePictureMetadata(meetId, transaction) {
  try {
    console.log(`\nDeleting picture metadata for meet ID: ${meetId}`);
    
    const imagesRef = db.collection('picture_metadata')
      .doc(meetId)
      .collection('images');
    
    const imagesSnapshot = await imagesRef.get();
    
    if (!imagesSnapshot.empty) {
      console.log(`Found ${imagesSnapshot.size} images to delete`);
      
      // Delete all image documents
      for (const doc of imagesSnapshot.docs) {
        transaction.delete(doc.ref);
      }
      
      // Delete the main picture_metadata document
      transaction.delete(db.collection('picture_metadata').doc(meetId));
      
      console.log('Successfully queued picture metadata deletion');
    } else {
      console.log('No picture metadata found to delete');
    }
  } catch (error) {
    console.error('\nError deleting picture metadata:', error);
    throw error;
  }
}

async function deleteEntriesCollection(meetRef, transaction) {
  try {
    console.log('\nDeleting entries collection');
    
    const entriesRef = meetRef.collection('entries');
    const entriesSnapshot = await entriesRef.get();
    
    if (!entriesSnapshot.empty) {
      console.log(`Found ${entriesSnapshot.size} entries to delete`);
      
      entriesSnapshot.docs.forEach(doc => {
        transaction.delete(doc.ref);
      });
      
      console.log('Successfully queued entries deletion');
    } else {
      console.log('No entries found to delete');
    }
  } catch (error) {
    console.error('\nError deleting entries collection:', error);
    throw error;
  }
}

async function deleteMeet(meetId) {
  try {
    console.log(`\n========================================`);
    console.log(`Starting deletion process for meet ID: ${meetId}`);
    console.log(`========================================\n`);
    
    // Get meet data
    const meetRef = db.collection('meet_data_collection').doc(meetId);
    const meetDoc = await meetRef.get();
    
    if (!meetDoc.exists) {
      throw new Error(`Meet with ID ${meetId} not found`);
    }

    const meetData = meetDoc.data();
    const meetName = meetData.meet_info?.name || 'Unnamed meet';
    const storageFolder = meetData.storage?.folder_path;

    console.log(`Deleting meet: ${meetName} (${meetId})`);

    // 1. First clean up all athlete references to this meet
    // This needs to be done outside the transaction due to the number of operations
    await cleanupMeetFromAthletes(meetId);

    // 2. Wrap Firestore deletions in a transaction
    await db.runTransaction(async (transaction) => {
      console.log('\nStarting Firestore deletion transaction');
      
      // Delete picture metadata
      await deletePictureMetadata(meetId, transaction);
      
      // Delete entries subcollection
      await deleteEntriesCollection(meetRef, transaction);
      
      // Delete main meet document
      transaction.delete(meetRef);
      
      console.log('\nTransaction operations queued successfully');
    });

    // 3. Delete storage files after Firestore transaction completes
    if (storageFolder) {
      await deleteStorageFolder(storageFolder);
    }

    console.log(`\n========================================`);
    console.log(`Successfully completed deletion of meet: ${meetName} (${meetId})`);
    console.log(`========================================\n`);
    
    return true;
  } catch (error) {
    console.error('\n========================================');
    console.error('Error during meet deletion:', error);
    console.error('========================================\n');
    throw error;
  }
}

// API endpoint for meet deletion
router.delete('/:meetId', async (req, res) => {
  try {
    const { meetId } = req.params;
    
    // Validate meet exists before starting deletion
    const meetRef = db.collection('meet_data_collection').doc(meetId);
    const meetDoc = await meetRef.get();
    
    if (!meetDoc.exists) {
      console.log(`Meet not found: ${meetId}`);
      return res.status(404).json({ 
        error: 'Meet not found',
        details: `No meet found with ID ${meetId}`
      });
    }

    const meetName = meetDoc.data().meet_info?.name || 'Unnamed meet';
    console.log(`Starting deletion process for meet: ${meetName} (${meetId})`);
    
    await deleteMeet(meetId);
    
    res.json({ 
      message: 'Meet deleted successfully',
      details: `Successfully deleted meet ${meetName} and cleaned up all references`
    });
  } catch (error) {
    console.error('API Error:', error);
    res.status(500).json({ 
      error: 'Failed to delete meet',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined 
    });
  }
});

export { deleteMeet };
export default router;