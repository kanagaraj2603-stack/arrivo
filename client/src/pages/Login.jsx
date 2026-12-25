import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { homeForRole, useAuth } from '../context/AuthContext.jsx';

const DEMO = [
  { role: 'admin', icon: '🛡️', label: 'Admin', email: 'admin@arrivo.edu', password: 'admin123' },
  { role: 'student', icon: '🎓', label: 'Student', email: 'student@arrivo.edu', password: 'student123' },
  { role: 'driver', icon: '🧑‍✈️', label: 'Driver', email: 'driver@arrivo.edu', password: 'driver123' },
];

export default function Login() {
  const { user, login, theme, toggleTheme } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={homeForRole(user.role)} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError(null); setBusy(true);
    try {
      const loggedIn = await login(email.trim(), password);
      navigate(homeForRole(loggedIn.role), { replace: true });
    } catch (err) {
      setError(err);
    } finally { setBusy(false); }
  };

  const quickFill = (d) => { setEmail(d.email); setPassword(d.password); setError(null); };

  return (
    <div className="login-page">
      <div className="orb orb-a" /><div className="orb orb-b" /><div className="orb orb-c" />
      <button className="icon-btn login-theme" onClick={toggleTheme} aria-label="Toggle theme">
        {theme === 'dark' ? '☀️' : '🌙'}
      </button>
      <div className="login-grid">
        <section className="login-hero">
          <div className="brand-mark big">A</div>
          <h1>Arrivo</h1>
          <p className="tagline">Smart College Transport Management System</p>
          <ul className="hero-points">
            <li>🚌 Live bus tracking on the map</li>
            <li>⏱️ Real-time ETA for every stop</li>
            <li>📢 Instant announcements &amp; trip updates</li>
          </ul>
        </section>

        <form className="login-card glass" onSubmit={submit}>
          <h2>Welcome back</h2>
          <p className="muted">Sign in to track your bus in real time.</p>

          <label>Email
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="you@college.edu" autoComplete="email" />
          </label>
          <label>Password
            <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••" autoComplete="current-password" />
          </label>

          {error && (
            <div className="alert alert-error">
              {error.offline ? '🔌 ' : '⚠️ '}{error.message}
            </div>
          )}

          <button className="btn btn-primary btn-block btn-lg" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in →'}
          </button>

          <div className="divider"><span>demo accounts — tap to fill</span></div>
          <div className="demo-row">
            {DEMO.map((d) => (
              <button type="button" key={d.role} className="btn btn-ghost demo-btn" onClick={() => quickFill(d)}>
                {d.icon} {d.label}
              </button>
            ))}
          </div>
          <p className="muted small">Quick-fill uses the seeded demo credentials; edit them if your seed data differs.</p>
        </form>
      </div>
    </div>
  );
}
