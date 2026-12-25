import { io } from 'socket.io-client';

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '');

export const getToken = () => localStorage.getItem('arrivo_token');
export const getStoredUser = () => {
  try { return JSON.parse(localStorage.getItem('arrivo_user')); } catch { return null; }
};
export const storeAuth = (token, user) => {
  localStorage.setItem('arrivo_token', token);
  localStorage.setItem('arrivo_user', JSON.stringify(user));
};
export const clearAuth = () => {
  localStorage.removeItem('arrivo_token');
  localStorage.removeItem('arrivo_user');
};

export class ApiError extends Error {
  constructor(message, { status = 0, offline = false } = {}) {
    super(message);
    this.status = status;
    this.offline = offline;
  }
}

/** Fetch wrapper: adds JWT, parses JSON, turns network failure into a friendly message. */
export async function api(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      `Cannot reach the Arrivo backend at ${API_URL}. Start the server (cd server && npm run dev), then try again.`,
      { offline: true },
    );
  }
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { message: text }; }
  if (!res.ok) {
    throw new ApiError(data?.message || data?.error || `Request failed (${res.status})`, { status: res.status });
  }
  return data;
}

/** Normalise list responses: array, or {data|items|<key>: [...]}. */
export function asList(data) {
  if (Array.isArray(data)) return data;
  if (!data || typeof data !== 'object') return [];
  for (const key of ['data', 'items', 'results']) if (Array.isArray(data[key])) return data[key];
  const firstArray = Object.values(data).find(Array.isArray);
  return firstArray || [];
}

export const idOf = (obj) => obj?.id ?? obj?._id ?? '';

let socket = null;
export function getSocket() {
  if (!socket) {
    socket = io(API_URL, { transports: ['websocket', 'polling'], reconnectionAttempts: 10 });
  }
  return socket;
}
export function disconnectSocket() {
  if (socket) { socket.disconnect(); socket = null; }
}

/** Merge a socket busLocation payload into a list of buses. */
export function mergeBusLocation(buses, loc) {
  if (!loc) return buses;
  const busId = loc.busId ?? loc.id;
  let found = false;
  const next = buses.map((b) => {
    if (String(idOf(b)) === String(busId)) {
      found = true;
      return { ...b, lat: loc.lat, lng: loc.lng, etaMinutes: loc.etaMinutes ?? b.etaMinutes, etaToCollegeMinutes: loc.etaToCollegeMinutes ?? b.etaToCollegeMinutes, nextStop: loc.nextStop ?? b.nextStop, nextStopTa: loc.nextStopTa ?? b.nextStopTa, speed: loc.speed, status: loc.status ?? b.status, updatedAt: loc.updatedAt };
    }
    return b;
  });
  if (!found && loc.lat != null) next.push({ id: busId, number: loc.number || `Bus ${busId}`, ...loc });
  return next;
}

export const fmtDate = (v) => {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
};
export const fmtTime = (v) => {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
};
