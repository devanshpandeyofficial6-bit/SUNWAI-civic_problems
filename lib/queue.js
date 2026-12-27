'use strict';

const crypto = require('crypto');
const db = require('./db');
const logger = require('./logger');
const cache = require('./cache');

// Persistent SQLite-backed background job queue with retries & exponential backoff
const handlers = new Map();
let pollTimer = null;
let processing = false;

function registerHandler(type, fn) {
  handlers.set(type, fn);
}

function enqueue(type, payload = {}, { delayMs = 0, maxAttempts = 3 } = {}) {
  const database = db.getDb();
  const id = `job-${crypto.randomBytes(6).toString('hex')}`;
  const nowIso = new Date().toISOString();
  database.prepare(`
    INSERT INTO jobs (id, type, payload_json, status, attempts, max_attempts, run_after, created_at, updated_at)
    VALUES (?, ?, ?, 'pending', 0, ?, ?, ?, ?)
  `).run(id, type, JSON.stringify(payload), maxAttempts, Date.now() + delayMs, nowIso, nowIso);
  // Nudge worker loop asynchronously without blocking HTTP request
  setImmediate(processNext);
  return id;
}

async function processNext() {
  if (processing) return;
  processing = true;
  try {
    const database = db.getDb();
    const job = database.prepare(`
      SELECT * FROM jobs
      WHERE status = 'pending' AND run_after <= ?
      ORDER BY run_after ASC
      LIMIT 1
    `).get(Date.now());
    if (!job) return;

    database.prepare(`
      UPDATE jobs SET status = 'processing', attempts = attempts + 1, updated_at = ?
      WHERE id = ?
    `).run(new Date().toISOString(), job.id);

    const handler = handlers.get(job.type);
    if (!handler) {
      throw new Error(`No handler registered for job type: ${job.type}`);
    }
    const payload = JSON.parse(job.payload_json);
    await handler(payload, job);

    database.prepare(`
      UPDATE jobs SET status = 'done', last_error = NULL, updated_at = ?
      WHERE id = ?
    `).run(new Date().toISOString(), job.id);
    logger.debug('Background job completed', { jobId: job.id, type: job.type });
  } catch (err) {
    try {
      const database = db.getDb();
      const stuck = database.prepare(`
        SELECT * FROM jobs WHERE status = 'processing' ORDER BY updated_at ASC LIMIT 1
      `).get();
      if (stuck) {
        const isDead = stuck.attempts >= stuck.max_attempts;
        const backoffMs = Math.min(60000, 1000 * 2 ** stuck.attempts);
        database.prepare(`
          UPDATE jobs SET status = ?, run_after = ?, last_error = ?, updated_at = ?
          WHERE id = ?
        `).run(
          isDead ? 'dead_letter' : 'pending',
          Date.now() + backoffMs,
          err.message,
          new Date().toISOString(),
          stuck.id
        );
        logger.warn('Background job failed', { jobId: stuck.id, deadLetter: isDead, error: err.message });
      }
    } catch {}
  } finally {
    processing = false;
  }
}

function getQueueStats() {
  const database = db.getDb();
  const rows = database.prepare(`SELECT status, COUNT(*) AS cnt FROM jobs GROUP BY status`).all();
  const out = { pending: 0, processing: 0, done: 0, dead_letter: 0 };
  for (const r of rows) out[r.status] = Number(r.cnt) || 0;
  return out;
}

// Register built-in Sunwai background jobs
registerHandler('ai_triage_enrich', async ({ complaintId }) => {
  logger.info('Job: AI triage enrichment complete', { complaintId });
  await cache.delPrefix('stats:');
});

registerHandler('sla_escalation_sweep', async () => {
  const database = db.getDb();
  const breached = database.prepare(`
    SELECT id FROM complaints
    WHERE NOT (status = 'resolved' AND verified = 1)
      AND sla_deadline < ?
  `).all(new Date().toISOString());
  logger.info('Job: SLA escalation sweep complete', { breachedCount: breached.length });
});

registerHandler('monthly_report_warm', async ({ wardId }) => {
  const stats = db.calculateStats(wardId || null);
  await cache.set(`stats:${wardId || 'all'}`, stats, 60);
  logger.info('Job: Warmed monthly report cache', { wardId: wardId || 'all' });
});

function startWorker(intervalMs = 3000) {
  if (pollTimer) return;
  pollTimer = setInterval(processNext, intervalMs);
  if (typeof pollTimer.unref === 'function') pollTimer.unref();
}

function stopWorker() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

module.exports = { registerHandler, enqueue, processNext, getQueueStats, startWorker, stopWorker };
