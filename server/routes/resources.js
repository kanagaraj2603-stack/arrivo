// Generic CRUD for the in-memory collections.
// Reads: any logged-in user. Writes: admin only (announcements included —
// they are readable by everyone, writable by admin).
const express = require('express');
const { store } = require('../data/seed');
const { auth, requireRole } = require('../middleware/auth');
const { busLocationPayload, etaMinutes } = require('../simulator');

let counter = 1000;
const newId = (prefix) => `${prefix}-${Date.now()}-${counter++}`;

function crudRouter(collection, prefix) {
  const router = express.Router();
  const items = () => store[collection];

  router.get('/', auth, (req, res) => res.json(items()));

  router.get('/:id', auth, (req, res) => {
    const item = items().find((i) => i.id === req.params.id);
    if (!item) return res.status(404).json({ message: 'Not found' });
    res.json(item);
  });

  router.post('/', auth, requireRole('admin'), (req, res) => {
    const item = { id: newId(prefix), ...req.body, createdAt: new Date().toISOString() };
    items().push(item);
    // Live-push new announcements to every connected client.
    if (collection === 'announcements') {
      const io = req.app.get('io');
      if (io) io.emit('announcement', item);
    }
    res.status(201).json(item);
  });

  router.put('/:id', auth, requireRole('admin'), (req, res) => {
    const item = items().find((i) => i.id === req.params.id);
    if (!item) return res.status(404).json({ message: 'Not found' });
    Object.assign(item, req.body, { id: item.id });
    res.json(item);
  });

  router.delete('/:id', auth, requireRole('admin'), (req, res) => {
    const idx = items().findIndex((i) => i.id === req.params.id);
    if (idx === -1) return res.status(404).json({ message: 'Not found' });
    const [removed] = items().splice(idx, 1);
    res.json({ message: 'Deleted', item: removed });
  });

  return router;
}

// Bus router = generic CRUD + live location update.
function busesRouter() {
  const router = express.Router();

  // POST /api/buses/:id/location { lat, lng } (driver/admin) — broadcasts socket event.
  // Declared before the generic /:id routes so it isn't shadowed.
  router.post('/:id/location', auth, requireRole('driver', 'admin'), (req, res) => {
    const bus = store.buses.find((b) => b.id === req.params.id);
    if (!bus) return res.status(404).json({ message: 'Bus not found' });
    const { lat, lng, speed } = req.body || {};
    if (typeof lat !== 'number' || typeof lng !== 'number') {
      return res.status(400).json({ message: 'lat and lng (numbers) are required' });
    }
    bus.lat = lat; bus.lng = lng; bus.location = { lat, lng };
    bus.gpsOverrideUntil = Date.now() + 30000; // real GPS beats simulator
    if (typeof speed === 'number') bus.speed = speed;
    const route = store.routes.find((r) => r.id === bus.routeId);
    const nextStop = route && route.stops.find((s) => s.name === bus.nextStop);
    if (nextStop) bus.etaMinutes = etaMinutes(bus, nextStop, bus.speed || 32);
    bus.updatedAt = new Date().toISOString();
    const io = req.app.get('io');
    if (io) io.emit('busLocation', busLocationPayload(bus));
    res.json(bus);
  });

  router.use(crudRouter('buses', 'bus'));
  return router;
}

module.exports = { crudRouter, busesRouter };
