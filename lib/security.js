'use strict';

const crypto = require('crypto');
const config = require('./config');
const cache = require('./cache');

// =========================================================
// Password Hashing — NATIVE Argon2id (Node.js v24+)
// PHC format: $argon2id$v=19$m=19456,t=2,p=1$<saltB64>$<hashB64>
// =========================================================
const ARGON2_PARAMS = {
  memory: 19456,     // 19 MiB (OWASP recommended baseline)
  passes: 2,
  parallelism: 1,
  tagLength: 32,
};

function hashPassword(plainPassword) {
  if (typeof plainPassword !== 'string' || plainPassword.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  const salt = crypto.randomBytes(16);
  const derived = crypto.argon2Sync('argon2id', {
    message: Buffer.from(plainPassword, 'utf8'),
    nonce: salt,
    memory: ARGON2_PARAMS.memory,
    passes: ARGON2_PARAMS.passes,
    parallelism: ARGON2_PARAMS.parallelism,
    tagLength: ARGON2_PARAMS.tagLength,
  });
  return `$argon2id$v=19$m=${ARGON2_PARAMS.memory},t=${ARGON2_PARAMS.passes},p=${ARGON2_PARAMS.parallelism}$${salt.toString('base64')}$${derived.toString('base64')}`;
}

function verifyPassword(plainPassword, phcHash) {
  if (typeof plainPassword !== 'string' || typeof phcHash !== 'string') return false;
  const parts = phcHash.split('$');
  // ['', 'argon2id', 'v=19', 'm=...,t=...,p=...', saltB64, hashB64]
  if (parts.length !== 6 || parts[1] !== 'argon2id') return false;
  const paramMap = {};
  for (const pair of parts[3].split(',')) {
    const [k, v] = pair.split('=');
    paramMap[k] = Number.parseInt(v, 10);
  }
  const salt = Buffer.from(parts[4], 'base64');
  const expected = Buffer.from(parts[5], 'base64');
  if (!paramMap.m || !paramMap.t || !paramMap.p || !salt.length || !expected.length) return false;
  try {
    const derived = crypto.argon2Sync('argon2id', {
      message: Buffer.from(plainPassword, 'utf8'),
      nonce: salt,
      memory: paramMap.m,
      passes: paramMap.t,
      parallelism: paramMap.p,
      tagLength: expected.length,
    });
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

// =========================================================
// Opaque Session Tokens & Secure Cookies
// =========================================================
const SESSION_COOKIE_NAME = 'sunwai_sid';
const CSRF_COOKIE_NAME = 'sunwai_csrf';

function generateToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('base64url');
}

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

function parseCookies(header) {
  const out = {};
  if (!header || typeof header !== 'string') return out;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function isSecureRequest(req) {
  if (config.cookieSecure === 'true') return true;
  if (config.cookieSecure === 'false') return false;
  const proto = req.headers['x-forwarded-proto'];
  if (proto && String(proto).toLowerCase().includes('https')) return true;
  return Boolean(req.socket && req.socket.encrypted) || config.isProd;
}

function buildSessionCookies(req, sessionToken, csrfToken, maxAgeSec = config.sessionTtlSeconds) {
  const secureAttr = isSecureRequest(req) ? '; Secure' : '';
  return [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(sessionToken)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; SameSite=Lax${secureAttr}`,
    `${CSRF_COOKIE_NAME}=${encodeURIComponent(csrfToken)}; Path=/; Max-Age=${maxAgeSec}; SameSite=Lax${secureAttr}`,
  ];
}

function buildClearCookies(req) {
  const secureAttr = isSecureRequest(req) ? '; Secure' : '';
  return [
    `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secureAttr}`,
    `${CSRF_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax${secureAttr}`,
  ];
}

function verifyCsrf(req) {
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[CSRF_COOKIE_NAME];
  const headerToken = req.headers['x-csrf-token'];
  if (!cookieToken || !headerToken || typeof headerToken !== 'string') return false;
  const a = Buffer.from(cookieToken);
  const b = Buffer.from(headerToken);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

// =========================================================
// RBAC — Role-Based Access Control
// Roles: citizen | field_worker | ward_admin | commissioner
// =========================================================
const ROLE_HIERARCHY = {
  citizen: ['citizen'],
  field_worker: ['field_worker'],
  ward_admin: ['ward_admin', 'field_worker'],
  commissioner: ['commissioner', 'ward_admin', 'field_worker'],
};

function hasRole(user, requiredRoles) {
  if (!user || !user.role) return false;
  const allowed = ROLE_HIERARCHY[user.role] || [];
  return requiredRoles.some(r => allowed.includes(r));
}

function canAccessWard(user, wardId) {
  if (!user) return false;
  if (user.role === 'commissioner') return true;
  if (!wardId) return false;
  return user.wardId === wardId;
}

// =========================================================
// Sliding-Window Rate Limiter (Redis-backed w/ memory fallback)
// =========================================================
function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (fwd) return String(fwd).split(',')[0].trim();
  return req.socket?.remoteAddress || 'unknown';
}

async function checkRateLimit(req, bucket, limit, windowSec) {
  const ip = getClientIp(req);
  const key = `rl:${bucket}:${ip}`;
  const count = await cache.incrWindow(key, windowSec);
  return {
    allowed: count <= limit,
    limit,
    remaining: Math.max(0, limit - count),
    resetSeconds: windowSec,
  };
}

// =========================================================
// Input Validation & Security Headers
// =========================================================
const VALID_CATEGORIES = new Set(['pothole', 'streetlight', 'garbage', 'water_leak', 'infra']);
const VALID_WARDS = new Set(['W4', 'W7', 'W9', 'W12', 'W15', 'W21']);
const VALID_STATUSES = new Set(['reported', 'acknowledged', 'in_progress', 'resolved']);
const VALID_SEVERITIES = new Set(['low', 'medium', 'high', 'critical']);
const TICKET_ID_RE = /^SNW-[A-Z0-9]{4,8}$/i;

function isValidTicketId(id) {
  return typeof id === 'string' && TICKET_ID_RE.test(id);
}

function cleanText(value, maxLen = 400) {
  if (typeof value !== 'string') return '';
  // Strip null bytes & control chars except newline/tab
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function isSafePhotoUrl(urlStr) {
  if (!urlStr || typeof urlStr !== 'string') return false;
  if (urlStr.startsWith('/uploads/') && !urlStr.includes('..')) return true;
  try {
    const parsed = new URL(urlStr);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

// Verify WebP / JPEG / PNG magic bytes for base64 image uploads
function decodeSafeImageDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:image\/(webp|jpeg|png);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const buf = Buffer.from(match[2], 'base64');
  if (buf.length < 16 || buf.length > config.maxPhotoBytes) return null;

  // Magic-byte signature verification
  if (ext === 'webp') {
    const riff = buf.subarray(0, 4).toString('ascii') === 'RIFF';
    const webp = buf.subarray(8, 12).toString('ascii') === 'WEBP';
    if (!riff || !webp) return null;
  } else if (ext === 'png') {
    if (buf[0] !== 0x89 || buf[1] !== 0x50 || buf[2] !== 0x4e || buf[3] !== 0x47) return null;
  } else if (ext === 'jpg') {
    if (buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) return null;
  }
  return { buffer: buf, ext, mime: `image/${match[1]}` };
}

function setSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), geolocation=(self), microphone=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob: https://cdnjs.cloudflare.com https://cdn.jsdelivr.net",
      "worker-src 'self' blob:",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: https: blob:",
      "connect-src 'self' https://*.tile.openstreetmap.org https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://tessdata.projectnaptha.com blob: data:",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; ')
  );
  if (config.isProd) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
}

// =========================================================
// Privacy-Safe Aadhaar (Verhoeff Checksum) & Mobile Validation
// NEVER stores raw 12-digit Aadhaar — stores HMAC-SHA256 hash + last 4 only.
// =========================================================
const VERHOEFF_D = [
  [0,1,2,3,4,5,6,7,8,9],[1,2,3,4,0,6,7,8,9,5],[2,3,4,0,1,7,8,9,5,6],[3,4,0,1,2,8,9,5,6,7],[4,0,1,2,3,9,5,6,7,8],
  [5,9,8,7,6,0,4,3,2,1],[6,5,9,8,7,1,0,4,3,2],[7,6,5,9,8,2,1,0,4,3],[8,7,6,5,9,3,2,1,0,4],[9,8,7,6,5,4,3,2,1,0],
];
const VERHOEFF_P = [
  [0,1,2,3,4,5,6,7,8,9],[1,5,7,6,2,8,3,0,9,4],[5,8,0,3,7,9,6,1,4,2],[8,9,1,6,0,4,3,5,2,7],
  [9,4,5,3,1,2,6,8,7,0],[4,2,8,6,5,7,3,9,0,1],[2,7,9,3,8,0,6,4,1,5],[7,0,4,6,9,1,3,2,5,8],
];

function normalizeDigits(raw) {
  return String(raw || '').replace(/[\s-]/g, '');
}

function isValidAadhaar(raw) {
  const digits = normalizeDigits(raw);
  if (!/^[2-9][0-9]{11}$/.test(digits)) return false;
  let c = 0;
  for (let i = 0; i < digits.length; i++) {
    c = VERHOEFF_D[c][VERHOEFF_P[i % 8][Number(digits[digits.length - 1 - i])]];
  }
  return c === 0;
}

function maskAadhaar(raw) {
  const digits = normalizeDigits(raw);
  if (digits.length !== 12) return null;
  return `XXXX-XXXX-${digits.slice(-4)}`;
}

function hashAadhaar(raw) {
  const digits = normalizeDigits(raw);
  if (digits.length !== 12) return null;
  const pepper = config.aadhaarPepper || process.env.AADHAAR_PEPPER || 'sunwai-aadhaar-local-pepper-v1';
  return crypto.createHmac('sha256', pepper).update(digits).digest('hex');
}

function isValidIndianMobile(raw) {
  const digits = normalizeDigits(raw).replace(/^\+?91/, '');
  return /^[6-9][0-9]{9}$/.test(digits);
}

module.exports = {
  SESSION_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  hashPassword,
  verifyPassword,
  generateToken,
  hashToken,
  parseCookies,
  buildSessionCookies,
  buildClearCookies,
  verifyCsrf,
  hasRole,
  canAccessWard,
  checkRateLimit,
  getClientIp,
  VALID_CATEGORIES,
  VALID_WARDS,
  VALID_STATUSES,
  VALID_SEVERITIES,
  isValidTicketId,
  cleanText,
  isSafePhotoUrl,
  decodeSafeImageDataUrl,
  isValidAadhaar,
  maskAadhaar,
  hashAadhaar,
  isValidIndianMobile,
  normalizeDigits,
  setSecurityHeaders,
};
