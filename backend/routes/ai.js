const express = require('express');
const Group = require('../models/Group');
const Membership = require('../models/Membership');
const { requireAuth } = require('../middleware/auth');
const { recommendGroups, startupHelper } = require('../utils/gemini');

const router = express.Router();

router.post('/', requireAuth, async (req, res) => {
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
      return res.json({ mode, reply, openGroups: available.slice(0, 10) });
    }

    const reply = await startupHelper(query, action);
    return res.json({ mode, action, reply });
  } catch (err) {
    const status = err.status || 500;
    return res.status(status).json({ error: err.message || 'AI request failed.' });
  }
});

module.exports = router;
