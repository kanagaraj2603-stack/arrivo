/** Normalise the flexible /api/me/bus and /api/me/trip payloads. */
export function normalizeMe(data) {
  if (!data || typeof data !== 'object') return {};
  const bus = data.bus || (data.number || data.plate ? data : null) || {};
  const route = data.route || bus.route || {};
  const stops = data.stops || route.stops || bus.stops || [];
  const driver = data.driver || bus.driver || {};
  const trip = data.trip || {};
  return {
    raw: data,
    bus,
    route,
    stops: Array.isArray(stops) ? stops : [],
    driver,
    trip,
    etaMinutes: data.etaMinutes ?? bus.etaMinutes ?? trip.etaMinutes,
    status: data.status || trip.status || bus.status,
    student: data.student || {},
  };
}
