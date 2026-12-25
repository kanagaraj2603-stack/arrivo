const jwt = require('jsonwebtoken');
const { store } = require('../data/seed');

const SECRET = () => process.env.JWT_SECRET || 'arrivo-demo-secret-change-me';

// Verify "Authorization: Bearer <token>" and attach the user to req.
function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'No token provided' });
  try {
    const payload = jwt.verify(token, SECRET());
    const user = store.users.find((u) => u.id === payload.id);
    if (!user) return res.status(401).json({ message: 'User no longer exists' });
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

// Role gate, e.g. requireRole('admin') or requireRole('driver', 'admin').
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: `Access denied: requires role ${roles.join(' or ')}` });
    }
    next();
  };
}

// Strip the password hash before sending a user to the client.
function publicUser(u) {
  if (!u) return null;
  const { password, ...rest } = u;
  return rest;
}

module.exports = { auth, requireRole, publicUser, SECRET };
