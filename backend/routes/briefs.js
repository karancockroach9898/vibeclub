const express = require('express');
const crypto = require('crypto');
const Bookmark = require('../models/Bookmark');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();
const feeds = [
  { category: 'Business', source: 'BBC News', url: 'https://feeds.bbci.co.uk/news/business/rss.xml' },
  { category: 'Technology', source: 'BBC News', url: 'https://feeds.bbci.co.uk/news/technology/rss.xml' },
  { category: 'Science', source: 'BBC News', url: 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml' },
];
let cache = { time: 0, items: [] };
let pending;
function plain(value = '') {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(Number(n), 0x10ffff)))
    .replace(/\s+/g, ' ').trim();
}
function tag(item, name) {
  return plain(item.match(new RegExp('<' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + name + '>', 'i'))?.[1] || '');
}
function itemId(url) { return crypto.createHash('sha256').update(url).digest('hex').slice(0, 16); }
async function load() {
  if (Date.now() - cache.time < 600000 && cache.items.length) return cache.items;
  if (pending) return pending;
  pending = (async () => {
    const results = await Promise.allSettled([
      ...feeds.map(async (feed) => {
        const response = await fetch(feed.url, { signal: AbortSignal.timeout(7000) });
        if (!response.ok) throw new Error('Feed unavailable');
        const xml = await response.text();
        return [...xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)].slice(0, 12).map((match) => {
          const item = match[1], url = tag(item, 'link');
          return { id: itemId(url), title: tag(item, 'title'), summary: tag(item, 'description').slice(0, 360), url, date: tag(item, 'pubDate'), category: feed.category, source: feed.source };
        }).filter((item) => /^https?:\/\//i.test(item.url) && item.title);
      }),
      (async () => {
        const response = await fetch('https://remoteok.com/api', { signal: AbortSignal.timeout(7000) });
        if (!response.ok) throw new Error('Jobs unavailable');
        const jobs = await response.json();
        return jobs.filter((job) => job.position && /intern(ship)?\b/i.test(job.position)).slice(0, 12).map((job) => ({
          id: itemId(job.url || ''), title: job.position, summary: [job.company, job.location, ...(job.tags || []).slice(0, 4)].filter(Boolean).join(' · '),
          url: job.url, date: job.date, category: 'Internships', source: 'Remote OK',
        })).filter((item) => /^https?:\/\//i.test(item.url || ''));
      })(),
    ]);
    const unique = new Map();
    for (const item of results.flatMap((result) => result.status === 'fulfilled' ? result.value : [])) {
      const key = item.title.toLowerCase().replace(/\s+/g, ' ').trim();
      if (!unique.has(key)) unique.set(key, item);
    }
    const items = [...unique.values()].sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0));
    if (items.length) cache = { time: Date.now(), items };
    return items.length ? items : cache.items;
  })();
  try { return await pending; } finally { pending = null; }
}
router.get('/', async (_req, res, next) => {
  try {
    const items = await load();
    if (!items.length) return res.status(503).json({ error: 'News sources are temporarily unavailable.' });
    return res.json({ items });
  } catch (err) { return next(err); }
});

router.get('/bookmarks', requireAuth, async (req, res, next) => {
  try {
    const rows = await Bookmark.find({ user: req.user._id, kind: 'news' })
      .sort({ createdAt: -1 })
      .limit(100)
      .select('-_id -__v -user -kind')
      .lean();
    return res.json({ items: rows.map((row) => ({ ...row, id: row.itemId, saved: true })) });
  } catch (err) { return next(err); }
});

router.post('/:id/bookmark', requireAuth, async (req, res, next) => {
  try {
    const id = String(req.params.id || '').slice(0, 64);
    if (!id) return res.status(400).json({ error: 'Invalid news item id.' });
    const existing = await Bookmark.findOne({ user: req.user._id, kind: 'news', itemId: id }).lean();
    if (existing) {
      await Bookmark.deleteOne({ _id: existing._id });
      return res.json({ saved: false });
    }
    const src = req.body && typeof req.body === 'object' ? req.body : {};
    await Bookmark.create({
      user: req.user._id,
      kind: 'news',
      itemId: id,
      title: String(src.title || '').slice(0, 300),
      url: String(src.url || '').slice(0, 600),
      source: String(src.source || '').slice(0, 120),
      category: String(src.category || '').slice(0, 60),
      summary: String(src.summary || '').slice(0, 800),
      image: String(src.image || '').slice(0, 600),
      date: String(src.date || ''),
    });
    return res.status(201).json({ saved: true });
  } catch (err) { return next(err); }
});

module.exports = router;
