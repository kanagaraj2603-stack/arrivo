// GPS simulator: moves every "running" bus along its route's stop
// coordinates, reversing direction at each end so the demo never stops.
// Broadcasts a Socket.IO "busLocation" event per bus every ~3 seconds.
// Disable with SIMULATOR=false.
const { store } = require('./data/seed');

function haversineKm(a, b) {
  const R = 6371, rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// ETA (minutes) using the bus's CURRENT live speed, so timing stays
// accurate as the bus speeds up / slows down. Speed is clamped to a
// sensible college-bus range (a stopped bus still gets a realistic ETA
// once it moves again; GPS spikes can't produce a 1-minute ETA), and
// straight-line distance is scaled by a road factor (roads aren't
// straight lines).
const ROAD_FACTOR = 1.25;
const clampSpeedKmh = (v) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return 32; // fallback average
  return Math.min(55, Math.max(12, n));
};
function etaMinutes(from, to, speedKmh = 32) {
  if (!from || !to) return null;
  const roadKm = haversineKm(from, to) * ROAD_FACTOR;
  return Math.max(1, Math.round((roadKm / clampSpeedKmh(speedKmh)) * 60));
}

function busLocationPayload(bus) {
  const route = store.routes.find((r) => r.id === bus.routeId);
  const college = route && route.stops.find((st) => st.number === 1);
  return {
    busId: bus.id, lat: bus.lat, lng: bus.lng, etaMinutes: bus.etaMinutes,
    etaToCollegeMinutes: college ? etaMinutes(bus, college, bus.speed) : null,
    speed: bus.speed != null ? Math.round(bus.speed) : null, // live km/h status: bus.status, nextStop: bus.nextStop,
    nextStopTa: bus.nextStopTa || null, updatedAt: bus.updatedAt,
  };
}

// Travel path for a route: explicit pathOrder (stop numbers, may repeat
// junctions for branches) or simply the stops in listed order.
function pathStops(route) {
  if (Array.isArray(route.pathOrder) && route.pathOrder.length > 1) {
    return route.pathOrder
      .map((n) => route.stops.find((st) => st.number === n))
      .filter(Boolean);
  }
  return route.stops;
}

// Per-bus simulation state: which stop we're heading to, and direction.
const state = new Map();
function stateFor(bus, route) {
  if (!state.has(bus.id)) {
    // Head towards the stop after the nearest one (towards campus).
    let nearest = 0, best = Infinity;
    pathStops(route).forEach((s, i) => { const d = haversineKm(bus, s); if (d < best) { best = d; nearest = i; } });
    const atEnd = nearest >= pathStops(route).length - 1;
    state.set(bus.id, { targetIdx: atEnd ? nearest - 1 : nearest + 1, dir: atEnd ? -1 : 1 });
  }
  return state.get(bus.id);
}

function tick(io) {
  for (const bus of store.buses) {
    if (bus.status !== 'running') continue;
    // Real driver GPS overrides the simulator for 30s after each fix.
    if (bus.gpsOverrideUntil && Date.now() < bus.gpsOverrideUntil) continue;
    const route = store.routes.find((r) => r.id === bus.routeId);
    if (!route || route.stops.length < 2) continue;
    const path = pathStops(route);
    const st = stateFor(bus, route);
    if (st.targetIdx >= path.length) st.targetIdx = path.length - 1;
    const target = path[st.targetIdx];
    const distKm = haversineKm(bus, target);
    // Smooth realistic speed: drift a few km/h per tick, 24–45 km/h,
    // slowing near the next stop like a real bus.
    const prevSpeed = Number(bus.speed) || 32;
    let speed = prevSpeed + Math.round((Math.random() - 0.5) * 6);
    if (distKm < 0.4) speed = Math.min(speed, 22);
    speed = Math.min(45, Math.max(18, speed));
    const stepKm = (speed / 3600) * 3 * 8; // ×8 time-lapse so movement is visible in a demo

    if (distKm <= Math.max(stepKm, 0.05)) {
      bus.lat = target.lat; bus.lng = target.lng;
      // Advance to next stop, reversing at either end of the route.
      let next = st.targetIdx + st.dir;
      if (next >= path.length || next < 0) { st.dir *= -1; next = st.targetIdx + st.dir; }
      st.targetIdx = next;
    } else {
      const frac = stepKm / distKm;
      bus.lat += (target.lat - bus.lat) * frac;
      bus.lng += (target.lng - bus.lng) * frac;
    }
    const nextStop = path[st.targetIdx];
    bus.speed = speed;
    bus.nextStop = nextStop.name;
    bus.nextStopTa = nextStop.nameTa || null;
    bus.etaMinutes = etaMinutes(bus, nextStop, speed);
    bus.location = { lat: bus.lat, lng: bus.lng };
    bus.updatedAt = new Date().toISOString();
    if (io) io.emit('busLocation', busLocationPayload(bus));
  }
}

function startSimulator(io) {
  if (process.env.SIMULATOR === 'false') {
    console.log('[simulator] Disabled (SIMULATOR=false).');
    return null;
  }
  console.log('[simulator] GPS simulator running (busLocation every 3s).');
  return setInterval(() => tick(io), 3000);
}

module.exports = { startSimulator, busLocationPayload, etaMinutes, haversineKm, clampSpeedKmh };
