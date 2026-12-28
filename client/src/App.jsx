import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, homeForRole, useAuth } from './context/AuthContext.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import { RESOURCES } from './lib/resources.js';

// Lazy-load role pages (and with them Leaflet) so the login screen
// doesn't download the map/admin code up front.
const AdminDashboard = lazy(() => import('./pages/AdminDashboard.jsx'));
const ResourcePage = lazy(() => import('./pages/ResourcePage.jsx'));
const StudentView = lazy(() => import('./pages/StudentView.jsx'));
const DriverView = lazy(() => import('./pages/DriverView.jsx'));

function Protected({ roles, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={homeForRole(user.role)} replace />;
  return children;
}

function RootRedirect() {
  const { user } = useAuth();
  return <Navigate to={user ? homeForRole(user.role) : '/login'} replace />;
}

const pageFallback = (
  <div className="state glass"><div className="spinner" /><p>Loading…</p></div>
);

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={pageFallback}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/" element={<RootRedirect />} />
            <Route element={<Protected><Layout /></Protected>}>
              <Route path="/admin" element={<Protected roles={['admin']}><AdminDashboard /></Protected>} />
              {Object.keys(RESOURCES).map((key) => (
                <Route key={key} path={`/admin/${key}`}
                  element={<Protected roles={['admin']}><ResourcePage resource={key} /></Protected>} />
              ))}
              <Route path="/student" element={<Protected roles={['student']}><StudentView /></Protected>} />
              <Route path="/driver" element={<Protected roles={['driver']}><DriverView /></Protected>} />
            </Route>
            <Route path="*" element={<RootRedirect />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}
