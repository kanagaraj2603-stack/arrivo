import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { api, apiCached, asList, fmtTime, getSocket, idOf, mergeBusLocation } from '../lib/api.js';
import { normalizeMe } from '../lib/me.js';
import { useAuth } from '../context/AuthContext.jsx';
const LiveMap = lazy(() => import('../components/LiveMap.jsx')); // Leaflet loads after first paint
import { AnnouncementsList, ErrorState, Spinner, StatCard, StatusBadge, StopsTimeline } from '../components/ui.jsx';

const NOTIFY_THRESHOLD_MIN = 5;
const todayISO = () => new Date().toISOString().slice(0, 10); // matches server/seed date convention

/** Straight-line distance in km (same approach as the server simulator). */
function haversineKm(a, b) {
  const R = 6371, rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export default function StudentView() {
  const { user } = useAuth();
  const [me, setMe] = useState(null);
  const [buses, setBuses] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [marking, setMarking] = useState(false);
  const [presence, setPresence] = useState(null); // server presence status
  const [presenceError, setPresenceError] = useState(null);
  const [nowTick, setNowTick] = useState(Date.now());
  const [loading, setLoading] = useState(true);
  const [waking, setWaking] = useState(false);
  const [error, setError] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [toast, setToast] = useState(null);
  const [notifyOn, setNotifyOn] = useState(() => localStorage.getItem('arrivo_notify') === '1');
  const notifiedForRef = useRef(null); // stop name we already alerted for this approach
  const getPositionRef = useRef(null);

  const applyBus = useCallback((busData) => {
    const normalized = normalizeMe(busData);
    setMe(normalized);
    setBuses(normalized.bus && idOf(normalized.bus) ? [normalized.bus] : []);
  }, []);

  const load = useCallback(async () => {
    setLoading(true); setError(null); setWaking(false);
    // Free server cold-start can take ~50s: say so instead of blank lag.
    const wakeTimer = setTimeout(() => setWaking(true), 4000);
    try {
      // Cached route/bus renders instantly; fresh data swaps in behind it.
      // Attendance loads separately (never cached) so it can't block
      // the cached bus/route from rendering during a cold start.
      api('/api/attendance').then((d) => setAttendance(asList(d))).catch(() => {});
      const [busData, annData] = await Promise.all([
        apiCached('/api/me/bus', { onFresh: applyBus }),
        apiCached('/api/announcements', { onFresh: (d) => setAnnouncements(asList(d)) }).catch(() => []),
      ]);
      applyBus(busData);
      setAnnouncements(asList(annData));
    } catch (err) { setError(err); } finally { clearTimeout(wakeTimer); setLoading(false); }
  }, [applyBus]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const socket = getSocket();
    const onLoc = (loc) => {
      setBuses((prev) => {
        // Only track my bus if we know its id; otherwise accept the update.
        if (prev.length && String(idOf(prev[0])) !== String(loc.busId ?? loc.id)) return prev;
        return mergeBusLocation(prev, loc);
      });
      setMe((prev) => (prev ? { ...prev, etaMinutes: loc.etaMinutes ?? prev.etaMinutes, etaToCollegeMinutes: loc.etaToCollegeMinutes ?? prev.etaToCollegeMinutes, nextStop: loc.nextStop ?? prev.nextStop, nextStopTa: loc.nextStopTa ?? prev.nextStopTa, status: loc.status ?? prev.status, speed: loc.speed ?? prev.speed } : prev));
      setLastUpdate(loc.updatedAt || new Date().toISOString());
    };
    const onAnn = (a) => setAnnouncements((prev) => [a, ...prev]);
    socket.on('busLocation', onLoc);
    socket.on('announcement', onAnn);
    return () => { socket.off('busLocation', onLoc); socket.off('announcement', onAnn); };
  }, []);

  const { bus = {}, route = {}, stops, driver = {}, student } = me || {};
  const myStop = student?.stopName || student?.stop || user?.stop;

  // --- Bus arrival notification -------------------------------------------
  // ETA to my assigned stop (from live bus position) when known, else the
  // server ETA to the next upcoming stop. Alert once per approach.
  const liveBus = buses[0];
  const myStopObj = myStop ? (stops || []).find((s) => s.name === myStop) : null;
  let arrivalEta = me?.etaMinutes ?? null;
  let arrivalStop = me?.nextStop || null;
  let arrivalStopTa = me?.nextStopTa || null;
  if (myStopObj?.lat != null && liveBus?.lat != null) {
    const liveSpeed = Math.min(55, Math.max(12, Number(liveBus.speed) || 32));
    arrivalEta = Math.max(1, Math.round(((haversineKm(liveBus, myStopObj) * 1.25) / liveSpeed) * 60));
    arrivalStop = myStopObj.name;
    arrivalStopTa = myStopObj.nameTa || null;
  }

  useEffect(() => {
    if (arrivalEta == null || !arrivalStop) return;
    if (arrivalEta > NOTIFY_THRESHOLD_MIN) {
      // Bus moved away / new approach later — allow alerting again.
      if (notifiedForRef.current === arrivalStop) notifiedForRef.current = null;
      return;
    }
    if (notifiedForRef.current === arrivalStop) return; // already alerted
    notifiedForRef.current = arrivalStop;
    const msg = `🚌 Bus varudhu! ~${arrivalEta} min — ${arrivalStop}${arrivalStopTa ? ` · ${arrivalStopTa}` : ''}`;
    setToast(msg);
    if (notifyOn && 'Notification' in window && Notification.permission === 'granted') {
      try { new Notification('Arrivo — Bus varudhu! 🚌', { body: msg }); } catch { /* toast still shows */ }
    }
  }, [arrivalEta, arrivalStop, arrivalStopTa, notifyOn]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 15000);
    return () => clearTimeout(t);
  }, [toast]);

  const toggleNotify = async () => {
    if (notifyOn) {
      setNotifyOn(false);
      localStorage.setItem('arrivo_notify', '0');
      return;
    }
    if ('Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission().catch(() => {});
    }
    setNotifyOn(true);
    localStorage.setItem('arrivo_notify', '1');
    if ('Notification' in window && Notification.permission === 'denied') {
      setToast('🔔 Browser notifications blocked — in-app alert mattum varum. Site settings la allow pannunga.');
    } else {
      setToast(`🔔 Notify me ON — bus ${NOTIFY_THRESHOLD_MIN} min kulla vandha alert varum.`);
    }
  };

  // --- Attendance (geofenced: bus kitta irundha dhaan present) ------------
  const todayRecord = attendance.find((a) => a.date === todayISO());
  // Seeded demo rows have no markedAt — only a real mark counts as done.
  const presentToday = todayRecord?.status === 'present' && Boolean(todayRecord?.markedAt);

  // --- Presence tracking (anti-cheat) -------------------------------------
  // Ping the server every 15s with our location; the server starts a
  // 5-minute timer once we are within 25 m of the bus and only then
  // enables attendance. Runs automatically while not marked present.
  const pingPresence = useCallback(async () => {
    try {
      const coords = await getPositionRef.current();
      const status = await api('/api/attendance/presence', { method: 'POST', body: coords });
      setPresence({ ...status, at: Date.now() });
      setPresenceError(null);
    } catch (err) {
      setPresenceError(err.message);
    }
  }, []);

  useEffect(() => {
    if (presentToday) return undefined;
    pingPresence();
    const ping = setInterval(pingPresence, 15000);
    const tick = setInterval(() => setNowTick(Date.now()), 1000);
    return () => { clearInterval(ping); clearInterval(tick); };
  }, [presentToday, pingPresence]);

  // Seconds left, counted down locally between server pings.
  const waitLeftSec = presence
    ? Math.max(0, presence.waitRemainingSec - Math.floor((nowTick - presence.at) / 1000))
    : null;
  const attendanceEligible = Boolean(presence?.near && waitLeftSec === 0);
  const fmtWait = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

  const getPosition = () => new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('Indha browser la location support illa. / Location is not supported in this browser.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) => reject(new Error(
        err.code === err.PERMISSION_DENIED
          ? '📍 Location allow pannunga! Bus kitta irukkinga nu confirm panna location venum. Browser/site settings la location ON pannitu marupadiyum try pannunga. / Please allow location access to mark attendance.'
          : '📍 Location kedakkala, GPS ON panni marupadiyum try pannunga. / Could not get your location — turn on GPS and try again.',
      )),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 },
    );
  });

  getPositionRef.current = getPosition;

  const markAttendance = async () => {
    setMarking(true);
    try {
      setToast('📍 Unga location check panren… / Checking your location…');
      const coords = await getPosition();
      const record = await api('/api/attendance', { method: 'POST', body: coords });
      setAttendance((prev) => [record, ...prev.filter((a) => a.date !== record.date)]);
      setToast(record.alreadyMarked ? '✅ Already marked present today.' : '✅ Attendance marked — present! 🚌');
    } catch (err) {
      setToast(`⚠️ ${err.message}`);
    } finally { setMarking(false); }
  };

  if (loading && !me) return <Spinner label={waking ? '🚌 Server waking up… free server, 30–50 sec aagalam, konjam wait pannunga' : 'Finding your bus…'} />;
  if (error) return <ErrorState error={error} onRetry={load} />;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>👋 Hi, {user?.name?.split(' ')[0] || 'there'}!</h1>
          <p className="muted">Your bus, live on the map.</p>
        </div>
        <div className="row-gap" style={{ marginTop: 0 }}>
          <button className={`btn btn-small ${notifyOn ? 'btn-primary' : 'btn-ghost'}`} onClick={toggleNotify}>
            {notifyOn ? '🔔 Notify me: ON' : '🔕 Notify me'}
          </button>
          <StatusBadge status={me?.status || bus.status} />
        </div>
      </div>

      <div className="stat-grid">
        <StatCard icon="🚌" label="My bus" accent="#7c5cff" value={bus.number || '—'} sub={bus.plate} />
        <StatCard icon="⏱️" label="ETA to next stop" accent="#00c2ff"
          value={me?.etaMinutes != null ? `~${me.etaMinutes} min` : '—'}
          sub={[me?.nextStop, me?.nextStopTa].filter(Boolean).join(' · ') || (lastUpdate ? `updated ${fmtTime(lastUpdate)}` : 'waiting for live update')} />
        <StatCard icon="🎓" label="ETA to college" accent="#ff5c8a"
          value={me?.etaToCollegeMinutes != null ? `~${me.etaToCollegeMinutes} min` : '—'}
          sub="Bharathidasan College · பாரதிதாசன் கல்லூரி" />
        <StatCard icon="🚀" label="Bus speed · வேகம்" accent="#ff7847"
          value={(liveBus?.speed ?? me?.speed) != null ? `${Math.round(liveBus?.speed ?? me?.speed)} km/h` : '—'}
          sub={lastUpdate ? `live · updated ${fmtTime(lastUpdate)}` : 'waiting for live update'} />
        <StatCard icon="🗺️" label="Route" accent="#00e0a4" value={route.name || '—'}
          sub={[route.from, route.to].filter(Boolean).join(' → ')} />
        <StatCard icon="🧑‍✈️" label="Driver" accent="#ffb020" value={driver.name || '—'} sub={driver.phone} />
      </div>

      <section className="card glass">
        <div className="card-head">
          <h3>✅ Attendance · வருகை</h3>
          {presentToday
            ? <StatusBadge status="present" />
            : <span className="badge status-pending">not marked</span>}
        </div>
        <p className="muted">
          {presentToday
            ? `Today: present · marked ${fmtTime(todayRecord.markedAt)}`
            : presenceError
              ? `📍 ${presenceError}`
              : !presence
                ? '📍 Bus kitta irukkingala nu check panren… location allow pannunga. / Checking if you are on the bus…'
                : !presence.near
                  ? `🚌 Bus kitta vaanga — neenga ~${presence.distanceM} m thooram irukkinga. Bus la erina (25 m kulla) 5 nimisha timer start aagum. / You are ~${presence.distanceM} m from the bus.`
                  : attendanceEligible
                    ? '✅ 5 nimisham bus la irundhachu — ippo attendance podalam! / You can mark attendance now.'
                    : `🚌 Bus la irukka confirm aagitu irukku… ${fmtWait(waitLeftSec)} — innum konja neram bus la irunga. / Stay on the bus ${fmtWait(waitLeftSec)} more.`}
        </p>
        <div className="row-gap">
          <button className="btn btn-primary" onClick={markAttendance} disabled={marking || presentToday || !attendanceEligible}>
            {presentToday ? '✅ Present today'
              : marking ? '📍 Location check…'
                : attendanceEligible ? '✋ Mark attendance / வருகை'
                  : presence?.near ? `⏳ Wait ${fmtWait(waitLeftSec)}…` : '🚌 Bus la erunga first'}
          </button>
        </div>
      </section>

      <section className="card glass">
        <h3>📍 Live location</h3>
        <Suspense fallback={<Spinner label="Map loading…" />}><LiveMap buses={buses} stops={stops} height={560} /></Suspense>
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

      {toast && (
        <div className="toast glass arrival-toast" role="alert">
          <strong>{toast}</strong>
          <button className="icon-btn" aria-label="Dismiss" onClick={() => setToast(null)}>✕</button>
        </div>
      )}
    </div>
  );
}
