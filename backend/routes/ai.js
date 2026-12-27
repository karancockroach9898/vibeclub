const express = require('express');
const Group = require('../models/Group');
const Membership = require('../models/Membership');
const { requireAuth } = require('../middleware/auth');
const { recommendGroups, startupHelper } = require('../utils/gemini');
const AiUsage = require('../models/AiUsage');

const router = express.Router();
const DAILY_LIMIT = Math.max(1, Number(process.env.AI_DAILY_LIMIT) || 20);
function usageKey(userId) { return String(userId) + ':' + new Date().toISOString().slice(0, 10); }
router.get('/usage', requireAuth, async (req, res, next) => {
  try {
    const usage = await AiUsage.findById(usageKey(req.user._id)).lean();
    return res.json({ limit: DAILY_LIMIT, used: usage?.count || 0 });
  } catch (err) { return next(err); }
});

router.post('/', requireAuth, async (req, res) => {
  let reservedKey;
  try {
    const mode = String(req.body.mode || '').trim();
    const query = String(req.body.query || '').trim();
    const action = String(req.body.action || 'plan').trim();

    if (!['match', 'startup'].includes(mode)) {
      return res.status(400).json({ error: 'Mode must be "match" or "startup".' });
    }
    if (!query || query.length > 1000) {
      return res.status(400).json({ error: 'Query is required (max 1000 chars).' });
    }
    const key = usageKey(req.user._id);
    await AiUsage.updateOne({ _id: key }, { $setOnInsert: { count: 0, expiresAt: new Date(Date.now() + 172800000) } }, { upsert: true });
    const reservation = await AiUsage.findOneAndUpdate({ _id: key, count: { $lt: DAILY_LIMIT } }, { $inc: { count: 1 } }, { new: true });
    if (!reservation) return res.status(429).json({ error: 'Daily AI allowance reached. Try again after UTC midnight.' });
    reservedKey = key;

    if (mode === 'match') {
      const openGroups = await Group.find({ isOpen: true })
        .sort({ createdAt: -1 })
        .limit(30)
        .select('title description vibeTag stage maxMembers')
        .lean();

      const groupIds = openGroups.map((g) => g._id);
      const countMap = new Map();
      if (groupIds.length) {
        const counts = await Membership.aggregate([
          { $match: { groupId: { $in: groupIds }, status: 'accepted' } },
          { $group: { _id: '$groupId', count: { $sum: 1 } } },
        ]);
        for (const c of counts) countMap.set(String(c._id), c.count);
      }

      const available = openGroups
        .map((g) => {
          const memberCount = countMap.get(String(g._id)) || 0;
          return {
            _id: g._id,
            title: g.title,
            description: g.description,
            vibeTag: g.vibeTag,
            stage: g.stage,
            maxMembers: g.maxMembers,
            memberCount,
            spotsLeft: Math.max(0, g.maxMembers - memberCount),
          };
        })
        .filter((g) => g.spotsLeft > 0);

      const reply = await recommendGroups(query, available);
      return res.json({ mode, reply, openGroups: available.slice(0, 10), usage: { limit: DAILY_LIMIT, used: reservation.count } });
    }

    const reply = await startupHelper(query, action);
    return res.json({ mode, action, reply, usage: { limit: DAILY_LIMIT, used: reservation.count } });
  } catch (err) {
    if (reservedKey) await AiUsage.updateOne({ _id: reservedKey }, { $inc: { count: -1 } }).catch(() => {});
    const status = err.status || 500;
    return res.status(status).json({ error: err.message || 'AI request failed.' });
  }
});

module.exports = router;
