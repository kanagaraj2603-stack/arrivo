import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { getSocket } from '../lib/api.js';

const NAV = {
  admin: [
    ['/admin', '📊', 'Dashboard'],
    ['/admin/buses', '🚌', 'Buses'],
    ['/admin/routes', '🗺️', 'Routes'],
    ['/admin/students', '🎓', 'Students'],
    ['/admin/drivers', '🧑‍✈️', 'Drivers'],
    ['/admin/attendance', '✅', 'Attendance'],
    ['/admin/fuel', '⛽', 'Fuel'],
    ['/admin/maintenance', '🔧', 'Maintenance'],
    ['/admin/announcements', '📢', 'Announcements'],
  ],
  student: [['/student', '🚌', 'My Bus']],
  driver: [['/driver', '🧭', 'My Trip']],
};

export default function Layout() {
  const { user, logout, theme, toggleTheme } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const links = NAV[user?.role] || NAV.student;

  // Live announcement toast for every role
  useEffect(() => {
    const socket = getSocket();
    const onAnnouncement = (a) => {
      setToast(a);
      setTimeout(() => setToast(null), 8000);
    };
    socket.on('announcement', onAnnouncement);
    return () => socket.off('announcement', onAnnouncement);
  }, []);

  const doLogout = () => { logout(); navigate('/login'); };

  return (
    <div className="shell">
      <div className="orb orb-a" /><div className="orb orb-b" /><div className="orb orb-c" />
      <aside className={`sidebar glass ${open ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">A</div>
          <div>
            <strong>Arrivo</strong>
            <small>Smart College Transport</small>
          </div>
        </div>
        <nav>
          {links.map(([to, icon, label]) => (
            <NavLink key={to} to={to} end={to === '/admin'} onClick={() => setOpen(false)}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <span>{icon}</span>{label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="user-chip">
            <div className="avatar">{(user?.name || '?').slice(0, 1).toUpperCase()}</div>
            <div>
              <strong>{user?.name || 'User'}</strong>
              <small>{user?.email}</small>
              <span className={`badge badge-${user?.role}`}>{user?.role}</span>
            </div>
          </div>
          <button className="btn btn-ghost btn-block" onClick={doLogout}>⎋ Log out</button>
        </div>
      </aside>

      <main className="main">
        <header className="topbar glass">
          <button className="icon-btn menu-btn" onClick={() => setOpen((o) => !o)} aria-label="Menu">☰</button>
          <div className="topbar-title">
            <strong>Arrivo</strong>
            <span className="live-dot" /> <small>Live tracking</small>
          </div>
          <button className="icon-btn" onClick={toggleTheme} aria-label="Toggle theme" title="Toggle light / dark">
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>
        </header>
        <div className="content"><Outlet /></div>
      </main>

      {toast && (
        <div className="toast glass" role="status">
          <strong>📢 {toast.title || 'Announcement'}</strong>
          <p>{toast.message}</p>
          <button className="icon-btn" onClick={() => setToast(null)}>✕</button>
        </div>
      )}
    </div>
  );
}
