import express from 'express';
import { requireAdmin } from '../middleware/auth.js';
import multer from 'multer';
import { parse } from 'csv-parse';
import fs from 'fs';
import path from 'path';
import os from 'os';
import admin from 'firebase-admin';
import dotenv from 'dotenv';
import { serviceAccountPath } from '../config/firebase.js';
import { normalizeBib } from '../lib/bib.js';

dotenv.config();

const router = express.Router();

// Configure multer for file upload handling
const upload = multer({ 
  dest: os.tmpdir(),
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

// Required fields in the CSV
const REQUIRED_FIELDS = ['FirstName', 'LastName'];

class MeetStats {
  constructor() {
    this.totalEntries = 0;
    this.totalAthletes = 0;
    this.totalTeams = 0;
    this.divisions = new Set();
    this.events = new Set();
    this.teamStats = new Map();
  }
}

class MeetDataHandler {
  constructor(meetName, meetDate, filePath) {
    this.BATCH_SIZE = 500;
    this.meetName = meetName;
    this.meetDate = meetDate;
    this.filePath = filePath;
    this.fileName = path.basename(filePath);
    this.meetId = this._generateMeetId();
    this.storageFolder = this.meetId;
    this.storagePath = `${process.env.FIREBASE_STORAGE_BUCKET}/${this.meetId}`;
    
    // Initialize Firebase if not already initialized
    if (!admin.apps.length) {
      // Normally already initialized by config/firebase.js
      admin.initializeApp({
        credential: fs.existsSync(serviceAccountPath)
          ? admin.credential.cert(serviceAccountPath)
          : admin.credential.applicationDefault(),
        storageBucket: process.env.FIREBASE_STORAGE_BUCKET
      });
    }
    
    this.db = admin.firestore();
    this.bucket = admin.storage().bucket();
  }

  _generateMeetId() {
    // '/' would split the Firestore document path, so it can't be in an ID
    return `${this.meetName.toLowerCase().replace(/\s+/g, '_').replace(/\//g, '-')}_${this.meetDate}`;
  }

  _safeConvert(value) {
    if (value === null || value === undefined || Number.isNaN(value)) {
      return null;
    }

    // For numbers
    if (typeof value === 'number') {
      // Remove decimal .0 from any float
      return String(parseFloat(value)).replace(/\.0+$/, '');
    }

    if (Array.isArray(value)) {
      return value.filter(v => v != null).map(v => this._safeConvert(v));
    }

    // If it's a string containing a number with .0
    if (typeof value === 'string' && /^\d+\.0+$/.test(value)) {
      return value.replace(/\.0+$/, '');
    }

    return String(value);
  }

  _validateRequiredFields(row) {
    const missingFields = [];
    
    // Check required name fields
    for (const field of REQUIRED_FIELDS) {
      if (!row[field] || row[field].toString().trim() === '') {
        missingFields.push(field);
      }
    }
    
    // Check for either Comp Number or Competition Number
    const hasCompNumber = row['Comp Number'] && row['Comp Number'].toString().trim() !== '';
    const hasCompetitionNumber = row['Competition Number'] && row['Competition Number'].toString().trim() !== '';
    
    if (!hasCompNumber && !hasCompetitionNumber) {
      missingFields.push('Competition/Comp Number');
    }
    
    return missingFields;
  }

  _formatEntryData(row) {
    // Validate required fields first
    const missingFields = this._validateRequiredFields(row);
    if (missingFields.length > 0) {
      throw new Error(`Missing required fields: ${missingFields.join(', ')}`);
    }

    // Get competition number from either field name
    const competitionNumber = row['Comp Number'] || row['Competition Number'];

    return {
      meet_info: {
        meet_id: this._safeConvert(this.meetId),
        meet_date: this._safeConvert(this.meetDate),
        name: this._safeConvert(this.meetName),
        storage_folder: this._safeConvert(this.storageFolder)
      },
      athlete: {
        first_name: this._safeConvert(row.FirstName),
        last_name: this._safeConvert(row.LastName),
        grade: this._safeConvert(row.Grade),
        gender: this._safeConvert(row.Gender),
        birthdate: this._safeConvert(row.Birthdate),
        competition_number: normalizeBib(competitionNumber),
        registration_number: this._safeConvert(row['Reg Number'])
      },
      team: {
        id: this._safeConvert(row.ANetTeamId),
        code: this._safeConvert(row.TeamCode),
        name: this._safeConvert(row.TeamName),
        city: this._safeConvert(row['Team City']),
        state: this._safeConvert(row['Team State'])
      },
      event: {
        division_id: this._safeConvert(row.DivID),
        division_number: this._safeConvert(row.DivNum),
        division: this._safeConvert(row.Division),
        distance: this._safeConvert(row.Distance),
        meters: this._safeConvert(row.Meters)
      },
      system_info: {
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        source_file: this._safeConvert(this.fileName),
        storage_path: this._safeConvert(`${this.storageFolder}/${this.fileName}`)
      }
    };
  }

  _updateStats(stats, entry) {
    // Update team stats if team information exists
    if (entry.team.code) {
      if (!stats.teamStats.has(entry.team.code)) {
        stats.teamStats.set(entry.team.code, {
          entry_count: 0,
          divisions: new Set(),
          events: new Set()
        });
      }
      
      const teamStats = stats.teamStats.get(entry.team.code);
      teamStats.entry_count += 1;
      
      if (entry.event.division) {
        teamStats.divisions.add(entry.event.division);
        stats.divisions.add(entry.event.division);
      }
      
      if (entry.event.distance) {
        teamStats.events.add(entry.event.distance);
        stats.events.add(entry.event.distance);
      }
    }
    
    stats.totalEntries += 1;
  }

  async _processEntries(rows) {
    const stats = new MeetStats();
    const entries = [];
    const seenAthletes = new Set();
    
    for (const row of rows) {
      const entry = this._formatEntryData(row);
      entries.push(entry);
      
      // Track unique athletes by competition number
      if (!seenAthletes.has(entry.athlete.competition_number)) {
        seenAthletes.add(entry.athlete.competition_number);
        stats.totalAthletes += 1;
      }
      
      this._updateStats(stats, entry);
    }
    
    return { entries, stats };
  }

  async _batchWriteEntries(entries) {
    let batch = this.db.batch();
    let count = 0;
    
    for (const entry of entries) {
      // Deterministic ID (bib + event) so re-uploading the same CSV overwrites
      // entries instead of creating duplicates
      const slug = v => String(v ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const eventKey = [entry.event.division, entry.event.distance || entry.event.meters]
        .map(slug).filter(Boolean).join('_') || 'entry';
      const entryId = `${entry.athlete.competition_number}_${eventKey}`;
      const entryRef = this.db
        .collection('meet_data_collection')
        .doc(this.meetId)
        .collection('entries')
        .doc(entryId);
      
      batch.set(entryRef, entry);
      count += 1;
      
      if (count >= this.BATCH_SIZE) {
        await batch.commit();
        console.log(`Committed batch of ${count} entries`);
        batch = this.db.batch();
        count = 0;
      }
    }
    
    if (count > 0) {
      await batch.commit();
      console.log(`Committed final batch of ${count} entries`);
    }
  }

  async _writeMeetMetadata(stats) {
    const metadata = {
      meet_info: {
        name: this._safeConvert(this.meetName),
        date: this._safeConvert(this.meetDate),
        id: this._safeConvert(this.meetId),
        storage_folder: this._safeConvert(this.storageFolder)
      },
      stats: {
        total_entries: this._safeConvert(stats.totalEntries),
        total_athletes: this._safeConvert(stats.totalAthletes),
        total_teams: this._safeConvert(stats.totalTeams),
        divisions: Array.from(stats.divisions).map(div => this._safeConvert(div)),
        events: Array.from(stats.events).map(event => this._safeConvert(event)),
        team_stats: Object.fromEntries(
          Array.from(stats.teamStats.entries()).map(([teamCode, teamStats]) => [
            this._safeConvert(teamCode),
            {
              entry_count: this._safeConvert(teamStats.entry_count),
              divisions: Array.from(teamStats.divisions).map(div => this._safeConvert(div)),
              events: Array.from(teamStats.events).map(event => this._safeConvert(event))
            }
          ])
        )
      },
      storage: {
        folder_name: this._safeConvert(this.storageFolder),
        folder_path: this._safeConvert(this.storagePath),
        source_file: this._safeConvert(this.fileName)
      },
      system_info: {
        processed_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }
    };
    
    await this.db
      .collection('meet_data_collection')
      .doc(this.meetId)
      .set(metadata);
  }

  async uploadSourceFile() {
    const file = this.bucket.file(`${this.storageFolder}/${this.fileName}`);
    await file.save(fs.readFileSync(this.filePath), {
      contentType: 'text/csv',
      metadata: {
        meetId: this.meetId,
        meetName: this.meetName,
        meetDate: this.meetDate
      }
    });
    
    const [url] = await file.getSignedUrl({
      action: 'read',
      expires: '03-01-2500'
    });
    
    return url;
  }

  async processMeet() {
    console.log(`Processing meet: ${this.meetName}`);
    
    // Read and parse CSV file
    const rows = await new Promise((resolve, reject) => {
      const results = [];
      fs.createReadStream(this.filePath)
        .pipe(parse({ 
          columns: true, 
          skip_empty_lines: true,
          trim: true
        }))
        .on('data', (data) => results.push(data))
        .on('end', () => resolve(results))
        .on('error', reject);
    });
    
    console.log(`Loaded ${rows.length} entries from CSV`);
    
    const { entries, stats } = await this._processEntries(rows);
    console.log(`Processed ${stats.totalEntries} entries for ${stats.totalAthletes} athletes`);
    
    await this._batchWriteEntries(entries);
    await this._writeMeetMetadata(stats);
    await this.uploadSourceFile();
    
    return {
      meet_id: this._safeConvert(this.meetId),
      total_entries: this._safeConvert(stats.totalEntries),
      total_athletes: this._safeConvert(stats.totalAthletes)
    };
  }
}

// Route handler
router.post('/process-meet', requireAdmin, upload.single('file'), async (req, res) => {
  console.log('Received request');
  
  try {
    if (!req.file) {
      console.log('No file in request');
      return res.status(400).json({ error: 'No file provided' });
    }
    
    const { meetName, meetDate } = req.body;
    
    if (!meetName || !meetDate) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    console.log(`Processing meet: ${meetName} on ${meetDate}`);
    
    const handler = new MeetDataHandler(meetName, meetDate, req.file.path);
    const result = await handler.processMeet();
    
    // Clean up temporary file
    fs.unlinkSync(req.file.path);
    
    console.log(`Successfully processed meet: ${JSON.stringify(result)}`);
    res.json(result);
    
  } catch (error) {
    console.error(`Error processing meet: ${error.message}`);
    res.status(500).json({ error: error.message });
  }
});

export default router;