# 🚌 Arrivo – Smart College Transport Management System

Arrivo is a college transport management system that connects **students, drivers, and
the transport admin** in one platform. Students see their assigned bus, its route, live
location, and ETA instead of waiting blindly at the stop. Drivers see their trip, start
and complete it, and share GPS. The admin manages buses, routes, students, drivers,
attendance, fuel, maintenance, and reports from a web dashboard.

Built as a college project with a futuristic **glassmorphism** UI, light + dark themes,
a REST API with JWT auth, and real-time updates over Socket.IO.

> **Honest build note (read this before the viva):** the backend runs instantly with a
> **seeded in-memory data store** — no database setup needed for the demo. Mongoose
> models are included and real **MongoDB is optional** via `MONGODB_URI`. Since a real
> bus can't drive around during a demo, a **GPS simulator** moves buses along their
> routes so live tracking and ETA can be shown. The **web app is the tested demo**;
> the mobile app is an Expo starter wired to the same API and was not run/tested on a
> device in the build environment.

---

## 🗺️ Route 1 — Bus 1 (primary route)

**Route 1 – Bharathidasan College ⇄ Pallagoundapalayam** (பேருந்து வழித்தடம்),
assigned to **Bus 1**. The demo student and demo driver accounts are both on
Bus 1 / Route 1. On the live map (Leaflet + OpenStreetMap, free, no API key)
the main route is a dark-blue line, branch segments are light-blue dashed —
exactly like the college route map — with numbered stop markers showing
English + Tamil names. Bus 1 moves along this route live (Socket.IO simulator
for demo; the driver's real phone GPS overrides it when shared).

| # | Stop (English) | Stop (Tamil) | Type | Coordinates |
|---|---|---|---|---|
| 1 | Bharathidasan College (Bharathidasan College of Arts and Science) | பாரதிதாசன் கல்லூரி | Main | 11.402303, 77.620339 |
| 2 | Kavunthapadi | கவுந்தப்பாடி | Main | 11.424936, 77.559708 |
| 3 | Aaspathri Medu | ஆஸ்பத்திரி மேடு | Main | approx. |
| 4 | K. Velampalayam | கே. வேலம்பாளையம் | Main | approx. |
| 5 | Vellangovil | வெள்ளாங்கோவில் | Main | approx. |
| 6 | Siruvalur | சிறுவலூர் | Main | 11.364036, 77.459623 |
| 7 | Konjara Madai | கொஞ்சாரமடை | Branch (from Siruvalur) | approx. |
| 8 | Kolappalur | கொளப்பலூர் | Main | 11.37983, 77.42906 |
| 9 | Thalkuni | தாள்குனி | Main | approx. |
| 10 | Ketticheviyur | கெட்டிச்செவியூர் | Main | 11.33916, 77.41444 |
| 11 | Kunnathur | குன்னத்தூர் | Main | 11.272983, 77.410807 |
| 12 | Pallagoundapalayam | பல்லகவுண்டம்பாளையம் | Branch (from Kunnathur) | approx. |
| 13 | Perunallur | பெருமாநல்லூர் | Branch (from Kunnathur) | 11.20458, 77.36031 |
| 14 | Chengapalli | செங்கப்பள்ளி | Branch (from Perunallur) | 11.197028, 77.42426 |

Coordinate sources: published listings for the college (Ellispettai, Erode),
Kavunthapadi bus station, Siruvalur bus stop, Kolappalur (OSM/Mapcarta),
Ketticheviyur/Getticheviyur village (OSM), Kunnathur town, Perumanallur and
Chengapalli (India Post). Stops marked *approx.* are small stops without
published coordinates; they are interpolated along the path between the real
anchors (flagged `approx: true` in `server/data/seed.js`) and should be
corrected with a GPS reading before real-world use.

## 💸 Completely free (₹0)

Website on Vercel/Netlify free tier, backend on Render free tier, optional
MongoDB Atlas M0, OpenStreetMap maps, Expo Go + EAS Build free tier for the
Android APK, and the website is also an installable **PWA** (Add to Home
screen on Android). No credit card anywhere. Full steps:
**[docs/FREE_DEPLOYMENT.md](docs/FREE_DEPLOYMENT.md)**.

## Features by role

### 🎓 Student
- Login and view assigned bus and route
- Live bus location on a Leaflet / OpenStreetMap map (web)
- ETA to reach the student's stop
- Route stops list
- Announcements from the transport office

### 🧑‍✈️ Driver
- Login and view trip details (bus, route, stops)
- Start trip / complete trip
- Share live GPS location during the trip (mobile app, `expo-location`)

### 🛠️ Admin (web dashboard)
- Manage buses, routes, students, and drivers
- Attendance, fuel, and maintenance records
- Announcements
- Reports / overview dashboard

---

## Tech stack

| Layer        | Technology |
| ------------ | ---------- |
| Web frontend | React + Vite, Leaflet + OpenStreetMap, glassmorphism UI, light/dark themes |
| Mobile       | React Native (Expo), `socket.io-client`, `expo-location` |
| Backend      | Node.js + Express (REST API), Socket.IO (real-time), JWT auth |
| Database     | MongoDB + Mongoose models — **optional**; seeded in-memory store by default |

---

## Architecture

```mermaid
flowchart LR
    subgraph Clients
        WEB["Web Dashboard<br/>React + Vite<br/>(Admin / Student / Driver)"]
        MOB["Mobile App<br/>React Native (Expo)<br/>(Student / Driver)"]
    end

    subgraph Server["Backend — Node.js + Express (port 5000)"]
        API["REST API<br/>/api/*  ·  JWT auth"]
        SOCK["Socket.IO<br/>busLocation events"]
        SIM["GPS Simulator<br/>(demo mode)"]
        STORE["Seeded in-memory store<br/>(default)"]
    end

    DB[("MongoDB<br/>(optional, MONGODB_URI)")]

    WEB -->|"HTTPS/HTTP JSON + Bearer JWT"| API
    MOB -->|"HTTP JSON + Bearer JWT"| API
    API --> STORE
    STORE -. "if MONGODB_URI set" .-> DB
    SIM --> SOCK
    API --> SOCK
    SOCK -->|"live location / ETA"| WEB
    SOCK -->|"live location / ETA"| MOB
```

In ASCII, for printing:

```
┌────────────────┐   REST + JWT    ┌──────────────────────────────┐
│ Web (React)    │ ──────────────▶ │ Express API  /api/*          │
│ Mobile (Expo)  │ ──────────────▶ │ Socket.IO  busLocation      │
└────────────────┘ ◀────────────── │ GPS simulator (demo)         │
        live updates               │ In-memory store (seeded)     │
                                   └──────────────┬───────────────┘
                                                  │ optional
                                           ┌──────▼───────┐
                                           │   MongoDB    │
                                           └──────────────┘
```

**How live tracking flows:** the driver's phone (or, in demo mode, the server-side GPS
simulator) posts coordinates → the server updates the bus position and broadcasts a
`busLocation` Socket.IO event → student web/mobile screens update the marker/ETA
without refreshing.

---

## Folder structure

```
arrivo/
├── README.md               # this file
├── docs/
│   └── PROJECT_REPORT.md   # college project report
├── server/                 # Node/Express backend (API, Socket.IO, simulator)
├── client/                 # React + Vite web app (admin dashboard + student/driver web)
└── mobile/                 # React Native (Expo) app for students & drivers
    ├── App.js              # login + student screen + driver screen
    ├── app.json
    ├── package.json
    └── src/
        └── api.js          # API base URL + REST/Socket.IO helpers
```

---

## Setup & run

Prerequisites: **Node.js 18+** and npm. MongoDB is **not** required for the demo.

### 1. Backend (start this first)

```bash
cd server
npm install
npm run dev
```

API comes up on **http://localhost:5000** with seeded demo data (buses, routes,
students, drivers, announcements) and the GPS simulator running.

Optional — use real MongoDB instead of the in-memory store:

```bash
# set before starting the server (PowerShell: $env:MONGODB_URI="...")
MONGODB_URI=mongodb://localhost:27017/arrivo npm run dev
```

### 2. Web frontend

```bash
cd client
npm install
npm run dev
```

Open the URL Vite prints (typically **http://localhost:5173**). The web app talks to
the API at `http://localhost:5000/api`. This is the main, tested demo — use it for
the presentation.

### 3. Mobile app (Expo)

```bash
cd mobile
npm install
npx expo start
```

Before logging in on a real phone, edit `mobile/src/api.js` and set `API_BASE` to
your **laptop's LAN IP** (e.g. `http://192.168.1.10:5000/api`) — `localhost` on a
phone points to the phone itself. Phone and laptop must share the same Wi-Fi. Then
scan the QR code with Expo Go. Full steps: [mobile/README.md](mobile/README.md).

---

## Demo accounts

| Role    | Email              | Password   | Where to use it |
| ------- | ------------------ | ---------- | --------------- |
| Admin   | admin@arrivo.edu   | admin123   | Web dashboard |
| Student | student@arrivo.edu | student123 | Web + mobile |
| Driver  | driver@arrivo.edu  | driver123  | Web + mobile |

These are seeded demo credentials for local presentation only — not for production.

---

## API endpoints

Base URL: `http://localhost:5000/api` (mobile: replace `localhost` with laptop LAN IP).
Protected routes need header `Authorization: Bearer <token>`.

| Method | Endpoint | Who | Purpose |
| ------ | -------- | --- | ------- |
| POST | `/auth/login` | all | Login with `{ email, password }` → `{ token, user: { id, name, email, role, busId, routeId } }` |
| GET | `/me/bus` | student | Assigned bus, route, stops, ETA |
| GET | `/me/trip` | driver | Current trip details |
| POST | `/trips/:busId/start` | driver | Start trip for a bus |
| POST | `/trips/:busId/complete` | driver | Complete trip for a bus |
| POST | `/buses/:id/location` | driver | Share GPS `{ lat, lng }` |
| GET | `/buses` | authenticated | List buses (with live position/status) |
| GET | `/announcements` | authenticated | List announcements |
| GET | `/health` | public | API health check |
| GET | `/dashboard/stats` | admin | Dashboard summary counts/reports |
| GET/POST/PUT/DELETE | `/buses`, `/routes`, `/students`, `/drivers`, `/attendance`, `/fuel`, `/maintenance`, `/announcements` (+ `/:id`) | admin (writes) | CRUD used by the admin dashboard |

Admin management of buses, routes, students, drivers, attendance, fuel, maintenance,
and reports is done from the web dashboard against the same API. Demo passwords are
bcrypt-hashed in the seed data.

**Real-time:** Socket.IO on `http://localhost:5000` broadcasts `busLocation` events
(`{ busId, lat, lng, etaMinutes, speed, status, nextStop, updatedAt }`) whenever a bus position changes — from the
driver's GPS or the demo simulator.

---

## Screenshots

_Add real screenshots here before submission — none are faked in this repo._

- [ ] Login page (light + dark)
- [ ] Admin dashboard overview
- [ ] Live tracking map with bus marker
- [ ] Student view (my bus + ETA)
- [ ] Driver view (trip + start/complete)
- [ ] Mobile app (student + driver screens)

Tip: run backend + web, log in with each demo account, and capture each screen.

---

## Future scope

- Persist everything in MongoDB by default; add refresh tokens and password-reset flow
- Mobile map view (`react-native-maps`) and push notifications ("bus is 5 min away")
- Background GPS tracking on the driver phone (Expo development build)
- QR/RFID-based student attendance on boarding
- Route optimisation and ETA from real traffic data
- Fee/payment module, parent view, and SMS alerts
- Deploy backend + web to the cloud; publish the app via EAS builds

---

## Viva Q&A pointers

1. **Why Socket.IO instead of polling?** Live location needs server push. Socket.IO
   keeps one persistent connection and broadcasts `busLocation` the moment a position
   changes — lower latency and less wasted traffic than polling every few seconds.
2. **How does authentication work?** Login verifies email/password and returns a signed
   JWT containing the user's id and role. Clients send it as `Authorization: Bearer …`;
   middleware verifies it and enforces role-based access (student/driver/admin).
3. **How is ETA calculated?** From the bus's current position and the remaining route
   distance to the student's stop, using an assumed average speed — a simplification
   suitable for a campus demo; real traffic data is future scope.
4. **Why Leaflet + OpenStreetMap?** Free, no API key or billing needed, and good enough
   for markers/routes — unlike Google Maps, which needs a key and has usage quotas.
5. **Where does the live GPS come from in the demo?** Honestly: a server-side simulator
   moves buses along their routes, because a real bus can't drive during the viva. The
   same endpoint (`POST /buses/:id/location`) accepts real GPS from the driver app.
6. **Why is MongoDB optional?** So the project runs instantly anywhere with seeded
   in-memory data. Mongoose models exist; setting `MONGODB_URI` switches persistence on.
   Trade-off: in-memory data resets on server restart.
7. **How do web and mobile share logic?** Both consume the same REST + Socket.IO API;
   only the UI layer differs (React vs React Native). One backend, two clients.
8. **What happens if the driver loses network?** Location updates pause and the last
   known position stays on screen; on reconnect, sharing resumes. Offline queueing is
   future scope.
9. **How is role-based access enforced?** The JWT carries `role`; API middleware checks
   it per route (e.g. only drivers can start trips, only admins manage records), and
   the UI shows role-specific screens.
10. **Biggest limitation?** Demo-grade security/persistence defaults (seeded demo accounts,
    in-memory store) and simplified ETA. The architecture (JWT, Mongoose models, real
    GPS endpoint) is ready to harden for production.

---

## Limitations (honest list)

- **In-memory store by default** — data resets when the server restarts; MongoDB is
  optional via `MONGODB_URI`.
- **GPS simulator** drives live tracking in the demo; real tracking needs the driver
  app running on a moving bus.
- **Mobile app is a starter skeleton** wired to the API — not device-tested in the
  build environment; the web app is the tested demo. Mobile shows live coordinates as
  text, not a map.
- Demo credentials are seeded and shared — fine for a classroom demo, not production.
- ETA is distance/speed based, without live traffic.
