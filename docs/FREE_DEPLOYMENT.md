# Arrivo — Completely Free Deployment (₹0, no credit card)

Every part of Arrivo uses only free tiers / open-source. No API keys, no paid
maps, no credit card required at any step below.

| Part | Free service | Cost | Card needed? |
|---|---|---|---|
| Website (React + Vite) | Vercel **or** Netlify free tier | ₹0 | No |
| Backend (Node + Express + Socket.IO) | Render free web service | ₹0 | No |
| Database (optional) | MongoDB Atlas **M0** free cluster | ₹0 | No |
| Live map | Leaflet + OpenStreetMap tiles | ₹0 | No (no API key) |
| Android app testing | Expo Go (Play Store) | ₹0 | No |
| Android APK build | EAS Build free tier (free Expo account) | ₹0 | No |
| Android install without APK | PWA — "Add to Home screen" from the website | ₹0 | No |

> Honest limitation: Render's free backend **sleeps after ~15 minutes** of no
> traffic. The first request after sleep takes ~30–60 seconds to wake up
> ("cold start"). After that it responds normally. This is fine for a college
> demo; just open the site a minute before presenting.

---

## Step 1 — Backend on Render (free)

1. Push this project to a free GitHub account (or use Render's manual deploy).
2. Go to <https://render.com> → sign up with GitHub (free, no card).
3. **New → Blueprint** and pick the repo — the included `render.yaml` sets
   everything up (root `server/`, `npm install`, `npm start`, free plan).
   Or create a **Web Service** manually:
   - Root directory: `server`
   - Build command: `npm install`
   - Start command: `npm start`
   - Instance type: **Free**
4. Environment variables (Render dashboard → Environment):
   - `JWT_SECRET` = any long random text (keep it secret)
   - `CLIENT_ORIGIN` = your frontend URL from Step 2 (e.g. `https://arrivo.vercel.app`)
     — you can set `*` first and tighten it after Step 2.
   - `SIMULATOR` = `true` (demo bus movement) — set `false` for real GPS only.
   - `MONGODB_URI` = optional, see Step 3. Leave unset for the seeded demo data.
5. Deploy. Your API will be at `https://<your-service>.onrender.com`.
   Check: open `https://<your-service>.onrender.com/api/health`.

## Step 2 — Website on Vercel or Netlify (free)

**Vercel:** <https://vercel.com> → sign up with GitHub (free Hobby plan, no card)
→ **Add New Project** → import the repo →
- Root directory: `client`
- Framework preset: Vite (auto-detected; `client/vercel.json` is included)
- Environment variable: `VITE_API_URL` = `https://<your-service>.onrender.com`
- Deploy.

**Netlify (alternative):** <https://netlify.com> → free account (no card) →
**Add new site → Import from Git** → base directory `client`, build
`npm run build`, publish `dist` (also in `client/netlify.toml`) → set the same
`VITE_API_URL` env var → deploy.

Then go back to Render and set `CLIENT_ORIGIN` to the exact frontend URL.

## Step 3 — Database (optional, free)

The demo runs with seeded in-memory data (resets on restart) — **no database
needed for the demo**. For persistent data:

1. <https://www.mongodb.com/atlas> → free account (no card) → create an
   **M0 Free** cluster (512 MB, free forever).
2. Database Access → add a user; Network Access → allow `0.0.0.0/0`
   (needed because Render free has no static IP).
3. Copy the connection string into Render env var `MONGODB_URI`.
   Mongoose models are in `server/models/`; note the current CRUD still uses
   the in-memory store — wiring CRUD to Mongo is listed as future scope.

## Step 4 — Android app (free, two ways)

**Way A — PWA (zero cost, zero build):** Open the deployed website in Chrome
on Android → menu (⋮) → **Add to Home screen / Install app**. Arrivo installs
like a native app (icon, full-screen, offline shell). Live data still needs
internet, as with any tracking app.

**Way B — Expo app + APK:**
1. Install **Expo Go** from Play Store (free).
2. On your laptop: `cd mobile && npm install && npx expo start`, scan the QR.
   Set `API_BASE` in `mobile/src/api.js` to your Render URL
   (`https://<your-service>.onrender.com/api`) to use the deployed backend
   from anywhere, or your laptop LAN IP for local testing.
3. For a shareable APK: create a free account at <https://expo.dev>, then
   `npm install -g eas-cli && eas login && eas build -p android --profile preview`
   (profile in `mobile/eas.json` builds an installable APK on the free tier;
   free builds may queue at busy times). Share the APK file directly —
   no Play Store fee (Play Store publishing itself costs a one-time $25,
   which is why direct APK/PWA is the free route).

## Map costs

Leaflet (open-source) + OpenStreetMap tiles are free with attribution
("© OpenStreetMap contributors" is shown on the map). No Google Maps API key
anywhere — the mobile app also uses Leaflet inside a WebView for this reason.
Please respect the OSM tile usage policy (fine for college/demo traffic).

## Environment variables summary

| Where | Variable | Example |
|---|---|---|
| Render (backend) | `JWT_SECRET` | long random string |
| Render (backend) | `CLIENT_ORIGIN` | `https://arrivo.vercel.app` |
| Render (backend) | `SIMULATOR` | `true` |
| Render (backend) | `MONGODB_URI` | optional Atlas string |
| Vercel/Netlify (frontend) | `VITE_API_URL` | `https://arrivo-api.onrender.com` |
| Mobile `src/api.js` | `API_BASE` | `https://arrivo-api.onrender.com/api` |
