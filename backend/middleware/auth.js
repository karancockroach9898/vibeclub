const jwt = require('jsonwebtoken');
const User = require('../models/User');

function extractToken(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

async function resolveUser(token) {
  const payload = jwt.verify(token, process.env.JWT_SECRET);
  if (!payload || !payload.userId) return null;
  return User.findById(payload.userId).select('-passwordHash');
}

async function requireAuth(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const user = await resolveUser(token);
    if (!user) {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }
    if (user.isBanned) {
      return res.status(403).json({ error: 'Account is banned' });
    }
    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

async function optionalAuth(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) return next();
    const user = await resolveUser(token);
    if (user && user.isBanned) {
      return res.status(403).json({ error: 'Account is banned' });
    }
    if (user) req.user = user;
    return next();
  } catch {
    return next();
  }
}

function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  if (req.user.isBanned) {
    return res.status(403).json({ error: 'Account is banned' });
  }
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  return next();
}

module.exports = {
  requireAuth,
  optionalAuth,
  requireAdmin,
};
