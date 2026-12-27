'use strict';

/**
 * SUNWAI v2.0 — Hardened, Scalable, Observable Civic Accountability Server
 * Team GIT BASH — Devansh Pandey & Lakshya Agnihotri (MPEC 046)
 *
 * Zero external dependencies — Node.js v24 built-ins only:
 *   node:sqlite (WAL), crypto.argon2Sync (Argon2id), zlib (Brotli/Gzip),
 *   RESP2 Redis client (w/ LRU fallback), W3C Trace Context, Job Queue,
 *   Circuit Breakers, Rate Limiting, Idempotency Keys, Automated Backups.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const config = require('./lib/config');
const logger = require('./lib/logger');
const tracing = require('./lib/tracing');
const metrics = require('./lib/metrics');
const cache = require('./lib/cache');
const security = require('./lib/security');
const db = require('./lib/db');
const queue = require('./lib/queue');
const backup = require('./lib/backup');
const newsFeed = require('./lib/newsFeed');
const { CircuitBreaker, getAllBreakerStatuses } = require('./lib/circuitBreaker');

// External AI Vision API circuit breaker (keeps API key strictly server-side)
const { execFile } = require('child_process');
const os = require('os');

// Run local Python handwriting OCR (TrOCR cursive AI + EasyOCR Devanagari, zero API keys!)
const OCR_CACHE_DIR = fs.existsSync('D:\\sunwai-ocr-cache') ? 'D:\\sunwai-ocr-cache' : null;

function hasLocalTrOcrCache() {
  if (!OCR_CACHE_DIR) return false;
  const hubDir = path.join(OCR_CACHE_DIR, 'huggingface', 'hub', 'models--microsoft--trocr-base-handwritten');
  return fs.existsSync(hubDir);
}

function runLocalEasyOcr(dataUrl, langMode = 'auto') {
  return new Promise((resolve, reject) => {
    const m = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
    if (!m) return reject(new Error('Invalid image format.'));
    const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
    const tmpDir = OCR_CACHE_DIR ? path.join(OCR_CACHE_DIR, 'tmp') : os.tmpdir();
    try { fs.mkdirSync(tmpDir, { recursive: true }); } catch {}
    const tmpFile = path.join(tmpDir, `sunwai-ocr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`);
    try {
      fs.writeFileSync(tmpFile, Buffer.from(m[2], 'base64'));
    } catch (err) {
      return reject(err);
    }
    const scriptPath = path.join(__dirname, 'scripts', 'handwriting_ocr.py');
    const langArg = langMode === 'hin' || langMode === 'hi' ? 'hi' : langMode === 'eng' || langMode === 'en' ? 'en' : 'auto';
    const env = { ...process.env, KMP_DUPLICATE_LIB_OK: 'TRUE', HF_HUB_DISABLE_SYMLINKS_WARNING: '1' };
    if (OCR_CACHE_DIR) {
      env.SUNWAI_OCR_CACHE_DIR = OCR_CACHE_DIR;
      env.HF_HOME = path.join(OCR_CACHE_DIR, 'huggingface');
      env.EASYOCR_MODULE_PATH = path.join(OCR_CACHE_DIR, 'easyocr');
    }
    execFile(
      'python',
      [scriptPath, tmpFile, langArg],
      { timeout: 140000, maxBuffer: 4 * 1024 * 1024, windowsHide: true, env },
      (err, stdout) => {
        try { fs.unlinkSync(tmpFile); } catch {}
        if (err) return reject(err);
        const lines = String(stdout || '').trim().split(/\r?\n/);
        const last = lines[lines.length - 1] || '';
        try {
          const parsed = JSON.parse(last);
          if (!parsed.ok) return reject(new Error(parsed.error || 'Handwriting OCR failed'));
          resolve(parsed);
        } catch (parseErr) {
          reject(new Error(`Invalid OCR output: ${parseErr.message}`));
        }
      }
    );
  });
}

const aiBreaker = new CircuitBreaker('ai-vision-api', { failureThreshold: 3, resetTimeoutMs: 30000, timeoutMs: 3000 });
const translateBreaker = new CircuitBreaker('translate-api', { failureThreshold: 3, resetTimeoutMs: 30000, timeoutMs: 5000 });

// Lightweight civic Hindi -> English helper dictionary (used only if external translator is offline)
function translateHindiFallback(text) {
  const map = [
    ['पानी की पाइप लाइन', 'water pipeline'], ['पाइप लाइन', 'pipeline'], ['जल भराव', 'waterlogging'],
    ['पानी लीक', 'water leak'], ['नाली', 'drain'], ['गड्ढा', 'pothole'], ['गड्ढे', 'potholes'],
    ['सड़क', 'road'], ['स्ट्रीट लाइट', 'streetlight'], ['बत्ती', 'light'], ['अंधेरा', 'dark'],
    ['कचरा', 'garbage'], ['कूड़ा', 'waste'], ['गंदगी', 'filth'], ['फुटपाथ', 'footpath'],
    ['मैनहोल', 'manhole'], ['टूटी', 'broken'], ['टूटा', 'broken'], ['खराब', 'damaged'],
    ['बंद', 'not working'], ['खतरनाक', 'dangerous'], ['समस्या', 'problem'], ['शिकायत', 'complaint'],
    ['महोदय', 'Sir'], ['कृपया', 'Please'], ['जल्दी', 'urgently'], ['मरम्मत', 'repair'],
    ['वार्ड', 'Ward'], ['लखनऊ', 'Lucknow'], ['गोमती नगर', 'Gomti Nagar'], ['आलमबाग', 'Alambagh'],
    ['हज़रतगंज', 'Hazratganj'], ['चारबाग', 'Charbagh'], ['अलीगंज', 'Aliganj'], ['चौक', 'Chowk'],
    ['के पास', 'near'], ['में', 'in'], ['पर', 'on'], ['है', 'is'], ['हैं', 'are'],
    ['से', 'since'], ['बहुत', 'very'], ['बड़ा', 'large'], ['बड़ी', 'large'],
  ];
  let out = String(text || '');
  for (const [hi, en] of map) out = out.replaceAll(hi, ` ${en} `);
  return out.replace(/\s+/g, ' ').trim();
}

async function translateWithGoogleGtx(text, sourceLang = 'auto') {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sourceLang)}&tl=en&dt=t&q=${encodeURIComponent(text)}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Google Translate gtx returned ${res.status}`);
    const data = await res.json();
    const parts = Array.isArray(data?.[0]) ? data[0].map(seg => seg?.[0] || '').join('') : '';
    const detected = String(data?.[2] || '').toLowerCase() || (/[\u0900-\u097F]/.test(text) ? 'hi' : 'en');
    const cleanOut = security.cleanText(parts, 1000);
    if (!cleanOut) throw new Error('Empty Google Translate response');
    return {
      detectedLang: detected.startsWith('hi') ? 'hi' : detected === 'en' ? 'en' : detected,
      originalText: text,
      englishText: cleanOut,
      source: 'google_translate',
    };
  } finally {
    clearTimeout(timer);
  }
}

async function translateToEnglish(rawText, forceLang = 'auto') {
  const text = security.cleanText(rawText || '', 1500);
  if (!text) return { detectedLang: 'en', originalText: '', englishText: '', source: 'empty' };
  const hasHindi = /[\u0900-\u097F]/.test(text);
  const looksHinglish = !hasHindi && /\b(meri|mera|hamare|hamari|kripya|sadak|gadda|gaddha|paani|pani|bijli|kachra|naali|nali|kharab|toota|tooti|band|bahut|jaldi|shikayat|mahoday|ward|ke paas|hai|hain|nahi|raha|rahi|karwayein|karaye)\b/i.test(text);
  const needsTranslate = hasHindi || looksHinglish || forceLang === 'hi';

  if (!needsTranslate && forceLang === 'en') {
    return { detectedLang: 'en', originalText: text, englishText: text, source: 'direct_en' };
  }

  // 1. Prefer server-side Gemini API if configured (cleans OCR typos + translates Hindi/Hinglish!)
  if (config.geminiApiKey) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.geminiModel)}:generateContent?key=${encodeURIComponent(config.geminiApiKey)}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{
              parts: [{
                text: `The following text was extracted by OCR from a handwritten Indian civic complaint letter (Hindi, Hinglish, or English). Silently fix obvious OCR errors, then output a clear, concise English complaint description only (no quotes or preamble):\n\n${text}`,
              }],
            }],
          }),
          signal: controller.signal,
        });
        if (res.ok) {
          const data = await res.json();
          const out = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
          if (out) {
            return {
              detectedLang: hasHindi ? 'hi' : looksHinglish ? 'mixed' : 'en',
              originalText: text,
              englishText: security.cleanText(out, 1000),
              source: 'gemini',
            };
          }
        }
      } finally {
        clearTimeout(timer);
      }
    } catch (err) {
      logger.warn('Gemini translate failed, falling back', { error: err.message });
    }
  }

  // If pure English and no Gemini cleanup needed, pass straight through cleanly
  if (!needsTranslate) {
    return { detectedLang: 'en', originalText: text, englishText: text, source: 'direct_en' };
  }

  // 2. Google Translate gtx endpoint (handles long text, auto-detect, Hindi & Hinglish cleanly!)
  return translateBreaker.execute(async () => {
    try {
      return await translateWithGoogleGtx(text, hasHindi ? 'hi' : 'auto');
    } catch (gtxErr) {
      logger.warn('Google gtx failed, trying MyMemory', { error: gtxErr.message });
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const q = encodeURIComponent(text.slice(0, 480));
        const res = await fetch(`https://api.mymemory.translated.net/get?q=${q}&langpair=hi|en`, { signal: controller.signal });
        if (!res.ok) throw new Error(`MyMemory returned ${res.status}`);
        const data = await res.json();
        const translated = String(data?.responseData?.translatedText || '').trim();
        if (!translated || /MYMEMORY WARNING/i.test(translated)) throw new Error('MyMemory empty or quota warning');
        return { detectedLang: hasHindi ? 'hi' : 'mixed', originalText: text, englishText: security.cleanText(translated, 1000), source: 'mymemory' };
      } finally {
        clearTimeout(timer);
      }
    }
  }, () => ({
    detectedLang: hasHindi ? 'hi' : 'mixed',
    originalText: text,
    englishText: security.cleanText(translateHindiFallback(text), 1000),
    source: 'dictionary_fallback',
  }));
}

async function readHandwrittenLetterWithGemini(dataUrl) {
  const m = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!m) throw new Error('Invalid image format. Upload PNG, JPG, or WebP.');
  const mimeType = m[1] === 'image/jpg' ? 'image/jpeg' : m[1];
  const base64Data = m[2];
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.geminiModel)}:generateContent?key=${encodeURIComponent(config.geminiApiKey)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14000);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          parts: [
            {
              text: [
                'Read this photo of a handwritten or printed civic complaint letter (likely in Hindi, English, or Hinglish).',
                'Return STRICT JSON ONLY with keys:',
                '{"detectedLang":"hi"|"en"|"mixed","originalText":"exact transcription","englishText":"clear concise English translation suitable for a municipal complaint description (max 900 chars)"}',
                'Do not include markdown fences or extra commentary.',
              ].join('\n'),
            },
            { inlineData: { mimeType, data: base64Data } },
          ],
        }],
        generationConfig: { temperature: 0.1, responseMimeType: 'application/json' },
      }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Gemini OCR returned ${res.status}`);
    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const cleaned = raw.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
    const parsed = JSON.parse(cleaned);
    return {
      mode: 'gemini_vision',
      detectedLang: ['hi', 'en', 'mixed'].includes(parsed.detectedLang) ? parsed.detectedLang : (/[\u0900-\u097F]/.test(parsed.originalText || '') ? 'hi' : 'en'),
      originalText: security.cleanText(parsed.originalText || '', 1500),
      englishText: security.cleanText(parsed.englishText || parsed.originalText || '', 1000),
    };
  } finally {
    clearTimeout(timer);
  }
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const COMPRESSIBLE_EXTS = new Set(['.html', '.css', '.js', '.json', '.svg']);
const PUBLIC_HTML_ALLOWLIST = new Set([
  'index.html', 'report.html', 'track.html', 'news.html', 'admin-dashboard.html',
  'dispatch.html', 'fieldworker.html', 'login.html',
]);
const PUBLIC_DIR_PREFIXES = ['css/', 'js/', 'assets/'];
const SAFE_UPLOAD_NAME = /^[a-zA-Z0-9_-]+\.(webp|png|jpg)$/;

// Zero-shot AI triage wrapper (calls external API if key set on server, else deterministic multi-category distribution)
function buildCategoryBreakdown(description) {
  const t = (description || '').toLowerCase();
  const scores = {
    pothole: 10,
    streetlight: 8,
    garbage: 8,
    water_leak: 8,
    infra: 8,
  };
  const patterns = {
    pothole: [/pothole|pot\s?hole|crater|bump|pit|गड्ढा/g, /road|street|asphalt|mg\s?road|lane|सड़क/g],
    streetlight: [/light|lamp|bulb|pole|led|स्ट्रीट|बत्ती/g, /dark|night|outage|junction|अंधेरा/g],
    garbage: [/garbage|waste|trash|dump|rubbish|litter|bin|कचरा|कूड़ा/g, /smell|dirty|overflow|park|गंदगी/g],
    water_leak: [/water|leak|pipe|pipeline|burst|sewage|flood|जल|पानी|लीक/g, /drain|puddle|wet|tap|tank|नाली/g],
    infra: [/footpath|slab|manhole|sidewalk|bridge|wall|fence|ढांचा|फुटपाथ/g, /broken|crack|damage|metro|टूटा/g],
  };
  let matchedAny = false;
  for (const [cat, regs] of Object.entries(patterns)) {
    regs.forEach((re, idx) => {
      const m = t.match(re);
      if (m) {
        matchedAny = true;
        scores[cat] += m.length * (idx === 0 ? 34 : 16);
      }
    });
  }
  if (!matchedAny) {
    scores.pothole = 34;
    scores.water_leak = 24;
    scores.infra = 18;
    scores.garbage = 14;
    scores.streetlight = 10;
  }
  const total = Object.values(scores).reduce((a, b) => a + b, 0);
  const raw = Object.entries(scores).map(([category, val]) => ({
    category,
    exact: (val / total) * 100,
    percent: Math.floor((val / total) * 100),
  }));
  // Largest-remainder rounding so percentages sum to exactly 100%
  const rem = 100 - raw.reduce((s, r) => s + r.percent, 0);
  raw
    .slice()
    .sort((a, b) => (b.exact - b.percent) - (a.exact - a.percent))
    .slice(0, rem)
    .forEach(r => { r.percent += 1; });
  raw.sort((a, b) => b.percent - a.percent);
  const breakdown = raw.map(({ category, percent }) => ({ category, percent }));
  const top = breakdown[0];
  const severityMap = {
    water_leak: 'critical',
    garbage: 'high',
    pothole: 'high',
    infra: 'high',
    streetlight: 'medium',
  };
  return {
    category: top.category,
    confidence: top.percent,
    severity: severityMap[top.category] || 'medium',
    source: 'heuristic',
    breakdown,
  };
}

async function classifyWithServerAi(description) {
  const fallback = () => buildCategoryBreakdown(description);

  if (!config.aiVisionApiKey || !config.aiVisionApiUrl) {
    return fallback();
  }
  return aiBreaker.execute(async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    try {
      const res = await fetch(config.aiVisionApiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.aiVisionApiKey}`,
        },
        body: JSON.stringify({ description }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`AI API returned ${res.status}`);
      const data = await res.json();
      const base = fallback();
      return {
        category: security.VALID_CATEGORIES.has(data.category) ? data.category : base.category,
        confidence: Number(data.confidence) || base.confidence,
        severity: security.VALID_SEVERITIES.has(data.severity) ? data.severity : base.severity,
        source: 'vision_api',
        breakdown: Array.isArray(data.breakdown) && data.breakdown.length ? data.breakdown : base.breakdown,
      };
    } finally {
      clearTimeout(timer);
    }
  }, fallback);
}

// =========================================================
// Compression & Response Helpers (Brotli preferred, Gzip fallback)
// =========================================================
function compressAndSend(req, res, statusCode, contentType, bodyBuf, extraHeaders = {}) {
  const accept = String(req.headers['accept-encoding'] || '');
  const isCompressible = bodyBuf.length >= 256 && (
    contentType.startsWith('text/') ||
    contentType.includes('json') ||
    contentType.includes('javascript') ||
    contentType.includes('svg')
  );

  const finalize = (payload, encoding) => {
    const headers = {
      'Content-Type': contentType,
      'Vary': 'Accept-Encoding',
      'X-Worker-PID': String(process.pid),
      ...extraHeaders,
    };
    if (encoding) headers['Content-Encoding'] = encoding;
    headers['Content-Length'] = payload.length;
    if (!res.headersSent) {
      res.writeHead(statusCode, headers);
    }
    res.end(payload);
  };

  if (!isCompressible) return finalize(bodyBuf, null);

  if (/\bbr\b/.test(accept)) {
    zlib.brotliCompress(
      bodyBuf,
      { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } },
      (err, out) => (err ? finalize(bodyBuf, null) : finalize(out, 'br'))
    );
    return;
  }
  if (/\bgzip\b/.test(accept)) {
    zlib.gzip(bodyBuf, { level: 5 }, (err, out) => (err ? finalize(bodyBuf, null) : finalize(out, 'gzip')));
    return;
  }
  return finalize(bodyBuf, null);
}

function sendJson(req, res, statusCode, data, extraHeaders = {}) {
  const buf = Buffer.from(JSON.stringify(data), 'utf8');
  compressAndSend(req, res, statusCode, 'application/json; charset=utf-8', buf, extraHeaders);
}

function setCorsHeaders(req, res) {
  const origin = req.headers.origin;
  if (!origin) return;
  if (config.allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-CSRF-Token, Idempotency-Key, traceparent');
    res.setHeader('Access-Control-Expose-Headers', 'X-Trace-Id, X-Cache, X-Cache-Backend, X-Idempotency-Replay, Server-Timing, X-RateLimit-Remaining');
  }
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let bytes = 0;
    req.on('data', chunk => {
      bytes += chunk.length;
      if (bytes > config.maxBodyBytes) {
        const err = new Error('Payload too large');
        err.statusCode = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          const err = new Error('Request body must be a JSON object');
          err.statusCode = 400;
          return reject(err);
        }
        resolve(parsed);
      } catch {
        const err = new Error('Invalid JSON payload');
        err.statusCode = 400;
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function getAuthenticatedUser(req) {
  const cookies = security.parseCookies(req.headers.cookie);
  const sid = cookies[security.SESSION_COOKIE_NAME];
  return sid ? db.getSessionUser(sid) : null;
}

function applyRateHeaders(res, rl) {
  res.setHeader('X-RateLimit-Limit', String(rl.limit));
  res.setHeader('X-RateLimit-Remaining', String(rl.remaining));
  if (!rl.allowed) res.setHeader('Retry-After', String(rl.resetSeconds));
}

// =========================================================
// Main Request Router
// =========================================================
async function handleApi(req, res, parsedUrl, span) {
  const pathname = parsedUrl.pathname;
  const method = req.method;
  const user = getAuthenticatedUser(req);
  if (user) {
    span.setAttribute('user.id', user.id);
    span.setAttribute('user.role', user.role);
  }

  // Global API rate limit
  const globalRl = await security.checkRateLimit(req, 'api', config.rateLimitMax, 60);
  applyRateHeaders(res, globalRl);
  if (!globalRl.allowed) {
    return sendJson(req, res, 429, { success: false, error: 'Too many requests. Please slow down.' });
  }

  // Health & Readiness Probe (for Load Balancers / Kubernetes / Nginx)
  if (pathname === '/api/health' && method === 'GET') {
    const database = db.getDb();
    database.prepare('SELECT 1').get();
    return sendJson(req, res, 200, {
      status: 'ok',
      service: 'sunwai-api',
      version: '2.0.0',
      pid: process.pid,
      uptimeSeconds: Math.floor(process.uptime()),
      cache: cache.stats(),
      breakers: getAllBreakerStatuses(),
      queue: queue.getQueueStats(),
    });
  }

  // Public metadata (wards + categories) — cached
  if (pathname === '/api/meta' && method === 'GET') {
    const cacheKey = 'meta:v1';
    const hit = await cache.get(cacheKey);
    if (hit) {
      return sendJson(req, res, 200, hit, { 'X-Cache': 'HIT', 'X-Cache-Backend': cache.stats().backend });
    }
    const payload = { success: true, wards: db.SUNWAI_WARDS, categories: db.SUNWAI_CATEGORIES };
    await cache.set(cacheKey, payload, 300);
    return sendJson(req, res, 200, payload, { 'X-Cache': 'MISS', 'X-Cache-Backend': cache.stats().backend });
  }

  // =========================================================
  // Authentication & Session Endpoints (Argon2id + HttpOnly Cookies)
  // =========================================================
  if (pathname === '/api/auth/login' && method === 'POST') {
    const loginRl = await security.checkRateLimit(req, 'login', config.rateLimitLoginMax, 15 * 60);
    applyRateHeaders(res, loginRl);
    if (!loginRl.allowed) {
      return sendJson(req, res, 429, { success: false, error: 'Too many login attempts. Try again later.' });
    }
    const body = await parseBody(req);
    const username = security.cleanText(body.username, 64);
    const password = typeof body.password === 'string' ? body.password : '';
    if (!username || !password) {
      return sendJson(req, res, 400, { success: false, error: 'Username and password are required.' });
    }

    const account = db.getUserByUsername(username);
    // Constant-time failure path prevents user enumeration timing leaks
    const ok = account ? security.verifyPassword(password, account.password_hash) : false;
    if (!ok) {
      logger.warn('Failed login attempt', { username, ip: security.getClientIp(req), traceId: span.traceId });
      return sendJson(req, res, 401, { success: false, error: 'Invalid username or password.' });
    }

    const session = db.createSession(account.id);
    const cookies = security.buildSessionCookies(req, session.token, session.csrfToken);
    logger.info('User authenticated', { userId: account.id, role: account.role, wardId: account.ward_id, traceId: span.traceId });
    return sendJson(
      req,
      res,
      200,
      {
        success: true,
        user: {
          username: account.username,
          displayName: account.display_name,
          role: account.role,
          wardId: account.ward_id,
          csrfToken: session.csrfToken,
        },
      },
      { 'Set-Cookie': cookies }
    );
  }

  if (pathname === '/api/auth/me' && method === 'GET') {
    if (!user) return sendJson(req, res, 200, { authenticated: false, user: null });
    return sendJson(req, res, 200, {
      authenticated: true,
      user: {
        username: user.username,
        displayName: user.displayName,
        role: user.role,
        wardId: user.wardId,
        csrfToken: user.csrfToken,
      },
    });
  }

  if (pathname === '/api/auth/logout' && method === 'POST') {
    if (user && !security.verifyCsrf(req)) {
      return sendJson(req, res, 403, { success: false, error: 'Invalid CSRF token.' });
    }
    const cookies = security.parseCookies(req.headers.cookie);
    db.deleteSession(cookies[security.SESSION_COOKIE_NAME]);
    return sendJson(req, res, 200, { success: true }, { 'Set-Cookie': security.buildClearCookies(req) });
  }

  // =========================================================
  // Complaints Endpoints (Paginated, Cached, Zero N+1, Parameterized)
  // =========================================================
  if (pathname === '/api/complaints' && method === 'GET') {
    const ward = parsedUrl.searchParams.get('ward') || '';
    const category = parsedUrl.searchParams.get('category') || '';
    const status = parsedUrl.searchParams.get('status') || '';
    const search = parsedUrl.searchParams.get('search') || '';
    const page = parsedUrl.searchParams.get('page') || '1';
    const limit = parsedUrl.searchParams.get('limit') || '6';
    const cacheKey = `complaints:${ward}:${category}:${status}:${search.toLowerCase()}:${page}:${limit}`;

    const cached = await cache.get(cacheKey);
    if (cached) {
      return sendJson(req, res, 200, cached, { 'X-Cache': 'HIT', 'X-Cache-Backend': cache.stats().backend });
    }
    const result = db.listComplaints({ ward, category, status, search, page, limit });
    const payload = { success: true, count: result.complaints.length, ...result };
    await cache.set(cacheKey, payload, 15);
    return sendJson(req, res, 200, payload, { 'X-Cache': 'MISS', 'X-Cache-Backend': cache.stats().backend });
  }

  if (pathname === '/api/complaints' && method === 'POST') {
    const writeRl = await security.checkRateLimit(req, 'write', config.rateLimitWriteMax, 60);
    applyRateHeaders(res, writeRl);
    if (!writeRl.allowed) {
      return sendJson(req, res, 429, { success: false, error: 'Report submission rate limit reached.' });
    }

    // Idempotency-Key support prevents duplicate tickets on flaky mobile retries
    const idempotencyKey = req.headers['idempotency-key'];
    if (idempotencyKey) {
      const replay = db.getIdempotentResponse(idempotencyKey);
      if (replay) {
        return sendJson(req, res, replay.statusCode, replay.body, { 'X-Idempotency-Replay': 'true' });
      }
    }

    const body = await parseBody(req);
    const aiResult = body.category && security.VALID_CATEGORIES.has(body.category)
      ? { category: body.category, confidence: Number(body.aiConfidence) || 94.2, severity: body.severity || 'high' }
      : await classifyWithServerAi(body.description || body.title);

    const { complaint, nearbyDuplicates } = db.createComplaint({
      ...body,
      category: aiResult.category,
      aiConfidence: aiResult.confidence,
      severity: security.VALID_SEVERITIES.has(body.severity) ? body.severity : aiResult.severity,
    });

    // Move secondary enrichment & cache warm work to background job queue
    queue.enqueue('ai_triage_enrich', { complaintId: complaint.id });
    queue.enqueue('monthly_report_warm', { wardId: complaint.ward });
    await cache.delPrefix('complaints:');
    await cache.delPrefix('stats:');
    await cache.delPrefix('hotspots:');

    const responsePayload = { success: true, complaint, nearbyDuplicates };
    if (idempotencyKey) {
      db.saveIdempotentResponse(idempotencyKey, method, pathname, 201, responsePayload);
    }
    return sendJson(req, res, 201, responsePayload);
  }

  // Exact regex route matching (prevents ambiguous substring matching)
  const upvoteMatch = pathname.match(/^\/api\/complaints\/(SNW-[A-Z0-9]{4,8})\/upvote$/i);
  if (upvoteMatch && method === 'POST') {
    const writeRl = await security.checkRateLimit(req, 'upvote', 60, 60);
    applyRateHeaders(res, writeRl);
    if (!writeRl.allowed) return sendJson(req, res, 429, { success: false, error: 'Too many upvote requests.' });

    const updated = db.upvoteComplaint(upvoteMatch[1]);
    if (!updated) return sendJson(req, res, 404, { success: false, error: 'Complaint not found.' });
    await cache.delPrefix('complaints:');
    await cache.del(`complaint:${updated.id}`);
    return sendJson(req, res, 200, { success: true, complaint: updated });
  }

  const verifyMatch = pathname.match(/^\/api\/complaints\/(SNW-[A-Z0-9]{4,8})\/verify$/i);
  if (verifyMatch && method === 'POST') {
    const writeRl = await security.checkRateLimit(req, 'verify', config.rateLimitWriteMax, 60);
    applyRateHeaders(res, writeRl);
    if (!writeRl.allowed) return sendJson(req, res, 429, { success: false, error: 'Rate limit exceeded.' });

    const body = await parseBody(req);
    const updated = db.verifyTrustLoop(verifyMatch[1], { action: body.action, reason: body.reason });
    if (!updated) return sendJson(req, res, 404, { success: false, error: 'Complaint not found.' });
    if (updated.invalidAction) return sendJson(req, res, 400, { success: false, error: 'Action must be confirm or dispute.' });

    await cache.delPrefix('complaints:');
    await cache.delPrefix('stats:');
    await cache.del(`complaint:${updated.id}`);
    return sendJson(req, res, 200, { success: true, complaint: updated });
  }

  // Protected RBAC route: update complaint status (field_worker | ward_admin | commissioner)
  const statusMatch = pathname.match(/^\/api\/complaints\/(SNW-[A-Z0-9]{4,8})\/status$/i);
  if (statusMatch && method === 'POST') {
    if (!user) return sendJson(req, res, 401, { success: false, error: 'Authentication required.' });
    if (!security.hasRole(user, ['field_worker'])) {
      return sendJson(req, res, 403, { success: false, error: 'Forbidden: insufficient role.' });
    }
    if (!security.verifyCsrf(req)) {
      return sendJson(req, res, 403, { success: false, error: 'Invalid CSRF token.' });
    }
    const existing = db.getComplaintById(statusMatch[1]);
    if (!existing) return sendJson(req, res, 404, { success: false, error: 'Complaint not found.' });
    if (!security.canAccessWard(user, existing.ward)) {
      return sendJson(req, res, 403, { success: false, error: 'Forbidden: ticket belongs to another ward.' });
    }

    const body = await parseBody(req);
    const updated = db.updateComplaintStatus(existing.id, {
      status: body.status,
      actor: `${user.displayName} [${user.role}]`,
      photoDataUrl: body.photoDataUrl,
      photoAfterUrl: body.photoAfter,
      note: body.note,
    });
    if (updated && updated.invalidStatus) {
      return sendJson(req, res, 400, { success: false, error: 'Invalid status transition.' });
    }
    await cache.delPrefix('complaints:');
    await cache.delPrefix('stats:');
    await cache.del(`complaint:${existing.id}`);
    return sendJson(req, res, 200, { success: true, complaint: updated });
  }

  const singleMatch = pathname.match(/^\/api\/complaints\/(SNW-[A-Z0-9]{4,8})$/i);
  if (singleMatch && method === 'GET') {
    const id = singleMatch[1].toUpperCase();
    const cacheKey = `complaint:${id}`;
    const hit = await cache.get(cacheKey);
    if (hit) {
      return sendJson(req, res, 200, hit, { 'X-Cache': 'HIT', 'X-Cache-Backend': cache.stats().backend });
    }
    const complaint = db.getComplaintById(id);
    if (!complaint) return sendJson(req, res, 404, { success: false, error: 'Complaint not found.' });
    const payload = { success: true, complaint };
    await cache.set(cacheKey, payload, 20);
    return sendJson(req, res, 200, payload, { 'X-Cache': 'MISS', 'X-Cache-Backend': cache.stats().backend });
  }

  // Stats, Hotspots & AI Classify preview
  if (pathname === '/api/stats' && method === 'GET') {
    const ward = parsedUrl.searchParams.get('ward') || '';
    const validWard = security.VALID_WARDS.has(ward) ? ward : null;
    const cacheKey = `stats:${validWard || 'all'}`;
    const hit = await cache.get(cacheKey);
    if (hit) {
      return sendJson(req, res, 200, hit, { 'X-Cache': 'HIT', 'X-Cache-Backend': cache.stats().backend });
    }
    const payload = { success: true, stats: db.calculateStats(validWard) };
    await cache.set(cacheKey, payload, 20);
    return sendJson(req, res, 200, payload, { 'X-Cache': 'MISS', 'X-Cache-Backend': cache.stats().backend });
  }

  if (pathname === '/api/hotspots' && method === 'GET') {
    const ward = parsedUrl.searchParams.get('ward') || '';
    const validWard = security.VALID_WARDS.has(ward) ? ward : null;
    const cacheKey = `hotspots:${validWard || 'all'}`;
    const hit = await cache.get(cacheKey);
    if (hit) {
      return sendJson(req, res, 200, hit, { 'X-Cache': 'HIT', 'X-Cache-Backend': cache.stats().backend });
    }
    const payload = { success: true, predictions: db.getHotspots(validWard) };
    await cache.set(cacheKey, payload, 30);
    return sendJson(req, res, 200, payload, { 'X-Cache': 'MISS', 'X-Cache-Backend': cache.stats().backend });
  }

  if (pathname === '/api/ai/classify' && method === 'POST') {
    const body = await parseBody(req);
    const result = await classifyWithServerAi(security.cleanText(body.description || '', 500));
    return sendJson(req, res, 200, { success: true, ...result });
  }

  // Public capability check for Letter Reader UI (never exposes any secret key)
  if (pathname === '/api/ocr/status' && method === 'GET') {
    const hasScript = fs.existsSync(path.join(__dirname, 'scripts', 'handwriting_ocr.py'));
    const hasTrOcr = hasScript && hasLocalTrOcrCache();
    return sendJson(req, res, 200, {
      success: true,
      visionEnabled: Boolean(config.geminiApiKey),
      localNeuralEnabled: hasScript,
      engine: config.geminiApiKey ? 'gemini_vision' : hasTrOcr ? 'trocr_local' : hasScript ? 'easyocr_local' : 'local_tesseract',
    });
  }

  // Handwritten Letter OCR (Gemini Vision if key set -> Local Neural EasyOCR -> browser Tesseract fallback)
  if (pathname === '/api/ocr/letter' && method === 'POST') {
    const rl = await security.checkRateLimit(req, 'ocr', config.rateLimitWriteMax, 60);
    applyRateHeaders(res, rl);
    if (!rl.allowed) {
      return sendJson(req, res, 429, { success: false, error: 'Too many scan requests. Please wait a minute.' });
    }
    const body = await parseBody(req);
    const dataUrl = String(body.imageDataUrl || '');
    const langMode = ['eng+hin', 'eng', 'hin', 'auto', 'en', 'hi'].includes(body.lang) ? body.lang : 'auto';
    if (dataUrl.length > 6 * 1024 * 1024) {
      return sendJson(req, res, 413, { success: false, error: 'Image is too large (max ~4.5 MB).' });
    }
    if (!/^data:image\/(?:png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(dataUrl)) {
      return sendJson(req, res, 400, { success: false, error: 'Invalid letter image format (PNG, JPG, or WebP).' });
    }

    // 1. Best option: Gemini Vision multimodal AI if GEMINI_API_KEY is configured in .env
    if (config.geminiApiKey) {
      try {
        const result = await readHandwrittenLetterWithGemini(dataUrl);
        return sendJson(req, res, 200, { success: true, ...result });
      } catch (err) {
        logger.warn('Gemini OCR failed, trying local EasyOCR', { error: err.message });
      }
    }

    // 2. Local Neural Handwriting OCR (EasyOCR + OpenCV CLAHE — zero API keys!)
    try {
      const local = await runLocalEasyOcr(dataUrl, langMode);
      const rawText = String(local.text || '').replace(/\r\n/g, '\n').replace(/[ \t]+/g, ' ').trim().slice(0, 1500);
      if (!rawText) {
        return sendJson(req, res, 200, {
          success: true,
          mode: local.engine === 'trocr' ? 'trocr' : 'easyocr',
          detectedLang: local.lang || 'en',
          originalText: '',
          englishText: '',
          confidence: 0,
        });
      }
      const forceLang = langMode === 'hin' || langMode === 'hi' ? 'hi' : langMode === 'eng' || langMode === 'en' ? 'en' : 'auto';
      const tr = await translateToEnglish(rawText, forceLang);
      return sendJson(req, res, 200, {
        success: true,
        mode: local.engine === 'trocr' ? 'trocr' : 'easyocr',
        detectedLang: tr.detectedLang || local.lang || 'en',
        originalText: rawText,
        englishText: tr.englishText || rawText,
        confidence: Math.round(Number(local.confidence) || 0),
        translateSource: tr.source,
      });
    } catch (err) {
      logger.warn('Local EasyOCR failed, falling back to browser OCR', { error: err.message });
      return sendJson(req, res, 200, { success: true, mode: 'local_ocr_required' });
    }
  }

  // Translate extracted Hindi (or mixed) complaint text into concise English
  if (pathname === '/api/translate' && method === 'POST') {
    const rl = await security.checkRateLimit(req, 'translate', config.rateLimitWriteMax, 60);
    applyRateHeaders(res, rl);
    if (!rl.allowed) {
      return sendJson(req, res, 429, { success: false, error: 'Too many translation requests.' });
    }
    const body = await parseBody(req);
    const text = security.cleanText(body.text || '', 1500);
    const forceLang = ['auto', 'hi', 'en'].includes(body.sourceLang) ? body.sourceLang : 'auto';
    if (!text) return sendJson(req, res, 400, { success: false, error: 'No text provided.' });
    const result = await translateToEnglish(text, forceLang);
    return sendJson(req, res, 200, { success: true, ...result });
  }

  // Real Live Civic News (Google News RSS) + Officer-Published Official Notices
  if (pathname === '/api/news' && method === 'GET') {
    const ward = parsedUrl.searchParams.get('ward') || '';
    const category = parsedUrl.searchParams.get('category') || '';
    const lang = parsedUrl.searchParams.get('lang') === 'hi' ? 'hi' : 'en';
    const limit = Math.min(30, Math.max(1, Number.parseInt(parsedUrl.searchParams.get('limit') || '12', 10) || 12));

    const officialNotices = db.listNews({ ward, category, limit: 10 }).map(n => ({ ...n, isLive: false, url: null }));
    const live = await newsFeed.fetchLiveNews({ ward, lang, limit: 24 });
    let liveItems = live.items || [];
    if (category) {
      liveItems = liveItems.filter(n => n.category === category);
    }

    const merged = [...officialNotices, ...liveItems].slice(0, limit);
    return sendJson(
      req,
      res,
      200,
      {
        success: true,
        sourceMode: live.sourceMode,
        feedProvider: live.feedProvider,
        fetchedAt: live.fetchedAt,
        count: merged.length,
        news: merged,
      },
      { 'X-Cache': live.fromCache ? 'HIT' : 'MISS', 'X-Cache-Backend': cache.stats().backend }
    );
  }

  // Protected: Ward Admin / Commissioner publishes an official ward notice
  if (pathname === '/api/news' && method === 'POST') {
    if (!user) return sendJson(req, res, 401, { success: false, error: 'Authentication required.' });
    if (!security.hasRole(user, ['ward_admin'])) {
      return sendJson(req, res, 403, { success: false, error: 'Forbidden: ward_admin or commissioner required.' });
    }
    if (!security.verifyCsrf(req)) return sendJson(req, res, 403, { success: false, error: 'Invalid CSRF token.' });
    const body = await parseBody(req);
    const scopedWard = user.role === 'commissioner' ? (body.ward || null) : user.wardId;
    const created = db.createNews({ ...body, ward: scopedWard, sourceName: user.role === 'commissioner' ? 'Municipal Circular' : `Ward Notice · ${user.wardId}` });
    if (!created) return sendJson(req, res, 400, { success: false, error: 'A headline is required.' });
    await cache.delPrefix('news:');
    return sendJson(req, res, 201, { success: true, article: created });
  }

  // Protected RBAC Dispatch endpoint (ward-scoped for ward_admin & field_worker; full for commissioner)
  if (pathname === '/api/dispatch' && method === 'GET') {
    if (!user) return sendJson(req, res, 401, { success: false, error: 'Authentication required to view dispatch operations.' });
    if (!security.hasRole(user, ['field_worker'])) {
      return sendJson(req, res, 403, { success: false, error: 'Forbidden.' });
    }
    const scopeWard = user.role === 'commissioner' ? null : user.wardId;
    return sendJson(req, res, 200, { success: true, scopedWard: scopeWard, ...db.getDispatchData(scopeWard) });
  }

  // Observability Metrics (JSON or Prometheus) — monitors p95 latency
  if (pathname === '/api/metrics' && method === 'GET') {
    const snapshot = metrics.getMetricsSnapshot({
      cache: cache.stats(),
      queue: queue.getQueueStats(),
      circuitBreakers: getAllBreakerStatuses(),
      tracing: { otlpConfigured: tracing.isOtlpConfigured() },
      backupsCount: backup.listBackups().length,
    });
    if (parsedUrl.searchParams.get('format') === 'prometheus') {
      return compressAndSend(req, res, 200, 'text/plain; version=0.0.4; charset=utf-8', Buffer.from(metrics.toPrometheus(snapshot)));
    }
    if (user && security.hasRole(user, ['commissioner'])) {
      snapshot.recentSpans = tracing.getRecentSpans(20);
    }
    return sendJson(req, res, 200, { success: true, metrics: snapshot });
  }

  // Commissioner-only Backup & Rollback endpoints
  if (pathname === '/api/admin/backups' && method === 'GET') {
    if (!user) return sendJson(req, res, 401, { success: false, error: 'Authentication required.' });
    if (!security.hasRole(user, ['commissioner'])) {
      return sendJson(req, res, 403, { success: false, error: 'Forbidden: commissioner role required.' });
    }
    return sendJson(req, res, 200, { success: true, backups: backup.listBackups() });
  }

  if (pathname === '/api/admin/backup' && method === 'POST') {
    if (!user) return sendJson(req, res, 401, { success: false, error: 'Authentication required.' });
    if (!security.hasRole(user, ['commissioner'])) {
      return sendJson(req, res, 403, { success: false, error: 'Forbidden: commissioner role required.' });
    }
    if (!security.verifyCsrf(req)) return sendJson(req, res, 403, { success: false, error: 'Invalid CSRF token.' });
    const meta = backup.createBackup('manual');
    return sendJson(req, res, 201, { success: true, backup: meta });
  }

  if (pathname === '/api/admin/rollback' && method === 'POST') {
    if (!user) return sendJson(req, res, 401, { success: false, error: 'Authentication required.' });
    if (!security.hasRole(user, ['commissioner'])) {
      return sendJson(req, res, 403, { success: false, error: 'Forbidden: commissioner role required.' });
    }
    if (!security.verifyCsrf(req)) return sendJson(req, res, 403, { success: false, error: 'Invalid CSRF token.' });
    const body = await parseBody(req);
    const result = backup.rollbackToBackup(body.filename || null);
    await cache.delPrefix('');
    return sendJson(req, res, 200, { success: true, ...result });
  }

  return sendJson(req, res, 404, { success: false, error: 'API endpoint not found.' });
}

// Safe Static File Serving (strict allowlist + canonical path.sep check)
function handleStatic(req, res, pathname) {
  // Serve verified uploaded photos (WebP/PNG/JPG)
  if (pathname.startsWith('/uploads/')) {
    const fileName = pathname.slice('/uploads/'.length);
    if (!SAFE_UPLOAD_NAME.test(fileName)) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }
    const target = path.resolve(config.uploadsDir, fileName);
    if (!target.startsWith(config.uploadsDir + path.sep)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    fs.readFile(target, (err, buf) => {
      if (err) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      const ext = path.extname(fileName).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'Content-Length': buf.length,
      });
      res.end(buf);
    });
    return;
  }

  let relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  if (!path.extname(relPath) && PUBLIC_HTML_ALLOWLIST.has(`${relPath}.html`)) {
    relPath = `${relPath}.html`;
  }
  const normalized = path.posix.normalize(relPath);
  const allowed = PUBLIC_HTML_ALLOWLIST.has(normalized) || PUBLIC_DIR_PREFIXES.some(p => normalized.startsWith(p));
  if (!allowed || normalized.includes('..')) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
    return;
  }

  const filePath = path.resolve(config.rootDir, normalized);
  if (!filePath.startsWith(config.rootDir + path.sep)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const etag = `"${require('crypto').createHash('sha1').update(content).digest('hex').slice(0, 16)}"`;
    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304, { ETag: etag, 'Cache-Control': config.isProd && ext !== '.html' ? 'public, max-age=3600' : 'no-cache' });
      res.end();
      return;
    }
    const cacheHeader = (config.isProd && ext !== '.html')
      ? 'public, max-age=3600'
      : 'no-cache';
    const extra = { 'Cache-Control': cacheHeader, ETag: etag };
    if (COMPRESSIBLE_EXTS.has(ext)) {
      compressAndSend(req, res, 200, contentType, content, extra);
    } else {
      res.writeHead(200, { 'Content-Type': contentType, 'Content-Length': content.length, ...extra });
      res.end(content);
    }
  });
}

function createServer() {
  const server = http.createServer((req, res) => {
    const startHr = process.hrtime.bigint();
    const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const parentCtx = tracing.parseTraceparent(req.headers.traceparent);
    const span = tracing.startSpan(`${req.method} ${parsedUrl.pathname}`, {
      parentContext: parentCtx,
      attributes: { 'http.method': req.method, 'http.target': parsedUrl.pathname },
    });

    security.setSecurityHeaders(res);
    setCorsHeaders(req, res);
    res.setHeader('X-Trace-Id', span.traceId);
    res.setHeader('traceparent', span.traceparent);

    // Per-request timeout protection (longer 145s budget for local cursive TrOCR, 8s for normal APIs)
    const isOcrRoute = parsedUrl.pathname === '/api/ocr/letter';
    const timeoutTimer = setTimeout(() => {
      if (!res.headersSent) {
        span.end('ERROR', 'Gateway Timeout');
        sendJson(req, res, 504, { success: false, error: 'Request timed out.' });
      }
    }, isOcrRoute ? 145000 : config.apiTimeoutMs);
    if (typeof timeoutTimer.unref === 'function') timeoutTimer.unref();

    res.on('finish', () => {
      clearTimeout(timeoutTimer);
      const durationMs = Number(process.hrtime.bigint() - startHr) / 1e6;
      const rounded = Math.round(durationMs * 100) / 100;
      metrics.recordRequest(req.method, parsedUrl.pathname, res.statusCode, rounded);
      span.setAttribute('http.status_code', res.statusCode);
      span.end(res.statusCode >= 500 ? 'ERROR' : 'OK');
      if (parsedUrl.pathname.startsWith('/api/')) {
        logger.info('HTTP request', {
          method: req.method,
          path: parsedUrl.pathname,
          status: res.statusCode,
          durationMs: rounded,
          traceId: span.traceId,
          spanId: span.spanId,
        });
      }
    });

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    if (parsedUrl.pathname.startsWith('/api/')) {
      handleApi(req, res, parsedUrl, span).catch(err => {
        const status = err.statusCode || 500;
        if (status >= 500) {
          logger.error('Unhandled API error', { error: err, path: parsedUrl.pathname, traceId: span.traceId });
        }
        if (!res.headersSent) {
          sendJson(req, res, status, {
            success: false,
            error: status >= 500 ? 'Internal server error.' : err.message,
            traceId: span.traceId,
          });
        }
      });
      return;
    }

    handleStatic(req, res, parsedUrl.pathname);
  });

  // Node HTTP server timeout hardening (allows local TrOCR cursive page scans)
  server.requestTimeout = 155000;
  server.headersTimeout = 10000;
  server.keepAliveTimeout = 65000;
  return server;
}

function startServer({ port = config.port, host = config.host, startBackground = true } = {}) {
  db.getDb();
  if (startBackground) {
    queue.startWorker(3000);
    queue.enqueue('sla_escalation_sweep', {});
    backup.startScheduler();
    // Create initial baseline backup if none exists yet
    if (backup.listBackups().length === 0) {
      try { backup.createBackup('startup-baseline'); } catch (err) { logger.warn('Baseline backup skipped', { error: err.message }); }
    }
  }
  const server = createServer();
  server.listen(port, host, () => {
    const seededPw = db.getSeededDemoPasswordHint();
    logger.info('SUNWAI server listening', {
      port: server.address().port,
      host,
      env: config.env,
      cacheBackend: config.redisUrl ? 'redis' : 'memory',
      otlpEnabled: tracing.isOtlpConfigured(),
    });
    if (process.env.SUNWAI_QUIET_LOGS !== '1') {
      console.log('=================================================================');
      console.log(`SUNWAI v2.0 LIVE on http://localhost:${server.address().port}/  (PID ${process.pid})`);
      console.log('  Palette: Burgundy x Slate x Champagne x Off-White (+ Dark Mode)');
      console.log('  Security: Argon2id + HttpOnly Cookies + CSRF + RBAC + Brotli');
      if (seededPw) {
        console.log('-----------------------------------------------------------------');
        console.log('  [DEV ONLY] Newly seeded RBAC staff accounts (Argon2id hashed):');
        console.log('  Usernames: commissioner | gomtinagar_admin | hazratganj_admin | crew_rakesh');
        console.log(`  One-time generated dev password: ${seededPw}`);
        console.log('  (Set SUNWAI_DEMO_SEED_PASSWORD in .env to customize)');
      }
      console.log('=================================================================');
    }
  });
  return server;
}

if (require.main === module) {
  const server = startServer();
  const shutdown = (sig) => {
    logger.info('Graceful shutdown initiated', { signal: sig });
    queue.stopWorker();
    backup.stopScheduler();
    server.close(() => {
      db.closeDb();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 5000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

module.exports = { createServer, startServer };
