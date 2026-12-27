const express = require('express');
const mongoose = require('mongoose');
const Article = require('../models/Article');
const Group = require('../models/Group');
const Membership = require('../models/Membership');
const { requireAuth, optionalAuth } = require('../middleware/auth');
const { createNotification } = require('../utils/notify');

const router = express.Router();

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function attachAuthorGroups(articles, currentUser) {
  const authorIds = [
    ...new Set(
      articles
        .map((a) => a.authorId?._id || a.authorId)
        .filter(Boolean)
        .map((id) => String(id))
    ),
  ];

  if (!authorIds.length) return articles.map((a) => ({ ...a, authorGroups: [] }));

  const groups = await Group.find({ creatorId: { $in: authorIds } })
    .sort({ createdAt: -1 })
    .select('title vibeTag stage maxMembers isOpen creatorId')
    .lean();

  const groupIds = groups.map((g) => g._id);
  const countMap = new Map();
  const statusMap = new Map();

  if (groupIds.length) {
    const counts = await Membership.aggregate([
      { $match: { groupId: { $in: groupIds }, status: 'accepted' } },
      { $group: { _id: '$groupId', count: { $sum: 1 } } },
    ]);
    for (const c of counts) countMap.set(String(c._id), c.count);

    if (currentUser) {
      const myRows = await Membership.find({
        groupId: { $in: groupIds },
        userId: currentUser._id,
      })
        .select('groupId status')
        .lean();
      for (const m of myRows) statusMap.set(String(m.groupId), m.status);
    }
  }

  const byAuthor = new Map();
  for (const g of groups) {
    const key = String(g.creatorId);
    if (!byAuthor.has(key)) byAuthor.set(key, []);
    byAuthor.get(key).push({
      ...g,
      memberCount: countMap.get(String(g._id)) || 0,
      myStatus: statusMap.get(String(g._id)) || null,
      isCreator: Boolean(currentUser && key === String(currentUser._id)),
    });
  }

  return articles.map((a) => {
    const key = String(a.authorId?._id || a.authorId);
    return { ...a, authorGroups: byAuthor.get(key) || [] };
  });
}

router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const filter = {};
    const tag = String(req.query.tag || '').trim();
    const q = String(req.query.q || '').trim();
    const sort = req.query.sort === 'popular' ? 'popular' : 'latest';
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(30, Math.max(1, Number(req.query.limit) || 15));

    if (tag) {
      filter.tag = new RegExp(`^${escapeRegex(tag)}$`, 'i');
    }
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ title: rx }, { content: rx }, { tag: rx }];
    }

    const pipeline = [
      { $match: filter },
      {
        $addFields: {
          commentsCount: { $size: { $ifNull: ['$comments', []] } },
          upvotesCount: { $size: { $ifNull: ['$upvotes', []] } },
          isUpvoted: req.user ? { $in: [req.user._id, { $ifNull: ['$upvotes', []] }] } : false,
          excerpt: { $substrCP: [{ $ifNull: ['$content', ''] }, 0, 320] },
        },
      },
      { $sort: sort === 'popular' ? { upvotesCount: -1, createdAt: -1 } : { createdAt: -1 } },
      { $facet: {
        rows: [
          { $skip: (page - 1) * limit },
          { $limit: limit },
          { $lookup: {
            from: 'users',
            localField: 'authorId',
            foreignField: '_id',
            pipeline: [{ $project: { name: 1, vibeTag: 1, skills: 1, avatarColor: 1, avatarVersion: 1, profileSticker: 1, roleBadge: 1 } }],
            as: 'authorId',
          } },
          { $unwind: { path: '$authorId', preserveNullAndEmptyArrays: true } },
          { $project: { content: 0, comments: 0, upvotes: 0 } },
        ],
        total: [{ $count: 'count' }],
      } },
    ];

    const [result] = await Article.aggregate(pipeline);
    const rows = result?.rows || [];
    const total = result?.total?.[0]?.count || 0;
    const articles = await attachAuthorGroups(rows, req.user);
    return res.json({ articles, page, limit, total, hasMore: page * limit < total });
  } catch (err) {
    return next(err);
  }
});

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const title = String(req.body.title || '').trim();
    const content = String(req.body.content || '').trim();
    const tag = String(req.body.tag || '').trim();

    if (!title || title.length > 160) {
      return res.status(400).json({ error: 'Title is required (max 160 chars).' });
    }
    if (!content || content.length > 10000) {
      return res.status(400).json({ error: 'Content is required (max 10000 chars).' });
    }
    if (!tag || tag.length > 40) {
      return res.status(400).json({ error: 'Tag is required (max 40 chars).' });
    }

    const created = await Article.create({
      authorId: req.user._id,
      title,
      content,
      tag,
    });

    const row = await Article.findById(created._id)
      .populate('authorId', 'name vibeTag skills avatarColor avatarVersion profileSticker roleBadge')
      .populate('comments.authorId', 'name avatarColor avatarVersion profileSticker roleBadge')
      .lean();

    const [article] = await attachAuthorGroups([row], req.user);
    const io = req.app.get('io');
    if (io) {
      io.emit('articles:changed', { articleId: String(created._id) });
      io.emit('admin:changed', { type: 'article', articleId: String(created._id) });
    }
    return res.status(201).json({ article });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid article id.' });
    }
    const row = await Article.findById(req.params.id)
      .populate('authorId', 'name vibeTag skills bio avatarColor avatarVersion profileSticker roleBadge')
      .populate('comments.authorId', 'name avatarColor avatarVersion profileSticker roleBadge')
      .lean();
    if (!row) {
      return res.status(404).json({ error: 'Article not found.' });
    }
    const [article] = await attachAuthorGroups([row], req.user);
    return res.json({ article });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/upvote', requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid article id.' });
    }
    const article = await Article.findById(req.params.id);
    if (!article) {
      return res.status(404).json({ error: 'Article not found.' });
    }
    const alreadyUpvoted = article.upvotes.some(
      (userId) => String(userId) === String(req.user._id)
    );
    if (alreadyUpvoted) {
      article.upvotes.pull(req.user._id);
    } else {
      article.upvotes.push(req.user._id);
    }
    await article.save();
    const io = req.app.get('io');
    if (io) io.emit('articles:changed', { articleId: String(article._id) });
    return res.json({
      upvoted: !alreadyUpvoted,
      upvotes: article.upvotes.map(String),
      upvoteCount: article.upvotes.length,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/comments', requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid article id.' });
    }
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!text || text.length > 500) {
      return res.status(400).json({ error: 'Comment must be 1 to 500 characters.' });
    }
    const article = await Article.findById(req.params.id);
    if (!article) {
      return res.status(404).json({ error: 'Article not found.' });
    }
    article.comments.push({ authorId: req.user._id, text });
    await article.save();
    await article.populate('comments.authorId', 'name avatarColor avatarVersion profileSticker roleBadge');
    if (String(article.authorId) !== String(req.user._id)) {
      await createNotification(req.app.get('io'), {
        recipientId: article.authorId,
        type: 'comment',
        text: `${req.user.name} commented on your article "${article.title}".`,
        link: `/articles#article-${article._id}`,
      });
    }
    const io = req.app.get('io');
    if (io) io.emit('articles:changed', { articleId: String(article._id) });
    return res.status(201).json({ comment: article.comments[article.comments.length - 1] });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id/comments/:commentId', requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id) || !mongoose.isValidObjectId(req.params.commentId)) {
      return res.status(400).json({ error: 'Invalid id.' });
    }
    const article = await Article.findById(req.params.id);
    if (!article) {
      return res.status(404).json({ error: 'Article not found.' });
    }
    const comment = article.comments.id(req.params.commentId);
    if (!comment) {
      return res.status(404).json({ error: 'Comment not found.' });
    }
    if (String(comment.authorId) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to delete this comment.' });
    }
    comment.deleteOne();
    await article.save();
    const io = req.app.get('io');
    if (io) io.emit('articles:changed', { articleId: String(article._id) });
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid article id.' });
    }
    const article = await Article.findById(req.params.id);
    if (!article) {
      return res.status(404).json({ error: 'Article not found.' });
    }
    const isAuthor = String(article.authorId) === String(req.user._id);
    if (!isAuthor && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to delete this article.' });
    }
    await article.deleteOne();
    const io = req.app.get('io');
    if (io) {
      io.emit('articles:changed', { articleId: String(req.params.id) });
      io.emit('admin:changed', { type: 'article', articleId: String(req.params.id) });
    }
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
