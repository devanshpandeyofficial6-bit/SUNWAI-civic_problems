'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT_DIR = path.resolve(__dirname, '..');

// Minimal zero-dependency .env loader (does not overwrite existing process.env)
function loadEnvFile() {
  const envPath = path.join(ROOT_DIR, '.env');
  if (!fs.existsSync(envPath)) return;
  try {
    const content = fs.readFileSync(envPath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq === -1) continue;
      const key = line.slice(0, eq).trim();
      let val = line.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!(key in process.env)) {
        process.env[key] = val;
      }
    }
  } catch (err) {
    // Ignore malformed .env silently at bootstrap; logger handles runtime issues
  }
}

loadEnvFile();

function intEnv(name, fallback) {
  const parsed = Number.parseInt(process.env[name], 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const isProd = process.env.NODE_ENV === 'production';

// Generate an ephemeral CSPRNG secret in dev if not provided; require explicit secret in prod
const sessionSecret = process.env.SESSION_SECRET || (
  isProd
    ? (() => { throw new Error('SESSION_SECRET environment variable must be set in production.'); })()
    : crypto.randomBytes(32).toString('hex')
);

const config = {
  rootDir: ROOT_DIR,
  env: process.env.NODE_ENV || 'development',
  isProd,
  port: intEnv('PORT', 3000),
  host: process.env.HOST || '0.0.0.0',
  workers: process.env.WORKERS || 'auto',

  dbPath: path.resolve(ROOT_DIR, process.env.DB_PATH || 'data/sunwai.db'),
  legacyJsonPath: path.resolve(ROOT_DIR, 'data/complaints.json'),
  uploadsDir: path.resolve(ROOT_DIR, process.env.UPLOADS_DIR || 'uploads'),
  backupsDir: path.resolve(ROOT_DIR, process.env.BACKUPS_DIR || 'backups'),
  backupIntervalMs: intEnv('BACKUP_INTERVAL_MS', 6 * 60 * 60 * 1000),
  backupRetention: intEnv('BACKUP_RETENTION', 14),

  redisUrl: process.env.REDIS_URL || '',

  sessionSecret,
  sessionTtlSeconds: intEnv('SESSION_TTL_SECONDS', 8 * 60 * 60),
  cookieSecure: process.env.COOKIE_SECURE || 'auto',
  allowedOrigins: (process.env.ALLOWED_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean),

  // Server-only API keys (never serialized to any API response or client asset)
  aiVisionApiKey: process.env.AI_VISION_API_KEY || '',
  aiVisionApiUrl: process.env.AI_VISION_API_URL || '',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  geocoderApiKey: process.env.GEOCODER_API_KEY || '',

  logLevel: process.env.LOG_LEVEL || 'info',
  otlpEndpoint: process.env.OTLP_ENDPOINT || '',
  apiTimeoutMs: intEnv('API_TIMEOUT_MS', 8000),
  rateLimitMax: intEnv('RATE_LIMIT_MAX', 120),
  rateLimitLoginMax: intEnv('RATE_LIMIT_LOGIN_MAX', 10),
  rateLimitWriteMax: intEnv('RATE_LIMIT_WRITE_MAX', 30),

  maxBodyBytes: 5 * 1024 * 1024, // 5 MB strict ceiling
  maxPhotoBytes: 3 * 1024 * 1024, // 3 MB WebP photo limit

  // Demo seed password lives strictly on the server (never shipped in client JS/HTML)
  demoSeedPassword: process.env.SUNWAI_DEMO_SEED_PASSWORD || '',
};

module.exports = config;
