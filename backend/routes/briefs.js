const express = require('express');
const crypto = require('crypto');
const { XMLParser } = require('fast-xml-parser');
const Bookmark = require('../models/Bookmark');
const { optionalAuth, requireAuth } = require('../middleware/auth');
const router = express.Router();

const feeds = [
  { category: 'Business', source: 'BBC News', url: 'https://feeds.bbci.co.uk/news/business/rss.xml' },
  { category: 'Technology', source: 'BBC News', url: 'https://feeds.bbci.co.uk/news/technology/rss.xml' },
  { category: 'Science', source: 'BBC News', url: 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml' },
];

const CACHE_TTL = 600000;
const MAX_ITEMS = 100;
const NAMED_ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  mdash: '—', ndash: '–', hellip: '…', lsquo: '‘', rsquo: '’',
  ldquo: '“', rdquo: '”', laquo: '«', raquo: '»', copy: '©',
  trade: '™', reg: '®', euro: '€', pound: '£', yen: '¥', cent: '¢',
  bull: '•', middot: '·', sect: '§', deg: '°', plusmn: '±',
  times: '×', divide: '÷',
};

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  cdataPropName: '__cdata',
  trimValues: true,
  parseTagValue: false,
  processEntities: true,
});

let cache = { time: 0, items: [] };
let pending;

function decodeEntities(value) {
  return String(value || '')
    .replace(/&#(x[0-9a-f]+|\d+);/gi, (_, code) => {
      const point = code[0].toLowerCase() === 'x' ? parseInt(code.slice(1), 16) : parseInt(code, 10);
      return Number.isFinite(point) && point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : '';
    })
    .replace(/&([a-z]+);/gi, (match, name) => NAMED_ENTITIES[name.toLowerCase()] ?? match)
    .replace(/&amp;/gi, '&');
}

function plain(value) {
  const raw = Array.isArray(value) ? value.map(plain).join(' ') : value;
  const text = typeof raw === 'object' && raw !== null
    ? (raw.__cdata ?? raw['#text'] ?? '')
    : raw;
  return decodeEntities(String(text ?? '').replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function textOf(item, name) {
  const key = Object.keys(item).find((k) => k.toLowerCase() === name.toLowerCase());
  return plain(key ? item[key] : '');
}

function linkOf(item) {
  const links = [item.link].flat().filter(Boolean);
  for (const link of links) {
    if (typeof link === 'object') {
      const rel = String(link['@_rel'] || '');
      if (rel && rel !== 'alternate') continue;
      const href = safeExternalUrl(link['@_href'] || link['@_url']);
      if (href) return href;
    } else {
      const href = safeExternalUrl(link);
      if (href) return href;
    }
  }
  return safeExternalUrl(textOf(item, 'guid') || item.guid?.['#text'] || item.id);
}

function imageOf(item) {
  const mediaGroup = item['media:group'] || {};
  const candidates = [
    item['media:content'],
    item['media:thumbnail'],
    mediaGroup['media:content'],
    mediaGroup['media:thumbnail'],
    item.enclosure,
    item.image,
  ].flat().filter(Boolean);
  for (const candidate of candidates) {
    const url = typeof candidate === 'string'
      ? candidate
      : (candidate['@_url'] || candidate.url || candidate['@_href'] || candidate.href || '');
    const type = typeof candidate === 'object' && candidate
      ? (candidate['@_type'] || candidate['@_medium'] || candidate.medium || '')
      : '';
    if (/^https?:\/\//i.test(url) && (!type || /image/i.test(type))) return String(url).slice(0, 600);
  }
  return '';
}

function itemId(url) {
  return crypto.createHash('sha256').update(String(url || '')).digest('hex').slice(0, 16);
}

function safeExternalUrl(value) {
  const url = String(value || '').trim();
  return /^https?:\/\//i.test(url) ? url.slice(0, 600) : '';
}

function parseFeed(xml, feed) {
  const doc = parser.parse(xml);
  const channel = doc?.rss?.channel || doc?.['rdf:RDF']?.channel || doc?.feed || {};
  const items = [channel.item || channel.entry].flat().filter(Boolean).slice(0, 12);
  return items.map((entry) => {
    const link = linkOf(entry);
    const title = textOf(entry, 'title');
    const description = textOf(entry, 'description') || textOf(entry, 'summary') || textOf(entry, 'content:encoded');
    return {
      id: itemId(link),
      title: title.slice(0, 300),
      summary: description.slice(0, 360),
      url: link,
      date: textOf(entry, 'pubDate') || textOf(entry, 'published') || textOf(entry, 'updated'),
      category: feed.category,
      source: feed.source,
      image: imageOf(entry),
    };
  }).filter((item) => item.url && item.title);
}

function parseJobs(payload) {
  const jobs = Array.isArray(payload) ? payload.slice(1) : [];
  return jobs.filter((job) => job && job.position && /intern(ship)?\b/i.test(job.position))
    .slice(0, 12)
    .map((job) => ({
      id: itemId(job.url || job.position),
      title: String(job.position).slice(0, 300),
      summary: [job.company, job.location, ...(Array.isArray(job.tags) ? job.tags.slice(0, 4) : [])]
        .filter(Boolean).join(' · ').slice(0, 360),
      url: safeExternalUrl(job.url),
      date: String(job.date || ''),
      category: 'Internships',
      source: 'Remote OK',
      image: '',
    }))
    .filter((item) => item.url);
}

async function load({ force = false } = {}) {
  if (!force && cache.items.length && Date.now() - cache.time < CACHE_TTL) return cache.items;
  if (pending && !force) return pending;
  pending = (async () => {
    const results = await Promise.allSettled([
      ...feeds.map(async (feed) => {
        const response = await fetch(feed.url, { signal: AbortSignal.timeout(7000) });
        if (!response.ok) throw new Error('Feed unavailable');
        return parseFeed(await response.text(), feed);
      }),
      (async () => {
        const response = await fetch('https://remoteok.com/api', { signal: AbortSignal.timeout(7000) });
        if (!response.ok) throw new Error('Jobs unavailable');
        return parseJobs(await response.json());
      })(),
    ]);
    const unique = new Map();
    for (const result of results) {
      if (result.status !== 'fulfilled') continue;
      for (const item of result.value) {
        const key = item.title.toLowerCase().replace(/\s+/g, ' ').trim();
        if (!unique.has(key)) unique.set(key, item);
      }
    }
    const items = [...unique.values()].sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0));
    if (items.length) cache = { time: Date.now(), items };
    return items.length ? items : cache.items;
  })();
  try { return await pending; } finally { pending = null; }
}

function categoriesOf(items) {
  return [...new Set(items.map((item) => item.category).filter(Boolean))];
}

router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const force = req.query.refresh === '1';
    const all = await load({ force });
    if (!all.length) return res.status(503).json({ error: 'News sources are temporarily unavailable.' });
    const q = String(req.query.q || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim();
    const limit = Math.min(MAX_ITEMS, Math.max(1, Number(req.query.limit) || MAX_ITEMS));
    const items = all
      .filter((item) => (!category || category === 'All' || item.category === category)
        && (!q || `${item.title} ${item.summary} ${item.source}`.toLowerCase().includes(q)))
      .slice(0, limit);
    const savedIds = req.user
      ? (await Bookmark.find({ user: req.user._id, kind: 'news' }).select('itemId').lean()).map((row) => row.itemId)
      : [];
    return res.json({
      items,
      savedIds,
      categories: categoriesOf(all),
      total: all.length,
      refreshedAt: new Date(cache.time).toISOString(),
    });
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

router.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    const id = String(req.params.id || '').slice(0, 64);
    const [items, row] = await Promise.all([
      load(),
      req.user ? Bookmark.findOne({ user: req.user._id, kind: 'news', itemId: id }).lean() : null,
    ]);
    let item = items.find((entry) => entry.id === id) || null;
    if (!item && row) item = { ...row, id: row.itemId };
    if (!item) return res.status(404).json({ error: 'Brief not found.' });
    return res.json({ item: { ...item, saved: Boolean(row) } });
  } catch (err) { return next(err); }
});

router.post('/:id/bookmark', requireAuth, async (req, res, next) => {
  try {
    const id = String(req.params.id || '').slice(0, 64);
    if (!id) return res.status(400).json({ error: 'Invalid news item id.' });
    const existing = await Bookmark.findOneAndDelete({ user: req.user._id, kind: 'news', itemId: id }).lean();
    if (existing) return res.json({ saved: false });
    const src = req.body && typeof req.body === 'object' ? req.body : {};
    try {
      await Bookmark.create({
        user: req.user._id,
        kind: 'news',
        itemId: id,
        title: String(src.title || '').slice(0, 300),
        url: safeExternalUrl(src.url),
        source: String(src.source || '').slice(0, 120),
        category: String(src.category || '').slice(0, 60),
        summary: String(src.summary || '').slice(0, 800),
        image: safeExternalUrl(src.image),
        date: String(src.date || ''),
      });
    } catch (err) {
      if (err?.code !== 11000) throw err;
    }
    return res.status(201).json({ saved: true });
  } catch (err) { return next(err); }
});

router.delete('/:id/bookmark', requireAuth, async (req, res, next) => {
  try {
    await Bookmark.deleteOne({ user: req.user._id, kind: 'news', itemId: String(req.params.id || '').slice(0, 64) });
    return res.json({ saved: false });
  } catch (err) { return next(err); }
});

module.exports = router;
