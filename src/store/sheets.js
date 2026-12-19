/*
 * Google Sheets as the database.
 *
 * The tracker tab keeps its own columns (Pattern, Sub-topic, Problem Name, Link,
 * Difficulty, Status, Finished, Revised, Revision Count, Confidence Level, Notes),
 * so the sheet's own formulas keep working. Fields only the app uses are stored in
 * extra columns that are added to the right on first load (App ID, Key Insight, ...).
 * Streaks, customs passes and unlocks live in a hidden "App Meta" tab.
 * Columns are found by their header text, so the column order can change.
 */
import { DAY, slug, normDiff, normConf, normStatus } from '../lib/helpers.js';

export const SHEET_ID = import.meta.env.VITE_SHEET_ID || '1xlH0uBstns9_6FfLLtMk8X0mBRE-NhA4fw0xT3neepE';
const TAB = import.meta.env.VITE_SHEET_TAB || 'DSA Tracker';
const META_TAB = 'App Meta';
const BASE = 'https://sheets.googleapis.com/v4/spreadsheets/' + SHEET_ID;
export const SHEET_URL = 'https://docs.google.com/spreadsheets/d/' + SHEET_ID + '/edit';

export class SheetError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

async function call(token, path, opt = {}) {
  let r;
  try {
    r = await fetch(BASE + path, { ...opt, headers: { Authorization: 'Bearer ' + token, 'content-type': 'application/json' } });
  } catch (e) { throw new SheetError(0, 'network'); }
  if (!r.ok) {
    let m = '';
    try { m = (await r.json()).error?.message || ''; } catch (e) { /* not JSON */ }
    throw new SheetError(r.status, m || r.statusText);
  }
  return r.json();
}

const q = s => "'" + s.replace(/'/g, "''") + "'";
const colL = c => { let s = ''; c++; while (c) { const m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = (c - m - 1) / 26; } return s; };
const cell = (row, c) => q(TAB) + '!' + colL(c) + row; // row is 1-based, c is 0-based

// The sheet's own columns, matched by header text (same rules as the .xlsx importer).
const BASE_COLS = [
  ['sno', /^s\.?\s?no\b|^#$|^no\.?$/], ['pat', /pattern/], ['sub', /sub.?topic/], ['topic0', /^topic|category|section/],
  ['name', /problem|question/], ['link', /link|url/], ['diff', /diff/], ['status', /status/], ['fin', /finish/],
  ['rc', /rev.*count|^count/], ['rev', /revised/], ['conf', /confid/], ['notes', /note/],
];
// Columns the app adds. kind: date = ISO time, json = JSON text.
const APP_COLS = [
  ['id', 'App ID'], ['insight', 'Key Insight'], ['pitfall', 'Pitfall'], ['tags', 'Tags'],
  ['solvedAt', 'Solved At', 'date'], ['nextDue', 'Next Revision', 'date'], ['lastRev', 'Last Revised', 'date'],
  ['hist', 'Revision History', 'json'], ['imgs', 'Sketches', 'json'],
];

let layout = null; // { hr, col, width, hint: {id: row} }

const parseDate = s => { if (!s) return null; const n = Number(s); if (n > 1e11) return n; const t = Date.parse(s); return isNaN(t) ? null : t; };
const parseJson = (s, d) => { if (!s) return d; try { const v = JSON.parse(s); return Array.isArray(d) && !Array.isArray(v) ? d : v; } catch (e) { return d; } };

/** Reads the whole tracker. Returns problems keyed by id, meta, and ids whose rows need writing back. */
export async function load(token) {
  const info = await call(token, '?fields=sheets.properties(sheetId,title,gridProperties)');
  const tabs = info.sheets.map(s => s.properties);
  const tab = tabs.find(t => t.title === TAB);
  if (!tab) throw new SheetError(404, `The spreadsheet has no "${TAB}" tab.`);

  const lastCol = colL(Math.max(25, tab.gridProperties.columnCount - 1));
  const g = await call(token, '?ranges=' + encodeURIComponent(q(TAB) + '!A1:' + lastCol + tab.gridProperties.rowCount) +
    '&fields=' + encodeURIComponent('sheets.data.rowData.values(formattedValue,hyperlink)'));
  const rows = g.sheets?.[0]?.data?.[0]?.rowData || [];
  const at = (r, c) => rows[r]?.values?.[c];
  const txt = (r, c) => (c == null ? '' : String(at(r, c)?.formattedValue ?? '').trim());

  // Header row and columns.
  let hr = -1;
  for (let r = 0; r < Math.min(rows.length, 20) && hr < 0; r++) {
    for (let c = 0; c < (rows[r]?.values?.length || 0); c++) if (/problem|question/i.test(txt(r, c))) { hr = r; break; }
  }
  if (hr < 0) throw new SheetError(422, `Could not find a header row with a "Problem Name" column in "${TAB}".`);
  const col = {};
  const width0 = rows[hr].values.length;
  let used = -1;
  for (let c = 0; c < width0; c++) {
    const h = txt(hr, c); if (!h) continue;
    used = c;
    const app = APP_COLS.find(([, label]) => label.toLowerCase() === h.toLowerCase());
    if (app) { col[app[0]] = c; continue; }
    const hl = h.toLowerCase();
    const base = BASE_COLS.find(([k, re]) => col[k] == null && re.test(hl));
    if (base) col[base[0]] = c;
  }
  col.topic = col.pat ?? col.topic0 ?? col.sub;

  // Add missing app columns (and grid space for them) to the right of the last header.
  const setup = [], headers = [];
  if (!tabs.some(t => t.title === META_TAB)) setup.push({ addSheet: { properties: { title: META_TAB, hidden: true } } });
  APP_COLS.forEach(([k, label]) => { if (col[k] == null) { col[k] = ++used; headers.push({ range: cell(hr + 1, col[k]), values: [[label]] }); } });
  if (used >= tab.gridProperties.columnCount) {
    setup.push({ appendDimension: { sheetId: tab.sheetId, dimension: 'COLUMNS', length: used + 1 - tab.gridProperties.columnCount } });
  }
  if (setup.length) await call(token, ':batchUpdate', { method: 'POST', body: JSON.stringify({ requests: setup }) });
  if (headers.length) await call(token, '/values:batchUpdate', { method: 'POST', body: JSON.stringify({ valueInputOption: 'RAW', data: headers }) });

  // Rows -> problems.
  const problems = {}, fixups = [], hint = {}, seen = {};
  const t0 = Date.now();
  let lastTopic = '', lastSub = '';
  for (let r = hr + 1; r < rows.length; r++) {
    const name = txt(r, col.name); if (!name) continue;
    const topic = txt(r, col.topic) || lastTopic || TAB; lastTopic = topic;
    const sub = col.sub != null && col.sub !== col.topic ? (txt(r, col.sub) || lastSub) : ''; lastSub = sub;
    let id = txt(r, col.id);
    if (!id) { id = slug(name); if (seen[id]) id += '-' + (++seen[id]); fixups.push(id); }
    if (problems[id]) { id += '-r' + (r + 1); fixups.push(id); } // duplicate id in the sheet
    seen[id] = seen[id] || 1;
    const linkCell = at(r, col.link), nameCell = at(r, col.name);
    const urlish = s => (/^https?:\/\//i.test(s || '') ? s.replace(/^http:/i, 'https:') : '');
    const rawStatus = txt(r, col.status), fin = col.fin != null && /^y/i.test(txt(r, col.fin));
    const status = fin ? 'Solved' : normStatus(rawStatus);
    const confTxt = txt(r, col.conf);
    const p = {
      id, ord: r, name, topic: topic.replace(/\s+/g, ' '), sub,
      link: urlish(linkCell?.hyperlink) || urlish(txt(r, col.link)) || urlish(nameCell?.hyperlink),
      diff: normDiff(txt(r, col.diff)), status, _rawStatus: rawStatus,
      finished: fin ? 'Yes' : (txt(r, col.fin) || 'No'), revised: txt(r, col.rev) || 'No',
      revCount: parseInt(txt(r, col.rc)) || 0,
      conf: confTxt ? normConf(confTxt) : (status === 'Solved' ? 'Medium' : 'Low'),
      approach: txt(r, col.notes), insight: txt(r, col.insight), pitfall: txt(r, col.pitfall), tags: txt(r, col.tags),
      solvedAt: parseDate(txt(r, col.solvedAt)), nextDue: parseDate(txt(r, col.nextDue)), lastRev: parseDate(txt(r, col.lastRev)),
      hist: parseJson(txt(r, col.hist), []), imgs: parseJson(txt(r, col.imgs), []),
    };
    // Solved in the sheet but never scheduled: schedule the first revision now (same rule as the importer).
    if (status === 'Solved' && !p.nextDue) {
      p.solvedAt = p.solvedAt || t0;
      p.nextDue = t0 + ({ High: 7, Medium: 3, Low: 1 }[p.conf] || 3) * DAY;
      if (!fixups.includes(id)) fixups.push(id);
    }
    problems[id] = p;
    hint[id] = r + 1;
  }
  layout = { hr, col, width: used + 1, hint };

  // Meta.
  const meta = {};
  try {
    const m = await call(token, '/values/' + encodeURIComponent(q(META_TAB) + '!A1:B20'));
    (m.values || []).forEach(([k, v]) => { if (k) meta[k] = parseJson(v, v); });
  } catch (e) { if (e.status !== 400) throw e; }
  ['passes', 'best'].forEach(k => { meta[k] = Number(meta[k]) || 0; });
  if (!Array.isArray(meta.days)) meta.days = [];
  if (!meta.unlocked || typeof meta.unlocked !== 'object') meta.unlocked = {};

  return { problems, meta, fixups };
}

/** The cells the app writes for one problem, as [columnIndex, value]. */
function cellsOf(p) {
  const { col } = layout, out = [];
  const put = (k, v) => { if (col[k] != null) out.push([col[k], v]); };
  // Keep the sheet's own wording (e.g. "Stuck") unless the app changed the status.
  put('status', p._rawStatus && normStatus(p._rawStatus) === p.status ? p._rawStatus : p.status);
  put('fin', p.status === 'Solved' ? 'Yes' : 'No');
  put('rev', p.revised || (p.revCount ? 'Yes' : 'No'));
  put('rc', p.revCount || 0);
  put('conf', p.conf || 'Low');
  put('notes', p.approach || '');
  APP_COLS.forEach(([k, , kind]) => {
    let v = p[k];
    if (kind === 'date') v = v ? new Date(v).toISOString() : '';
    else if (k === 'imgs') v = JSON.stringify((v || []).filter(im => im && im.url).map(im => ({ url: im.url })));
    else if (kind === 'json') v = JSON.stringify(v || []);
    put(k, v ?? '');
  });
  return out;
}

/** Writes the given problems (updating their rows, appending new ones) and/or meta. */
export async function save(token, problems, meta) {
  if (!layout) throw new SheetError(0, 'not loaded');
  const { col, hr, hint } = layout;
  if (problems.length) {
    // Re-read the id and name columns so rows can be found even if the sheet was sorted meanwhile.
    const got = await call(token, '/values:batchGet?majorDimension=COLUMNS&ranges=' +
      encodeURIComponent(q(TAB) + '!' + colL(col.id) + ':' + colL(col.id)) + '&ranges=' +
      encodeURIComponent(q(TAB) + '!' + colL(col.name) + ':' + colL(col.name)));
    const ids = got.valueRanges[0].values?.[0] || [], names = got.valueRanges[1].values?.[0] || [];
    const rowOf = {};
    ids.forEach((v, i) => { if (i > hr && v) rowOf[v] = i + 1; });
    const data = [], add = [];
    for (const p of problems) {
      let row = rowOf[p.id];
      const h = hint[p.id];
      if (!row && h && !ids[h - 1] && (names[h - 1] || '').trim() === p.name) row = h; // id not written yet
      if (!row) { add.push(p); continue; }
      cellsOf(p).forEach(([c, v]) => data.push({ range: cell(row, c), values: [[v]] }));
    }
    if (data.length) await call(token, '/values:batchUpdate', { method: 'POST', body: JSON.stringify({ valueInputOption: 'RAW', data }) });
    if (add.length) {
      let n = names.filter((v, i) => i > hr && v).length;
      const values = add.map(p => {
        const row = new Array(layout.width).fill('');
        const set = (k, v) => { if (col[k] != null) row[col[k]] = v; };
        set('sno', ++n); set('pat', p.topic); set('topic0', p.topic);
        if (col.sub !== col.topic) set('sub', p.sub || '');
        set('name', p.name); set('link', p.link || ''); set('diff', p.diff);
        cellsOf(p).forEach(([c, v]) => { row[c] = v; });
        return row;
      });
      await call(token, '/values/' + encodeURIComponent(q(TAB) + '!A' + (hr + 1)) + ':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS',
        { method: 'POST', body: JSON.stringify({ values }) });
    }
  }
  if (meta) {
    const rows = [['days', JSON.stringify(meta.days || [])], ['passes', meta.passes || 0], ['best', meta.best || 0], ['unlocked', JSON.stringify(meta.unlocked || {})]];
    await call(token, '/values/' + encodeURIComponent(q(META_TAB) + '!A1:B' + rows.length) + '?valueInputOption=RAW',
      { method: 'PUT', body: JSON.stringify({ values: rows }) });
  }
}
