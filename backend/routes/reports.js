const express = require('express');
const mongoose = require('mongoose');
const Report = require('../models/Report');
const Group = require('../models/Group');
const Message = require('../models/Message');
const Article = require('../models/Article');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const MODEL_MAP = {
  group: Group,
  message: Message,
  article: Article,
};

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const targetType = String(req.body.targetType || '').trim();
    const targetId = String(req.body.targetId || '').trim();
    const reason = String(req.body.reason || '').trim();

    if (!MODEL_MAP[targetType]) {
      return res.status(400).json({ error: 'targetType must be group, message, or article.' });
    }
    if (!mongoose.isValidObjectId(targetId)) {
      return res.status(400).json({ error: 'Invalid targetId.' });
    }
    if (!reason || reason.length > 500) {
      return res.status(400).json({ error: 'Reason is required (max 500 chars).' });
    }

    const exists = await MODEL_MAP[targetType].exists({ _id: targetId });
    if (!exists) {
      return res.status(404).json({ error: `Target ${targetType} not found.` });
    }

    const report = await Report.create({
      reporterId: req.user._id,
      targetType,
      targetId,
      reason,
      status: 'open',
    });

    const io = req.app.get('io');
    if (io) {
      io.emit('admin:changed', { type: 'report', reportId: String(report._id) });
    }

    return res.status(201).json({ report });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
