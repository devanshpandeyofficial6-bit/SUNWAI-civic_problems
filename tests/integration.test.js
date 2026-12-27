'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

// Isolate test database, uploads, and backups inside OS temp directory
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sunwai-test-'));
process.env.DB_PATH = path.join(tmpDir, 'test.db');
process.env.UPLOADS_DIR = path.join(tmpDir, 'uploads');
process.env.BACKUPS_DIR = path.join(tmpDir, 'backups');
process.env.SUNWAI_DEMO_SEED_PASSWORD = 'TestStrongPassword!42';
process.env.SUNWAI_QUIET_LOGS = '1';
process.env.RATE_LIMIT_MAX = '500';
process.env.RATE_LIMIT_LOGIN_MAX = '8';

const { startServer } = require('../server');
const db = require('../lib/db');
const security = require('../lib/security');
const backup = require('../lib/backup');
const { CircuitBreaker } = require('../lib/circuitBreaker');

let server;
let baseUrl;

test.before(async () => {
  server = startServer({ port: 0, host: '127.0.0.1', startBackground: false });
  await new Promise(resolve => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(() => {
  server.close();
  db.closeDb();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

function parseSetCookie(res) {
  const cookies = {};
  const list = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const c of list) {
    const [pair] = c.split(';');
    const eq = pair.indexOf('=');
    cookies[pair.slice(0, eq)] = pair.slice(eq + 1);
  }
  return cookies;
}

test('health endpoint returns ok with security headers & traceparent', async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
  assert.ok(res.headers.get('x-trace-id'));
  assert.ok(res.headers.get('content-security-policy'));
  const body = await res.json();
  assert.equal(body.status, 'ok');
});

test('Brotli compression is enabled when Accept-Encoding includes br', async () => {
  const http = require('http');
  const data = await new Promise((resolve, reject) => {
    const req = http.get(`${baseUrl}/css/styles.css`, { headers: { 'Accept-Encoding': 'br, gzip' } }, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => resolve({ headers: res.headers, status: res.statusCode, bytes: Buffer.concat(chunks).length }));
    });
    req.on('error', reject);
  });
  assert.equal(data.status, 200);
  assert.equal(data.headers['content-encoding'], 'br');
  assert.ok(data.headers['vary'].includes('Accept-Encoding'));
});

test('path traversal and sensitive server files are blocked', async () => {
  for (const badPath of ['/.env', '/server.js', '/lib/config.js', '/data/sunwai.db', '/../../etc/passwd', '/package.json']) {
    const res = await fetch(`${baseUrl}${badPath}`);
    assert.ok(res.status === 404 || res.status === 403, `Expected block for ${badPath}, got ${res.status}`);
  }
});

test('pagination & caching return X-Cache MISS then HIT', async () => {
  const r1 = await fetch(`${baseUrl}/api/complaints?page=1&limit=3`);
  assert.equal(r1.status, 200);
  assert.equal(r1.headers.get('x-cache'), 'MISS');
  const b1 = await r1.json();
  assert.equal(b1.complaints.length, 3);
  assert.equal(b1.pagination.page, 1);
  assert.equal(b1.pagination.limit, 3);
  assert.ok(b1.pagination.total >= 3);

  const r2 = await fetch(`${baseUrl}/api/complaints?page=1&limit=3`);
  assert.equal(r2.headers.get('x-cache'), 'HIT');
});

test('SQL injection payloads are safely parameterized', async () => {
  const payload = encodeURIComponent("' OR '1'='1'; DROP TABLE complaints;--");
  const res = await fetch(`${baseUrl}/api/complaints?search=${payload}`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.complaints.length, 0);

  // Confirm complaints table still intact
  const check = await fetch(`${baseUrl}/api/complaints?page=1&limit=2`);
  const checkBody = await check.json();
  assert.ok(checkBody.pagination.total > 0);
});

test('Idempotency-Key replays identical response without creating duplicates', async () => {
  const key = 'test-idem-key-12345';
  const payload = { title: 'Idempotency test pothole', category: 'pothole', lat: 26.8568, lng: 81.0118 };
  const r1 = await fetch(`${baseUrl}/api/complaints`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
    body: JSON.stringify(payload),
  });
  assert.equal(r1.status, 201);
  const b1 = await r1.json();

  const r2 = await fetch(`${baseUrl}/api/complaints`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
    body: JSON.stringify(payload),
  });
  assert.equal(r2.status, 201);
  assert.equal(r2.headers.get('x-idempotency-replay'), 'true');
  const b2 = await r2.json();
  assert.equal(b1.complaint.id, b2.complaint.id);
});

test('Argon2id hashing and timing-safe verification work accurately', () => {
  const hash = security.hashPassword('MySecretPass!9');
  assert.ok(hash.startsWith('$argon2id$v=19$'));
  assert.equal(security.verifyPassword('MySecretPass!9', hash), true);
  assert.equal(security.verifyPassword('WrongPass!9', hash), false);
});

test('protected RBAC endpoints reject unauthenticated access with 401', async () => {
  assert.equal((await fetch(`${baseUrl}/api/dispatch`)).status, 401);
  assert.equal((await fetch(`${baseUrl}/api/admin/backups`)).status, 401);
  const statusRes = await fetch(`${baseUrl}/api/complaints/SNW-4471/status`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'in_progress' }),
  });
  assert.equal(statusRes.status, 401);
});

test('Argon2id login issues HttpOnly cookie, enforces CSRF & ward-scoped RBAC', async () => {
  // 1. Login as Ward 12 officer
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'gomtinagar_admin', password: 'TestStrongPassword!42' }),
  });
  assert.equal(loginRes.status, 200);
  const setCookies = loginRes.headers.getSetCookie().join('; ');
  assert.ok(setCookies.includes('HttpOnly'));
  assert.ok(setCookies.includes('SameSite=Lax'));
  const jar = parseSetCookie(loginRes);
  const cookieHeader = `sunwai_sid=${jar.sunwai_sid}; sunwai_csrf=${jar.sunwai_csrf}`;
  const loginBody = await loginRes.json();
  const csrf = loginBody.user.csrfToken;

  // 2. Ward 12 admin cannot access commissioner-only backups (403)
  const deniedBackup = await fetch(`${baseUrl}/api/admin/backups`, { headers: { Cookie: cookieHeader } });
  assert.equal(deniedBackup.status, 403);

  // 3. Ward 12 admin cannot mutate status without CSRF token (403)
  const noCsrf = await fetch(`${baseUrl}/api/complaints/SNW-4471/status`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
    body: JSON.stringify({ status: 'in_progress' }),
  });
  assert.equal(noCsrf.status, 403);

  // 4. Ward 12 admin CANNOT mutate a Ward 7 ticket (SNW-4442) — ward isolation (403)
  const crossWard = await fetch(`${baseUrl}/api/complaints/SNW-4442/status`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader, 'X-CSRF-Token': csrf },
    body: JSON.stringify({ status: 'in_progress' }),
  });
  assert.equal(crossWard.status, 403);

  // 5. Ward 12 admin CAN mutate Ward 12 ticket (SNW-4471)
  const ownWard = await fetch(`${baseUrl}/api/complaints/SNW-4471/status`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader, 'X-CSRF-Token': csrf },
    body: JSON.stringify({ status: 'in_progress', note: 'Integration test update' }),
  });
  assert.equal(ownWard.status, 200);

  // 6. Dispatch is scoped strictly to W12
  const dispatchRes = await fetch(`${baseUrl}/api/dispatch`, { headers: { Cookie: cookieHeader } });
  assert.equal(dispatchRes.status, 200);
  const dispatchBody = await dispatchRes.json();
  assert.equal(dispatchBody.scopedWard, 'W12');
  assert.ok(dispatchBody.openTickets.every(t => t.ward === 'W12'));
});

test('Trust Loop confirm & dispute transitions update complaint state', async () => {
  const c1 = await fetch(`${baseUrl}/api/complaints/SNW-4459/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'confirm' }),
  });
  assert.equal(c1.status, 200);
  assert.equal((await c1.json()).complaint.verified, true);

  const c2 = await fetch(`${baseUrl}/api/complaints/SNW-4459/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'dispute', reason: 'Bin still overflowing' }),
  });
  assert.equal(c2.status, 200);
  const b2 = await c2.json();
  assert.equal(b2.complaint.disputed, true);
  assert.equal(b2.complaint.status, 'in_progress');
});

test('Circuit breaker opens after threshold failures and falls back cleanly', async () => {
  const breaker = new CircuitBreaker('test-breaker', { failureThreshold: 2, resetTimeoutMs: 5000, timeoutMs: 200 });
  const r1 = await breaker.execute(() => Promise.reject(new Error('boom')), () => 'fallback-1');
  const r2 = await breaker.execute(() => Promise.reject(new Error('boom')), () => 'fallback-2');
  assert.equal(r1, 'fallback-1');
  assert.equal(r2, 'fallback-2');
  assert.equal(breaker.status().state, 'OPEN');
});

test('Backup creates verified gzip snapshot and rollback restores cleanly', () => {
  const snap = backup.createBackup('test-suite');
  assert.ok(snap.filename.endsWith('.db.gz'));
  assert.equal(snap.sha256.length, 64);
  const restored = backup.rollbackToBackup(snap.filename);
  assert.equal(restored.sha256Verified, true);
});

test('Metrics endpoint exposes p95 latency and Prometheus format', async () => {
  const jsonRes = await fetch(`${baseUrl}/api/metrics`);
  assert.equal(jsonRes.status, 200);
  const body = await jsonRes.json();
  assert.equal(typeof body.metrics.apiLatency.p95, 'number');
  assert.equal(typeof body.metrics.cache.hitRatePercent, 'number');

  const promRes = await fetch(`${baseUrl}/api/metrics?format=prometheus`);
  assert.equal(promRes.status, 200);
  const promText = await promRes.text();
  assert.ok(promText.includes('sunwai_api_latency_ms{quantile="0.95"}'));
});

test('Civic news API returns live real news or officer notices & enforces RBAC on POST', async () => {
  const unauthPost = await fetch(`${baseUrl}/api/news`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ titleEn: 'Unauthorized Notice' }),
  });
  assert.equal(unauthPost.status, 401);

  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'commissioner', password: 'TestStrongPassword!42' }),
  });
  const jar = parseSetCookie(loginRes);
  const csrf = (await loginRes.json()).user.csrfToken;
  const created = await fetch(`${baseUrl}/api/news`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: `sunwai_sid=${jar.sunwai_sid}; sunwai_csrf=${jar.sunwai_csrf}`, 'X-CSRF-Token': csrf },
    body: JSON.stringify({ titleEn: 'Real Official Circular', ward: 'W12', category: 'notice', bodyEn: 'Posted by commissioner.' }),
  });
  assert.equal(created.status, 201);

  const r1 = await fetch(`${baseUrl}/api/news?ward=W12&lang=en`);
  assert.equal(r1.status, 200);
  const b1 = await r1.json();
  assert.ok(b1.news.some(n => n.titleEn === 'Real Official Circular'));
  assert.ok(['live', 'offline'].includes(b1.sourceMode));
});

test('Login rate limiter returns 429 after repeated failures', async () => {
  let saw429 = false;
  for (let i = 0; i < 10; i++) {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'commissioner', password: 'wrong-password' }),
    });
    if (res.status === 429) { saw429 = true; break; }
  }
  assert.equal(saw429, true);
});
