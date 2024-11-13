const express = require('express');
const router = express.Router();
const admin = require('firebase-admin');
const multer = require('multer');
const path = require('path');

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/')
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + path.extname(file.originalname))
  }
});

const upload = multer({ storage: storage });

const db = admin.firestore();

router.post('/upload', upload.single('photo'), async (req, res) => {
  try {
    const photoDoc = await db.collection('photos').add({
      filename: req.file.filename,
      uploadedAt: admin.firestore.FieldValue.serverTimestamp(),
      processed: false
    });
    
    res.json({ id: photoDoc.id, message: 'Photo uploaded successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const photo = await db.collection('photos').doc(req.params.id).get();
    if (!photo.exists) {
      res.status(404).json({ error: 'Photo not found' });
    } else {
      res.json(photo.data());
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;