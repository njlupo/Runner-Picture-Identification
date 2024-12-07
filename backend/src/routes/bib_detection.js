// routes/bib_detection.js
import express from 'express';
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

router.post('/api/meet/:id/detect-bibs', async (req, res) => {
  try {
    const { photoPaths } = req.body;
    const meetId = req.params.id;

    console.log('Starting bib detection for meet:', meetId);
    console.log('Photo paths:', photoPaths);

    if (!photoPaths || !Array.isArray(photoPaths)) {
      return res.status(400).json({ error: 'Invalid photo paths provided' });
    }

    // Spawn Python process
    const pythonProcess = spawn('python', [
      path.join(__dirname, '..', '..', 'bib_detection', 'image_router.py'),  // Adjusted path
      '--meet-id', meetId,
      '--photos', JSON.stringify(photoPaths)
    ]);

    let dataString = '';
    let errorString = '';

    // Collect data from Python script
    pythonProcess.stdout.on('data', (data) => {
      console.log('Python stdout:', data.toString());
      dataString += data.toString();
    });

    pythonProcess.stderr.on('data', (data) => {
      console.log('Python stderr:', data.toString());
      errorString += data.toString();
    });

    // Handle process completion
    pythonProcess.on('close', (code) => {
      console.log('Python process exited with code:', code);
      console.log('Final stdout:', dataString);
      console.log('Final stderr:', errorString);

      if (code !== 0) {
        console.error('Python process error:', errorString);
        return res.status(500).json({ 
          error: 'Error during bib detection',
          details: errorString
        });
      }

      try {
        // Try to parse the output as JSON
        const result = JSON.parse(dataString);
        res.json(result);
      } catch (e) {
        console.error('Error parsing Python output:', e);
        console.error('Raw output:', dataString);
        res.status(500).json({ 
          error: 'Error parsing detection results',
          details: dataString
        });
      }
    });

    // Handle process errors
    pythonProcess.on('error', (error) => {
      console.error('Failed to start Python process:', error);
      res.status(500).json({ 
        error: 'Failed to start bib detection process',
        details: error.message
      });
    });

  } catch (error) {
    console.error('Route error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;