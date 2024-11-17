import express from 'express';
import { db, storage } from '../config/firebase.js';

const router = express.Router();

const sanitizeTeamName = (teamName) => {
  const sanitized = teamName ? teamName.toLowerCase().replace(/[^a-z0-9-_]/g, '_') : '';
  console.log('Original team name:', teamName, 'Sanitized:', sanitized);
  return sanitized;
};

const generateSignedUrl = async (storagePath) => {
    try {
      const bucket = storage.bucket();
      const [url] = await bucket.file(storagePath).getSignedUrl({
        version: 'v4',
        action: 'read',
        expires: Date.now() + 3600 * 1000, // 1 hour
      });
      return url;
    } catch (error) {
      console.error(`Error generating signed URL for ${storagePath}:`, error);
      return null;
    }
  };

const generateAthleteDocId = (firstName, lastName, teamName) => {
  firstName = firstName.toLowerCase().trim();
  lastName = lastName.toLowerCase().trim();
  teamName = teamName.toLowerCase().trim();
  return `${firstName}_${lastName}_${teamName}`.replace(/[^a-z0-9_]/g, '_');
};

const searchAthletes = async (req, res) => {
  try {
    console.log('Search request received:', req.body);
    const { first_name, last_name, team_name } = req.body;

    if (!first_name && !last_name && !team_name) {
      return res.status(400).json({ error: 'At least one search parameter is required' });
    }

    let results = [];

    if (team_name) {
      console.log('Searching by team name:', team_name);
      const sanitizedTeam = sanitizeTeamName(team_name);
      
      if (first_name && last_name) {
        // Direct document lookup if we have full name
        console.log('Attempting direct document lookup');
        const docId = generateAthleteDocId(first_name, last_name, team_name);
        console.log('Generated doc ID:', docId);
        
        const athleteDoc = await db.collection('teams')
          .doc(sanitizedTeam)
          .collection('athletes')
          .doc(docId)
          .get();

        if (athleteDoc.exists) {
          console.log('Found direct match');
          const athleteData = athleteDoc.data();
          await processAthleteData(athleteData);
          results.push(athleteData);
        }
      } else {
        // Search within team
        console.log('Searching within team');
        const teamRef = db.collection('teams').doc(sanitizedTeam);
        const athletesRef = teamRef.collection('athletes');

        let query = athletesRef;
        if (last_name) {
          query = query.where('personal_info.last_name', '>=', last_name.toLowerCase())
                      .where('personal_info.last_name', '<=', last_name.toLowerCase() + '\uf8ff');
        }

        const athletes = await query.get();
        console.log(`Found ${athletes.size} potential matches in team`);

        for (const doc of athletes.docs) {
          const athleteData = doc.data();
          if (first_name && !athleteData.personal_info?.first_name?.toLowerCase().includes(first_name.toLowerCase())) {
            continue;
          }
          await processAthleteData(athleteData);
          results.push(athleteData);
        }
      }
    } else {
      // Search all teams
      console.log('Searching all teams');
      const teamsSnapshot = await db.collection('teams').get();
      console.log(`Found ${teamsSnapshot.size} teams`);

      for (const teamDoc of teamsSnapshot.docs) {
        console.log(`Searching team: ${teamDoc.id}`);
        const athletesRef = teamDoc.ref.collection('athletes');
        
        let query = athletesRef;
        if (last_name) {
          query = query.where('personal_info.last_name', '>=', last_name.toLowerCase())
                      .where('personal_info.last_name', '<=', last_name.toLowerCase() + '\uf8ff');
        }

        const athletes = await query.get();
        console.log(`Found ${athletes.size} potential matches in team ${teamDoc.id}`);

        for (const doc of athletes.docs) {
          const athleteData = doc.data();
          if (first_name && !athleteData.personal_info?.first_name?.toLowerCase().includes(first_name.toLowerCase())) {
            continue;
          }
          await processAthleteData(athleteData);
          results.push(athleteData);
        }
      }
    }

    console.log(`Returning ${results.length} results`);
    res.json(results);
  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({ 
      error: 'Internal server error', 
      details: process.env.NODE_ENV === 'development' ? error.message : undefined 
    });
  }
};

const processAthleteData = async (athleteData) => {
    try {
      if (athleteData.competition_history?.entries) {
        console.log('Processing competition history entries');
        
        for (const entry of athleteData.competition_history.entries) {
          if (entry.photos && entry.photos.length > 0) {
            console.log(`Processing ${entry.photos.length} photos for meet ${entry.meetID}`);
            
            for (const photo of entry.photos) {
              if (photo.storage_path) {
                console.log('Generating signed URL for:', photo.storage_path);
                try {
                  photo.url = await generateSignedUrl(photo.storage_path);
                  console.log('URL generated successfully');
                } catch (error) {
                  console.error('Error generating URL:', error);
                  photo.url = null;
                }
              }
            }
          }
        }
      }
      return athleteData;
    } catch (error) {
      console.error('Error processing athlete data:', error);
      return athleteData;
    }
  };
  
  

// Test endpoint to verify database connection
router.get('/test-connection', async (req, res) => {
  try {
    const teamsRef = db.collection('teams');
    const snapshot = await teamsRef.limit(1).get();
    const teams = [];
    snapshot.forEach(doc => {
      teams.push({ id: doc.id, ...doc.data() });
    });
    res.json({ 
      message: 'Connection successful', 
      teamCount: teams.length,
      sampleTeam: teams[0]?.id 
    });
  } catch (error) {
    console.error('Connection test error:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/search', searchAthletes);

export default router;