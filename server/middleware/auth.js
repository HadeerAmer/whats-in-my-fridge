// JWT authentication middleware.
//  - requireAuth: rejects the request with 401 when there is no valid token.
//  - optionalAuth: sets req.user when a valid token is present, otherwise continues as a guest.
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const db = require('../db');

let JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  // Development fallback so the app still starts; tokens stop working after a restart.
  JWT_SECRET = crypto.randomBytes(32).toString('hex');
  console.warn('[auth] JWT_SECRET is not set in server/.env, so a temporary secret is being used.');
}
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

const findUser = db.prepare('SELECT id, name, email, created_at FROM users WHERE id = ?');

function signToken(user) {
  return jwt.sign({ sub: user.id }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

// Returns the user for the request's Bearer token, or null.
function userFromRequest(req) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return null;
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    return findUser.get(payload.sub) || null;
  } catch {
    return null;
  }
}

function requireAuth(req, res, next) {
  const user = userFromRequest(req);
  if (!user) return res.status(401).json({ error: 'Please log in to continue.' });
  req.user = user;
  next();
}

function optionalAuth(req, res, next) {
  req.user = userFromRequest(req);
  next();
}

module.exports = { signToken, requireAuth, optionalAuth };
