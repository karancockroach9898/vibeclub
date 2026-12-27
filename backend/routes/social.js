const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/User');
const Follow = require('../models/Follow');
const DirectMessage = require('../models/DirectMessage');
const Notification = require('../models/Notification');
const Group = require('../models/Group');
const Membership = require('../models/Membership');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();
const publicFields = 'name username bio skills vibeTag roleBadge avatarColor avatarVersion coverVersion coverStyle profileSticker portfolioUrl collaboration currentlyBuilding location';
function publicUser(user) {
  if (!user) return null;
  const result = user.toObject ? user.toObject() : { ...user };
  result.username = result.username || 'builder-' + String(result._id);
  return result;
}
function messagePeerIds(message) {
  return [String(message?.sender?._id || message?.sender), String(message?.recipient?._id || message?.recipient)].filter(Boolean);
}
async function notify(req, recipient, type, text, link) {
  const notice = await Notification.create({ recipientId: recipient, type, text, link });
  req.app.get('io')?.to('user:' + recipient).emit('notification:new', notice);
}
router.get('/people', requireAuth, async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 80);
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const filter = { _id: { $ne: req.user._id } };
    if (q) filter.$or = ['name', 'username', 'skills', 'vibeTag'].map((field) => ({ [field]: { $regex: escaped, $options: 'i' } }));
    const users = await User.find(filter).select(publicFields).sort({ createdAt: -1 }).limit(30).lean();
    return res.json({ users: users.map(publicUser) });
  } catch (err) { return next(err); }
});
router.get('/profile/:handle', requireAuth, async (req, res, next) => {
  try {
    const handle = req.params.handle;
    const id = handle.startsWith('builder-') ? handle.slice(8) : '';
    const user = await User.findOne(id && mongoose.isValidObjectId(id) ? { _id: id } : { username: handle.toLowerCase() }).select(publicFields).lean();
    if (!user) return res.sendStatus(404);
    const [followers, following, follows, memberships] = await Promise.all([
      Follow.countDocuments({ following: user._id }), Follow.countDocuments({ follower: user._id }),
      Follow.exists({ follower: req.user._id, following: user._id }),
      Membership.find({ userId: user._id, status: 'accepted' }).select('groupId').lean(),
    ]);
    const rooms = await Group.find({ _id: { $in: memberships.map((m) => m.groupId) } }).select('title vibeTag stage roomTheme roomCoverVersion').limit(30).lean();
    return res.json({ user: publicUser(user), followers, following, follows: Boolean(follows), rooms });
  } catch (err) { return next(err); }
});
router.get('/connections/:type', requireAuth, async (req, res, next) => {
  try {
    if (!['followers', 'following'].includes(req.params.type)) return res.sendStatus(404);
    const incoming = req.params.type === 'followers';
    const rows = await Follow.find({ [incoming ? 'following' : 'follower']: req.user._id })
      .sort({ createdAt: -1 }).limit(100).populate(incoming ? 'follower' : 'following', publicFields).lean();
    return res.json({ users: rows.map((row) => publicUser(row[incoming ? 'follower' : 'following'])).filter(Boolean) });
  } catch (err) { return next(err); }
});
router.post('/follow/:id', requireAuth, async (req, res, next) => {
  try {
    const id = req.params.id;
    if (!mongoose.isValidObjectId(id) || String(id) === String(req.user._id) || !(await User.exists({ _id: id }))) return res.sendStatus(400);
    const pair = { follower: req.user._id, following: id };
    if (await Follow.exists(pair)) {
      await Follow.deleteOne(pair);
      return res.json({ follows: false });
    }
    await Follow.create(pair);
    await notify(req, id, 'follow', req.user.name + ' followed you', '/followers');
    return res.json({ follows: true });
  } catch (err) { return next(err); }
});
router.get('/unread-count', requireAuth, async (req, res, next) => {
  try {
    const count = await DirectMessage.countDocuments({ recipient: req.user._id, read: false });
    return res.json({ count });
  } catch (err) { return next(err); }
});
router.get('/conversations', requireAuth, async (req, res, next) => {
  try {
    const id = req.user._id;
    const [latestRows, unreadRows] = await Promise.all([
      DirectMessage.aggregate([
        { $match: { $or: [{ sender: id }, { recipient: id }] } },
        { $sort: { createdAt: -1 } },
        {
          $group: {
            _id: { $cond: [{ $eq: ['$sender', id] }, '$recipient', '$sender'] },
            last: { $first: {
              _id: '$_id',
              text: { $substrCP: [{ $ifNull: ['$text', ''] }, 0, 180] },
              sender: '$sender',
              recipient: '$recipient',
              read: '$read',
              createdAt: '$createdAt',
              hasAttachment: { $gt: [{ $strLenCP: { $ifNull: ['$attachment.data', ''] } }, 0] },
              attachmentName: '$attachment.name',
            } },
          },
        },
        { $sort: { 'last.createdAt': -1 } },
        { $limit: 100 },
      ]),
      DirectMessage.aggregate([
        { $match: { recipient: id, read: false } },
        { $group: { _id: '$sender', count: { $sum: 1 } } },
      ]),
    ]);
    const unreadMap = new Map(unreadRows.map((row) => [String(row._id), row.count]));
    const users = await User.find({ _id: { $in: latestRows.map((row) => row._id) } }).select(publicFields).lean();
    const byId = new Map(users.map((user) => [String(user._id), user]));
    const conversations = latestRows
      .map((row) => {
        const user = byId.get(String(row._id));
        return user ? { user: publicUser(user), last: row.last, unreadCount: unreadMap.get(String(row._id)) || 0 } : null;
      })
      .filter(Boolean);
    return res.json({ conversations, unreadTotal: unreadRows.reduce((sum, row) => sum + row.count, 0) });
  } catch (err) { return next(err); }
});
router.get('/messages/:id', requireAuth, async (req, res, next) => {
  try {
    const peer = req.params.id, me = req.user._id;
    if (!mongoose.isValidObjectId(peer)) return res.sendStatus(404);
    const user = await User.findById(peer).select(publicFields).lean();
    if (!user) return res.sendStatus(404);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 40));
    const beforeRaw = req.query.before ? Date.parse(req.query.before) : NaN;
    const filter = { $or: [{ sender: me, recipient: peer }, { sender: peer, recipient: me }] };
    if (Number.isFinite(beforeRaw)) {
      filter.createdAt = { $lt: new Date(beforeRaw) };
    }
    const rows = await DirectMessage.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit + 1)
      .select('-attachment.data')
      .lean();
    const hasMore = rows.length > limit;
    const messages = rows.slice(0, limit).reverse();
    const unread = await DirectMessage.updateMany({ sender: peer, recipient: me, read: false }, { $set: { read: true } });
    if (unread.modifiedCount) {
      req.app.get('io')?.to('user:' + peer).to('user:' + me).emit('direct:read', { peerIds: [String(me), String(peer)], readBy: String(me) });
    }
    return res.json({
      user: publicUser(user),
      messages: messages.map((m) => ({ ...m, read: String(m.recipient) === String(me) || m.read })),
      hasMore,
      nextBefore: hasMore ? messages[0]?.createdAt : null,
    });
  } catch (err) { return next(err); }
});
router.post('/messages/:id', requireAuth, async (req, res, next) => {
  try {
    const id = req.params.id, text = String(req.body.text || '').trim();
    const attachment = req.body.attachment;
    if (!mongoose.isValidObjectId(id) || String(id) === String(req.user._id) || !(await User.exists({ _id: id })) || (!text && !attachment) || text.length > 4000) return res.status(400).json({ error: 'Choose a recipient and enter up to 4000 characters.' });
    if (attachment && (typeof attachment.data !== 'string' || attachment.data.length > 700000 || !/^data:[\w.+/-]+;base64,[A-Za-z0-9+/=]+$/.test(attachment.data))) return res.status(400).json({ error: 'Attachment must be under 500 KB.' });
    let replyTo;
    if (req.body.replyTo && mongoose.isValidObjectId(req.body.replyTo)) {
      const prior = await DirectMessage.findById(req.body.replyTo).lean();
      if (prior && [String(prior.sender), String(prior.recipient)].sort().join(':') === [String(req.user._id), id].sort().join(':')) replyTo = prior._id;
    }
    const created = await DirectMessage.create({ sender: req.user._id, recipient: id, text, replyTo,
      attachment: attachment ? { name: String(attachment.name || 'attachment').slice(0, 120), type: String(attachment.type || '').slice(0, 100), data: attachment.data } : undefined });
    const message = await DirectMessage.findById(created._id)
      .populate('sender', publicFields)
      .populate('recipient', publicFields)
      .lean();
    const payload = { ...message, peerIds: [String(req.user._id), String(id)] };
    req.app.get('io')?.to('user:' + id).to('user:' + req.user._id).emit('direct:message', payload);
    await notify(req, id, 'message', 'New message from ' + req.user.name, '/messages/' + req.user._id);
    return res.status(201).json({ message });
  } catch (err) { return next(err); }
});
router.patch('/messages/:peer/:id', requireAuth, async (req, res, next) => {
  try {
    const { peer, id } = req.params;
    if (!mongoose.isValidObjectId(peer) || !mongoose.isValidObjectId(id)) return res.sendStatus(404);
    const message = await DirectMessage.findOne({ _id: id, $or: [
      { sender: req.user._id, recipient: peer }, { sender: peer, recipient: req.user._id },
    ] });
    if (!message) return res.sendStatus(404);
    if (req.body.emoji) {
      const emoji = String(req.body.emoji);
      if (!['👍', '❤️', '🔥', '👏'].includes(emoji)) return res.sendStatus(400);
      const exists = message.reactions.some((r) => String(r.user) === String(req.user._id) && r.emoji === emoji);
      if (exists) message.reactions = message.reactions.filter((r) => !(String(r.user) === String(req.user._id) && r.emoji === emoji));
      else message.reactions.push({ user: req.user._id, emoji });
    } else {
      if (String(message.sender) !== String(req.user._id)) return res.sendStatus(403);
      const text = String(req.body.text || '').trim();
      if (!text || text.length > 4000) return res.sendStatus(400);
      message.text = text;
    }
    await message.save();
    const payload = { ...message.toObject(), peerIds: [String(req.user._id), String(peer)] };
    req.app.get('io')?.to('user:' + peer).to('user:' + req.user._id).emit('direct:message', payload);
    return res.json({ message: payload });
  } catch (err) { return next(err); }
});
router.delete('/messages/:peer/:id', requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.sendStatus(404);
    const result = await DirectMessage.deleteOne({ _id: req.params.id, sender: req.user._id, recipient: req.params.peer });
    if (!result.deletedCount) return res.sendStatus(404);
    req.app.get('io')?.to('user:' + req.params.peer).to('user:' + req.user._id)
      .emit('direct:message', { deleted: req.params.id, peerIds: [String(req.user._id), String(req.params.peer)] });
    return res.json({ ok: true });
  } catch (err) { return next(err); }
});
module.exports = router;
