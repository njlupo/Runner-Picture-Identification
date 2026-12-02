// Single source of truth for the backend URL.
// Local dev: set in .env.development (http://localhost:8080).
// Production: set in .env.production.
export const API_URL = (import.meta.env.VITE_API_URL ||
  'https://athlete-photo-backend-208677157472.us-central1.run.app').replace(/\/$/, '');
