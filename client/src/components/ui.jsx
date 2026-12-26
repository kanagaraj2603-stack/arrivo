import { useEffect, useRef, useState } from 'react';
import { fmtDate, idOf } from '../lib/api.js';

export const Spinner = ({ label = 'Loading…' }) => (
  <div className="state glass"><div className="spinner" /><p>{label}</p></div>
);

export function ErrorState({ error, onRetry }) {
  return (
    <div className="state glass error-state">
      <div className="state-icon">{error?.offline ? '🔌' : '⚠️'}</div>
      <h3>{error?.offline ? 'Backend not reachable' : 'Something went wrong'}</h3>
      <p>{error?.message || String(error)}</p>
      {error?.offline && <p className="muted">The frontend is fine — start the API server on port 5000 and retry.</p>}
      {onRetry && <button className="btn btn-primary" onClick={onRetry}>↻ Retry</button>}
    </div>
  );
}

/** Count-up animation for values containing a number ("~10 min", "83%"). */
function useAnimatedValue(value) {
  const text = value == null ? '—' : String(value);
  const match = text.match(/^(.*?)(\d+(?:\.\d+)?)(.*)$/);
  const target = match ? parseFloat(match[2]) : null;
  const [shown, setShown] = useState(target ?? 0);
  const firstRef = useRef(true);
  useEffect(() => {
    if (target == null) return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setShown(target);
      return undefined;
    }
    const from = firstRef.current ? 0 : shown;
    firstRef.current = false;
    if (from === target) { setShown(target); return undefined; }
    const start = performance.now();
    const dur = 900;
    let raf;
    const step = (now) => {
      const t = Math.min(1, (now - start) / dur);
      const e = 1 - Math.pow(1 - t, 3);
      setShown(from + (target - from) * e);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);
  if (!match) return text;
  const decimals = (match[2].split('.')[1] || '').length;
  return `${match[1]}${shown.toFixed(decimals)}${match[3]}`;
}

export const StatCard = ({ icon, label, value, sub, accent }) => {
  const animated = useAnimatedValue(value);
  return (
    <div className="stat-card glass" style={{ '--accent': accent }}>
      <div className="stat-icon">{icon}</div>
      <div>
        <div className="stat-value">{animated}</div>
        <div className="stat-label">{label}</div>
        {sub && <div className="stat-sub">{sub}</div>}
      </div>
    </div>
  );
};

export const StatusBadge = ({ status }) => {
  const s = String(status || 'unknown').toLowerCase().replace(/\s+/g, '-');
  return <span className={`badge status-${s}`}>{status || '—'}</span>;
};

export function StopsTimeline({ stops = [], highlight }) {
  if (!stops.length) return <p className="muted">No stops listed for this route yet.</p>;
  return (
    <ol className="timeline">
      {stops.map((stop, i) => (
        <li key={i} className={highlight && stop.name === highlight ? 'mine' : ''}>
          <span className={`timeline-dot${stop.branch ? ' branch' : ''}`}>{stop.number ?? i + 1}</span>
          <div>
            <strong>{stop.name || `Stop ${i + 1}`}</strong>
            {stop.nameTa && <span className="stop-ta"> {stop.nameTa}</span>}
            {stop.branch && <span className="badge"> branch</span>}
            {highlight && stop.name === highlight && <span className="badge badge-student"> your stop</span>}
            {stop.time && <small>{stop.time}</small>}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function AnnouncementsList({ items = [] }) {
  if (!items.length) return <p className="muted">No announcements yet.</p>;
  return (
    <div className="ann-list">
      {items.map((a) => (
        <article key={idOf(a) || a.title} className={`ann glass priority-${String(a.priority || 'normal').toLowerCase()}`}>
          <div className="ann-head">
            <strong>📢 {a.title || 'Announcement'}</strong>
            <span className="badge">{a.priority || 'normal'}</span>
          </div>
          <p>{a.message}</p>
          <small className="muted">{fmtDate(a.date || a.createdAt)}</small>
        </article>
      ))}
    </div>
  );
}
