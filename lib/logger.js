'use strict';

const config = require('./config');

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const REDACT_KEYS = new Set([
  'password', 'passwordhash', 'password_hash', 'authorization', 'cookie',
  'set-cookie', 'token', 'csrftoken', 'csrf', 'secret', 'apikey', 'api_key',
  'sessionid', 'session_id', 'x-csrf-token'
]);

const minLevel = LEVELS[config.logLevel] || LEVELS.info;

function sanitize(value, depth = 0) {
  if (depth > 4) return '[Truncated]';
  if (value === null || value === undefined) return value;
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
      code: value.code || undefined,
      stack: config.isProd ? undefined : value.stack,
    };
  }
  if (Array.isArray(value)) {
    return value.slice(0, 20).map(item => sanitize(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (REDACT_KEYS.has(k.toLowerCase())) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = sanitize(v, depth + 1);
      }
    }
    return out;
  }
  if (typeof value === 'string' && value.length > 500) {
    return value.slice(0, 500) + '...[truncated]';
  }
  return value;
}

function write(level, msg, meta = {}) {
  if ((LEVELS[level] || 20) < minLevel) return;
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    service: 'sunwai-api',
    env: config.env,
    pid: process.pid,
    msg,
    ...sanitize(meta),
  };
  const line = JSON.stringify(entry);
  if (level === 'error' || level === 'warn') {
    process.stderr.write(line + '\n');
  } else if (process.env.SUNWAI_QUIET_LOGS !== '1') {
    process.stdout.write(line + '\n');
  }
}

module.exports = {
  debug: (msg, meta) => write('debug', msg, meta),
  info: (msg, meta) => write('info', msg, meta),
  warn: (msg, meta) => write('warn', msg, meta),
  error: (msg, meta) => write('error', msg, meta),
  sanitize,
};
