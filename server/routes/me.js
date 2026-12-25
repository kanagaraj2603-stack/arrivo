// Student/driver "my bus / my trip" views + trip start/complete.
const express = require('express');
const { store } = require('../data/seed');
const { auth, requireRole } = require('../middleware/auth');

const router = express.Router();

// Enrich a bus with its route (+stops), driver and ETA. Fields are exposed
// both at top level and nested under `bus` for frontend convenience.
function enrichedBus(bus) {
  const route = store.routes.find((r) => r.id === bus.routeId) || null;
  const driver = store.drivers.find((d) => d.id === bus.driverId) || null;
  return {
    ...bus,
    bus,
    route,
    stops: route ? route.stops : [],
    driver,
    etaMinutes: bus.etaMinutes,
    nextStop: bus.nextStop,
  };
}

function myBus(req, res) {
  const busId = req.user.busId;
  const bus = store.buses.find((b) => b.id === busId);
  if (!bus) return res.status(404).json({ message: 'No bus assigned to this user' });
  const student = store.students.find((s) => s.id === req.user.studentId) || null;
  res.json({ ...enrichedBus(bus), student });
}

// GET /api/me/bus — student's bus with route, stops, driver, ETA
router.get('/me/bus', auth, myBus);
// GET /api/me/trip — driver's bus with route and stops
router.get('/me/trip', auth, myBus);

// POST /api/trips/:busId/start | /complete (driver/admin) -> updated bus
function setTripStatus(status) {
  return (req, res) => {
    const bus = store.buses.find((b) => b.id === req.params.busId);
    if (!bus) return res.status(404).json({ message: 'Bus not found' });
    bus.status = status;
    if (status === 'idle') bus.speed = 0;
    bus.updatedAt = new Date().toISOString();
    const io = req.app.get('io');
    if (io) {
      const { busLocationPayload } = require('../simulator');
      io.emit('busLocation', busLocationPayload(bus));
    }
    res.json(enrichedBus(bus));
  };
}
router.post('/trips/:busId/start', auth, requireRole('driver', 'admin'), setTripStatus('running'));
router.post('/trips/:busId/complete', auth, requireRole('driver', 'admin'), setTripStatus('idle'));

module.exports = router;
