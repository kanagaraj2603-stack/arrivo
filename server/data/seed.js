// In-memory seeded data store (demo mode).
// Realistic Tamil Nadu data around Erode / Perundurai. Data resets on restart;
// see models/ + config/db.js for the optional MongoDB path.
const bcrypt = require('bcryptjs');

const today = new Date().toISOString().slice(0, 10);
const daysAgo = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const now = () => new Date().toISOString();

// --- Routes (stops ordered towards campus, with coordinates) ----------------
const routes = [
  {
    // PRIMARY ROUTE (Bus 1) — from the college route map:
    // Bharathidasan College to Pallagoundapalayam, 14 stops.
    // Coordinate sources: college / Kavunthapadi / Siruvalur / Kolappalur /
    // Ketticheviyur (Getticheviyur) / Kunnathur / Perunallur (Perumanallur) /
    // Chengapalli are real published coordinates (web/OSM/India Post listings).
    // Stops marked approx:true are small stops with no published coordinates;
    // they are interpolated along the road path between the real anchors and
    // must be corrected with a GPS reading before real-world use.
    id: 'route1', name: 'Route 1 – Bharathidasan College ⇄ Pallagoundapalayam', code: 'R1',
    startPoint: 'Bharathidasan College', endPoint: 'Pallagoundapalayam',
    distanceKm: 58, estimatedMinutes: 120, morningStart: '07:30', collegeReach: '09:30', eveningStart: '15:00', eveningReturn: '17:00',
    // Simulator travel order (stop numbers): main line, Pallagoundapalayam
    // branch, back to Kunnathur, then Perunallur -> Chengapalli branch.
    pathOrder: [1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 11, 13, 14],
    stops: [
      { number: 1, name: 'Bharathidasan College', nameTa: 'பாரதிதாசன் கல்லூரி', note: 'Bharathidasan College of Arts and Science', lat: 11.402303, lng: 77.620339, time: '09:30', branch: false },
      { number: 2, name: 'Kavunthapadi', nameTa: 'கவுந்தப்பாடி', lat: 11.424936, lng: 77.559708, time: '09:05', branch: false },
      { number: 3, name: 'Aaspathri Medu', nameTa: 'ஆஸ்பத்திரி மேடு', lat: 11.410, lng: 77.530, time: '08:55', branch: false, approx: true },
      { number: 4, name: 'K. Velampalayam', nameTa: 'கே. வேலம்பாளையம்', lat: 11.395, lng: 77.505, time: '08:45', branch: false, approx: true },
      { number: 5, name: 'Vellangovil', nameTa: 'வெள்ளாங்கோவில்', lat: 11.380, lng: 77.482, time: '08:35', branch: false, approx: true },
      { number: 6, name: 'Siruvalur', nameTa: 'சிறுவலூர்', lat: 11.364036, lng: 77.459623, time: '08:25', branch: false },
      { number: 7, name: 'Konjara Madai', nameTa: 'கொஞ்சாரமடை', lat: 11.360, lng: 77.440, time: '08:18', branch: true, branchFrom: 6, approx: true },
      { number: 8, name: 'Kolappalur', nameTa: 'கொளப்பலூர்', lat: 11.37983, lng: 77.42906, time: '08:10', branch: false },
      { number: 9, name: 'Thalkuni', nameTa: 'தாள்குனி', lat: 11.352, lng: 77.410, time: '08:00', branch: false, approx: true },
      { number: 10, name: 'Ketticheviyur', nameTa: 'கெட்டிச்செவியூர்', lat: 11.33916, lng: 77.41444, time: '07:52', branch: false },
      { number: 11, name: 'Kunnathur', nameTa: 'குன்னத்தூர்', lat: 11.272983, lng: 77.410807, time: '07:35', branch: false },
      { number: 12, name: 'Pallagoundapalayam', nameTa: 'பல்லகவுண்டம்பாளையம்', lat: 11.298, lng: 77.418, time: '07:30', branch: true, branchFrom: 11, approx: true },
      { number: 13, name: 'Perunallur', nameTa: 'பெருமாநல்லூர்', lat: 11.20458, lng: 77.36031, time: '07:15', branch: true, branchFrom: 11 },
      { number: 14, name: 'Chengapalli', nameTa: 'செங்கப்பள்ளி', lat: 11.197028, lng: 77.42426, time: '07:30', branch: true, branchFrom: 13 },
    ],
  },
  {
    id: 'route2', name: 'Route 2 – Gobichettipalayam', code: 'R2',
    startPoint: 'Gobichettipalayam Bus Stand', endPoint: 'Bharathidasan College',
    distanceKm: 32, estimatedMinutes: 70,
    stops: [
      { name: 'Gobichettipalayam Bus Stand', lat: 11.4540, lng: 77.4380, time: '06:40' },
      { name: 'Kavunthapadi', nameTa: 'கவுந்தப்பாடி', lat: 11.424936, lng: 77.559708, time: '07:35' },
      { name: 'Appakudal', lat: 11.3400, lng: 77.5200, time: '07:12' },
      { name: 'Perundurai Bus Stand', lat: 11.2747, lng: 77.5875, time: '07:38' },
      { name: 'Bharathidasan College', nameTa: 'பாரதிதாசன் கல்லூரி', lat: 11.402303, lng: 77.620339, time: '08:30' },
    ],
  },
  {
    id: 'route3', name: 'Route 3 – Bhavani', code: 'R3',
    startPoint: 'Bhavani Bus Stand', endPoint: 'Bharathidasan College',
    distanceKm: 38, estimatedMinutes: 80,
    stops: [
      { name: 'Bhavani Bus Stand', lat: 11.4450, lng: 77.6850, time: '06:30' },
      { name: 'Anthiyur Road Junction', lat: 11.4100, lng: 77.6700, time: '06:45' },
      { name: 'Erode Central Bus Stand', lat: 11.3410, lng: 77.7172, time: '07:05' },
      { name: 'Kanjikoil', lat: 11.2970, lng: 77.6400, time: '07:28' },
      { name: 'Perundurai Bus Stand', lat: 11.2747, lng: 77.5875, time: '07:42' },
      { name: 'Bharathidasan College', nameTa: 'பாரதிதாசன் கல்லூரி', lat: 11.402303, lng: 77.620339, time: '08:30' },
    ],
  },
  {
    id: 'route4', name: 'Route 4 – Chennimalai', code: 'R4',
    startPoint: 'Chennimalai Bus Stand', endPoint: 'Bharathidasan College',
    distanceKm: 24, estimatedMinutes: 55,
    stops: [
      { name: 'Chennimalai Bus Stand', lat: 11.1600, lng: 77.5800, time: '06:55' },
      { name: 'Ingur', lat: 11.2050, lng: 77.5650, time: '07:10' },
      { name: 'Perundurai SIPCOT', lat: 11.2500, lng: 77.5750, time: '07:28' },
      { name: 'Perundurai Bus Stand', lat: 11.2747, lng: 77.5875, time: '07:40' },
      { name: 'Bharathidasan College', nameTa: 'பாரதிதாசன் கல்லூரி', lat: 11.402303, lng: 77.620339, time: '08:30' },
    ],
  },
];

// --- Drivers -----------------------------------------------------------------
const drivers = [
  { id: 'driver1', name: 'Nishanth', phone: '98430 11223', licenseNumber: 'TN33 20150012345', experienceYears: 12, busId: 'bus1', status: 'active' },
  { id: 'driver2', name: 'Ramesh K', phone: '98430 22334', licenseNumber: 'TN36 20170023456', experienceYears: 9, busId: 'bus2', status: 'active' },
  { id: 'driver3', name: 'Selvaraj P', phone: '98430 33445', licenseNumber: 'TN33 20120034567', experienceYears: 15, busId: 'bus3', status: 'active' },
  { id: 'driver4', name: 'Karthik V', phone: '98430 44556', licenseNumber: 'TN33 20190045678', experienceYears: 6, busId: 'bus4', status: 'active' },
  { id: 'driver5', name: 'Anbarasan M', phone: '98430 55667', licenseNumber: 'TN36 20160056789', experienceYears: 10, busId: 'bus5', status: 'active' },
  { id: 'driver6', name: 'Dinesh R', phone: '98430 66778', licenseNumber: 'TN33 20200067890', experienceYears: 4, busId: 'bus6', status: 'active' },
];

// --- Buses (live location seeded part-way along each route) ------------------
function bus(id, number, plateNumber, routeId, driverId, capacity, status, lat, lng, speed, nextStop, etaMinutes) {
  return {
    id, number, name: `Bus ${number}`, plateNumber, routeId, driverId, capacity, status,
    lat, lng, location: { lat, lng }, speed, nextStop, etaMinutes, updatedAt: now(),
  };
}
const buses = [
  bus('bus1', 1, 'TN 33 AB 1234', 'route1', 'driver1', 52, 'running', 11.364036, 77.459623, 34, 'Kolappalur', 10),
  bus('bus2', 2, 'TN 36 CD 2345', 'route2', 'driver2', 48, 'running', 11.424936, 77.559708, 38, 'Appakudal', 14),
  bus('bus3', 3, 'TN 33 EF 3456', 'route3', 'driver3', 52, 'running', 11.3410, 77.7172, 0, 'Kanjikoil', 23),
  bus('bus4', 4, 'TN 33 GH 4567', 'route4', 'driver4', 45, 'running', 11.2050, 77.5650, 32, 'Perundurai SIPCOT', 18),
  bus('bus5', 5, 'TN 36 JK 5678', 'route1', 'driver5', 48, 'idle', 11.402303, 77.620339, 0, 'Bharathidasan College', 0),
  bus('bus6', 6, 'TN 33 LM 6789', 'route2', 'driver6', 45, 'maintenance', 11.402303, 77.620339, 0, null, null),
];

// --- Students ----------------------------------------------------------------
const studentSeed = [
  ['Arun Kumar', 'CSE', 3, 'bus1', 'route1', 'Siruvalur'],
  ['Priya Dharshini', 'CSE', 3, 'bus1', 'route1', 'Kavunthapadi'],
  ['Vijay Anand', 'ECE', 2, 'bus1', 'route1', 'Kolappalur'],
  ['Keerthana S', 'IT', 4, 'bus2', 'route2', 'Kavunthapadi'],
  ['Manoj Kumar', 'MECH', 3, 'bus2', 'route2', 'Gobichettipalayam Bus Stand'],
  ['Divya Bharathi', 'EEE', 2, 'bus3', 'route3', 'Bhavani Bus Stand'],
  ['Sathish Kumar', 'CSE', 4, 'bus3', 'route3', 'Erode Central Bus Stand'],
  ['Nivetha R', 'IT', 3, 'bus4', 'route4', 'Chennimalai Bus Stand'],
  ['Praveen Raj', 'MECH', 2, 'bus4', 'route4', 'Ingur'],
  ['Harini M', 'ECE', 3, 'bus5', 'route1', 'Perundurai Bus Stand'],
  ['Kavin Raj', 'CSE', 2, 'bus5', 'route1', 'Kanjikoil'],
  ['Sneha P', 'EEE', 4, 'bus2', 'route2', 'Appakudal'],
];
const students = studentSeed.map(([name, department, year, busId, routeId, stopName], i) => ({
  id: `student${i + 1}`, name, department, year, busId, routeId, stopName,
  rollNumber: `22${department}${String(i + 1).padStart(3, '0')}`,
  email: `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@arrivo.edu`,
  phone: `98765 ${String(10000 + i * 111)}`,
}));

// --- Attendance (today + yesterday) ------------------------------------------
const attendance = [];
students.forEach((s, i) => {
  attendance.push({ id: `att-today-${i + 1}`, studentId: s.id, busId: s.busId, date: today, status: i % 6 === 5 ? 'absent' : 'present' });
  attendance.push({ id: `att-yday-${i + 1}`, studentId: s.id, busId: s.busId, date: daysAgo(1), status: i % 5 === 4 ? 'absent' : 'present' });
});

// --- Fuel & maintenance -------------------------------------------------------
const fuel = buses.slice(0, 5).flatMap((b, i) => [
  { id: `fuel${i * 2 + 1}`, busId: b.id, date: daysAgo(2 + i), litres: 62 + i * 4, cost: (62 + i * 4) * 94, odometerKm: 84200 + i * 3200, fuelStation: 'Indian Oil, Perundurai' },
  { id: `fuel${i * 2 + 2}`, busId: b.id, date: daysAgo(9 + i), litres: 58 + i * 3, cost: (58 + i * 3) * 94, odometerKm: 83800 + i * 3200, fuelStation: 'Bharat Petroleum, Erode' },
]);
const maintenance = [
  { id: 'maint1', busId: 'bus6', type: 'Brake service', description: 'Brake pad replacement and wheel alignment', cost: 14500, date: today, status: 'in-progress' },
  { id: 'maint2', busId: 'bus1', type: 'Oil change', description: 'Engine oil and filter change', cost: 6800, date: daysAgo(6), status: 'completed' },
  { id: 'maint3', busId: 'bus3', type: 'Tyre replacement', description: 'Two rear tyres replaced', cost: 22000, date: daysAgo(14), status: 'completed' },
  { id: 'maint4', busId: 'bus4', type: 'AC service', description: 'AC gas refill and condenser cleaning', cost: 5400, date: daysAgo(3), status: 'completed' },
  { id: 'maint5', busId: 'bus2', type: 'General checkup', description: 'Monthly fitness and safety check', cost: 3200, date: daysAgo(-2), status: 'scheduled' },
];

// --- Announcements ------------------------------------------------------------
const announcements = [
  { id: 'ann1', title: 'Route 1 timing change', message: 'Bus 1 (Route 1 – Bharathidasan College ⇄ Pallagoundapalayam) starts at 7:30 AM and reaches college by 9:30 AM. Evening bus leaves college at 3:00 PM and returns by 5:00 PM. Please reach your stop 5 minutes early.', priority: 'high', author: 'Transport Office', createdAt: now() },
  { id: 'ann2', title: 'Bus 6 under maintenance', message: 'Bus 6 is under maintenance today. Route 2 students are requested to board Bus 2.', priority: 'normal', author: 'Transport Office', createdAt: now() },
  { id: 'ann3', title: 'ID card mandatory', message: 'Students must carry their college ID card while boarding the bus.', priority: 'normal', author: 'Admin', createdAt: now() },
];

// --- Demo users (passwords bcrypt-hashed at seed time) ------------------------
const hash = (pw) => bcrypt.hashSync(pw, 10);
const users = [
  { id: 'user-admin', name: 'Admin', email: 'admin@arrivo.edu', password: hash('admin123'), role: 'admin', busId: null, routeId: null },
  { id: 'user-student', name: 'Arun Kumar', email: 'student@arrivo.edu', password: hash('student123'), role: 'student', studentId: 'student1', busId: 'bus1', routeId: 'route1' },
  { id: 'user-driver', name: 'Nishanth', email: 'driver@arrivo.edu', password: hash('driver123'), role: 'driver', driverId: 'driver1', busId: 'bus1', routeId: 'route1' },
];

const store = { users, buses, routes, students, drivers, attendance, fuel, maintenance, announcements };
module.exports = { store };
