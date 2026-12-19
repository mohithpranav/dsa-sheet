# DSA World Tour

Your gamified DSA tracker: a 3D globe tour, city landmarks, a journal, customs checks, a passport, and a dashboard with a tracker table.

Your data lives in a **Google Sheet**. You sign in with Google, and the app reads and writes the sheet directly, so edits made in the app show up in the sheet, and edits made in the sheet show up in the app.

## How it fits together

- **Vite + React app** in `src/`:
  - `src/App.jsx` wires everything together. `src/components/` holds the UI: HUD, side panel, itinerary, dashboard, journal and modals.
  - `src/store/auth.js` handles Google sign-in. `src/store/sheets.js` reads and writes the sheet. `src/store/tracker.js` holds the app state and autosave.
  - `src/three/` holds the Three.js globe and city scenes and the landmark models.
  - `src/lib/` holds the cities, ranks, helpers and `.xlsx` import.
- **The sheet** is the `DSA Tracker` tab:
  - Its own columns are read and updated as before, so the sheet's `Dashboard` formulas keep working: Pattern, Sub-topic, Problem Name, Link, Difficulty, Status, Finished, Revised, Revision Count, Confidence Level and Notes. Notes is the journal's "Approach ladder".
  - On first sign-in the app adds columns to the right: **App ID, Key Insight, Pitfall, Tags, Solved At, Next Revision, Last Revised, Revision History, Sketches**. Don't delete **App ID**: it is how each row is matched. Editing the other columns is fine.
  - Streak, customs passes and unlocks are stored in a hidden **App Meta** tab.
  - Columns are found by header name, so you can reorder them or sort the rows.
- **`api/upload.js`** stores sketches you paste into a journal in **Vercel Blob**. Only the image URLs go into the sheet. It accepts only Google tokens issued to your app.
- A copy of everything is kept in the browser. The tour opens instantly and edits made while offline are sent when you reconnect.
- `legacy/index.html` is the original single-file version, kept for reference. `api/_seed.js` is the old Redis seed and is no longer used.

## Google sign-in (one-time setup)

1. Go to [Google Cloud Console](https://console.cloud.google.com/), create a project (or pick one), and open **APIs & Services**.
2. **Library** → search **Google Sheets API** → **Enable**.
3. **OAuth consent screen**:
   - Choose **External** and fill in the app name and your email.
   - Under **Scopes**, add `.../auth/spreadsheets`.
   - Under **Test users**, add every Google account that will use the tour.
   - While the app is in "Testing", only those accounts can sign in. That is what you want for a personal tracker.
4. **Credentials** → **Create credentials** → **OAuth client ID** → **Web application**.
   - Under **Authorized JavaScript origins**, add `http://localhost:5173`, `http://localhost:3000` and your Vercel URL, for example `https://dsa-world-tour.vercel.app`.
   - No redirect URIs are needed.
5. Copy the **Client ID** and set the environment variables:
   - **Locally:** copy `.env.example` to `.env.local` and set `VITE_GOOGLE_CLIENT_ID`.
   - **On Vercel** (Settings → Environment Variables):
     - `VITE_GOOGLE_CLIENT_ID`: your client ID. It is used by the app and by `api/upload.js` to check tokens.
     - `ALLOWED_EMAILS` (recommended): comma-separated Google accounts allowed to upload sketches.
     - `VITE_SHEET_ID` / `VITE_SHEET_TAB` (optional): use a different sheet or tab. The defaults are the current tracker sheet and `DSA Tracker`.
6. The Google account you sign in with needs **edit** access to the sheet. A view-only account can open the tour, but its changes are only kept on that device.

## Deploy

1. Push this folder to a GitHub repo and import it in Vercel. Vercel detects **Vite** (build `npm run build`, output `dist`).
2. Add the environment variables above.
3. For sketches: open the **Storage** tab → Create → **Blob** → connect it to the project. This adds `BLOB_READ_WRITE_TOKEN`.
4. Redeploy so the variables apply. Then open the site and sign in with Google.

The old Upstash Redis store and `TRACKER_KEY` are no longer used. You can disconnect and delete them.

## Run locally

```bash
npm install
cp .env.example .env.local   # then set VITE_GOOGLE_CLIENT_ID
npm run dev                  # http://localhost:5173: app + Google Sheet (sketch upload unavailable)
# or, to also run api/upload.js:
npm i -g vercel && vercel link && vercel env pull && vercel dev   # http://localhost:3000
```

## Notes

- **Session length:** Google sign-in lasts about an hour. When it runs out, the app asks you to sign in again, and anything unsaved is kept and sent afterwards.
- **Token storage:** the sign-in token is kept in the browser's local storage so a reload doesn't ask again. **Sign out** (Dashboard) revokes it and clears the local copy.
- **Backup:** Dashboard → Download backup saves a JSON copy. The sheet itself also has version history (File → Version history).
- **Multiple devices:** switching back to a tab reloads the sheet, so a phone and a laptop stay in step.
- **Import sheet** still accepts `.xlsx`/`.csv`. New problems are added as new rows in the Google Sheet.
