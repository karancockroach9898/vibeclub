const express = require('express');
const crypto = require('crypto');
const mongoose = require('mongoose');
const Group = require('../models/Group');
const Membership = require('../models/Membership');
const Message = require('../models/Message');
const { createNotification } = require('../utils/notify');
const { requireAuth, optionalAuth } = require('../middleware/auth');

const router = express.Router();

const VALID_STAGES = ['Idea', 'Building', 'Launched'];

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isValidId(id) {
  return mongoose.isValidObjectId(id);
}

function toId(val) {
  if (!val) return '';
  return String(val._id || val);
}

function emitGroupUpdate(req, { groupId, creatorId, userId } = {}) {
  const io = req.app.get('io');
  if (!io) return;
  const gKey = toId(groupId);
  const cKey = toId(creatorId);
  const uKey = toId(userId);
  const rooms = new Set();
  if (gKey) rooms.add(`group:${gKey}`);
  if (cKey) rooms.add(`user:${cKey}`);
  if (uKey) rooms.add(`user:${uKey}`);
  if (rooms.size) {
    let emitter = io;
    for (const room of rooms) {
      emitter = emitter.to(room);
    }
    emitter.emit('group:updated', { groupId: gKey });
  }
  io.emit('groups:changed', { groupId: gKey });
  io.emit('admin:changed', { type: 'group', groupId: gKey });
}

router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const filter = {};
    const q = String(req.query.q || '').trim();
    const vibeTag = String(req.query.vibeTag || '').trim();
    const stage = String(req.query.stage || '').trim();
    const openOnly = req.query.openOnly === 'true';
    const mine = req.query.mine === 'true';

    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ title: rx }, { description: rx }, { vibeTag: rx }];
    }
    if (vibeTag) {
      filter.vibeTag = new RegExp(`^${escapeRegex(vibeTag)}$`, 'i');
    }
    if (stage && VALID_STAGES.includes(stage)) {
      filter.stage = stage;
    }
    if (openOnly) {
      filter.isOpen = true;
    }
    if (mine) {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required.' });
      }
      const memberships = await Membership.find({
        userId: req.user._id,
        status: 'accepted',
      })
        .select('groupId')
        .lean();
      filter._id = { $in: memberships.map((m) => m.groupId) };
    }

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 50));

    const [rows, total] = await Promise.all([
      Group.aggregate([
        { $match: filter },
        { $sort: { createdAt: -1 } },
        { $skip: (page - 1) * limit },
        { $limit: limit },
        { $lookup: {
          from: 'users',
          localField: 'creatorId',
          foreignField: '_id',
          pipeline: [{ $project: { name: 1, vibeTag: 1, skills: 1, avatarColor: 1, avatarVersion: 1, profileSticker: 1, roleBadge: 1, location: 1, currentlyBuilding: 1 } }],
          as: 'creatorId',
        } },
        { $unwind: { path: '$creatorId', preserveNullAndEmptyArrays: true } },
        { $lookup: {
          from: 'memberships',
          localField: '_id',
          foreignField: 'groupId',
          pipeline: [
            { $match: { status: 'accepted' } },
            { $sort: { createdAt: 1 } },
            { $limit: 4 },
            { $lookup: {
              from: 'users',
              localField: 'userId',
              foreignField: '_id',
              pipeline: [{ $project: { name: 1, avatarColor: 1, avatarVersion: 1, profileSticker: 1 } }],
              as: 'user',
            } },
            { $unwind: '$user' },
            { $replaceRoot: { newRoot: '$user' } },
          ],
          as: 'memberPreviews',
        } },
        { $lookup: {
          from: 'memberships',
          localField: '_id',
          foreignField: 'groupId',
          pipeline: [
            { $match: { status: 'accepted' } },
            { $count: 'count' },
          ],
          as: 'memberCountInfo',
        } },
        ...(req.user ? [{
          $lookup: {
            from: 'memberships',
            localField: '_id',
            foreignField: 'groupId',
            pipeline: [
              { $match: { userId: req.user._id } },
              { $limit: 1 },
              { $project: { status: 1, _id: 0 } },
            ],
            as: 'myMembership',
          },
        }] : []),
        { $addFields: {
          memberCount: { $ifNull: [{ $first: '$memberCountInfo.count' }, 0] },
          myStatus: req.user ? { $ifNull: [{ $first: '$myMembership.status' }, null] } : null,
        } },
        { $project: { memberCountInfo: 0, myMembership: 0 } },
      ]),
      Group.countDocuments(filter),
    ]);
    const enriched = rows.map((g) => {
      const creatorObjId = g.creatorId?._id || g.creatorId;
      return {
        ...g,
        isCreator: Boolean(req.user && String(creatorObjId) === String(req.user._id)),
      };
    });

    return res.json({ groups: enriched, page, limit, total, hasMore: page * limit < total });
  } catch (err) {
    return next(err);
  }
});

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const title = String(req.body.title || '').trim();
    const description = String(req.body.description || '').trim();
    const vibeTag = String(req.body.vibeTag || '').trim();
    const stage = VALID_STAGES.includes(req.body.stage) ? req.body.stage : 'Idea';
    const rawMax = Number(req.body.maxMembers);
    const maxMembers = Number.isFinite(rawMax)
      ? Math.min(100, Math.max(2, Math.floor(rawMax)))
      : 8;
    const isOpen = req.body.isOpen !== undefined ? Boolean(req.body.isOpen) : true;

    if (!title || title.length > 120) {
      return res.status(400).json({ error: 'Title is required (max 120 chars).' });
    }
    if (!description || description.length > 2000) {
      return res.status(400).json({ error: 'Description is required (max 2000 chars).' });
    }
    if (!vibeTag || vibeTag.length > 40) {
      return res.status(400).json({ error: 'Vibe tag is required (max 40 chars).' });
    }

    const videoRoomId = crypto.randomBytes(6).toString('hex');
    const appearance = {};
    if (req.body.roomTheme && ['violet', 'ocean', 'sunset', 'forest'].includes(req.body.roomTheme)) appearance.roomTheme = req.body.roomTheme;
    for (const [field, version] of [['roomCover', 'roomCoverVersion'], ['roomLogo', 'roomLogoVersion']]) {
      const value = req.body[field];
      if (!value) continue;
      if (typeof value !== 'string' || value.length > 400000 || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value)) {
        return res.status(400).json({ error: 'Invalid room image.' });
      }
      appearance[field] = value;
      appearance[version] = String(Date.now());
    }
    const group = await Group.create({
      title,
      description,
      vibeTag,
      stage,
      maxMembers,
      isOpen,
      creatorId: req.user._id,
      videoRoomId,
      ...appearance,
    });

    await Membership.create({
      groupId: group._id,
      userId: req.user._id,
      introNote: 'Group creator',
      status: 'accepted',
    });

    const populated = await Group.findById(group._id)
      .populate('creatorId', 'name vibeTag skills avatarColor avatarVersion profileSticker roleBadge location currentlyBuilding')
      .lean();

    emitGroupUpdate(req, { groupId: group._id, creatorId: req.user._id });

    return res.status(201).json({
      group: {
        ...populated,
        memberCount: 1,
        myStatus: 'accepted',
        isCreator: true,
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id/art/:kind', async (req, res, next) => {
  try {
    const { id, kind } = req.params;
    if (!isValidId(id) || !['cover', 'logo'].includes(kind)) return res.sendStatus(404);
    const field = kind === 'cover' ? 'roomCover' : 'roomLogo';
    const version = kind === 'cover' ? 'roomCoverVersion' : 'roomLogoVersion';
    const group = await Group.findById(id).select('+' + field + ' ' + version).lean();
    if (!group?.[field] || req.query.v !== group[version]) return res.sendStatus(404);
    const match = group[field].match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) return res.sendStatus(404);
    res.type('image/' + match[1]);
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    return res.send(Buffer.from(match[2], 'base64'));
  } catch (err) { return next(err); }
});

router.patch('/:id/appearance', requireAuth, async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return res.sendStatus(404);
    const group = await Group.findById(req.params.id);
    if (!group) return res.sendStatus(404);
    if (String(group.creatorId) !== String(req.user._id)) return res.sendStatus(403);
    const { roomTheme, roomCover, roomLogo } = req.body;
    if (roomTheme !== undefined) {
      if (!['violet', 'ocean', 'sunset', 'forest'].includes(roomTheme)) return res.status(400).json({ error: 'Invalid theme.' });
      group.roomTheme = roomTheme;
    }
    for (const [field, value, version] of [['roomCover', roomCover, 'roomCoverVersion'], ['roomLogo', roomLogo, 'roomLogoVersion']]) {
      if (value === undefined) continue;
      if (typeof value !== 'string' || value.length > 400000 || (value && !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value))) return res.status(400).json({ error: 'Invalid image.' });
      group[field] = value;
      group[version] = value ? String(Date.now()) : '';
    }
    await group.save();
    emitGroupUpdate(req, { groupId: group._id, creatorId: group.creatorId });
    return res.json({ roomTheme: group.roomTheme, roomCoverVersion: group.roomCoverVersion, roomLogoVersion: group.roomLogoVersion });
  } catch (err) { return next(err); }
});

router.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid group id.' });
    }

    const group = await Group.findById(req.params.id)
      .populate('creatorId', 'name vibeTag skills bio avatarColor avatarVersion profileSticker roleBadge location currentlyBuilding')
      .lean();
    if (!group) {
      return res.status(404).json({ error: 'Group not found.' });
    }

    const memberCount = await Membership.countDocuments({
      groupId: group._id,
      status: 'accepted',
    });

    let myStatus = null;
    let isCreator = false;
    let members = [];

    if (req.user) {
      const creatorObjId = group.creatorId?._id || group.creatorId;
      isCreator = String(creatorObjId) === String(req.user._id);
      const myMembership = await Membership.findOne({
        groupId: group._id,
        userId: req.user._id,
      })
        .select('status')
        .lean();
      myStatus = myMembership?.status || null;

      if (myStatus === 'accepted' || req.user.role === 'admin') {
        const accepted = await Membership.find({
          groupId: group._id,
          status: 'accepted',
        })
          .sort({ createdAt: 1 })
          .populate('userId', 'name skills vibeTag bio avatarColor avatarVersion profileSticker roleBadge location currentlyBuilding')
          .lean();

        members = accepted
          .filter((m) => m.userId)
          .map((m) => ({
            _id: m.userId._id,
            name: m.userId.name,
            skills: m.userId.skills,
            vibeTag: m.userId.vibeTag,
            bio: m.userId.bio,
            avatarColor: m.userId.avatarColor,
            avatarVersion: m.userId.avatarVersion,
            profileSticker: m.userId.profileSticker,
            roleBadge: m.userId.roleBadge,
            location: m.userId.location,
            currentlyBuilding: m.userId.currentlyBuilding,
            joinedAt: m.createdAt,
            isCreator: String(m.userId._id) === String(creatorObjId),
          }));
      }
    }

    return res.json({
      group: {
        ...group,
        memberCount,
        myStatus,
        isCreator,
        members,
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', requireAuth, async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid group id.' });
    }

    const group = await Group.findById(req.params.id);
    if (!group) {
      return res.status(404).json({ error: 'Group not found.' });
    }
    if (String(group.creatorId) !== String(req.user._id)) {
      return res.status(403).json({ error: 'Only the group creator can update this group.' });
    }

    if (req.body.isOpen !== undefined) {
      group.isOpen = Boolean(req.body.isOpen);
    }
    if (req.body.title !== undefined) {
      const title = String(req.body.title).trim();
      if (!title || title.length > 120) {
        return res.status(400).json({ error: 'Invalid title.' });
      }
      group.title = title;
    }
    if (req.body.description !== undefined) {
      const description = String(req.body.description).trim();
      if (!description || description.length > 2000) {
        return res.status(400).json({ error: 'Invalid description.' });
      }
      group.description = description;
    }
    if (req.body.vibeTag !== undefined) {
      const vibeTag = String(req.body.vibeTag).trim();
      if (!vibeTag || vibeTag.length > 40) {
        return res.status(400).json({ error: 'Invalid vibeTag.' });
      }
      group.vibeTag = vibeTag;
    }
    if (req.body.stage !== undefined) {
      if (!VALID_STAGES.includes(req.body.stage)) {
        return res.status(400).json({ error: 'Invalid stage.' });
      }
      group.stage = req.body.stage;
    }
    if (req.body.maxMembers !== undefined) {
      const maxMembers = Number(req.body.maxMembers);
      if (!Number.isFinite(maxMembers) || maxMembers < 2 || maxMembers > 100) {
        return res.status(400).json({ error: 'maxMembers must be between 2 and 100.' });
      }
      group.maxMembers = Math.floor(maxMembers);
    }

    await group.save();
    const memberCount = await Membership.countDocuments({
      groupId: group._id,
      status: 'accepted',
    });

    emitGroupUpdate(req, { groupId: group._id, creatorId: group.creatorId });

    return res.json({
      group: {
        ...group.toObject(),
        memberCount,
        myStatus: 'accepted',
        isCreator: true,
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/join', requireAuth, async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid group id.' });
    }

    const introNote = String(req.body.introNote || '').trim();
    if (!introNote || introNote.length > 300) {
      return res.status(400).json({ error: 'A 1-line intro note is required (max 300 chars).' });
    }

    const group = await Group.findById(req.params.id).lean();
    if (!group) {
      return res.status(404).json({ error: 'Group not found.' });
    }
    if (!group.isOpen) {
      return res.status(400).json({ error: 'This group is currently closed to new requests.' });
    }

    const acceptedCount = await Membership.countDocuments({
      groupId: group._id,
      status: 'accepted',
    });
    if (acceptedCount >= group.maxMembers) {
      return res.status(400).json({ error: 'This group is already full.' });
    }

    const existing = await Membership.findOne({
      groupId: group._id,
      userId: req.user._id,
    });
    if (existing) {
      if (existing.status === 'accepted') {
        return res.status(409).json({ error: 'You are already a member of this group.' });
      }
      if (existing.status === 'pending') {
        return res.status(409).json({ error: 'Your join request is already pending.' });
      }
      existing.introNote = introNote;
      existing.status = 'pending';
      await existing.save();
      await createNotification(req.app.get('io'), {
        recipientId: group.creatorId,
        type: 'request',
        text: `${req.user.name} requested to join ${group.title}.`,
        link: `/groups/${group._id}`,
      });
      emitGroupUpdate(req, {
        groupId: group._id,
        creatorId: group.creatorId,
        userId: req.user._id,
      });
      return res.status(201).json({ membership: existing });
    }

    const membership = await Membership.create({
      groupId: group._id,
      userId: req.user._id,
      introNote,
      status: 'pending',
    });

    await createNotification(req.app.get('io'), {
      recipientId: group.creatorId,
      type: 'request',
      text: `${req.user.name} requested to join ${group.title}.`,
      link: `/groups/${group._id}`,
    });
    emitGroupUpdate(req, {
      groupId: group._id,
      creatorId: group.creatorId,
      userId: req.user._id,
    });

    return res.status(201).json({ membership });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'Join request already exists.' });
    }
    return next(err);
  }
});

router.get('/:id/requests', requireAuth, async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid group id.' });
    }

    const group = await Group.findById(req.params.id).select('creatorId').lean();
    if (!group) {
      return res.status(404).json({ error: 'Group not found.' });
    }
    if (String(group.creatorId) !== String(req.user._id)) {
      return res.status(403).json({ error: 'Only the group creator can view join requests.' });
    }

    const status = String(req.query.status || 'pending');
    const filter = { groupId: group._id };
    if (['pending', 'accepted', 'rejected'].includes(status)) {
      filter.status = status;
    }

    const requests = await Membership.find(filter)
      .sort({ createdAt: 1 })
      .populate('userId', 'name skills vibeTag bio avatarColor avatarVersion profileSticker roleBadge location currentlyBuilding')
      .lean();

    return res.json({ requests });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/requests/:membershipId', requireAuth, async (req, res, next) => {
  try {
    if (!isValidId(req.params.id) || !isValidId(req.params.membershipId)) {
      return res.status(400).json({ error: 'Invalid id.' });
    }

    const nextStatus = String(req.body.status || '');
    if (!['accepted', 'rejected'].includes(nextStatus)) {
      return res.status(400).json({ error: 'Status must be accepted or rejected.' });
    }

    const group = await Group.findById(req.params.id).lean();
    if (!group) {
      return res.status(404).json({ error: 'Group not found.' });
    }
    if (String(group.creatorId) !== String(req.user._id)) {
      return res.status(403).json({ error: 'Only the group creator can manage requests.' });
    }

    const membership = await Membership.findOne({
      _id: req.params.membershipId,
      groupId: group._id,
    });
    if (!membership) {
      return res.status(404).json({ error: 'Request not found.' });
    }
    if (membership.status !== 'pending') {
      return res.status(400).json({ error: 'Request has already been processed.' });
    }

    if (nextStatus === 'accepted') {
      if (!group.isOpen) {
        return res.status(400).json({ error: 'Cannot accept while group is closed.' });
      }
      const acceptedCount = await Membership.countDocuments({
        groupId: group._id,
        status: 'accepted',
      });
      if (acceptedCount >= group.maxMembers) {
        return res.status(400).json({ error: 'Group has reached maxMembers limit.' });
      }
    }

    membership.status = nextStatus;
    await membership.save();
    await createNotification(req.app.get('io'), {
      recipientId: membership.userId,
      type: nextStatus,
      text: `Your request to join ${group.title} was ${nextStatus}.`,
      link: `/groups/${group._id}`,
    });

    const memberCount = await Membership.countDocuments({
      groupId: group._id,
      status: 'accepted',
    });

    emitGroupUpdate(req, {
      groupId: group._id,
      creatorId: group.creatorId,
      userId: membership.userId,
    });

    return res.json({ membership, memberCount });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id/members/:userId', requireAuth, async (req, res, next) => {
  try {
    if (!isValidId(req.params.id) || !isValidId(req.params.userId)) {
      return res.status(400).json({ error: 'Invalid id.' });
    }

    const group = await Group.findById(req.params.id).select('creatorId').lean();
    if (!group) {
      return res.status(404).json({ error: 'Group not found.' });
    }

    const isCreator = String(group.creatorId) === String(req.user._id);
    const isSelf = String(req.params.userId) === String(req.user._id);
    if (!isCreator && !isSelf) {
      return res.status(403).json({ error: 'Not authorized to remove this member.' });
    }
    if (String(req.params.userId) === String(group.creatorId)) {
      return res.status(400).json({ error: 'Group creator cannot be removed.' });
    }

    const removed = await Membership.findOneAndDelete({
      groupId: group._id,
      userId: req.params.userId,
    });
    if (!removed) {
      return res.status(404).json({ error: 'Member not found.' });
    }

    const memberCount = await Membership.countDocuments({
      groupId: group._id,
      status: 'accepted',
    });

    emitGroupUpdate(req, {
      groupId: group._id,
      creatorId: group.creatorId,
      userId: req.params.userId,
    });

    return res.json({ ok: true, memberCount });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id/messages', requireAuth, async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid group id.' });
    }

    const membership = await Membership.findOne({
      groupId: req.params.id,
      userId: req.user._id,
      status: 'accepted',
    }).lean();

    if (!membership) {
      return res.status(403).json({ error: 'Accepted membership required to access room messages.' });
    }

    const rows = await Message.find({ groupId: req.params.id })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate('senderId', 'name vibeTag avatarColor avatarVersion profileSticker')
      .lean();

    return res.json({ messages: rows.reverse() });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
