/*
 * Google sign-in (Google Identity Services, OAuth 2 token model).
 * The browser gets a short-lived (1 hour) access token with the Sheets scope
 * and calls the Google Sheets API directly with it.
 */
const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
const SHEETS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
const SCOPE = 'openid email ' + SHEETS_SCOPE;
const KEY = 'dsa-google';

export const configured = () => !!CLIENT_ID;

let gisP = null;
/** Loads the GIS script once. Call early so sign-in can open its popup straight from a click. */
export function loadGis() {
  if (!gisP) gisP = new Promise((ok, no) => {
    if (window.google?.accounts?.oauth2) return ok();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => ok();
    s.onerror = () => { gisP = null; no(new Error('Could not load Google sign-in. Check your connection.')); };
    document.head.appendChild(s);
  });
  return gisP;
}

const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };
const write = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* private mode */ } };

/** A token that is still valid for at least a minute, or null. */
export function getToken() {
  const s = read();
  return s && s.token && s.exp > Date.now() + 60_000 ? s.token : null;
}
export const getEmail = () => read()?.email || '';
/** Forget the token but keep the email as a hint for the next sign-in. */
export function expireToken() { const s = read(); if (s) write({ email: s.email }); }

/** Must be called from a click handler, or the browser may block the popup. */
export function signIn() {
  const oauth = window.google?.accounts?.oauth2;
  if (!CLIENT_ID) return Promise.reject(new Error('VITE_GOOGLE_CLIENT_ID is not set.'));
  if (!oauth) return Promise.reject(new Error('Google sign-in is still loading. Try again in a moment.'));
  return new Promise((ok, no) => {
    const tc = oauth.initTokenClient({
      client_id: CLIENT_ID,
      scope: SCOPE,
      hint: getEmail() || undefined,
      callback: async r => {
        if (r.error) return no(new Error(r.error_description || r.error));
        if (!oauth.hasGrantedAllScopes(r, SHEETS_SCOPE)) return no(new Error('Please allow access to Google Sheets so the tour can read and save your sheet.'));
        let email = '';
        try {
          const u = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: 'Bearer ' + r.access_token } });
          email = (await u.json()).email || '';
        } catch (e) { /* email is only for display */ }
        write({ token: r.access_token, exp: Date.now() + (Number(r.expires_in) || 3600) * 1000, email });
        ok(r.access_token);
      },
      error_callback: e => no(new Error(e?.type === 'popup_closed' ? 'The sign-in window was closed.' : e?.type === 'popup_failed_to_open' ? 'The sign-in popup was blocked. Allow popups for this site.' : 'Sign-in failed.')),
    });
    tc.requestAccessToken({ prompt: '' });
  });
}

export function signOut() {
  const s = read();
  if (s?.token && window.google?.accounts?.oauth2) window.google.accounts.oauth2.revoke(s.token, () => {});
  try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
}
