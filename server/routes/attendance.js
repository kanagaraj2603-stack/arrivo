// Attendance: students mark themselves present for today (idempotent per
// day); admins see today's records. Admin CRUD is kept so the generic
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
//   student -> mark self present for today (idempotent: repeat calls
//              return the same record with alreadyMarked: true)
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
  if (existing) {
    if (existing.status !== 'present') {
      existing.status = 'present';
      existing.markedAt = new Date().toISOString();
    }
    return res.json({ ...enrich(existing), alreadyMarked: true });
  }
  const record = {
    id: newId(),
    studentId: student.id,
    busId: student.busId || req.user.busId || null,
    date,
    status: 'present',
    markedAt: new Date().toISOString(),
  };
  store.attendance.push(record);
  const io = req.app.get('io');
  if (io) io.emit('attendance', enrich(record));
  res.status(201).json({ ...enrich(record), alreadyMarked: false });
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
