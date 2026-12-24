const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/User');
const Group = require('../models/Group');
const Membership = require('../models/Membership');
const Message = require('../models/Message');
const Article = require('../models/Article');
const Report = require('../models/Report');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth, requireAdmin);

router.get('/overview', async (_req, res, next) => {
  try {
    const [users, groups, requests, messages, articles, openReports, totalReports] =
      await Promise.all([
        User.countDocuments(),
        Group.countDocuments(),
        Membership.countDocuments({ status: 'pending' }),
        Message.countDocuments(),
        Article.countDocuments(),
        Report.countDocuments({ status: 'open' }),
        Report.countDocuments(),
      ]);

    return res.json({
      counts: {
        users,
        groups,
        requests,
        messages,
        articles,
        openReports,
        totalReports,
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/reports', async (req, res, next) => {
  try {
    const status = String(req.query.status || '').trim();
    const filter = ['open', 'resolved'].includes(status) ? { status } : {};

    const reports = await Report.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('reporterId', 'name email')
      .lean();

    const groupIds = reports.filter((r) => r.targetType === 'group').map((r) => r.targetId);
    const messageIds = reports.filter((r) => r.targetType === 'message').map((r) => r.targetId);
    const articleIds = reports.filter((r) => r.targetType === 'article').map((r) => r.targetId);

    const [groups, messages, articles] = await Promise.all([
      groupIds.length ? Group.find({ _id: { $in: groupIds } }).select('title vibeTag').lean() : [],
      messageIds.length ? Message.find({ _id: { $in: messageIds } }).select('text groupId').lean() : [],
      articleIds.length ? Article.find({ _id: { $in: articleIds } }).select('title tag').lean() : [],
    ]);

    const previewMap = new Map();
    for (const g of groups) previewMap.set(`group:${g._id}`, g.title);
    for (const m of messages) previewMap.set(`message:${m._id}`, m.text.slice(0, 120));
    for (const a of articles) previewMap.set(`article:${a._id}`, a.title);

    const enriched = reports.map((r) => ({
      ...r,
      targetPreview: previewMap.get(`${r.targetType}:${r.targetId}`) || '[deleted]',
    }));

    return res.json({ reports: enriched });
  } catch (err) {
    return next(err);
  }
});

router.patch('/reports/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid report id.' });
    }
    const status = req.body.status === 'open' ? 'open' : 'resolved';
    const report = await Report.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );
    if (!report) {
      return res.status(404).json({ error: 'Report not found.' });
    }
    const io = req.app.get('io');
    if (io) {
      io.emit('admin:changed', { type: 'report', reportId: String(report._id) });
    }
    return res.json({ report });
  } catch (err) {
    return next(err);
  }
});

router.get('/users', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    const filter = {};
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: rx }, { email: rx }];
    }
    const users = await User.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .select('-passwordHash')
      .lean();
    return res.json({ users });
  } catch (err) {
    return next(err);
  }
});

router.patch('/users/:id/ban', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid user id.' });
    }
    if (String(req.params.id) === String(req.user._id)) {
      return res.status(400).json({ error: 'Cannot ban yourself.' });
    }
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }
    user.isBanned =
      req.body.isBanned !== undefined ? Boolean(req.body.isBanned) : !user.isBanned;
    await user.save();
    const io = req.app.get('io');
    if (io) {
      if (user.isBanned) {
        io.in(`user:${String(user._id)}`).disconnectSockets(true);
      }
      io.emit('admin:changed', { type: 'user', userId: String(user._id) });
    }
    return res.json({ user: user.toJSON() });
  } catch (err) {
    return next(err);
  }
});

router.get('/groups', async (_req, res, next) => {
  try {
    const groups = await Group.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('creatorId', 'name email')
      .lean();

    const groupIds = groups.map((g) => g._id);
    const counts = groupIds.length
      ? await Membership.aggregate([
          { $match: { groupId: { $in: groupIds }, status: 'accepted' } },
          { $group: { _id: '$groupId', count: { $sum: 1 } } },
        ])
      : [];
    const countMap = new Map(counts.map((c) => [String(c._id), c.count]));

    return res.json({
      groups: groups.map((g) => ({
        ...g,
        memberCount: countMap.get(String(g._id)) || 0,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/articles', async (_req, res, next) => {
  try {
    const articles = await Article.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('authorId', 'name email')
      .lean();
    return res.json({ articles });
  } catch (err) {
    return next(err);
  }
});

router.get('/messages', async (_req, res, next) => {
  try {
    const messages = await Message.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('senderId', 'name email')
      .populate('groupId', 'title')
      .lean();
    return res.json({ messages });
  } catch (err) {
    return next(err);
  }
});

router.delete('/groups/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid group id.' });
    }
    const group = await Group.findByIdAndDelete(req.params.id);
    if (!group) {
      return res.status(404).json({ error: 'Group not found.' });
    }
    await Promise.all([
      Membership.deleteMany({ groupId: group._id }),
      Message.deleteMany({ groupId: group._id }),
      Report.updateMany(
        { targetType: 'group', targetId: group._id, status: 'open' },
        { status: 'resolved' }
      ),
    ]);
    const io = req.app.get('io');
    if (io) {
      const gKey = String(group._id);
      const cKey = String(group.creatorId?._id || group.creatorId);
      io.to(`group:${gKey}`).to(`user:${cKey}`).emit('group:updated', { groupId: gKey });
      io.emit('groups:changed', { groupId: gKey });
      io.emit('admin:changed', { type: 'group', groupId: gKey });
    }
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

router.delete('/articles/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid article id.' });
    }
    const article = await Article.findByIdAndDelete(req.params.id);
    if (!article) {
      return res.status(404).json({ error: 'Article not found.' });
    }
    await Report.updateMany(
      { targetType: 'article', targetId: article._id, status: 'open' },
      { status: 'resolved' }
    );
    const io = req.app.get('io');
    if (io) {
      io.emit('articles:changed', { articleId: String(article._id) });
      io.emit('admin:changed', { type: 'article', articleId: String(article._id) });
    }
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

router.delete('/messages/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid message id.' });
    }
    const message = await Message.findByIdAndDelete(req.params.id);
    if (!message) {
      return res.status(404).json({ error: 'Message not found.' });
    }
    await Report.updateMany(
      { targetType: 'message', targetId: message._id, status: 'open' },
      { status: 'resolved' }
    );
    const io = req.app.get('io');
    if (io) {
      const gKey = String(message.groupId?._id || message.groupId);
      io.to(`group:${gKey}`).emit('group:updated', { groupId: gKey });
      io.emit('admin:changed', { type: 'message', messageId: String(message._id) });
    }
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
