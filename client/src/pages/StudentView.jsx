import { useCallback, useEffect, useState } from 'react';
import { api, asList, fmtTime, getSocket, idOf, mergeBusLocation } from '../lib/api.js';
import { normalizeMe } from '../lib/me.js';
import { useAuth } from '../context/AuthContext.jsx';
import LiveMap from '../components/LiveMap.jsx';
import { AnnouncementsList, ErrorState, Spinner, StatCard, StatusBadge, StopsTimeline } from '../components/ui.jsx';

export default function StudentView() {
  const { user } = useAuth();
  const [me, setMe] = useState(null);
  const [buses, setBuses] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [busData, annData] = await Promise.all([
        api('/api/me/bus'),
        api('/api/announcements').catch(() => []),
      ]);
      const normalized = normalizeMe(busData);
      setMe(normalized);
      setBuses(normalized.bus && idOf(normalized.bus) ? [normalized.bus] : []);
      setAnnouncements(asList(annData));
    } catch (err) { setError(err); } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const socket = getSocket();
    const onLoc = (loc) => {
      setBuses((prev) => {
        // Only track my bus if we know its id; otherwise accept the update.
        if (prev.length && String(idOf(prev[0])) !== String(loc.busId ?? loc.id)) return prev;
        return mergeBusLocation(prev, loc);
      });
      setMe((prev) => (prev ? { ...prev, etaMinutes: loc.etaMinutes ?? prev.etaMinutes, etaToCollegeMinutes: loc.etaToCollegeMinutes ?? prev.etaToCollegeMinutes, nextStop: loc.nextStop ?? prev.nextStop, nextStopTa: loc.nextStopTa ?? prev.nextStopTa, status: loc.status ?? prev.status } : prev));
      setLastUpdate(loc.updatedAt || new Date().toISOString());
    };
    const onAnn = (a) => setAnnouncements((prev) => [a, ...prev]);
    socket.on('busLocation', onLoc);
    socket.on('announcement', onAnn);
    return () => { socket.off('busLocation', onLoc); socket.off('announcement', onAnn); };
  }, []);

  if (loading) return <Spinner label="Finding your bus…" />;
  if (error) return <ErrorState error={error} onRetry={load} />;

  const { bus, route, stops, driver, student } = me || {};
  const myStop = student.stop || user?.stop;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>👋 Hi, {user?.name?.split(' ')[0] || 'there'}!</h1>
          <p className="muted">Your bus, live on the map.</p>
        </div>
        <StatusBadge status={me?.status || bus.status} />
      </div>

      <div className="stat-grid">
        <StatCard icon="🚌" label="My bus" accent="#7c5cff" value={bus.number || '—'} sub={bus.plate} />
        <StatCard icon="⏱️" label="ETA to next stop" accent="#00c2ff"
          value={me?.etaMinutes != null ? `~${me.etaMinutes} min` : '—'}
          sub={[me?.nextStop, me?.nextStopTa].filter(Boolean).join(' · ') || (lastUpdate ? `updated ${fmtTime(lastUpdate)}` : 'waiting for live update')} />
        <StatCard icon="🎓" label="ETA to college" accent="#ff5c8a"
          value={me?.etaToCollegeMinutes != null ? `~${me.etaToCollegeMinutes} min` : '—'}
          sub="Bharathidasan College · பாரதிதாசன் கல்லூரி" />
        <StatCard icon="🗺️" label="Route" accent="#00e0a4" value={route.name || '—'}
          sub={[route.from, route.to].filter(Boolean).join(' → ')} />
        <StatCard icon="🧑‍✈️" label="Driver" accent="#ffb020" value={driver.name || '—'} sub={driver.phone} />
      </div>

      <section className="card glass">
        <h3>📍 Live location</h3>
        <LiveMap buses={buses} stops={stops} height={440} />
      </section>

      <div className="two-col">
        <section className="card glass">
          <h3>🚏 Route stops</h3>
          <StopsTimeline stops={stops} highlight={myStop} />
        </section>
        <section className="card glass">
          <h3>📢 Announcements</h3>
          <AnnouncementsList items={announcements.slice(0, 6)} />
        </section>
      </div>
    </div>
  );
}
