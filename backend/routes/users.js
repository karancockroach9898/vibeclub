const express = require('express');
const mongoose = require('mongoose');
const Article = require('../models/Article');
const Group = require('../models/Group');
const Membership = require('../models/Membership');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
const PROFILE_FIELDS = [
  'name',
  'bio',
  'skills',
  'vibeTag',
  'currentlyBuilding',
  'location',
  'roleBadge',
  'avatarColor',
];
const FIELD_LIMITS = {
  name: 80,
  bio: 500,
  vibeTag: 40,
  currentlyBuilding: 160,
  location: 100,
  roleBadge: 40,
};

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const [memberships, articles, savedGroupItems, savedArticleItems] = await Promise.all([
      Membership.find({ userId: req.user._id, status: 'accepted' })
        .select('groupId')
        .lean(),
      Article.find({ authorId: req.user._id }).sort({ createdAt: -1 }).lean(),
      Group.find({ _id: { $in: req.user.savedGroups || [] } })
        .select('title vibeTag stage')
        .lean(),
      Article.find({ _id: { $in: req.user.savedArticles || [] } })
        .select('title tag createdAt')
        .lean(),
    ]);
    const groups = await Group.find({
      _id: { $in: memberships.map((membership) => membership.groupId) },
    })
      .sort({ createdAt: -1 })
      .populate('creatorId', 'name avatarColor roleBadge')
      .lean();

    return res.json({
      user: req.user.toJSON(),
      groups,
      articles,
      savedGroups: req.user.savedGroups || [],
      savedArticles: req.user.savedArticles || [],
      savedGroupItems,
      savedArticleItems,
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/me', requireAuth, async (req, res, next) => {
  try {
    const body = req.body || {};
    for (const field of PROFILE_FIELDS) {
      if (!Object.prototype.hasOwnProperty.call(body, field)) continue;
      const value = body[field];

      if (field === 'skills') {
        if (!Array.isArray(value) || value.length > 30 ||
            value.some((skill) => typeof skill !== 'string' || skill.trim().length > 40)) {
          return res.status(400).json({ error: 'Skills must be an array of up to 30 strings (max 40 chars each).' });
        }
        req.user.skills = value.map((skill) => skill.trim()).filter(Boolean);
        continue;
      }

      if (typeof value !== 'string') {
        return res.status(400).json({ error: `${field} must be a string.` });
      }
      const cleanValue = value.trim();
      if (field === 'name' && !cleanValue) {
        return res.status(400).json({ error: 'Name is required.' });
      }
      if (cleanValue.length > FIELD_LIMITS[field]) {
        return res.status(400).json({ error: `${field} must be ${FIELD_LIMITS[field]} characters or fewer.` });
      }
      if (field === 'avatarColor' && !/^#[0-9A-Fa-f]{6}$/.test(cleanValue)) {
        return res.status(400).json({ error: 'avatarColor must be a six-digit hex color.' });
      }
      req.user[field] = cleanValue;
    }

    await req.user.save();
    return res.json({ user: req.user.toJSON() });
  } catch (err) {
    return next(err);
  }
});

router.post('/me/save-group/:groupId', requireAuth, async (req, res, next) => {
  try {
    const { groupId } = req.params;
    if (!mongoose.isValidObjectId(groupId)) {
      return res.status(400).json({ error: 'Invalid group id.' });
    }
    if (!(await Group.exists({ _id: groupId }))) {
      return res.status(404).json({ error: 'Group not found.' });
    }
    const savedGroups = [...(req.user.savedGroups || [])];
    const isSaved = savedGroups.some((id) => String(id) === String(groupId));
    req.user.savedGroups = isSaved
      ? savedGroups.filter((id) => String(id) !== String(groupId))
      : [...savedGroups, groupId];
    await req.user.save();
    return res.json({
      savedGroups: req.user.savedGroups.map(String),
      savedArticles: (req.user.savedArticles || []).map(String),
      saved: !isSaved,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/me/save-article/:articleId', requireAuth, async (req, res, next) => {
  try {
    const { articleId } = req.params;
    if (!mongoose.isValidObjectId(articleId)) {
      return res.status(400).json({ error: 'Invalid article id.' });
    }
    if (!(await Article.exists({ _id: articleId }))) {
      return res.status(404).json({ error: 'Article not found.' });
    }
    const savedArticles = [...(req.user.savedArticles || [])];
    const isSaved = savedArticles.some((id) => String(id) === String(articleId));
    req.user.savedArticles = isSaved
      ? savedArticles.filter((id) => String(id) !== String(articleId))
      : [...savedArticles, articleId];
    await req.user.save();
    return res.json({
      savedGroups: (req.user.savedGroups || []).map(String),
      savedArticles: req.user.savedArticles.map(String),
      saved: !isSaved,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
