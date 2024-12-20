import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import athletesRouter from './routes/athletes.js';
import meetsRouter from './routes/meets.js';
import singleMeetRouter from './routes/single_meet_data.js';
import editPictureDataRouter from './routes/edit_picture_data.js';
import bibDetectionRouter from './routes/bib_detection.js';
import { photoLinkerRouter } from './routes/photo_athlete_linker.js';
import meetRoutes from './routes/single_meet_data.js';
import meetProcessingRouter from './routes/meet_processing.js';

// Load environment variables
dotenv.config();

const app = express();

// In index.js
const corsOptions = {
  origin: process.env.NODE_ENV === 'production' 
    ? ['https://your-frontend-domain.com']
    : true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
  exposedHeaders: ['Content-Disposition', 'Content-Type'],
};

app.use(cors(corsOptions));

// Add this middleware to handle preflight requests
app.options('*', cors(corsOptions));


// Body parser middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Basic route for testing
app.get('/health', (req, res) => {
  res.json({ status: 'OK' });
});

app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, PUT, POST, DELETE');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  next();
});

// Routes
app.use('/api/athletes', athletesRouter);
app.use('/api/meets', meetsRouter); // Retains original meets router
app.use('/api/meet', singleMeetRouter);
app.use('/api/metadata', editPictureDataRouter);
app.use('/api', photoLinkerRouter);
app.use('/', bibDetectionRouter);
app.use('/api', meetProcessingRouter);

// Adds /api/meets route from the second block
app.use('/api/meets', meetRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({
    error: 'Internal Server Error',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

// Start server
const PORT = process.env.PORT || 3001;

try {
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
} catch (error) {
  console.error('Failed to start server:', error);
  process.exit(1);
}

export default app;
