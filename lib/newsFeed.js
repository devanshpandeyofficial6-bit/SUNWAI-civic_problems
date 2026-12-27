'use strict';

const cache = require('./cache');
const logger = require('./logger');
const { CircuitBreaker } = require('./circuitBreaker');

// Live RSS Feed Aggregator for real-world Lucknow civic & municipal news.
// Zero external dependencies, strict XML sanitization, https:// URL validation,
// 10-minute cache (Redis/memory), and circuit breaker protection.

const newsBreaker = new CircuitBreaker('live-news-rss', {
  failureThreshold: 3,
  resetTimeoutMs: 60000,
  timeoutMs: 6000,
});

const WARD_QUERIES = {
  ALL: {
    en: 'Lucknow Municipal Corporation OR Nagar Nigam Lucknow',
    hi: 'लखनऊ नगर निगम सड़क पानी सफाई',
  },
  W4: {
    en: 'Chowk Lucknow municipal OR road OR water OR sanitation',
    hi: 'चौक लखनऊ नगर निगम सड़क पानी सफाई',
  },
  W7: {
    en: 'Hazratganj Lucknow road OR water OR municipal OR traffic',
    hi: 'हज़रतगंज लखनऊ सड़क पानी नगर निगम',
  },
  W9: {
    en: 'Charbagh Lucknow road OR drainage OR municipal OR streetlight',
    hi: 'चारबाग लखनऊ सड़क नाली नगर निगम',
  },
  W12: {
    en: 'Gomti Nagar Lucknow road OR water OR municipal OR garbage',
    hi: 'गोमती नगर लखनऊ सड़क पानी नगर निगम',
  },
  W15: {
    en: 'Alambagh Lucknow road OR water OR municipal OR drain',
    hi: 'आलमबाग लखनऊ सड़क पानी नगर निगम',
  },
  W21: {
    en: 'Aliganj Lucknow road OR water OR municipal OR power',
    hi: 'अलीगंज लखनऊ सड़क पानी नगर निगम',
  },
};

const WARD_NAMES = {
  W4: 'Ward 4, Chowk',
  W7: 'Ward 7, Hazratganj',
  W9: 'Ward 9, Charbagh',
  W12: 'Ward 12, Gomti Nagar',
  W15: 'Ward 15, Alambagh',
  W21: 'Ward 21, Aliganj',
};

function decodeXmlEntities(str) {
  if (!str) return '';
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function stripHtml(str) {
  return decodeXmlEntities(str)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTag(block, tagName) {
  const re = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const m = block.match(re);
  return m ? m[1] : '';
}

function isSafeExternalUrl(urlStr) {
  try {
    const u = new URL(urlStr);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function detectCategory(text) {
  const t = (text || '').toLowerCase();
  if (/pothole|road|flyover|highway|traffic|resurfac|bridge|footpath|सड़क|गड्ढ|फ्लाईओवर|यातायात|मार्ग/.test(t)) return 'roads';
  if (/water|drain|sewer|flood|pipe|leak|waterlog|rain|monsoon|जल|पानी|नाला|नाली|सीवर|बाढ़|रिसाव/.test(t)) return 'water';
  if (/streetlight|light|power|electric|cable|outage|pole|बिजली|लाइट|स्ट्रीटलाइट|खंभ|अंधेरे/.test(t)) return 'power';
  if (/garbage|waste|clean|sanitation|swachh|dump|trash|कचरा|सफाई|स्वच्छ|कूड़ा/.test(t)) return 'sanitation';
  if (/budget|circular|notice|order|rule|tax|charter|mayor|tender|बजट|नोटिस|आदेश|निगम|टैक्स|मेयर|अभियान/.test(t)) return 'notice';
  return 'general';
}

function detectWard(text, fallbackWard = null) {
  const t = (text || '').toLowerCase();
  if (/gomti nagar|गोमती नगर|गोमतीनगर/.test(t)) return 'W12';
  if (/hazratganj|हज़रतगंज|हजरतगंज/.test(t)) return 'W7';
  if (/charbagh|चारबाग/.test(t)) return 'W9';
  if (/chowk|चौक/.test(t)) return 'W4';
  if (/alambagh|आलमबाग/.test(t)) return 'W15';
  if (/aliganj|अलीगंज/.test(t)) return 'W21';
  return fallbackWard || null;
}

function cleanGeoTerm(str) {
  return String(str || '')
    .replace(/["'<>\\{}|[\]^`]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
}

function buildLocationQuery(locality, city, lang) {
  const loc = cleanGeoTerm(locality);
  const cty = cleanGeoTerm(city);
  const civic = lang === 'hi'
    ? '(नगर निगम OR सड़क OR पानी OR सफाई OR नाली OR बिजली)'
    : '(municipal OR road OR water OR garbage OR streetlight OR civic)';

  if (loc && cty && loc.toLowerCase() !== cty.toLowerCase()) {
    return `("${loc}" OR "${cty}") ${civic}`;
  }
  const single = loc || cty;
  return single ? `"${single}" ${civic}` : WARD_QUERIES.ALL[lang];
}

function parseRssXml(xml, lang, queriedWard = null, areaLabel = '') {
  const items = [];
  const matches = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
  const seenTitles = new Set();

  for (const rawItem of matches) {
    let title = stripHtml(extractTag(rawItem, 'title'));
    const link = decodeXmlEntities(extractTag(rawItem, 'link')).trim();
    const pubDateRaw = decodeXmlEntities(extractTag(rawItem, 'pubDate')).trim();
    let sourceName = stripHtml(extractTag(rawItem, 'source'));
    const description = stripHtml(extractTag(rawItem, 'description'));

    if (!title || !isSafeExternalUrl(link)) continue;

    // Strip trailing " - Publisher" from Google News titles if source matches
    if (sourceName && title.endsWith(` - ${sourceName}`)) {
      title = title.slice(0, -(sourceName.length + 3)).trim();
    } else if (!sourceName) {
      const dashIdx = title.lastIndexOf(' - ');
      if (dashIdx > 20) {
        sourceName = title.slice(dashIdx + 3).trim();
        title = title.slice(0, dashIdx).trim();
      }
    }

    const dedupeKey = title.toLowerCase().slice(0, 70);
    if (seenTitles.has(dedupeKey)) continue;
    seenTitles.add(dedupeKey);

    const parsedDate = Date.parse(pubDateRaw);
    const publishedAt = Number.isFinite(parsedDate)
      ? new Date(parsedDate).toISOString()
      : new Date().toISOString();

    const detectedWard = areaLabel
      ? null
      : detectWard(title + ' ' + description, queriedWard && queriedWard !== 'ALL' ? queriedWard : null);
    const category = detectCategory(title + ' ' + description);

    // Clean summary (Google News description often just repeats headline + publisher)
    let summary = description;
    if (!summary || summary.length < 25 || summary.toLowerCase().includes(title.toLowerCase().slice(0, 35))) {
      summary = lang === 'hi'
        ? `${sourceName || 'समाचार स्रोत'} पर प्रकाशित ताज़ा रिपोर्ट, पूरा लेख पढ़ने के लिए क्लिक करें।`
        : `Reported by ${sourceName || 'news publisher'}. Open the original article for full coverage.`;
    }

    items.push({
      id: `LIVE-${Buffer.from(link).toString('base64url').slice(-10)}`,
      ward: detectedWard,
      wardName: detectedWard ? WARD_NAMES[detectedWard] : (areaLabel || null),
      category,
      sourceName: sourceName || 'News Report',
      isOfficial: /pib|gov|municipal corporation|nagar nigam|official/i.test(sourceName),
      isLive: true,
      url: link,
      titleEn: title,
      titleHi: title,
      summaryEn: summary.slice(0, 260),
      summaryHi: summary.slice(0, 260),
      bodyEn: summary,
      bodyHi: summary,
      publishedAt,
    });
  }

  return items.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
}

async function fetchRssQuery(query, safeLang) {
  const rssUrl = safeLang === 'hi'
    ? `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=hi&gl=IN&ceid=IN:hi`
    : `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-IN&gl=IN&ceid=IN:en`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);
  try {
    const res = await fetch(rssUrl, {
      headers: { 'User-Agent': 'SunwaiCivicPortal/2.0 (Civic News Reader)' },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`RSS upstream returned HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchLiveNews({ ward = '', locality = '', city = '', lang = 'en', limit = 20 } = {}) {
  const safeLang = lang === 'hi' ? 'hi' : 'en';
  const cleanLoc = cleanGeoTerm(locality);
  const cleanCity = cleanGeoTerm(city);
  const useLocation = Boolean(cleanLoc || cleanCity) && !(ward && WARD_QUERIES[ward]);
  const wardKey = ward && WARD_QUERIES[ward] ? ward : 'ALL';
  const areaLabel = useLocation
    ? [cleanLoc, cleanCity].filter((v, i, arr) => v && arr.findIndex(x => x.toLowerCase() === v.toLowerCase()) === i).join(', ')
    : '';
  const cacheKey = useLocation
    ? `live_rss:${safeLang}:loc:${areaLabel.toLowerCase().replace(/\s+/g, '_')}`
    : `live_rss:${safeLang}:${wardKey}`;

  const cached = await cache.get(cacheKey);
  if (cached && Array.isArray(cached.items)) {
    return { ...cached, fromCache: true };
  }

  const primaryQuery = useLocation
    ? buildLocationQuery(cleanLoc, cleanCity, safeLang)
    : WARD_QUERIES[wardKey][safeLang];

  const result = await newsBreaker.execute(
    async () => {
      const xml = await fetchRssQuery(primaryQuery, safeLang);
      let parsed = parseRssXml(xml, safeLang, wardKey, areaLabel);

      // Broaden once to city-only or general city news if a narrow locality returns zero stories
      if (useLocation && !parsed.length && cleanCity) {
        const cityOnlyQuery = buildLocationQuery('', cleanCity, safeLang);
        if (cityOnlyQuery !== primaryQuery) {
          const xml2 = await fetchRssQuery(cityOnlyQuery, safeLang);
          parsed = parseRssXml(xml2, safeLang, null, cleanCity);
        }
        if (!parsed.length) {
          const fallbackQuery = safeLang === 'hi' ? `"${cleanCity}" समाचार` : `"${cleanCity}" local news`;
          const xml3 = await fetchRssQuery(fallbackQuery, safeLang);
          parsed = parseRssXml(xml3, safeLang, null, cleanCity);
        }
      }

      return {
        sourceMode: 'live',
        fetchedAt: new Date().toISOString(),
        feedProvider: 'Google News RSS',
        items: parsed.slice(0, Math.min(40, Math.max(limit, 24))),
      };
    },
    (err) => {
      logger.warn('Live RSS news fetch unavailable', { ward: wardKey, location: areaLabel || null, lang: safeLang, error: err.message });
      return {
        sourceMode: 'offline',
        fetchedAt: new Date().toISOString(),
        feedProvider: null,
        items: [],
      };
    }
  );

  // Cache live results for 10 minutes; cache offline result briefly (30s) to retry quickly
  await cache.set(cacheKey, result, result.sourceMode === 'live' ? 600 : 30);
  return { ...result, fromCache: false };
}

module.exports = { fetchLiveNews, parseRssXml };
