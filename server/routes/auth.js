// POST /api/auth/register, POST /api/auth/login, GET /api/auth/me
const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { signToken, requireAuth } = require('../middleware/auth');
const { validateRegister, validateLogin, str } = require('../utils/validation');
const { httpError, assertValid } = require('../utils/http');

const router = express.Router();

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, createdAt: u.created_at });

router.post('/register', async (req, res) => {
  assertValid(validateRegister(req.body));
  const name = str(req.body.name);
  const email = str(req.body.email).toLowerCase();

  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) {
    throw httpError(409, 'This email is already registered.', { email: 'Email already used.' });
  }
  const passwordHash = await bcrypt.hash(req.body.password, 10);
  const info = db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)').run(name, email, passwordHash);
  const user = db.prepare('SELECT id, name, email, created_at FROM users WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
});

router.post('/login', async (req, res) => {
  assertValid(validateLogin(req.body));
  const email = str(req.body.email).toLowerCase();
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  // Same message whether the email or the password is wrong, so emails can't be probed.
  const ok = user && (await bcrypt.compare(String(req.body.password), user.password_hash));
  if (!ok) throw httpError(401, 'Email or password is incorrect.');
  res.json({ token: signToken(user), user: publicUser(user) });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

module.exports = router;
