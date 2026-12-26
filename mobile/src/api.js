import { io } from 'socket.io-client';

/**
 * Arrivo mobile API client.
 *
 * IMPORTANT — set this to your laptop's LAN IP before running on a phone.
 * `localhost` on a phone means the phone itself, NOT your laptop.
 *
 *   1. Find your laptop IP:  ipconfig (Windows) / ifconfig or `hostname -I` (Linux/macOS)
 *      e.g. 192.168.1.10
 *   2. Make sure the backend is running:  cd ../server && npm run dev   (port 5000)
 *   3. Phone + laptop must be on the SAME Wi-Fi network.
 *
 * Example:  export const API_BASE = 'http://192.168.1.10:5000/api';
 */
export const API_BASE = 'https://arrivo-api-wex9.onrender.com/api'; // live Render backend
export const SOCKET_URL = API_BASE.replace(/\/api\/?$/, '');

let authToken = null;

export function setToken(token) {
  authToken = token;
}

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: options.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...(options.headers || {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  let data = null;
  try {
    data = await res.json();
  } catch (_) {
    // non-JSON response
  }

  if (!res.ok) {
    const message =
      (data && (data.message || data.error)) || `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data;
}

/** POST /auth/login { email, password } -> { token, user } */
export async function login(email, password) {
  const data = await request('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  if (data && data.token) setToken(data.token);
  return data;
}

/** GET /me/bus — student's assigned bus + route + ETA (student role) */
export function getMyBus() {
  return request('/me/bus');
}

/** GET /me/trip — driver's current trip (driver role) */
export function getMyTrip() {
  return request('/me/trip');
}

/** POST /trips/:busId/start */
export function startTrip(busId) {
  return request(`/trips/${busId}/start`, { method: 'POST' });
}

/** POST /trips/:busId/complete */
export function completeTrip(busId) {
  return request(`/trips/${busId}/complete`, { method: 'POST' });
}

/** POST /buses/:id/location { lat, lng } — driver GPS share */
export function postBusLocation(busId, lat, lng) {
  return request(`/buses/${busId}/location`, {
    method: 'POST',
    body: { lat, lng },
  });
}

/** GET /attendance — student's own records */
export function getAttendance() {
  return request('/attendance');
}

/** POST /attendance — mark self present for today (geofenced: must send
 *  current { lat, lng }, server checks distance to the assigned bus) */
export function markAttendance(lat, lng) {
  return request('/attendance', { method: 'POST', body: { lat, lng } });
}

/** GET /announcements */
export function getAnnouncements() {
  return request('/announcements');
}

/** GET /buses */
export function getBuses() {
  return request('/buses');
}

/**
 * Connect to Socket.IO for live bus-location updates.
 * The server broadcasts `busLocation` events:
 * { busId, lat, lng, etaMinutes, speed, status, nextStop, updatedAt }
 * (plus a `busLocations` array snapshot right after connecting).
 * Returns the socket so the caller can disconnect on unmount / logout.
 */
export function connectSocket(onBusLocation) {
  const socket = io(SOCKET_URL, {
    transports: ['websocket', 'polling'],
    auth: authToken ? { token: authToken } : undefined,
  });

  socket.on('connect', () => {
    // eslint-disable-next-line no-console
    console.log('[Arrivo] socket connected', socket.id);
  });
  socket.on('busLocation', (payload) => {
    if (onBusLocation) onBusLocation(payload);
  });
  socket.on('busLocations', (list) => {
    if (onBusLocation && Array.isArray(list)) list.forEach(onBusLocation);
  });
  socket.on('connect_error', (err) => {
    // eslint-disable-next-line no-console
    console.warn('[Arrivo] socket error:', err.message);
  });

  return socket;
}
