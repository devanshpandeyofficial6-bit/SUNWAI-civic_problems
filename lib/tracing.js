'use strict';

const crypto = require('crypto');
const config = require('./config');
const logger = require('./logger');

// Lightweight OpenTelemetry-compatible tracing (W3C Trace Context traceparent)
// Supports optional OTLP/HTTP JSON export when OTLP_ENDPOINT is configured.
const MAX_RECENT_SPANS = 200;
const recentSpans = [];
const exportQueue = [];
let flushTimer = null;

function randomHex(bytes) {
  return crypto.randomBytes(bytes).toString('hex');
}

function parseTraceparent(header) {
  if (!header || typeof header !== 'string') return null;
  // Format: version(2)-traceId(32)-parentId(16)-flags(2)
  const match = header.trim().match(/^([0-9a-f]{2})-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$/i);
  if (!match) return null;
  if (/^0+$/.test(match[2]) || /^0+$/.test(match[3])) return null;
  return { version: match[1], traceId: match[2].toLowerCase(), parentSpanId: match[3].toLowerCase(), flags: match[4] };
}

function startSpan(name, { parentContext = null, attributes = {}, kind = 'SERVER' } = {}) {
  const traceId = parentContext?.traceId || randomHex(16);
  const parentSpanId = parentContext?.parentSpanId || null;
  const spanId = randomHex(8);
  const startHr = process.hrtime.bigint();
  const startTimeUnixNano = (BigInt(Date.now()) * 1000000n).toString();
  const spanAttrs = { 'service.name': 'sunwai-api', ...attributes };
  let ended = false;

  const span = {
    traceId,
    spanId,
    parentSpanId,
    name,
    kind,
    traceparent: `00-${traceId}-${spanId}-01`,
    setAttribute(k, v) {
      spanAttrs[k] = v;
    },
    end(status = 'OK', errorMsg = null) {
      if (ended) return;
      ended = true;
      const durationMs = Number(process.hrtime.bigint() - startHr) / 1e6;
      const endTimeUnixNano = (BigInt(Date.now()) * 1000000n).toString();
      const record = {
        traceId,
        spanId,
        parentSpanId,
        name,
        kind,
        startTimeUnixNano,
        endTimeUnixNano,
        durationMs: Math.round(durationMs * 100) / 100,
        status: { code: status === 'OK' ? 1 : 2, message: errorMsg || undefined },
        attributes: spanAttrs,
      };
      recentSpans.push(record);
      if (recentSpans.length > MAX_RECENT_SPANS) recentSpans.shift();
      if (config.otlpEndpoint) {
        exportQueue.push(record);
        scheduleFlush();
      }
      return record;
    },
  };
  return span;
}

function scheduleFlush() {
  if (flushTimer) return;
  flushTimer = setTimeout(async () => {
    flushTimer = null;
    if (!config.otlpEndpoint || exportQueue.length === 0) return;
    const batch = exportQueue.splice(0, 50);
    const payload = {
      resourceSpans: [{
        resource: {
          attributes: [
            { key: 'service.name', value: { stringValue: 'sunwai-api' } },
            { key: 'deployment.environment', value: { stringValue: config.env } },
          ],
        },
        scopeSpans: [{
          scope: { name: 'sunwai.tracing', version: '2.0.0' },
          spans: batch,
        }],
      }],
    };
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      await fetch(config.otlpEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
    } catch (err) {
      logger.warn('OTLP span export failed', { error: err.message });
    } finally {
      clearTimeout(timer);
    }
  }, 5000);
  if (typeof flushTimer.unref === 'function') flushTimer.unref();
}

function getRecentSpans(limit = 25) {
  return recentSpans.slice(-limit).reverse();
}

module.exports = {
  parseTraceparent,
  startSpan,
  getRecentSpans,
  isOtlpConfigured: () => Boolean(config.otlpEndpoint),
};
