import admin from 'firebase-admin';
import { db } from '../config/firebase.js';

// Admin status is read from Firestore users/{uid}.isAdmin (same source the
// frontend's PrivateRoute uses). Cached briefly to avoid a read per request.
const ADMIN_CACHE_MS = 60 * 1000;
const adminCache = new Map(); // uid -> { isAdmin, expires }

async function isAdminUser(uid) {
  const cached = adminCache.get(uid);
  if (cached && cached.expires > Date.now()) return cached.isAdmin;

  const snap = await db.collection('users').doc(uid).get();
  const isAdmin = snap.exists && snap.data()?.isAdmin === true;
  adminCache.set(uid, { isAdmin, expires: Date.now() + ADMIN_CACHE_MS });
  return isAdmin;
}

// Verifies the Firebase ID token in `Authorization: Bearer <token>`.
export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'Not signed in' });
  }
  try {
    req.user = await admin.auth().verifyIdToken(token);
    next();
  } catch (error) {
    console.warn('Rejected ID token:', error.code || error.message);
    res.status(401).json({ error: 'Invalid or expired sign-in' });
  }
}

// Signed-in AND isAdmin. Use on every route that creates, edits or deletes data.
export function requireAdmin(req, res, next) {
  requireAuth(req, res, async () => {
    try {
      if (await isAdminUser(req.user.uid)) return next();
      res.status(403).json({ error: 'Admin access required' });
    } catch (error) {
      console.error('Admin check failed:', error);
      res.status(500).json({ error: 'Could not verify admin access' });
    }
  });
}
