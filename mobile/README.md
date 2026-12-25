# Arrivo Mobile (Expo / React Native)

Student + driver mobile app for **Arrivo – Smart College Transport Management System**.
It talks to the same backend API as the web dashboard (`../server`, port 5000).

> **Honest status:** this is an Expo starter skeleton wired to the real API contract.
> It was **not run/tested on a device in the build environment** — the web app is the
> tested demo. Treat first run as a smoke test and fix any small issues you hit.

## What it does

- **Login** — email/password against `POST /api/auth/login`, JWT kept in memory.
- **Student screen** — assigned bus + route (`GET /api/me/bus`), ETA, route stops,
  announcements (`GET /api/announcements`), and live bus coordinates pushed over
  Socket.IO (`busLocation` events). Pull-to-refresh reloads.
- **Driver screen** — trip details (`GET /api/me/trip`), **Start Trip** /
  **Complete Trip** (`POST /api/trips/:busId/start|complete`), and GPS sharing via
  `expo-location` (`POST /api/buses/:id/location` every ~5 s / 10 m while running).
- **Admin login** — shows a note pointing to the web dashboard (admin is web-first).
- Glassmorphism-style cards over gradient orbs; follows the phone's light/dark mode.

## Run it

### 1. Start the backend first

```bash
cd ../server
npm install
npm run dev        # API on http://localhost:5000
```

### 2. Point the app at your laptop (important!)

On a phone, `localhost` means the phone itself — so you must use your laptop's
**LAN IP address**:

1. Find it: `ipconfig` (Windows) or `ifconfig` / `hostname -I` (Linux/macOS),
   e.g. `192.168.1.10`.
2. Edit `src/api.js`:

   ```js
   export const API_BASE = 'http://192.168.1.10:5000/api'; // your LAN IP
   ```

3. Phone and laptop must be on the **same Wi-Fi**. If login times out, check your
   laptop firewall allows incoming connections on port 5000.

### 3. Install and start Expo

```bash
cd mobile
npm install
npx expo start
```

Then scan the QR code with the **Expo Go** app (Android/iOS), or press `a` for an
Android emulator. Note: in an Android emulator, `10.0.2.2` reaches your laptop, so
`http://10.0.2.2:5000/api` works there without a LAN IP.

## Demo accounts

| Role    | Email                | Password     |
| ------- | -------------------- | ------------ |
| Student | student@arrivo.edu   | student123   |
| Driver  | driver@arrivo.edu    | driver123    |
| Admin   | admin@arrivo.edu     | admin123     |

The login screen has tap-to-fill chips for these.

## Project structure

```
mobile/
├── App.js            # Login + student/driver screens + Leaflet WebView live map
├── eas.json          # EAS Build profiles (free APK build)
├── app.json          # Expo config (name, permissions, location plugin)
├── babel.config.js
├── package.json      # expo, react, react-native, socket.io-client, expo-location
└── src/
    └── api.js        # API_BASE config, REST helpers, Socket.IO client
```

## Notes / limitations

- Live location is shown on a **free Leaflet/OpenStreetMap map inside a WebView**
  (`react-native-webview`) — deliberately not `react-native-maps`, which needs a
  Google Maps API key. Route 1 stops show English + Tamil names, main route dark
  blue, branches light-blue dashed. Needs internet for map tiles.
- JWT is kept in memory only — closing the app logs you out. Persisting it with
  `expo-secure-store` is future scope.
- Driver GPS needs foreground location permission; background tracking would need a
  development build (not Expo Go).
- During demos without a real moving bus, the backend's GPS simulator moves buses
  along their routes, so the student screen still receives live updates.

Free Android options (PWA install, Expo Go, EAS free APK): see `../docs/FREE_DEPLOYMENT.md`.
