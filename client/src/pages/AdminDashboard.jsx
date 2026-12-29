import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, asList, fmtTime, getSocket, idOf, mergeBusLocation } from '../lib/api.js';
import LiveMap from '../components/LiveMap.jsx';
import { AnnouncementsList, ErrorState, Spinner, StatCard, StatusBadge } from '../components/ui.jsx';

/** Pick a stat from the flexible /api/dashboard/stats payload. */
const pick = (stats, keys) => {
  for (const k of keys) if (stats?.[k] != null) return stats[k];
  return undefined;
};

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [buses, setBuses] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [route1Stops, setRoute1Stops] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [socketLive, setSocketLive] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [statsData, busData, annData, routeData, attData] = await Promise.all([
        api('/api/dashboard/stats').catch(() => null),
        api('/api/buses'),
        api('/api/announcements').catch(() => []),
        api('/api/routes/route1').catch(() => null),
        api('/api/attendance').catch(() => []), // admin: today's records
      ]);
      setAttendance(asList(attData));
      setRoute1Stops(routeData?.stops || []);
      setStats(statsData);
      setBuses(asList(busData));
      setAnnouncements(asList(annData));
    } catch (err) { setError(err); } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const socket = getSocket();
    const onLoc = (loc) => setBuses((prev) => mergeBusLocation(prev, loc));
    const onAnn = (a) => setAnnouncements((prev) => [a, ...prev]);
    const onConnect = () => setSocketLive(true);
    const onDisconnect = () => setSocketLive(false);
    const onAttendance = (record) => setAttendance((prev) => (
      prev.some((a) => a.id === record.id)
        ? prev.map((a) => (a.id === record.id ? record : a))
        : [record, ...prev]
    ));
    socket.on('busLocation', onLoc);
    socket.on('announcement', onAnn);
    socket.on('attendance', onAttendance);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    setSocketLive(socket.connected);
    return () => {
      socket.off('busLocation', onLoc); socket.off('announcement', onAnn); socket.off('attendance', onAttendance);
      socket.off('connect', onConnect); socket.off('disconnect', onDisconnect);
    };
  }, []);

  if (loading) return <Spinner label="Loading dashboard…" />;
  if (error) return <ErrorState error={error} onRetry={load} />;

  const running = buses.filter((b) => String(b.status).toLowerCase() === 'running').length;
  const presentToday = attendance.filter((a) => a.status === 'present');
  const cards = [
    { icon: '🚌', label: 'Total buses', accent: '#7c5cff', value: pick(stats, ['totalBuses', 'buses', 'busCount']) ?? buses.length, sub: `${running} running now` },
    { icon: '🗺️', label: 'Routes', accent: '#00c2ff', value: pick(stats, ['totalRoutes', 'routes', 'routeCount']) },
    { icon: '🎓', label: 'Students', accent: '#00e0a4', value: pick(stats, ['totalStudents', 'students', 'studentCount']) },
    { icon: '🧑‍✈️', label: 'Drivers', accent: '#ffb020', value: pick(stats, ['totalDrivers', 'drivers', 'driverCount']) },
    { icon: '✅', label: 'Present today', accent: '#ff5c8a', value: pick(stats, ['presentToday', 'attendanceToday', 'present']), sub: stats?.attendancePercentage != null ? `${stats.attendancePercentage}% attendance` : undefined },
    { icon: '🔧', label: 'In maintenance', accent: '#ff7847', value: pick(stats, ['maintenanceBuses', 'maintenance', 'inMaintenance', 'maintenanceCount']) ?? buses.filter((b) => String(b.status).toLowerCase() === 'maintenance').length, sub: stats?.pendingMaintenance != null ? `${stats.pendingMaintenance} jobs pending` : undefined },
  ];

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>📊 Admin Dashboard</h1>
          <p className="muted">Fleet overview &amp; live tracking</p>
        </div>
        <span className={`badge ${socketLive ? 'status-running' : 'status-idle'}`}>
          {socketLive ? '● Live socket connected' : '○ Socket reconnecting…'}
        </span>
      </div>

      <div className="stat-grid">
        {cards.map((c) => <StatCard key={c.label} {...c} />)}
      </div>

      <section className="card glass">
        <div className="card-head">
          <h3>🗺️ Live fleet map — Route 1 · Bharathidasan College ⇄ Pallagoundapalayam</h3>
          <Link className="btn btn-small btn-ghost" to="/admin/buses">Manage buses →</Link>
        </div>
        <LiveMap buses={buses} stops={route1Stops} height={560} />
      </section>

      <div className="two-col">
        <section className="card glass">
          <h3>🚌 Fleet status</h3>
          {buses.length === 0 ? <p className="muted">No buses yet — add one from the Buses page.</p> : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Bus</th><th>Plate</th><th>Status</th><th>Speed</th><th>ETA</th></tr></thead>
                <tbody>
                  {buses.map((b) => (
                    <tr key={idOf(b)}>
                      <td><strong>{b.number || '—'}</strong></td>
                      <td>{b.plate || '—'}</td>
                      <td><StatusBadge status={b.status} /></td>
                      <td>{b.speed != null ? `${Math.round(b.speed)} km/h` : '—'}</td>
                      <td>{b.etaMinutes != null ? `~${b.etaMinutes} min` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card glass">
          <div className="card-head">
            <h3>📢 Latest announcements</h3>
            <Link className="btn btn-small btn-ghost" to="/admin/announcements">Manage →</Link>
          </div>
          <AnnouncementsList items={announcements.slice(0, 4)} />
        </section>
      </div>

      <section className="card glass">
        <div className="card-head">
          <h3>✅ Attendance today · வருகை — {presentToday.length} present</h3>
          <Link className="btn btn-small btn-ghost" to="/admin/attendance">Manage →</Link>
        </div>
        {attendance.length === 0 ? <p className="muted">No attendance marked yet today.</p> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Student</th><th>Department</th><th>Bus</th><th>Status</th><th>Marked</th></tr></thead>
              <tbody>
                {attendance.map((a) => (
                  <tr key={idOf(a)}>
                    <td><strong>{a.studentName || a.studentId || '—'}</strong></td>
                    <td>{a.department || '—'}</td>
                    <td>{a.busNumber != null ? `Bus ${a.busNumber}` : (a.busId || '—')}</td>
                    <td><StatusBadge status={a.status} /></td>
                    <td>{a.markedAt ? fmtTime(a.markedAt) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
