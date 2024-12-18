// // meetDataHandler.js
// const firebase = require('C:/Users/nlupo/Runner-Picture-Identification/frontend/firebase');
// // Use the Firebase app instance from the firebase.js file
// const db = firebase.firestore();
// const storage = firebase.storage();


// class MeetDataHandler {
//   constructor() {
//     this.BATCH_SIZE = 500;
//     this.meetName = '';
//     this.meetDate = '';
//     this.filePath = '';
//     this.fileName = '';
//     this.meetId = '';
//     this.storageFolder = '';
//     this.storagePath = '';
//     this.logger = console;
//   }

//   async processMeet() {
//     try {
//       this.getMeetDetails();
//       this.meetId = this.generateMeetId();
//       this.storageFolder = this.meetId;
//       this.storagePath = `${this.storagePath}/${this.meetId}`;

//       const data = await this.readCSV();
//       const [entries, stats] = this.processEntries(data);
//       await this.batchWriteEntries(entries);
//       await this.writeMeetMetadata(stats);
//       await this.uploadSourceFile();

//       this.logger.info(`Processing completed successfully!`);
//       this.logger.info(`Meet ID: ${this.meetId}`);
//       this.logger.info(`Storage folder: ${this.storageFolder}`);
//       return this.meetId;
//     } catch (error) {
//       this.logger.error(`Failed to process meet: ${error.message}`, error);
//       throw error;
//     }
//   }

//   getMeetDetails() {
//     this.meetName = prompt('Enter the meet name:').trim();
//     this.meetDate = prompt('Enter the meet date (YYYYMMDD):').trim();
//     this.filePath = prompt('Enter the file path:').trim();
//     this.fileName = path.basename(this.filePath);
//   }

//   generateMeetId() {
//     const baseName = this.meetName.toLowerCase().replace(/[^a-z0-9]/g, '');
//     return `${baseName}_${this.meetDate}`;
//   }

//   readCSV() {
//     return new Promise((resolve, reject) => {
//       Papa.parse(this.filePath, {
//         download: true,
//         header: true,
//         skipEmptyLines: true,
//         download: true,
//         transformHeader: (header) => header.trim(),
//         transform: (value) => this.safeConvert(value),
//         error: (error) => reject(error),
//         complete: (results) => resolve(results.data)
//       });
//     });
//   }

//   processEntries(data) {
//     const stats = new MeetStats();
//     const entries = [];
//     const seenAthletes = new Set();
//     const seenTeams = new Set();

//     for (const row of data) {
//       const entry = this.formatEntryData(row);
//       entries.push(entry);

//       if (!seenAthletes.has(entry.athlete.id)) {
//         seenAthletes.add(entry.athlete.id);
//         stats.totalAthletes++;
//       }

//       if (!seenTeams.has(entry.team.code)) {
//         seenTeams.add(entry.team.code);
//         stats.totalTeams++;
//       }

//       this.updateStats(stats, entry);
//     }

//     return [entries, stats];
//   }

//   async batchWriteEntries(entries) {
//     const batch = db.batch();
//     let count = 0;

//     for (const entry of entries) {
//       const entryId = `${entry.athlete.id}_${entry.event.divisionId}`;
//       const entryRef = db.collection('meet_data_collection')
//                          .doc(this.meetId)
//                          .collection('entries')
//                          .doc(entryId);
//       batch.set(entryRef, entry);
//       count++;

//       if (count >= this.BATCH_SIZE) {
//         await batch.commit();
//         this.logger.info(`Committed batch of ${count} entries`);
//         batch = db.batch();
//         count = 0;
//       }
//     }

//     if (count > 0) {
//       await batch.commit();
//       this.logger.info(`Committed final batch of ${count} entries`);
//     }
//   }

//   async writeMeetMetadata(stats) {
//     const metadata = {
//       meetInfo: {
//         name: this.meetName,
//         date: this.meetDate,
//         id: this.meetId,
//         storageFolder: this.storageFolder
//       },
//       stats: {
//         totalEntries: stats.totalEntries,
//         totalAthletes: stats.totalAthletes,
//         totalTeams: stats.totalTeams,
//         divisions: Array.from(stats.divisions),
//         events: Array.from(stats.events),
//         teamStats: Object.fromEntries(
//           Array.from(stats.teamStats.entries()).map(([code, stats]) => [
//             code,
//             {
//               entryCount: stats.entryCount,
//               divisions: Array.from(stats.divisions),
//               events: Array.from(stats.events)
//             }
//           ])
//         )
//       },
//       storage: {
//         folderName: this.storageFolder,
//         folderPath: this.storagePath,
//         sourceFile: this.fileName
//       },
//       systemInfo: {
//         processedAt: new Date().toISOString(),
//         updatedAt: new Date().toISOString()
//       }
//     };

//     await db.collection('meet_data_collection')
//            .doc(this.meetId)
//            .set(metadata);

//     this.logger.info(`Successfully wrote meet metadata with ID: ${this.meetId}`);
//   }

//   async uploadSourceFile() {
//     const blob = storage.ref(`${this.storageFolder}/${this.fileName}`);
//     await blob.put(fs.readFileSync(this.filePath));
//     const sourceUrl = await blob.getDownloadURL();
//     this.logger.info(`Uploaded source file to ${sourceUrl}`);
//     return sourceUrl;
//   }

//   formatEntryData(row) {
//     return {
//       meetInfo: {
//         meetId: this.meetId,
//         meetDate: this.meetDate,
//         name: this.meetName,
//         storageFolder: this.storageFolder
//       },
//       athlete: {
//         id: this.safeConvert(row.ANetAthleteId),
//         firstName: this.safeConvert(row.FirstName),
//         lastName: this.safeConvert(row.LastName),
//         grade: this.safeConvert(row.Grade),
//         gender: this.safeConvert(row.Gender),
//         birthdate: this.safeConvert(row.Birthdate),
//         registrationNumber: this.safeConvert(row['Reg Number']),
//         competitionNumber: this.safeConvert(row['Comp Number'])
//       },
//       team: {
//         id: this.safeConvert(row.ANetTeamId),
//         code: this.safeConvert(row.TeamCode),
//         name: this.safeConvert(row.TeamName),
//         city: this.safeConvert(row['Team City']),
//         state: this.safeConvert(row['Team State'])
//       },
//       event: {
//         divisionId: this.safeConvert(row.DivID),
//         divisionNumber: this.safeConvert(row.DivNum),
//         division: this.safeConvert(row.Division),
//         distance: this.safeConvert(row.Distance),
//         meters: this.safeConvert(row.Meters)
//       },
//       performance: {
//         seedTime: this.processTime(row.Seed),
//         seedDisplay: this.safeConvert(row.Seed),
//         status: this.safeConvert(row.AcceptanceStatus)
//       },
//       registration: {
//         dateAdded: this.safeConvert(row['Date Added']),
//         dateUpdated: this.safeConvert(row['Date Registration Updated']),
//         registeredBy: {
//           name: this.safeConvert(row['Registered by Name']),
//           email: this.safeConvert(row['Registered by Email'])
//         }
//       },
//       systemInfo: {
//         createdAt: new Date().toISOString(),
//         updatedAt: new Date().toISOString(),
//         sourceFile: this.fileName,
//         storagePath: `${this.storageFolder}/${this.fileName}`
//       }
//     };
//   }

//   updateStats(stats, entry) {
//     const teamCode = entry.team.code;
//     const teamStats = stats.teamStats.get(teamCode) || {
//       entryCount: 0,
//       divisions: new Set(),
//       events: new Set()
//     };
//     teamStats.entryCount++;
//     teamStats.divisions.add(entry.event.division);
//     teamStats.events.add(entry.event.distance);
//     stats.teamStats.set(teamCode, teamStats);

//     stats.totalEntries++;
//     stats.divisions.add(entry.event.division);
//     stats.events.add(entry.event.distance);
//   }

//   safeConvert(value) {
//     if (value === null || value === undefined || value === '') {
//       return null;
//     }
//     if (typeof value === 'number' && isNaN(value)) {
//       return null;
//     }
//     return value;
//   }

//   processTime(timeStr) {
//     if (!timeStr || timeStr === '') {
//       return null;
//     }
//     if (timeStr.includes(':')) {
//       const [minutes, seconds] = timeStr.split(':');
//       return parseFloat(minutes) * 60 + parseFloat(seconds);
//     }
//     return parseFloat(timeStr);
//   }
// }

// class MeetStats {
//   constructor() {
//     this.totalEntries = 0;
//     this.totalAthletes = 0;
//     this.totalTeams = 0;
//     this.divisions = new Set();
//     this.events = new Set();
//     this.teamStats = new Map();
//   }
// }

// async function main() {
//   const handler = new MeetDataHandler();
//   const meetId = await handler.processMeet();
// }

// main();