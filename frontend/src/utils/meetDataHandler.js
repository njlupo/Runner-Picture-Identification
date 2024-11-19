// src/utils/meetDataHandler.js
import { getFirestore, collection, doc, setDoc, writeBatch } from 'firebase/firestore';
import { getStorage, ref, uploadBytes } from 'firebase/storage';
import { getApp } from 'firebase/app';

class MeetDataHandler {
  constructor() {
    this.BATCH_SIZE = 500;
    this.app = getApp();
    this.db = getFirestore(this.app);
    this.storage = getStorage(this.app);
  }

  _generateMeetId(meetName, meetDate) {
    return `${meetName.replace(/\s+/g, '_').toLowerCase()}_${meetDate}`;
  }

  _safeConvert(value) {
    return value === undefined || value === null || value === '' ? null : String(value);
  }

  _processTime(timeStr) {
    if (!timeStr) return null;
    if (timeStr.includes(':')) {
      const [minutes, seconds] = timeStr.split(':');
      return parseFloat(minutes) * 60 + parseFloat(seconds);
    }
    return parseFloat(timeStr);
  }

  _formatEntryData(row, meetInfo) {
    return {
      meet_info: {
        meet_id: meetInfo.meetId,
        meet_date: meetInfo.meetDate,
        name: meetInfo.meetName,
        storage_folder: meetInfo.storageFolder,
      },
      athlete: {
        id: this._safeConvert(row.ANetAthleteId),
        first_name: this._safeConvert(row.FirstName),
        last_name: this._safeConvert(row.LastName),
        grade: this._safeConvert(row.Grade),
        gender: this._safeConvert(row.Gender),
        birthdate: this._safeConvert(row.Birthdate),
        registration_number: this._safeConvert(row['Reg Number']),
        competition_number: this._safeConvert(row['Comp Number']),
      },
      team: {
        id: this._safeConvert(row.ANetTeamId),
        code: this._safeConvert(row.TeamCode),
        name: this._safeConvert(row.TeamName),
        city: this._safeConvert(row['Team City']),
        state: this._safeConvert(row['Team State']),
      },
      event: {
        division_id: this._safeConvert(row.DivID),
        division_number: this._safeConvert(row.DivNum),
        division: this._safeConvert(row.Division),
        distance: this._safeConvert(row.Distance),
        meters: this._safeConvert(row.Meters),
      },
      performance: {
        seed_time: this._processTime(row.Seed),
        seed_display: this._safeConvert(row.Seed),
        status: this._safeConvert(row.AcceptanceStatus),
      },
      registration: {
        date_added: this._safeConvert(row['Date Added']),
        date_updated: this._safeConvert(row['Date Registration Updated']),
        registered_by: {
          name: this._safeConvert(row['Registered by Name']),
          email: this._safeConvert(row['Registered by Email']),
        },
      },
      system_info: {
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        source_file: meetInfo.fileName,
        storage_path: `${meetInfo.storageFolder}/${meetInfo.fileName}`,
      },
    };
  }

  async processEntries(csvData, meetName, meetDate, fileName) {
    const meetId = this._generateMeetId(meetName, meetDate);
    const storageFolder = meetId;

    const meetInfo = {
      meetId,
      meetDate,
      meetName,
      storageFolder,
      fileName,
    };

    const entries = csvData.map((row) => this._formatEntryData(row, meetInfo));

    // Write entries in batches
    let batch = writeBatch(this.db);
    let count = 0;

    console.log('Starting to write entries to Firestore...');
    try {
      for (const entry of entries) {
        const entryId = `${entry.athlete.id}_${entry.event.division_id}`;
        const entryRef = doc(
          collection(doc(collection(this.db, 'meet_data_collection'), meetId), 'entries'),
          entryId
        );
        batch.set(entryRef, entry);
        count++;

        if (count >= this.BATCH_SIZE) {
          await batch.commit();
          console.log(`Committed batch of ${count} entries.`);
          batch = writeBatch(this.db);
          count = 0;
        }
      }

      if (count > 0) {
        await batch.commit();
        console.log(`Committed final batch of ${count} entries.`);
      }
    } catch (error) {
      console.error('Error writing entries to Firestore:', error);
      throw error;
    }

    // Write metadata
    try {
      const metadata = {
        meet_info: {
          name: meetName,
          date: meetDate,
          id: meetId,
          storage_folder: storageFolder,
        },
        system_info: {
          processed_at: new Date().toISOString(),
        },
      };

      const metadataRef = doc(collection(this.db, 'meet_data_collection'), meetId);
      await setDoc(metadataRef, metadata);
      console.log('Metadata written successfully.');
    } catch (error) {
      console.error('Error writing metadata to Firestore:', error);
      throw error;
    }

    // Upload CSV file to Storage
    try {
      const fileBlob = new Blob([JSON.stringify(csvData)], { type: 'text/csv' });
      const storageRef = ref(this.storage, `${storageFolder}/${fileName}`);
      await uploadBytes(storageRef, fileBlob);
      console.log('File uploaded to Firebase Storage successfully.');
    } catch (error) {
      console.error('Error uploading file to Firebase Storage:', error);
      throw error;
    }

    return { meetId };
  }
}

export default MeetDataHandler;
