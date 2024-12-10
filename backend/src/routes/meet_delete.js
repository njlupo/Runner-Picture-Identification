import express from 'express';
import { db, storage } from '../config/firebase.js';

const router = express.Router();

const deleteStorageFolder = async (folderPath) => {
    try {
      console.log(`Attempting to delete storage folder: ${folderPath}`);
      
      // Use the known bucket name
      const bucketName = 'bib-identification.appspot.com';
      
      // Get the folder path without the bucket name
      const prefix = folderPath.replace(`${bucketName}/`, '');
      
      // Get reference to the bucket directly
      const bucket = storage.bucket(bucketName);
      
      // List all files in the folder
      console.log(`Looking for files with prefix: ${prefix}`);
      const [files] = await bucket.getFiles({ prefix });
      
      if (files.length === 0) {
        console.log('No files found in storage folder');
        return;
      }
      
      // Delete each file in the folder
      console.log(`Found ${files.length} files to delete`);
      const deletePromises = files.map(file => {
        console.log(`Deleting file: ${file.name}`);
        return file.delete();
      });
      
      await Promise.all(deletePromises);
      console.log(`Successfully deleted all files in ${folderPath}`);
    } catch (error) {
      console.error(`Error deleting storage folder ${folderPath}:`, error);
      throw error;
    }
};

const deletePictureMetadata = async (meetId) => {
  try {
    console.log(`Deleting picture metadata for meet ID: ${meetId}`);
    
    // Get the images subcollection
    const imagesRef = db.collection('picture_metadata')
      .doc(meetId)
      .collection('images');
    
    const imagesSnapshot = await imagesRef.get();
    
    if (imagesSnapshot.empty) {
      console.log('No picture metadata found');
      // Still attempt to delete the main document even if no images found
      await db.collection('picture_metadata').doc(meetId).delete();
      return;
    }

    // Delete all images documents in batches
    const batch = db.batch();
    let count = 0;
    let batchCount = 0;

    for (const doc of imagesSnapshot.docs) {
      batch.delete(doc.ref);
      count++;

      // Firestore batches are limited to 500 operations
      if (count === 500) {
        console.log(`Committing batch ${++batchCount} of picture metadata deletions...`);
        await batch.commit();
        batch = db.batch(); // Create new batch
        count = 0;
      }
    }

    // Commit any remaining deletions
    if (count > 0) {
      console.log('Committing final batch of picture metadata deletions...');
      await batch.commit();
    }

    // Delete the main picture_metadata document
    await db.collection('picture_metadata').doc(meetId).delete();
    
    console.log('Successfully deleted all picture metadata');
  } catch (error) {
    console.error('Error deleting picture metadata:', error);
    throw error;
  }
};

const deleteMeet = async (meetId) => {
  try {
    console.log(`\nStarting deletion process for meet ID: ${meetId}`);
    
    // 1. Get meet data to access storage folder path
    const meetRef = db.collection('meet_data_collection').doc(meetId);
    const meetDoc = await meetRef.get();
    
    if (!meetDoc.exists) {
      throw new Error(`Meet with ID ${meetId} not found`);
    }

    const meetData = meetDoc.data();
    console.log('Retrieved meet data:', {
      name: meetData.meet_info?.name,
      date: meetData.meet_info?.date,
      storage: meetData.storage?.folder_path
    });

    const storageFolder = meetData.storage?.folder_path;

    // 2. Delete picture metadata (including all image documents)
    console.log('Deleting picture metadata...');
    await deletePictureMetadata(meetId);

    // 3. Delete all entries subcollection documents
    console.log('Deleting entries subcollection...');
    const entriesRef = meetRef.collection('entries');
    const entriesSnapshot = await entriesRef.get();
    
    const batch = db.batch();
    let deletedEntries = 0;
    entriesSnapshot.docs.forEach(doc => {
      batch.delete(doc.ref);
      deletedEntries++;
    });
    
    console.log(`Found ${deletedEntries} entries to delete`);
    
    // 4. Delete the main meet document
    console.log('Adding main meet document to deletion batch...');
    batch.delete(meetRef);
    
    // 5. Commit the batch
    console.log('Committing Firestore deletion batch...');
    await batch.commit();
    console.log('Successfully deleted Firestore documents');
    
    // 6. Delete storage files if folder path exists
    if (storageFolder) {
      await deleteStorageFolder(storageFolder);
    } else {
      console.log('No storage folder found for this meet');
    }

    console.log(`\nSuccessfully completed deletion of meet ${meetId}`);
    return true;
  } catch (error) {
    console.error('\nError during meet deletion:', error);
    throw error;
  }
};

const getMeets = async (req, res) => {
  try {
    console.log('Fetching meets from Firestore...');
    const meetsRef = db.collection('meet_data_collection');
    
    const snapshot = await Promise.race([
      meetsRef.get(),
      new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Firestore query timeout')), 10000)
      )
    ]);
    
    if (!snapshot) {
      throw new Error('No snapshot returned from Firestore');
    }
    
    console.log(`Firestore query complete. Found ${snapshot.size} meets.`);
    
    if (snapshot.empty) {
      console.log('No meets found in the database.');
      return [];
    }

    const meets = [];
    for (const doc of snapshot.docs) {
      const meetData = doc.data();
      console.log('\nMeet details:');
      console.log(`ID: ${doc.id}`);
      console.log(`Name: ${meetData.meet_info?.name || 'Unknown'}`);
      console.log(`Date: ${meetData.meet_info?.date || 'Unknown'}`);
      console.log(`Athletes: ${meetData.stats?.total_athletes || 0}`);
      console.log(`Storage: ${meetData.storage?.folder_path || 'None'}`);
      console.log('---');

      meets.push({
        id: doc.id,
        ...meetData
      });
    }

    if (res) {
      res.json(meets);
    }
    
    return meets;
  } catch (error) {
    console.error('Error fetching meets:', error);
    console.error('Error details:', error.stack);
    
    if (error.code) {
      console.error('Firebase error code:', error.code);
    }
    
    if (res) {
      res.status(500).json({ 
        error: 'Internal server error', 
        details: process.env.NODE_ENV === 'development' ? error.message : undefined 
      });
    }
    throw error;
  }
};

// CLI functionality
const handleCLI = async () => {
  const command = process.argv[2];

  try {
    console.log('Starting CLI operation...');
    console.log('Command:', command);
    
    if (!db) {
      throw new Error('Firebase database connection not initialized');
    }
    
    switch (command) {
      case 'list': {
        console.log('Executing list command...');
        const meets = await getMeets();
        
        if (meets.length === 0) {
          console.log('\nNo meets found in the database.');
        } else {
          console.log('\nMeets found:', meets.length);
          meets.forEach(meet => {
            console.log(`\nMeet: ${meet.meet_info?.name || 'Unknown'}`);
            console.log(`ID: ${meet.id}`);
            console.log(`Date: ${meet.meet_info?.date || 'Unknown'}`);
            console.log('---');
          });
        }
        break;
      }
      
      case 'delete': {
        const meetName = process.argv[3];
        if (!meetName) {
          console.error('Error: Meet name required for delete command');
          console.log('Usage: node meet_delete.js delete "Meet Name"');
          process.exit(1);
        }
        
        console.log(`Searching for meet: ${meetName}`);
        const meets = await getMeets();
        const meetToDelete = meets.find(meet => 
          meet.meet_info?.name?.toLowerCase() === meetName.toLowerCase()
        );

        if (!meetToDelete) {
          console.error(`\nNo meet found with name: ${meetName}`);
          if (meets.length > 0) {
            console.log('\nAvailable meets:');
            meets.forEach(meet => console.log(`- ${meet.meet_info?.name || 'Unknown'}`));
          }
          process.exit(1);
        }

        await deleteMeet(meetToDelete.id);
        console.log('\nMeet deleted successfully!');
        break;
      }
      
      default: {
        console.log('Usage:');
        console.log('  List meets:   node meet_delete.js list');
        console.log('  Delete meet:  node meet_delete.js delete "meet_name"');
        process.exit(1);
      }
    }
  } catch (error) {
    console.error('\nError in CLI operation:');
    console.error(error.message);
    console.error('\nStack trace:');
    console.error(error.stack);
    process.exit(1);
  }

  setTimeout(() => process.exit(0), 1000);
};

// If running directly, handle CLI commands
if (process.argv[1].endsWith('meet_delete.js')) {
  handleCLI().catch(error => {
    console.error('Unhandled error:', error);
    process.exit(1);
  });
}

export { deleteMeet };

export default router;