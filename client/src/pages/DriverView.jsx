import { useCallback, useEffect, useRef, useState } from 'react';
import { api, fmtTime, getSocket, idOf, mergeBusLocation } from '../lib/api.js';
import { normalizeMe } from '../lib/me.js';
import { useAuth } from '../context/AuthContext.jsx';
import LiveMap from '../components/LiveMap.jsx';
import { ErrorState, Spinner, StatCard, StatusBadge, StopsTimeline } from '../components/ui.jsx';

export default function DriverView() {
  const { user } = useAuth();
  const [me, setMe] = useState(null);
  const [buses, setBuses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [gps, setGps] = useState(null);
  const watchRef = useRef(null);
  const lastSentRef = useRef(0);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const data = await api('/api/me/trip');
      const normalized = normalizeMe(data);
      setMe(normalized);
      setBuses(normalized.bus && idOf(normalized.bus) ? [normalized.bus] : []);
    } catch (err) { setError(err); } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const socket = getSocket();
    const onLoc = (loc) => setBuses((prev) => mergeBusLocation(prev, loc));
    socket.on('busLocation', onLoc);
    return () => socket.off('busLocation', onLoc);
  }, []);

  // Stop GPS sharing on unmount
  useEffect(() => () => {
    if (watchRef.current != null) navigator.geolocation?.clearWatch(watchRef.current);
  }, []);

  const busId = idOf(me?.bus) || user?.busId;
  const tripStatus = String(me?.status || '').toLowerCase();
  const isRunning = ['running', 'started', 'in-progress', 'active'].includes(tripStatus);

  const tripAction = async (action) => {
    if (!busId) { setNotice('⚠️ No bus is assigned to you yet — ask the admin to assign one.'); return; }
    setBusy(true); setNotice(null);
    try {
      await api(`/api/trips/${busId}/${action}`, { method: 'POST', body: {} });
      setNotice(action === 'start' ? '🟢 Trip started — students can now see your bus live.' : '🏁 Trip completed. Great driving!');
      await load();
    } catch (err) { setNotice(`⚠️ ${err.message}`); } finally { setBusy(false); }
  };

  const toggleGps = () => {
    if (sharing) {
      if (watchRef.current != null) navigator.geolocation.clearWatch(watchRef.current);
      watchRef.current = null;
      setSharing(false);
      setNotice('GPS sharing stopped.');
      return;
    }
    if (!busId) { setNotice('⚠️ No bus assigned — cannot share GPS.'); return; }
    if (!navigator.geolocation) { setNotice('⚠️ This browser does not support geolocation.'); return; }
    setNotice('📡 Requesting GPS permission…');
    watchRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        const { latitude: lat, longitude: lng, speed } = pos.coords;
        setGps({ lat, lng, at: new Date().toISOString() });
        setSharing(true);
        setBuses((prev) => mergeBusLocation(prev, { busId, lat, lng, status: 'running' }));
        // Throttle posts to one every 4 seconds
        if (Date.now() - lastSentRef.current < 4000) return;
        lastSentRef.current = Date.now();
        try {
          await api(`/api/buses/${busId}/location`, {
            method: 'POST',
            body: { lat, lng, ...(speed != null ? { speed: Math.round(speed * 3.6) } : {}) },
          });
        } catch (err) { setNotice(`⚠️ Could not send location: ${err.message}`); }
      },
      (err) => { setSharing(false); setNotice(`⚠️ GPS error: ${err.message}`); },
      { enableHighAccuracy: true, maximumAge: 5000 },
    );
  };

  if (loading) return <Spinner label="Loading your trip…" />;
  if (error) return <ErrorState error={error} onRetry={load} />;

  const { bus, route, stops } = me || {};

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>🧭 My Trip</h1>
          <p className="muted">Hi {user?.name?.split(' ')[0] || 'driver'} — here is today&apos;s run.</p>
        </div>
        <StatusBadge status={me?.status || bus.status} />
      </div>

      {notice && <div className="alert alert-info">{notice}</div>}

      <div className="stat-grid">
        <StatCard icon="🚌" label="My bus" accent="#7c5cff" value={bus.number || '—'} sub={bus.plate} />
        <StatCard icon="🗺️" label="Route" accent="#00c2ff" value={route.name || '—'}
          sub={[route.from, route.to].filter(Boolean).join(' → ')} />
        <StatCard icon="🚏" label="Stops" accent="#00e0a4" value={stops.length || '—'} />
        <StatCard icon="⏱️" label="ETA" accent="#ffb020" value={(buses[0]?.etaMinutes ?? me?.etaMinutes) != null ? `~${buses[0]?.etaMinutes ?? me?.etaMinutes} min` : '—'} />
        <StatCard icon="🚀" label="Speed · வேகம்" accent="#ff7847" value={buses[0]?.speed != null ? `${Math.round(buses[0].speed)} km/h` : '—'} sub="live" />
      </div>

      <section className="card glass">
        <h3>🎛️ Trip controls</h3>
        <div className="row-gap wrap">
          <button className="btn btn-primary btn-lg" disabled={busy || isRunning} onClick={() => tripAction('start')}>
            ▶️ Start trip
          </button>
          <button className="btn btn-lg" disabled={busy || !isRunning} onClick={() => tripAction('complete')}>
            🏁 Complete trip
          </button>
          <button className={`btn btn-lg ${sharing ? 'btn-danger' : 'btn-ghost'}`} onClick={toggleGps}>
            {sharing ? '⏹ Stop sharing GPS' : '📡 Share my GPS'}
          </button>
        </div>
        {gps && (
          <p className="muted small">
            Last GPS fix: {gps.lat.toFixed(5)}, {gps.lng.toFixed(5)} at {fmtTime(gps.at)} — posting to the server every few seconds.
          </p>
        )}
        <p className="muted small">
          💡 Demo note: if you don&apos;t share GPS, the backend simulator moves the bus along the route automatically,
          so students still see a live marker during the demo.
        </p>
      </section>

      <section className="card glass">
        <h3>📍 Live map</h3>
        <LiveMap buses={buses} stops={stops} height={520} />
      </section>

      <section className="card glass">
        <h3>🚏 Route stops</h3>
        <StopsTimeline stops={stops} />
      </section>
    </div>
  );
}
