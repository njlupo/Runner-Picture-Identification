import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import athletesRouter from './routes/athletes.js';
import meetsRouter from './routes/meets.js';
import singleMeetRouter from './routes/single_meet_data.js';
import editPictureDataRouter from './routes/edit_picture_data.js';
import bibDetectionRouter from './routes/bib_detection.js';
import { photoLinkerRouter } from './routes/photo_athlete_linker.js';

// Load environment variables
dotenv.config();

const app = express();

// Configure CORS
app.use(cors({
  origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  credentials: true
}));

app.use(express.json());

// Basic route for testing
app.get('/health', (req, res) => {
  res.json({ status: 'OK' });
});

// Routes
app.use('/api/athletes', athletesRouter);
app.use('/api/meets', meetsRouter);
app.use('/api/meet', singleMeetRouter);
app.use('/api/metadata', editPictureDataRouter);
app.use('/api', photoLinkerRouter);
app.use('/', bibDetectionRouter);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({
    error: 'Internal Server Error',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

const PORT = process.env.PORT || 3001;

try {
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
} catch (error) {
  console.error('Failed to start server:', error);
  process.exit(1);
}