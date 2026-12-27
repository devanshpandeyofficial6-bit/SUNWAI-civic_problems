'use strict';

// Rolling-window latency histogram for p50 / p95 / p99 API monitoring
const MAX_SAMPLES = 500;
const routeBuckets = new Map();
let totalRequests = 0;
let totalErrors = 0;
const startedAt = Date.now();

function normalizeRoute(pathname) {
  if (pathname.startsWith('/api/complaints/')) {
    if (pathname.endsWith('/upvote')) return '/api/complaints/:id/upvote';
    if (pathname.endsWith('/status')) return '/api/complaints/:id/status';
    if (pathname.endsWith('/verify')) return '/api/complaints/:id/verify';
    return '/api/complaints/:id';
  }
  if (pathname.startsWith('/uploads/')) return '/uploads/:file';
  return pathname;
}

function recordRequest(method, pathname, statusCode, durationMs) {
  totalRequests += 1;
  if (statusCode >= 500) totalErrors += 1;

  const key = `${method} ${normalizeRoute(pathname)}`;
  let bucket = routeBuckets.get(key);
  if (!bucket) {
    bucket = { samples: [], count: 0, errors: 0, status2xx: 0, status4xx: 0, status5xx: 0 };
    routeBuckets.set(key, bucket);
  }
  bucket.count += 1;
  if (statusCode >= 500) { bucket.errors += 1; bucket.status5xx += 1; }
  else if (statusCode >= 400) bucket.status4xx += 1;
  else bucket.status2xx += 1;

  bucket.samples.push(durationMs);
  if (bucket.samples.length > MAX_SAMPLES) bucket.samples.shift();
}

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Math.round(sorted[idx] * 100) / 100;
}

function summarizeSamples(samples) {
  if (!samples.length) return { p50: 0, p95: 0, p99: 0, avg: 0, max: 0 };
  const sorted = [...samples].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  return {
    p50: percentile(sorted, 50),
    p95: percentile(sorted, 95),
    p99: percentile(sorted, 99),
    avg: Math.round((sum / sorted.length) * 100) / 100,
    max: Math.round(sorted[sorted.length - 1] * 100) / 100,
  };
}

function getMetricsSnapshot(extra = {}) {
  const routes = {};
  const allSamples = [];
  for (const [key, bucket] of routeBuckets.entries()) {
    routes[key] = {
      count: bucket.count,
      errors: bucket.errors,
      status4xx: bucket.status4xx,
      status5xx: bucket.status5xx,
      ...summarizeSamples(bucket.samples),
    };
    if (key.includes('/api/')) {
      for (const s of bucket.samples) allSamples.push(s);
    }
  }
  const mem = process.memoryUsage();
  return {
    uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
    pid: process.pid,
    totalRequests,
    totalErrors,
    errorRatePercent: totalRequests > 0 ? Math.round((totalErrors / totalRequests) * 10000) / 100 : 0,
    apiLatency: summarizeSamples(allSamples),
    memoryMB: {
      rss: Math.round((mem.rss / 1024 / 1024) * 10) / 10,
      heapUsed: Math.round((mem.heapUsed / 1024 / 1024) * 10) / 10,
    },
    routes,
    ...extra,
  };
}

function toPrometheus(snapshot) {
  const lines = [
    '# HELP sunwai_requests_total Total HTTP requests handled',
    '# TYPE sunwai_requests_total counter',
    `sunwai_requests_total ${snapshot.totalRequests}`,
    '# HELP sunwai_errors_total Total 5xx HTTP responses',
    '# TYPE sunwai_errors_total counter',
    `sunwai_errors_total ${snapshot.totalErrors}`,
    '# HELP sunwai_api_latency_ms Rolling API latency percentiles in milliseconds',
    '# TYPE sunwai_api_latency_ms gauge',
    `sunwai_api_latency_ms{quantile="0.5"} ${snapshot.apiLatency.p50}`,
    `sunwai_api_latency_ms{quantile="0.95"} ${snapshot.apiLatency.p95}`,
    `sunwai_api_latency_ms{quantile="0.99"} ${snapshot.apiLatency.p99}`,
    '# HELP sunwai_uptime_seconds Worker process uptime in seconds',
    '# TYPE sunwai_uptime_seconds gauge',
    `sunwai_uptime_seconds ${snapshot.uptimeSeconds}`,
    '# HELP sunwai_memory_rss_mb Resident set size in MB',
    '# TYPE sunwai_memory_rss_mb gauge',
    `sunwai_memory_rss_mb ${snapshot.memoryMB.rss}`,
  ];
  if (snapshot.cache) {
    lines.push('# HELP sunwai_cache_hit_rate Cache hit percentage');
    lines.push('# TYPE sunwai_cache_hit_rate gauge');
    lines.push(`sunwai_cache_hit_rate ${snapshot.cache.hitRatePercent}`);
  }
  return lines.join('\n') + '\n';
}

module.exports = { recordRequest, getMetricsSnapshot, toPrometheus };
