const express = require('express');
const crypto = require('crypto');
const Parser = require('rss-parser');
const router = express.Router();

const parser = new Parser({
  timeout: 8000,
  headers: { 'User-Agent': 'VibeClub-News/1.0 (+https://vibeclub.local)' },
  customFields: { item: [['media:content', 'mediaContent'], ['media:thumbnail', 'mediaThumbnail']] },
});

const SOURCES = [
  { id: 'techcrunch', name: 'TechCrunch', url: 'https://techcrunch.com/feed/', category: 'Tech & AI' },
  { id: 'yourstory', name: 'YourStory', url: 'https://yourstory.com/feed', category: 'Startups' },
  { id: 'inc42', name: 'Inc42', url: 'https://inc42.com/feed/', category: 'Startups' },
  { id: 'bbc-tech', name: 'BBC', url: 'https://feeds.bbci.co.uk/news/technology/rss.xml', category: 'Tech & AI' },
  { id: 'bbc-world', name: 'BBC', url: 'https://feeds.bbci.co.uk/news/world/rss.xml', category: 'World' },
  { id: 'livemint', name: 'LiveMint', url: 'https://www.livemint.com/rss/news', category: 'India' },
  { id: 'et-tech', name: 'Economic Times', url: 'https://economictimes.indiatimes.com/rssfeedstopstories.cms', category: 'India' },
];
const HN_ID = 'hacker-news';
const CACHE_TTL = 10 * 60 * 1000;
const cache = new Map(); // key -> {time, data}
let pending = null;

function strip(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, ' ').trim();
}
function words(text, n = 60) {
  const w = strip(text).split(/\s+/).filter(Boolean);
  const slice = w.slice(0, n).join(' ');
  return w.length > n ? slice.replace(/[,.]?\s*$/, '') + '…' : slice;
}
function categorize(text, fallback) {
  const t = ` ${text} `.toLowerCase();
  if (/\b(startup|founder|venture|funding|seed round|vc\b|raised|ipo)\b/.test(t)) return 'Startups';
  if (/\b(ai|artificial intelligence|ml|llm|chatgpt|software|app|chip|gadget)\b/.test(t)) return 'Tech & AI';
  if (/\b(india|indian|delhi|mumbai|bengaluru|rupee|sebi|rbi|sensex|nifty)\b/.test(t)) return 'India';
  if (/\b(world|uk|us election|europe|china|russia|israel|gaza|united nations)\b/.test(t)) return 'World';
  return fallback || 'Tech & AI';
}
function imageOf(item) {
  const c = [];
  if (item.enclosure?.url) c.push(item.enclosure.url);
  const mc = item.mediaContent; if (mc) c.push(mc.$?.url || mc.url || mc['@_url']);
  const mt = item.mediaThumbnail; if (mt) c.push(mt.$?.url || mt.url || mt['@_url']);
  if (item['media:content']?.$?.url) c.push(item['media:content'].$.url);
  return (c.find((u) => /^https?:\/\//i.test(u || '')) || '').slice(0, 800);
}
function idFor(url) { return crypto.createHash('sha256').update(String(url || '')).digest('hex').slice(0, 16); }

async function fetchRss(source, keyword) {
  let feed;
  try {
    feed = await parser.parseURL(source.url);
  } catch (firstErr) {
    feed = await parser.parseURL(source.url); // one retry — some feeds are flaky
  }
  return (feed.items || []).slice(0, 14).map((item) => {
    const url = item.link || item.guid || '';
    const summaryRaw = item.contentSnippet || item.content || item.summary || item['content:encoded'] || '';
    const text = `${item.title || ''} ${summaryRaw}`;
    return {
      id: idFor(url || item.title),
      title: strip(item.title).slice(0, 300),
      summary: words(summaryRaw || item.title, 60),
      fullSummary: words(summaryRaw, 300),
      url, date: item.isoDate || item.pubDate || '',
      source: source.name, sourceId: source.id,
      category: categorize(text, source.category),
      image: imageOf(item),
    };
  }).filter((i) => i.url && i.title && (!keyword || `${i.title} ${i.summary}`.toLowerCase().includes(keyword)));
}

async function fetchHackerNews(keyword) {
  const topRes = await fetch('https://hacker-news.firebaseio.com/v0/topstories.json', { signal: AbortSignal.timeout(8000) });
  if (!topRes.ok) throw new Error('Hacker News unavailable');
  const ids = (await topRes.json()).slice(0, 30);
  const stories = await Promise.allSettled(ids.map(async (id) => {
    const r = await fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`, { signal: AbortSignal.timeout(6000) });
    if (!r.ok) throw new Error('HN item failed');
    return r.json();
  }));
  const out = [];
  for (const s of stories) {
    if (s.status !== 'fulfilled' || !s.value?.title || s.value.type !== 'story') continue;
    const url = s.value.url || `https://news.ycombinator.com/item?id=${s.value.id}`;
    const summary = s.value.text ? words(s.value.text, 60) : `Hacker News top story: ${s.value.title}. ${s.value.score ? `${s.value.score} points of community discussion.` : ''} Tap through for the full story and comments.`.trim();
    if (keyword && `${s.value.title} ${summary}`.toLowerCase().includes(keyword) === false) continue;
    out.push({
      id: idFor(url), title: strip(s.value.title).slice(0, 300), summary,
      fullSummary: summary, url,
      date: s.value.time ? new Date(s.value.time * 1000).toISOString() : '',
      source: 'Hacker News', sourceId: HN_ID,
      category: categorize(s.value.title, 'Tech & AI'), image: '',
    });
    if (out.length >= 12) break;
  }
  return out;
}

function parseSourceList(raw) {
  if (!raw) return null;
  const wanted = raw.split(',').map((s) => s.trim()).filter(Boolean);
  return wanted.length ? new Set(wanted) : null;
}
function parseCustom(raw) {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.slice(0, 5).map((c, i) => {
      let url = '';
      try { const u = new URL(String(c.url || '')); if (['http:', 'https:'].includes(u.protocol)) url = u.href; } catch { /* ignore */ }
      return url ? { id: `custom-${i}`, name: String(c.name || 'Custom Feed').slice(0, 60), url, keyword: String(c.keyword || '').toLowerCase().slice(0, 60), category: 'Tech & AI' } : null;
    }).filter(Boolean);
  } catch { return []; }
}

router.get('/', async (req, res, next) => {
  try {
    const wanted = parseSourceList(String(req.query.sources || ''));
    const custom = parseCustom(String(req.query.custom || ''));
    const keyword = String(req.query.q || '').trim().toLowerCase();
    const key = JSON.stringify({ wanted: wanted ? [...wanted].sort() : null, custom, keyword });
    const hit = cache.get(key);
    if (hit && Date.now() - hit.time < CACHE_TTL) return res.json(hit.data);
    if (pending?.key === key) return res.json(await pending.promise);

    const promise = (async () => {
      const jobs = [];
      const meta = [];
      for (const src of SOURCES) {
        if (wanted && !wanted.has(src.id)) continue;
        jobs.push(fetchRss(src, keyword)); meta.push({ id: src.id, name: src.name });
      }
      if (!wanted || wanted.has(HN_ID)) { jobs.push(fetchHackerNews(keyword)); meta.push({ id: HN_ID, name: 'Hacker News' }); }
      for (const src of custom) { jobs.push(fetchRss(src, src.keyword || keyword)); meta.push({ id: src.id, name: src.name }); }

      const results = await Promise.allSettled(jobs);
      const seen = new Map();
      const sourceStatus = meta.map((m, i) => ({
        ...m,
        ok: results[i].status === 'fulfilled',
        count: results[i].status === 'fulfilled' ? results[i].value.length : 0,
      }));
      for (const r of results) {
        if (r.status !== 'fulfilled') continue;
        for (const item of r.value) {
          const k = item.title.toLowerCase().replace(/\s+/g, ' ').trim();
          if (!seen.has(k)) seen.set(k, item);
        }
      }
      const items = [...seen.values()].sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0));
      return {
        items,
        sources: sourceStatus,
        categories: ['All', 'Startups', 'Tech & AI', 'India', 'World'],
        generatedAt: new Date().toISOString(),
        total: items.length,
      };
    })();
    pending = { key, promise };
    try {
      const data = await promise;
      if (data.total) cache.set(key, { time: Date.now(), data });
      return res.json(data);
    } finally { if (pending?.key === key) pending = null; }
  } catch (err) { return next(err); }
});

// Exposed for local verification / health checks
router.SOURCES = SOURCES;
module.exports = router;
