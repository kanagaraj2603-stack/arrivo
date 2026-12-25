/** Admin CRUD resource definitions — drives the generic ResourcePage. */
export const RESOURCES = {
  buses: {
    title: 'Buses', icon: '🚌', endpoint: '/api/buses',
    columns: ['number', 'plate', 'capacity', 'status', 'routeId', 'driverId'],
    fields: [
      { name: 'number', label: 'Bus number', required: true, placeholder: 'BUS-01' },
      { name: 'plate', label: 'Plate', placeholder: 'TN-01-AB-1234' },
      { name: 'capacity', label: 'Capacity', type: 'number' },
      { name: 'status', label: 'Status', type: 'select', options: ['idle', 'running', 'maintenance', 'inactive'] },
      { name: 'routeId', label: 'Route', selectFrom: 'routes', optionLabel: (r) => r.name || r.id },
      { name: 'driverId', label: 'Driver', selectFrom: 'drivers', optionLabel: (d) => d.name || d.id },
    ],
  },
  routes: {
    title: 'Routes', icon: '🗺️', endpoint: '/api/routes',
    columns: ['name', 'from', 'to', 'stops'],
    fields: [
      { name: 'name', label: 'Route name', required: true, placeholder: 'Route A — North' },
      { name: 'from', label: 'From', placeholder: 'College' },
      { name: 'to', label: 'To', placeholder: 'City Centre' },
      { name: 'stops', label: 'Stops (one per line: Name, lat, lng, time)', type: 'stops', wide: true,
        placeholder: 'College Gate, 13.0827, 80.2707, 07:00\nLibrary Stop, 13.0900, 80.2800, 07:10' },
    ],
  },
  students: {
    title: 'Students', icon: '🎓', endpoint: '/api/students',
    columns: ['name', 'rollNo', 'department', 'year', 'busId', 'routeId', 'stop'],
    fields: [
      { name: 'name', label: 'Name', required: true },
      { name: 'rollNo', label: 'Roll no' },
      { name: 'department', label: 'Department', placeholder: 'CSE' },
      { name: 'year', label: 'Year', type: 'number' },
      { name: 'busId', label: 'Bus', selectFrom: 'buses', optionLabel: (b) => b.number || b.id },
      { name: 'routeId', label: 'Route', selectFrom: 'routes', optionLabel: (r) => r.name || r.id },
      { name: 'stop', label: 'Boarding stop' },
    ],
  },
  drivers: {
    title: 'Drivers', icon: '🧑‍✈️', endpoint: '/api/drivers',
    columns: ['name', 'phone', 'license', 'busId'],
    fields: [
      { name: 'name', label: 'Name', required: true },
      { name: 'phone', label: 'Phone', type: 'tel' },
      { name: 'license', label: 'License no' },
      { name: 'busId', label: 'Bus', selectFrom: 'buses', optionLabel: (b) => b.number || b.id },
    ],
  },
  attendance: {
    title: 'Attendance', icon: '✅', endpoint: '/api/attendance',
    columns: ['date', 'studentName', 'studentId', 'busId', 'status'],
    fields: [
      { name: 'date', label: 'Date', type: 'date', required: true },
      { name: 'studentId', label: 'Student', selectFrom: 'students', optionLabel: (s) => s.name || s.id },
      { name: 'studentName', label: 'Student name (if not listed)' },
      { name: 'busId', label: 'Bus', selectFrom: 'buses', optionLabel: (b) => b.number || b.id },
      { name: 'status', label: 'Status', type: 'select', options: ['present', 'absent', 'late'] },
    ],
  },
  fuel: {
    title: 'Fuel', icon: '⛽', endpoint: '/api/fuel',
    columns: ['date', 'busId', 'litres', 'cost', 'odometer'],
    fields: [
      { name: 'date', label: 'Date', type: 'date', required: true },
      { name: 'busId', label: 'Bus', selectFrom: 'buses', optionLabel: (b) => b.number || b.id },
      { name: 'litres', label: 'Litres', type: 'number', step: '0.1' },
      { name: 'cost', label: 'Cost (₹)', type: 'number', step: '0.01' },
      { name: 'odometer', label: 'Odometer (km)', type: 'number' },
    ],
  },
  maintenance: {
    title: 'Maintenance', icon: '🔧', endpoint: '/api/maintenance',
    columns: ['date', 'busId', 'type', 'description', 'cost', 'status'],
    fields: [
      { name: 'date', label: 'Date', type: 'date', required: true },
      { name: 'busId', label: 'Bus', selectFrom: 'buses', optionLabel: (b) => b.number || b.id },
      { name: 'type', label: 'Type', placeholder: 'Oil change / Tyres / Service' },
      { name: 'description', label: 'Description', type: 'textarea', wide: true },
      { name: 'cost', label: 'Cost (₹)', type: 'number', step: '0.01' },
      { name: 'status', label: 'Status', type: 'select', options: ['pending', 'in-progress', 'completed'] },
    ],
  },
  announcements: {
    title: 'Announcements', icon: '📢', endpoint: '/api/announcements',
    columns: ['title', 'message', 'priority', 'date'],
    fields: [
      { name: 'title', label: 'Title', required: true },
      { name: 'priority', label: 'Priority', type: 'select', options: ['low', 'normal', 'high'] },
      { name: 'date', label: 'Date', type: 'date' },
      { name: 'message', label: 'Message', type: 'textarea', required: true, wide: true },
    ],
  },
};

export const REF_ENDPOINTS = {
  buses: '/api/buses', routes: '/api/routes', drivers: '/api/drivers', students: '/api/students',
};

export function parseStops(text) {
  return String(text || '').split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
    const [name, lat, lng, time] = line.split(',').map((s) => s.trim());
    return { name, lat: lat ? Number(lat) : undefined, lng: lng ? Number(lng) : undefined, time: time || undefined };
  });
}
export const stopsToText = (stops) =>
  Array.isArray(stops) ? stops.map((s) => [s.name, s.lat, s.lng, s.time].filter((v) => v != null && v !== '').join(', ')).join('\n') : '';
