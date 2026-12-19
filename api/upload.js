import { put } from '@vercel/blob';
import { googleUser, body } from './_lib.js';

// POST /api/upload  { data: "data:image/jpeg;base64,..." } -> { url }
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  if (!(await googleUser(req, res))) return;
  try {
    const m = /^data:(image\/(jpeg|png|webp));base64,(.+)$/.exec(body(req).data || '');
    if (!m) return res.status(400).json({ error: 'expected a jpeg, png or webp data URL' });
    const buf = Buffer.from(m[3], 'base64');
    if (buf.length > 3_000_000) return res.status(413).json({ error: 'image too large' });
    const ext = m[2] === 'jpeg' ? 'jpg' : m[2];
    const blob = await put(`sketches/sketch.${ext}`, buf, { access: 'public', contentType: m[1], addRandomSuffix: true });
    res.status(200).json({ url: blob.url });
  } catch (e) {
    res.status(500).json({ error: 'upload error', detail: String(e.message || e) });
  }
}
