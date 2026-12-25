# ARRIVO – SMART COLLEGE TRANSPORT MANAGEMENT SYSTEM

### A Project Report

Submitted in partial fulfilment of the requirements for the award of the degree of
**Bachelor of Engineering / Bachelor of Technology** _(edit as applicable)_

| | |
| --- | --- |
| **Submitted by** | Kanagaraj (Kanit) — _[Register No.: __________]_ |
| **Department** | _[Department Name]_ |
| **College** | _[College Name, City]_ |
| **Academic Year** | _[20__ – 20__]_ |
| **Project Guide** | _[Guide Name, Designation]_ |

<br>

| Project Guide | Head of the Department | External Examiner |
| --- | --- | --- |
| Signature: __________ | Signature: __________ | Signature: __________ |
| Name: __________ | Name: __________ | Name: __________ |
| Date: __________ | Date: __________ | Date: __________ |

> _Replace every bracketed placeholder before printing. Add your college logo,
> bonafide certificate, and acknowledgement pages as per your department format._

---

## Table of Contents

1. Abstract
2. Introduction
3. Existing System vs Proposed System
4. System Requirements
5. Modules
6. System Architecture
7. Database Design
8. Implementation Details
9. Testing
10. Conclusion
11. Future Scope
12. References

---

## 1. Abstract

College transport is usually managed through notice boards, phone calls, and guesswork.
Students wait at stops without knowing where their bus is or when it will arrive, drivers
have no structured way to report trip status, and the transport office maintains bus,
route, attendance, fuel, and maintenance records manually.

**Arrivo – Smart College Transport Management System** is a web and mobile application
that brings students, drivers, and the transport administrator onto one platform.
Students log in to view their assigned bus, its route and stops, the bus's live location
on a map, and its estimated time of arrival (ETA), along with announcements from the
transport office. Drivers view their trip details, start and complete trips, and share
their GPS location while driving. The administrator manages buses, routes, students,
drivers, attendance, fuel, and maintenance records and views reports from a web
dashboard.

The system is built with React and Vite for the web interface, React Native (Expo) for
the Android mobile app, Node.js with Express for the REST API, Socket.IO for real-time
location updates, JSON Web Tokens (JWT) for authentication, and MongoDB with Mongoose
for data modelling. Maps use Leaflet with OpenStreetMap tiles. The interface follows a
futuristic glassmorphism design with light and dark themes.

For demonstration, the backend runs instantly with a seeded in-memory data store and a
GPS simulator that moves buses along their routes, so live tracking can be shown without
a physical bus; MongoDB persistence can be enabled through an environment variable.

**Keywords:** college transport, live bus tracking, ETA, React, React Native, Node.js,
Socket.IO, JWT, MongoDB, Leaflet, OpenStreetMap.

---

## 2. Introduction

Most colleges operate a fleet of buses on fixed routes, yet the information around those
buses — which bus a student belongs to, where it currently is, whether it is delayed —
is rarely available digitally. A student who misses a bus often has no way to know
whether another is coming. The transport office, meanwhile, tracks vehicles, drivers,
fuel, and maintenance in registers or spreadsheets, which makes reporting slow and
error-prone.

Arrivo addresses this by digitising the three sides of college transport:

- **Students** get self-service information: assigned bus, route, live location, ETA,
  and announcements.
- **Drivers** get a simple trip workflow: view trip, start, share GPS, complete.
- **Administrators** get one dashboard to manage the fleet and its records.

### Objectives

1. Provide students with live bus location and ETA to reduce uncertain waiting.
2. Give drivers a structured trip start/complete workflow with GPS sharing.
3. Centralise transport records (buses, routes, students, drivers, attendance, fuel,
   maintenance) in one admin dashboard.
4. Use a single backend API serving both web and mobile clients.
5. Present a modern, easy-to-use interface with light and dark themes.

### Scope

The system covers user authentication with role-based access (student, driver, admin),
bus/route assignment, live tracking, announcements, and admin record management for a
single college. Fee payment, parent access, and multi-college support are outside the
present scope and are listed under future scope.

---

## 3. Existing System vs Proposed System

### 3.1 Existing system

- Bus routes and timings are communicated through notice boards and word of mouth.
- Students cannot know the current location or delay status of their bus.
- Drivers report trip completion informally, if at all.
- Attendance, fuel, and maintenance records are maintained in paper registers or
  spreadsheets.
- Announcements depend on physical notice boards or messaging groups.

**Drawbacks:** no live information for students, manual and error-prone records, no
centralised data, slow report generation, and poor communication during delays or
route changes.

### 3.2 Proposed system

- Role-based login for students, drivers, and admin.
- Students view assigned bus, route, stops, live location on a map, ETA, and
  announcements from web or mobile.
- Drivers start/complete trips and share GPS from the mobile app.
- Admin manages all transport entities and records from a web dashboard.
- Real-time updates are pushed to clients using Socket.IO — no manual refresh.

| Aspect | Existing system | Proposed system (Arrivo) |
| --- | --- | --- |
| Bus location | Unknown to students | Live on map (web) / coordinates (mobile) |
| ETA | Not available | Shown to the student |
| Records | Paper / spreadsheets | Centralised digital dashboard |
| Announcements | Notice board | In-app announcements |
| Trip status | Informal | Driver start/complete workflow |
| Access | Physical / phone calls | Web + Android app, role-based login |

---

## 4. System Requirements

### 4.1 Hardware requirements

| Component | Minimum |
| --- | --- |
| Development/demo computer | Dual-core CPU, 4 GB RAM, 1 GB free disk |
| Student/driver device | Android smartphone (for the mobile app) or any modern browser |
| Network | Internet/LAN connectivity between clients and server |

### 4.2 Software requirements

| Software | Purpose |
| --- | --- |
| Node.js 18+ and npm | Run backend, web dev server, and Expo tooling |
| React + Vite | Web frontend |
| React Native (Expo) | Mobile app |
| Express | REST API server |
| Socket.IO | Real-time location updates |
| MongoDB (optional) | Persistent database via `MONGODB_URI` |
| Leaflet + OpenStreetMap | Maps without an API key |
| Modern web browser | Access the web dashboard |
| Expo Go (Android) | Run the mobile app during development |

### 4.3 Functional requirements

1. Users log in with email and password; access is restricted by role.
2. Students can view assigned bus, route, stops, live location, ETA, announcements.
3. Drivers can view trip details, start/complete trips, and share GPS.
4. Admin can manage buses, routes, students, drivers, attendance, fuel, maintenance,
   announcements, and view reports.
5. Bus location changes are pushed to connected clients in real time.

### 4.4 Non-functional requirements

1. **Usability:** simple role-specific screens; light and dark themes.
2. **Responsiveness:** live updates without page refresh.
3. **Portability:** web runs in any modern browser; mobile targets Android via Expo.
4. **Maintainability:** one shared API for web and mobile; modular code structure.
5. **Security (demo level):** JWT-based authentication and role checks on API routes.

---

## 5. Modules

### 5.1 Authentication module
Handles login for all three roles. On successful login the server issues a JWT
containing the user's identity and role; clients attach it to subsequent API requests,
and the server verifies it and enforces role-based access.

### 5.2 Student module
Shows the student's assigned bus and route, route stops, live bus location, ETA, and
announcements. Available on web (with map) and mobile.

### 5.3 Driver module
Shows trip details (bus, route, stops), allows starting and completing the trip, and
shares the device GPS location with the server during the trip (mobile app).

### 5.4 Admin module
Web dashboard to manage buses, routes, students, and drivers; record attendance, fuel,
and maintenance; publish announcements; and view summary reports.

### 5.5 Live tracking module
Receives location updates (driver GPS, or the demo GPS simulator), stores the latest
position per bus, computes ETA, and broadcasts updates to all connected clients through
Socket.IO.

### 5.6 Announcement module
Allows the admin to publish notices (route changes, holiday schedules, delays) that
students and drivers can read in the app.

---

### 5.7 Route 1 — Bus 1 (primary route)

The primary implemented route is **Route 1 – Bharathidasan College ⇄
Pallagoundapalayam**, assigned to Bus 1, taken from the college route map
(14 stops, English + Tamil names, main route + branch segments). It is drawn
on a free Leaflet/OpenStreetMap live map in the student, driver and admin
views; Bus 1's live marker travels this route (simulator for demo, driver
phone GPS in real use).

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

The whole system is deployable at zero cost (Vercel/Netlify + Render free
tiers, MongoDB Atlas M0, OpenStreetMap, Expo/EAS free tier, installable PWA)
— see `docs/FREE_DEPLOYMENT.md`.

## 6. System Architecture

Arrivo follows a client–server architecture. Two clients (web and mobile) communicate
with one backend over a REST API for data operations and Socket.IO for real-time events.

```mermaid
flowchart LR
    subgraph Clients
        WEB["Web Dashboard<br/>React + Vite"]
        MOB["Mobile App<br/>React Native (Expo)"]
    end
    subgraph Server["Backend — Node.js + Express (port 5000)"]
        API["REST API /api/* · JWT"]
        SOCK["Socket.IO<br/>busLocation"]
        SIM["GPS Simulator (demo)"]
        STORE["Seeded in-memory store (default)"]
    end
    DB[("MongoDB (optional)")]
    WEB --> API
    MOB --> API
    API --> STORE
    STORE -. "MONGODB_URI" .-> DB
    SIM --> SOCK
    API --> SOCK
    SOCK --> WEB
    SOCK --> MOB
```

**Data flow for live tracking:** the driver's phone posts GPS coordinates to
`POST /api/buses/:id/location` (in demo mode the server-side simulator generates these
updates instead). The server updates the bus position, computes ETA, and broadcasts a
`busLocation` event. Student clients listening on Socket.IO update the map marker and
ETA immediately.

**Design choices:**

- **REST + JWT:** stateless API; the token carries user id and role for authorisation.
- **Socket.IO:** server-push for location events instead of client polling.
- **Leaflet/OpenStreetMap:** free maps with no API key or billing.
- **Shared API:** web and mobile are thin clients over the same backend.

---

## 7. Database Design

Data is modelled with Mongoose schemas for MongoDB. In the default demo configuration
the same entities are held in a seeded in-memory store with identical shape; setting
`MONGODB_URI` enables MongoDB persistence.

### 7.1 Collections and fields

**users** — all login accounts

| Field | Type | Description |
| --- | --- | --- |
| _id | ObjectId | Primary key |
| name | String | Full name |
| email | String (unique) | Login email |
| password | String | Bcrypt-hashed password |
| role | String | `student` / `driver` / `admin` |
| busId | ObjectId (ref: buses) | Assigned bus (student/driver) |
| routeId | ObjectId (ref: routes) | Assigned route |
| createdAt | Date | Record creation time |

**buses**

| Field | Type | Description |
| --- | --- | --- |
| _id | ObjectId | Primary key |
| number | String | Bus number / registration |
| name | String | Display name |
| routeId | ObjectId (ref: routes) | Route served |
| driverId | ObjectId (ref: users) | Assigned driver |
| capacity | Number | Seating capacity |
| status | String | e.g. idle / running / maintenance |
| location | Object `{ lat, lng }` | Latest known GPS position |
| updatedAt | Date | Last location update time |

**routes**

| Field | Type | Description |
| --- | --- | --- |
| _id | ObjectId | Primary key |
| name | String | Route name |
| stops | Array of `{ name, lat, lng, time }` | Ordered stops with coordinates |
| distanceKm | Number | Approximate route distance |

**trips**

| Field | Type | Description |
| --- | --- | --- |
| _id | ObjectId | Primary key |
| busId | ObjectId (ref: buses) | Bus on the trip |
| driverId | ObjectId (ref: users) | Driver of the trip |
| routeId | ObjectId (ref: routes) | Route covered |
| status | String | e.g. scheduled / running / completed |
| startedAt | Date | Trip start time |
| completedAt | Date | Trip completion time |

**announcements**

| Field | Type | Description |
| --- | --- | --- |
| _id | ObjectId | Primary key |
| title | String | Announcement title |
| message | String | Announcement body |
| createdBy | ObjectId (ref: users) | Admin who published it |
| createdAt | Date | Publish time |

**attendance**

| Field | Type | Description |
| --- | --- | --- |
| _id | ObjectId | Primary key |
| studentId | ObjectId (ref: users) | Student |
| busId | ObjectId (ref: buses) | Bus boarded |
| date | Date | Attendance date |
| status | String | present / absent |

**fuelLogs**

| Field | Type | Description |
| --- | --- | --- |
| _id | ObjectId | Primary key |
| busId | ObjectId (ref: buses) | Bus refuelled |
| litres | Number | Fuel quantity |
| cost | Number | Fuel cost |
| date | Date | Refuelling date |

**maintenanceLogs**

| Field | Type | Description |
| --- | --- | --- |
| _id | ObjectId | Primary key |
| busId | ObjectId (ref: buses) | Bus serviced |
| description | String | Work done |
| cost | Number | Service cost |
| date | Date | Service date |
| status | String | pending / completed |

### 7.2 Relationships

- One route is served by one or more buses; each bus follows one route at a time.
- One driver is assigned to a bus; many students are assigned to a bus/route.
- Trips, attendance, fuel, and maintenance records each reference a bus.
- Announcements are published by an admin user and read by all roles.

---

## 8. Implementation Details

This section describes the system **as actually built**.

### 8.1 Backend (`server/`)
- Node.js + Express REST API under `/api`, listening on port 5000.
- JWT authentication: `POST /api/auth/login` returns `{ token, user }` where `user`
  contains `id, name, email, role, busId, routeId`. Protected routes verify the
  `Authorization: Bearer <token>` header and check the role.
- **Seeded in-memory store by default:** demo buses, routes, users, and announcements
  are loaded at startup so the system runs with zero database setup. Data resets on
  server restart.
- **Optional MongoDB:** Mongoose models mirror the collections in Section 7; setting
  the `MONGODB_URI` environment variable enables database persistence.
- **GPS simulator:** in demo mode the server periodically moves each running bus along
  its route stops and broadcasts the new position, simulating a moving fleet.
- **Socket.IO** broadcasts `busLocation` events (`{ busId, lat, lng, etaMinutes, speed, status, nextStop, updatedAt }`)
  whenever a bus position changes.
- Demo passwords are stored bcrypt-hashed in the seed data.
- Key endpoints: `GET /health`, `POST /auth/login`, `GET /me/bus`, `GET /me/trip`,
  `POST /trips/:busId/start`, `POST /trips/:busId/complete`,
  `POST /buses/:id/location`, `GET /buses`, `GET /announcements`,
  `GET /dashboard/stats`, plus REST CRUD (`GET/POST/PUT/DELETE`, with `/:id`) for
  `buses`, `routes`, `students`, `drivers`, `attendance`, `fuel`, `maintenance`, and
  `announcements` used by the admin dashboard.

### 8.2 Web frontend (`client/`)
- React + Vite single-page application; the primary, tested demo interface.
- Role-based screens: admin dashboard (buses, routes, students, drivers, attendance,
  fuel, maintenance, reports), student view (assigned bus, live map, ETA,
  announcements), driver view (trip, start/complete).
- Live map using Leaflet with OpenStreetMap tiles; bus markers move as Socket.IO
  events arrive.
- Futuristic glassmorphism design (translucent cards, blur, gradient background) with
  light and dark themes.

### 8.3 Mobile app (`mobile/`)
- React Native app built with Expo; a starter skeleton wired to the same API.
- Login screen with demo-account shortcuts; role-based navigation after login.
- Student screen: assigned bus, ETA, route stops, announcements, and live coordinates
  received over Socket.IO (text display; map view is future scope).
- Driver screen: trip details, start/complete trip, and GPS sharing using
  `expo-location` (foreground permission; posts coordinates every few seconds).
- The API base URL is configured in `mobile/src/api.js` and must point to the laptop's
  LAN IP when running on a physical phone.
- **Status:** the mobile app was not run or device-tested in the build environment;
  the web app is the tested demonstration. First device run should be treated as a
  smoke test.

### 8.4 ETA computation
ETA is estimated from the bus's current position and the remaining distance along the
route to the student's stop, divided by an assumed average speed. This is a deliberate
simplification for a campus demo; live-traffic-based ETA is future scope.

### 8.5 Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | admin@arrivo.edu | admin123 |
| Student | student@arrivo.edu | student123 |
| Driver | driver@arrivo.edu | driver123 |

---

## 9. Testing

Testing was done manually. The table below separates **verified** checks (actually
executed during the build) from **test cases** written for manual execution. No
automated test suite or performance benchmark was run, and no quantitative results are
claimed.

| # | Test case | Expected result | Status |
| --- | --- | --- | --- |
| 1 | Start backend; request API health/root endpoint | Server responds successfully on port 5000 | ✅ Verified during build |
| 2 | Login with each demo account (`POST /api/auth/login`) | Returns JWT and user object with correct role | ✅ Verified during build |
| 3 | `GET /api/buses` with valid token | Returns seeded bus list | ✅ Verified during build |
| 4 | Build web frontend (`npm run build` in `client/`) | Production build completes without errors | ✅ Verified during build |
| 5 | Login with wrong password | Login rejected with error message | Test case — manual |
| 6 | Student opens "My Bus" | Assigned bus, route, stops, ETA displayed | Test case — manual |
| 7 | Watch student map while simulator runs | Bus marker moves; ETA updates without refresh | Test case — manual |
| 8 | Driver starts trip | Trip status becomes running; students see bus active | Test case — manual |
| 9 | Driver completes trip | Trip status becomes completed | Test case — manual |
| 10 | Admin adds/edits a bus, route, student, driver | Changes saved and reflected in lists | Test case — manual |
| 11 | Admin publishes announcement | Announcement visible to student/driver | Test case — manual |
| 12 | Toggle light/dark theme | UI switches theme, remains readable | Test case — manual |
| 13 | Access protected API without token | Request rejected (unauthorised) | Test case — manual |
| 14 | Mobile login as student (Expo Go, LAN IP set) | Student screen loads bus + announcements | Test case — manual (not device-tested in build env) |
| 15 | Mobile driver GPS sharing | Coordinates posted; student view updates | Test case — manual (not device-tested in build env) |

---

## 10. Conclusion

Arrivo demonstrates how a single backend API with real-time updates can serve students,
drivers, and administrators across web and mobile clients. Students gain visibility of
their bus and its arrival time, drivers gain a structured trip workflow, and the
transport office gains a centralised dashboard for fleet records. The project applies
modern web technologies — React, React Native, Express, Socket.IO, JWT, MongoDB/
Mongoose, and Leaflet/OpenStreetMap — in a realistic, role-based application with a
polished glassmorphism interface.

The demonstration configuration (seeded in-memory data and GPS simulator) makes the
system runnable anywhere without infrastructure, while the Mongoose models and the real
GPS endpoint provide a clear path to a production deployment.

---

## 11. Future Scope

1. MongoDB persistence by default, with refresh tokens and a password-reset flow.
2. Mobile map view and push notifications (e.g. "Your bus is 5 minutes away").
3. Background GPS tracking from the driver's phone.
4. QR-code or RFID-based student attendance while boarding.
5. Traffic-aware ETA and route optimisation.
6. Transport fee payment module and a parent/guardian view.
7. SMS alerts for delays and route changes.
8. Cloud deployment of the backend/web app and published Android builds.
9. Analytics: punctuality reports, fuel-efficiency trends, maintenance prediction.

---

## 12. References

1. React Documentation — https://react.dev
2. Vite Documentation — https://vitejs.dev
3. React Native Documentation — https://reactnative.dev
4. Expo Documentation — https://docs.expo.dev
5. Express.js Documentation — https://expressjs.com
6. Socket.IO Documentation — https://socket.io/docs
7. MongoDB Documentation — https://www.mongodb.com/docs
8. Mongoose Documentation — https://mongoosejs.com/docs
9. Leaflet Documentation — https://leafletjs.com
10. OpenStreetMap — https://www.openstreetmap.org
11. JSON Web Tokens (RFC 7519) — https://datatracker.ietf.org/doc/html/rfc7519
