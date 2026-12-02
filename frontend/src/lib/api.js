import { auth } from '../../firebase';
import { API_URL } from './config';

// Drop-in replacement for fetch() that attaches the signed-in user's Firebase
// ID token when calling OUR backend. Other URLs (e.g. signed Storage links)
// are passed through untouched — adding an Authorization header breaks them.
export async function apiFetch(url, options = {}) {
  const target = typeof url === 'string' ? url : url.url;
  if (!target.startsWith(API_URL) || !auth.currentUser) {
    return fetch(url, options);
  }
  const token = await auth.currentUser.getIdToken();
  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  return fetch(url, { ...options, headers });
}
