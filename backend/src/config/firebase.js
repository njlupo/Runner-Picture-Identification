import admin from 'firebase-admin';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync } from 'fs';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Resolve everything relative to backend/, not the directory node was started from
export const BACKEND_DIR = join(__dirname, '..', '..');
dotenv.config({ path: join(BACKEND_DIR, '.env') });

export const serviceAccountPath = process.env.GOOGLE_APPLICATION_CREDENTIALS
  || join(BACKEND_DIR, 'bib-identification-firebase-adminsdk-uphui-70219c093a.json');

// Local dev: use the key file. Cloud Run: no key file in the image, so fall back to
// the service's runtime service account (Application Default Credentials).
const useKeyFile = existsSync(serviceAccountPath);

try {
  if (!admin.apps.length) {
    admin.initializeApp({
      credential: useKeyFile
        ? admin.credential.cert(serviceAccountPath)
        : admin.credential.applicationDefault(),
      storageBucket: process.env.FIREBASE_STORAGE_BUCKET
    });
    console.log(`Firebase initialized (${useKeyFile ? 'key file' : 'application default credentials'})`);
  }
} catch (error) {
  console.error('Firebase initialization error:', error);
  throw error;
}

export const db = admin.firestore();
export const storage = admin.storage();