const express = require('express');
const { store } = require('../data/seed');
const { auth } = require('../middleware/auth');

const router = express.Router();

// GET /api/dashboard/stats
router.get('/stats', auth, (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const todays = store.attendance.filter((a) => a.date === today);
  const presentToday = todays.filter((a) => a.status === 'present').length;
  res.json({
    totalBuses: store.buses.length,
    runningBuses: store.buses.filter((b) => b.status === 'running').length,
    idleBuses: store.buses.filter((b) => b.status === 'idle').length,
    maintenanceBuses: store.buses.filter((b) => b.status === 'maintenance').length,
    totalStudents: store.students.length,
    totalDrivers: store.drivers.length,
    totalRoutes: store.routes.length,
    presentToday,
    absentToday: todays.length - presentToday,
    attendancePercentage: todays.length ? Math.round((presentToday / todays.length) * 100) : 0,
    totalFuelCost: store.fuel.reduce((sum, f) => sum + (f.cost || 0), 0),
    pendingMaintenance: store.maintenance.filter((m) => m.status !== 'completed').length,
    announcements: [...store.announcements].slice(-5).reverse(),
    buses: store.buses,
  });
});

module.exports = router;
