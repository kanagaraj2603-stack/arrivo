// Arrivo backend — Express + Socket.IO + JWT.
// Runs instantly with no external services:  npm install && npm start
require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');

const { connectDB } = require('./config/db');
const { store } = require('./data/seed');
const { startSimulator, busLocationPayload } = require('./simulator');
const authRoutes = require('./routes/auth');
const dashboardRoutes = require('./routes/dashboard');
const meRoutes = require('./routes/me');
const attendanceRoutes = require('./routes/attendance');
const { crudRouter, busesRouter } = require('./routes/resources');

const app = express();
const server = http.createServer(app);
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || '*';
const io = new Server(server, { cors: { origin: CLIENT_ORIGIN } });
app.set('io', io);

app.use(cors({ origin: CLIENT_ORIGIN }));
app.use(express.json());

let dbMode = 'in-memory';
app.get('/api/health', (req, res) => res.json({
  status: 'ok', service: 'Arrivo API', mode: dbMode,
  timestamp: new Date().toISOString(), uptimeSeconds: Math.round(process.uptime()),
}));
app.get('/', (req, res) => res.json({ status: 'ok', service: 'Arrivo API', docs: 'See /api/health' }));

app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api', meRoutes); // /me/bus, /me/trip, /trips/:busId/start|complete
app.use('/api/buses', busesRouter());
app.use('/api/routes', crudRouter('routes', 'route'));
app.use('/api/students', crudRouter('students', 'student'));
app.use('/api/drivers', crudRouter('drivers', 'driver'));
app.use('/api/attendance', attendanceRoutes); // student self-mark + admin list/CRUD
app.use('/api/fuel', crudRouter('fuel', 'fuel'));
app.use('/api/maintenance', crudRouter('maintenance', 'maintenance'));
app.use('/api/announcements', crudRouter('announcements', 'announcement'));

app.use('/api', (req, res) => res.status(404).json({ message: 'API route not found' }));

// Socket.IO: send current bus locations on connect; simulator + location
// updates broadcast "busLocation", new announcements broadcast "announcement".
io.on('connection', (socket) => {
  const locations = store.buses.map(busLocationPayload);
  socket.emit('busLocations', locations);
  locations.forEach((loc) => socket.emit('busLocation', loc));
});

const PORT = process.env.PORT || 5000;
connectDB().then((mode) => { dbMode = mode; });
server.listen(PORT, () => {
  console.log(`[arrivo] Server listening on http://localhost:${PORT} (API base: /api)`);
  console.log('[arrivo] Demo logins: admin@arrivo.edu/admin123 · student@arrivo.edu/student123 · driver@arrivo.edu/driver123');
  startSimulator(io);
});
