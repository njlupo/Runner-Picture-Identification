const express = require('express');
const router = express.Router();
const admin = require('firebase-admin');
const db = admin.firestore();

router.post('/search', async (req, res) => {
  try {
    const { firstName, lastName, team } = req.body;
    let query = db.collection('athletes');

    if (firstName) {
      query = query.where('personal_info.first_name', '>=', firstName).where('personal_info.first_name', '<=', firstName + '\uf8ff');
    }

    if (lastName) {
      query = query.where('personal_info.last_name', '>=', lastName).where('personal_info.last_name', '<=', lastName + '\uf8ff');
    }

    if (team) {
      query = query.where('team_info.team_name', '==', team);
    }

    const snapshot = await query.get();
    const athletes = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    res.json(athletes);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;