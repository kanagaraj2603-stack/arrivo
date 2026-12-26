// Attendance: students mark themselves present for today (idempotent per
// day) ONLY when they are physically on/near their assigned bus
// (geofence, default 300 m — veetula irundhu present poda mudiyaadhu).
// Admins see today's records. Admin CRUD is kept so the generic
// ResourcePage (Attendance) keeps working.
// Dates use the same UTC YYYY-MM-DD convention as data/seed.js and
// routes/dashboard.js so seeded "today" records line up.
const express = require('express');
const { store } = require('../data/seed');
const { auth, requireRole } = require('../middleware/auth');

const router = express.Router();
const today = () => new Date().toISOString().slice(0, 10);

let counter = 1000;
const newId = () => `attendance-${Date.now()}-${counter++}`;

// Geofence radius: student must be this close to the bus to mark present.
const GEOFENCE_RADIUS_M = Number(process.env.ATTENDANCE_RADIUS_M) || 300;

function haversineM(a, b) {
  const R = 6371000, rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const validCoords = (lat, lng) => Number.isFinite(lat) && Number.isFinite(lng)
  && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);

// Add studentName / busNumber so clients don't need extra lookups.
function enrich(record) {
  const student = store.students.find((s) => s.id === record.studentId);
  const bus = store.buses.find((b) => b.id === record.busId);
  return {
    ...record,
    studentName: record.studentName || student?.name || null,
    department: student?.department || null,
    busNumber: bus ? bus.number : null,
    busName: bus ? bus.name : null,
  };
}

// The student record belonging to the logged-in user (demo student user
// carries studentId; fall back to matching email/name).
function myStudent(user) {
  return store.students.find((s) => s.id === user.studentId)
    || store.students.find((s) => s.email === user.email)
    || store.students.find((s) => s.name === user.name)
    || null;
}

// GET /api/attendance
//   admin   -> today's records (?date=YYYY-MM-DD for a day, ?all=1 for all)
//   student -> own records (all dates, newest first)
//   driver  -> today's records (read-only)
router.get('/', auth, (req, res) => {
  if (req.user.role === 'student') {
    const student = myStudent(req.user);
    if (!student) return res.json([]);
    return res.json(
      store.attendance
        .filter((a) => a.studentId === student.id)
        .sort((a, b) => String(b.date).localeCompare(String(a.date)))
        .map(enrich),
    );
  }
  const records = req.query.all
    ? store.attendance
    : store.attendance.filter((a) => a.date === (req.query.date || today()));
  res.json(records.map(enrich));
});

// POST /api/attendance
//   student -> mark self present for today, geofenced: body must carry
//              { lat, lng } within GEOFENCE_RADIUS_M of the assigned
//              bus's live location (idempotent once really marked:
//              repeat calls return alreadyMarked: true)
//   admin   -> create a record from the body (ResourcePage form)
router.post('/', auth, (req, res) => {
  if (req.user.role === 'admin' && req.body && req.body.studentId) {
    const item = { id: newId(), ...req.body, createdAt: new Date().toISOString() };
    store.attendance.push(item);
    return res.status(201).json(enrich(item));
  }
  if (req.user.role !== 'student') {
    return res.status(403).json({ message: 'Access denied: requires role student' });
  }
  const student = myStudent(req.user);
  if (!student) return res.status(404).json({ message: 'No student record for this user' });

  const date = today();
  const existing = store.attendance.find((a) => a.studentId === student.id && a.date === date);
  // Already really marked today (markedAt set) — idempotent, no re-check.
  // Seeded demo rows have no markedAt, so they still go through the
  // geofence below before counting as marked.
  if (existing && existing.status === 'present' && existing.markedAt) {
    return res.json({ ...enrich(existing), alreadyMarked: true });
  }

  // --- Geofence: present only on/near the bus ---------------------------
  const lat = Number(req.body?.lat);
  const lng = Number(req.body?.lng);
  if (!validCoords(lat, lng)) {
    return res.status(400).json({
      message: 'Location venum! Present poda unga location allow pannunga. / Location required — allow location access to mark attendance.',
      code: 'LOCATION_REQUIRED',
    });
  }
  const busId = student.busId || req.user.busId || null;
  const bus = store.buses.find((b) => b.id === busId);
  const busLat = Number(bus?.lat ?? bus?.location?.lat);
  const busLng = Number(bus?.lng ?? bus?.location?.lng);
  if (!bus || !validCoords(busLat, busLng)) {
    return res.status(503).json({
      message: 'Bus location ippo kedakkala, konja neram kalichu try pannunga. / Bus location unavailable right now, try again shortly.',
      code: 'BUS_LOCATION_UNAVAILABLE',
    });
  }
  const distanceM = Math.round(haversineM({ lat, lng }, { lat: busLat, lng: busLng }));
  if (distanceM > GEOFENCE_RADIUS_M) {
    const distText = distanceM >= 1000 ? `${(distanceM / 1000).toFixed(1)} km` : `${distanceM} m`;
    return res.status(403).json({
      message: `Bus kitta irundha dhaan present poda mudiyum! Neenga bus la irundhu ~${distText} thooram irukkinga. / You can mark present only on/near the bus — you are ~${distText} away.`,
      code: 'TOO_FAR_FROM_BUS',
      distanceM,
      radiusM: GEOFENCE_RADIUS_M,
    });
  }

  const markedAt = new Date().toISOString();
  if (existing) {
    existing.status = 'present';
    existing.markedAt = markedAt;
    existing.busId = existing.busId || busId;
    existing.distanceM = distanceM;
    const io = req.app.get('io');
    if (io) io.emit('attendance', enrich(existing));
    return res.json({ ...enrich(existing), alreadyMarked: false, distanceM });
  }
  const record = {
    id: newId(),
    studentId: student.id,
    busId,
    date,
    status: 'present',
    markedAt,
    distanceM,
  };
  store.attendance.push(record);
  const io = req.app.get('io');
  if (io) io.emit('attendance', enrich(record));
  res.status(201).json({ ...enrich(record), alreadyMarked: false, distanceM });
});

// GET /api/attendance/:id (admin, or the student it belongs to)
router.get('/:id', auth, (req, res) => {
  const item = store.attendance.find((a) => a.id === req.params.id);
  if (!item) return res.status(404).json({ message: 'Not found' });
  if (req.user.role === 'student' && item.studentId !== myStudent(req.user)?.id) {
    return res.status(403).json({ message: 'Access denied' });
  }
  res.json(enrich(item));
});

// PUT/DELETE stay admin-only (ResourcePage).
router.put('/:id', auth, requireRole('admin'), (req, res) => {
  const item = store.attendance.find((a) => a.id === req.params.id);
  if (!item) return res.status(404).json({ message: 'Not found' });
  Object.assign(item, req.body, { id: item.id });
  res.json(enrich(item));
});

router.delete('/:id', auth, requireRole('admin'), (req, res) => {
  const idx = store.attendance.findIndex((a) => a.id === req.params.id);
  if (idx === -1) return res.status(404).json({ message: 'Not found' });
  const [removed] = store.attendance.splice(idx, 1);
  res.json({ message: 'Deleted', item: enrich(removed) });
});

module.exports = router;
