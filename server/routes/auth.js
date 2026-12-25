const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { store } = require('../data/seed');
const { auth, publicUser, SECRET } = require('../middleware/auth');

const router = express.Router();

// POST /api/auth/login { email, password } -> { token, user }
router.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ message: 'Email and password are required' });
  const user = store.users.find((u) => u.email.toLowerCase() === String(email).toLowerCase());
  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }
  const token = jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    SECRET(),
    { expiresIn: '7d' }
  );
  res.json({ token, user: publicUser(user) });
});

// GET /api/auth/me -> current user
router.get('/me', auth, (req, res) => res.json(publicUser(req.user)));

module.exports = router;
