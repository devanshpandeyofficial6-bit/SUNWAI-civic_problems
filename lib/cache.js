'use strict';

const net = require('net');
const config = require('./config');
const logger = require('./logger');
const { CircuitBreaker } = require('./circuitBreaker');

// In-memory LRU + TTL cache (fallback when REDIS_URL is not configured or unreachable)
class MemoryCache {
  constructor(maxEntries = 500) {
    this.maxEntries = maxEntries;
    this.store = new Map();
  }
  get(key) {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (entry.expiresAt && Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    // Refresh LRU order
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value;
  }
  set(key, value, ttlSec = 60) {
    if (this.store.has(key)) this.store.delete(key);
    while (this.store.size >= this.maxEntries) {
      const oldest = this.store.keys().next().value;
      this.store.delete(oldest);
    }
    this.store.set(key, {
      value,
      expiresAt: ttlSec > 0 ? Date.now() + ttlSec * 1000 : null,
    });
  }
  del(key) {
    this.store.delete(key);
  }
  delPrefix(prefix) {
    for (const k of this.store.keys()) {
      if (k.startsWith(prefix)) this.store.delete(k);
    }
  }
  size() {
    return this.store.size;
  }
}

// Minimal zero-dependency RESP2 Redis client over TCP
function encodeRespCommand(args) {
  let out = `*${args.length}\r\n`;
  for (const arg of args) {
    const str = String(arg);
    const bytes = Buffer.byteLength(str, 'utf8');
    out += `$${bytes}\r\n${str}\r\n`;
  }
  return out;
}

class RedisClient {
  constructor(redisUrl) {
    const parsed = new URL(redisUrl);
    this.host = parsed.hostname || '127.0.0.1';
    this.port = Number.parseInt(parsed.port || '6379', 10);
    this.password = parsed.password ? decodeURIComponent(parsed.password) : '';
    this.db = parsed.pathname && parsed.pathname.length > 1 ? Number.parseInt(parsed.pathname.slice(1), 10) : 0;
    this.socket = null;
    this.connected = false;
    this.buffer = '';
    this.waiters = [];
  }

  connect() {
    return new Promise((resolve, reject) => {
      if (this.connected && this.socket && !this.socket.destroyed) return resolve();
      const socket = net.createConnection({ host: this.host, port: this.port });
      socket.setTimeout(2500);
      socket.setEncoding('utf8');

      const onError = (err) => {
        this.connected = false;
        socket.destroy();
        reject(err);
      };

      socket.once('error', onError);
      socket.once('timeout', () => onError(new Error('Redis TCP connection timeout')));
      socket.once('connect', async () => {
        socket.removeListener('error', onError);
        this.socket = socket;
        this.connected = true;
        socket.on('data', chunk => this.onData(chunk));
        socket.on('close', () => {
          this.connected = false;
          while (this.waiters.length) {
            this.waiters.shift().reject(new Error('Redis connection closed'));
          }
        });
        socket.on('error', err => {
          logger.warn('Redis socket error', { error: err.message });
        });
        try {
          if (this.password) await this.send(['AUTH', this.password]);
          if (this.db > 0) await this.send(['SELECT', String(this.db)]);
          resolve();
        } catch (err) {
          socket.destroy();
          this.connected = false;
          reject(err);
        }
      });
    });
  }

  onData(chunk) {
    this.buffer += chunk;
    while (this.waiters.length > 0) {
      const parsed = this.tryParseResp(this.buffer);
      if (!parsed) break;
      this.buffer = parsed.rest;
      const waiter = this.waiters.shift();
      if (parsed.error) waiter.reject(new Error(parsed.value));
      else waiter.resolve(parsed.value);
    }
  }

  tryParseResp(buf) {
    if (!buf.length) return null;
    const prefix = buf[0];
    const lineEnd = buf.indexOf('\r\n');
    if (lineEnd === -1) return null;
    const line = buf.slice(1, lineEnd);
    const rest = buf.slice(lineEnd + 2);

    if (prefix === '+') return { value: line, rest };
    if (prefix === '-') return { value: line, rest, error: true };
    if (prefix === ':') return { value: Number.parseInt(line, 10), rest };
    if (prefix === '$') {
      const len = Number.parseInt(line, 10);
      if (len === -1) return { value: null, rest };
      if (Buffer.byteLength(rest, 'utf8') < len + 2) return null;
      const b = Buffer.from(rest, 'utf8');
      const val = b.subarray(0, len).toString('utf8');
      const after = b.subarray(len + 2).toString('utf8');
      return { value: val, rest: after };
    }
    if (prefix === '*') {
      const count = Number.parseInt(line, 10);
      if (count === -1) return { value: null, rest };
      let cursor = rest;
      const arr = [];
      for (let i = 0; i < count; i++) {
        const sub = this.tryParseResp(cursor);
        if (!sub) return null;
        if (sub.error) return sub;
        arr.push(sub.value);
        cursor = sub.rest;
      }
      return { value: arr, rest: cursor };
    }
    return { value: line, rest };
  }

  send(args) {
    return new Promise((resolve, reject) => {
      if (!this.socket || !this.connected || this.socket.destroyed) {
        return reject(new Error('Redis not connected'));
      }
      this.waiters.push({ resolve, reject });
      this.socket.write(encodeRespCommand(args));
    });
  }

  async command(args) {
    if (!this.connected) await this.connect();
    return this.send(args);
  }
}

const memory = new MemoryCache(600);
const redis = config.redisUrl ? new RedisClient(config.redisUrl) : null;
const breaker = new CircuitBreaker('redis-cache', { failureThreshold: 3, resetTimeoutMs: 20000, timeoutMs: 1500 });

let hits = 0;
let misses = 0;
let backend = 'memory';

async function get(key) {
  let raw = null;
  if (redis) {
    raw = await breaker.execute(
      async () => {
        const val = await redis.command(['GET', key]);
        backend = 'redis';
        return val;
      },
      () => {
        backend = 'memory-fallback';
        return memory.get(key);
      }
    );
  } else {
    backend = 'memory';
    raw = memory.get(key);
  }
  if (raw === null || raw === undefined) {
    misses += 1;
    return null;
  }
  hits += 1;
  try {
    return typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch {
    return null;
  }
}

async function set(key, value, ttlSec = 30) {
  const serialized = JSON.stringify(value);
  memory.set(key, serialized, ttlSec);
  if (redis) {
    await breaker.execute(
      async () => {
        await redis.command(['SET', key, serialized, 'EX', String(ttlSec)]);
        backend = 'redis';
      },
      () => {
        backend = 'memory-fallback';
      }
    );
  }
}

async function del(key) {
  memory.del(key);
  if (redis) {
    await breaker.execute(
      () => redis.command(['DEL', key]),
      () => {}
    );
  }
}

async function delPrefix(prefix) {
  memory.delPrefix(prefix);
  if (redis) {
    await breaker.execute(
      async () => {
        const keys = await redis.command(['KEYS', `${prefix}*`]);
        if (Array.isArray(keys) && keys.length > 0) {
          await redis.command(['DEL', ...keys]);
        }
      },
      () => {}
    );
  }
}

async function incrWindow(key, windowSec) {
  if (redis) {
    return breaker.execute(
      async () => {
        const count = await redis.command(['INCR', key]);
        if (count === 1) await redis.command(['EXPIRE', key, String(windowSec)]);
        return Number(count);
      },
      () => {
        const cur = memory.get(key);
        const next = (cur ? Number(cur) : 0) + 1;
        memory.set(key, String(next), windowSec);
        return next;
      }
    );
  }
  const cur = memory.get(key);
  const next = (cur ? Number(cur) : 0) + 1;
  memory.set(key, String(next), windowSec);
  return next;
}

function stats() {
  const total = hits + misses;
  return {
    backend,
    redisConfigured: Boolean(redis),
    hits,
    misses,
    hitRatePercent: total > 0 ? Math.round((hits / total) * 1000) / 10 : 0,
    memoryEntries: memory.size(),
  };
}

module.exports = { get, set, del, delPrefix, incrWindow, stats };
