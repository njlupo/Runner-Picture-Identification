import express from 'express';
import { requireAdmin } from '../middleware/auth.js';
import { db, storage } from '../config/firebase.js';

const router = express.Router();
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function cleanupMeetFromAthletes(meetId) {
  try {
    console.log(`\nCleaning up meet ${meetId} references from athletes`);
    
    // Query all athlete documents that have this meet in their entries
    const teamsRef = db.collection('teams');
    const teamsSnapshot = await teamsRef.get();

    let batch = db.batch();
    let batchCount = 0;

    for (const teamDoc of teamsSnapshot.docs) {
      const athletesRef = teamDoc.ref.collection('athletes')
        .where('competition_history.entries', 'array-contains', { meet_id: meetId });
      
      const athletesSnapshot = await athletesRef.get();
      
      for (const athleteDoc of athletesSnapshot.docs) {
        const athleteData = athleteDoc.data();
        const entries = athleteData.competition_history?.entries || [];
        const updatedEntries = entries.filter(entry => entry.meet_id !== meetId);
        
        const updateData = {
          'competition_history.entries': updatedEntries,
          'system_info.last_updated': new Date().toISOString()
        };
        
        if (athleteData.system_info?.last_processed_meet === meetId) {
          updateData['system_info.last_processed_meet'] = '';
        }
        
        batch.update(athleteDoc.ref, updateData);
        batchCount++;
        
        if (batchCount >= 450) { // Stay well under the 500 limit
          await batch.commit();
          await sleep(1000);
          batch = db.batch();
          batchCount = 0;
        }
      }
    }
    
    if (batchCount > 0) {
      await batch.commit();
    }
    
    console.log('Athlete cleanup completed');
  } catch (error) {
    console.error('\nError cleaning up meet references from athletes:', error);
    throw error;
  }
}

async function deleteMeet(meetId) {
  try {
    // Single read to get meet data
    const meetRef = db.collection('meet_data_collection').doc(meetId);
    const meetDoc = await meetRef.get();
    
    if (!meetDoc.exists) {
      throw new Error(`Meet with ID ${meetId} not found`);
    }

    const meetData = meetDoc.data();
    console.log(`Starting deletion of meet: ${meetData.meet_info?.name || meetId}`);

    // Step 1: Clean up athlete references
    console.log('Cleaning up athlete references...');
    await cleanupMeetFromAthletes(meetId);
    await sleep(2000);

    // Step 2: Delete entries subcollection
    console.log('Deleting entries...');
    const entriesRef = meetRef.collection('entries');
    await db.recursiveDelete(entriesRef);
    await sleep(2000);

    // Step 3: Delete storage files
    const storageFolder = meetData.storage?.folder_path;
    if (storageFolder) {
      console.log('Deleting storage files...');
      const bucket = storage.bucket('bib-identification.appspot.com');
      const prefix = storageFolder.replace('bib-identification.appspot.com/', '');
      await bucket.deleteFiles({ prefix });
      await sleep(2000);
    }

    // Step 4: Delete picture metadata
    console.log('Deleting picture metadata...');
    const metadataRef = db.collection('picture_metadata').doc(meetId);
    await db.recursiveDelete(metadataRef);
    await sleep(2000);

    // Step 5: Finally delete the meet document itself
    console.log('Deleting meet document...');
    await meetRef.delete();

    console.log('Meet deletion completed successfully');
    return true;
  } catch (error) {
    console.error('Error during meet deletion:', error);
    throw error;
  }
}

router.delete('/:meetId', requireAdmin, async (req, res) => {
  try {
    const { meetId } = req.params;
    await deleteMeet(meetId);
    res.json({ message: 'Meet deleted successfully' });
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