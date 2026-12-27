const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const crypto = require('crypto');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

function parseSkills(input) {
  if (Array.isArray(input)) {
    return [...new Set(input.map((s) => String(s).trim()).filter(Boolean))].slice(0, 15);
  }
  if (typeof input === 'string') {
    return [...new Set(input.split(',').map((s) => s.trim()).filter(Boolean))].slice(0, 15);
  }
  return [];
}

function signToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

function isAdminEmail(email) {
  const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  return Boolean(adminEmail) && email === adminEmail;
}

router.post('/signup', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const vibeTag = String(req.body.vibeTag || '').trim().slice(0, 40);
    const bio = String(req.body.bio || '').trim().slice(0, 500);
    const skills = parseSkills(req.body.skills);

    if (!name || name.length > 80) {
      return res.status(400).json({ error: 'Valid name is required (max 80 chars).' });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Valid email is required.' });
    }
    if (password.length < 6 || password.length > 128) {
      return res.status(400).json({ error: 'Password must be 6 to 128 characters.' });
    }

    const existing = await User.findOne({ email }).lean();
    if (existing) {
      return res.status(409).json({ error: 'Email is already registered.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      username: (name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'builder') + '-' + crypto.randomBytes(5).toString('hex'),
      email,
      passwordHash,
      skills,
      vibeTag,
      bio,
      role: isAdminEmail(email) ? 'admin' : 'user',
    });

    const token = signToken(user._id);
    return res.status(201).json({ token, user: user.toJSON() });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'Email is already registered.' });
    }
    return next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    if (user.isBanned) {
      return res.status(403).json({ error: 'Account is banned.' });
    }

    const token = signToken(user._id);
    return res.json({ token, user: user.toJSON() });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: req.user });
});

router.patch('/me', requireAuth, async (req, res, next) => {
  try {
    const updates = {};
    if (req.body.name !== undefined) {
      const name = String(req.body.name).trim();
      if (!name || name.length > 80) {
        return res.status(400).json({ error: 'Valid name is required (max 80 chars).' });
      }
      updates.name = name;
    }
    if (req.body.skills !== undefined) {
      updates.skills = parseSkills(req.body.skills);
    }
    if (req.body.vibeTag !== undefined) {
      updates.vibeTag = String(req.body.vibeTag).trim().slice(0, 40);
    }
    if (req.body.bio !== undefined) {
      updates.bio = String(req.body.bio).trim().slice(0, 500);
    }

    const user = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    });
    return res.json({ user });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
