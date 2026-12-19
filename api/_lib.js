// Every request must carry a Google access token from the app's sign-in.
// The token is checked with Google; it must have been issued to this app's
// OAuth client (GOOGLE_CLIENT_ID) and, if ALLOWED_EMAILS is set, to one of those accounts.
export async function googleUser(req, res) {
  const clientId = process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID;
  if (!clientId) { res.status(500).json({ error: 'GOOGLE_CLIENT_ID is not set on the server' }); return null; }
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
  if (!m) { res.status(401).json({ error: 'sign in required' }); return null; }
  let info = null;
  try {
    const r = await fetch('https://oauth2.googleapis.com/tokeninfo?access_token=' + encodeURIComponent(m[1]));
    if (r.ok) info = await r.json();
  } catch (e) { /* treated as unauthorized */ }
  if (!info || (info.aud !== clientId && info.azp !== clientId)) { res.status(401).json({ error: 'invalid or expired Google token' }); return null; }
  const allow = (process.env.ALLOWED_EMAILS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  if (allow.length && !allow.includes(String(info.email || '').toLowerCase())) { res.status(403).json({ error: 'this Google account is not allowed' }); return null; }
  return info;
}

export function body(req) {
  if (!req.body) return {};
  return typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
}
