'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const config = require('./config');
const logger = require('./logger');
const db = require('./db');

let backupTimer = null;

function ensureBackupsDir() {
  if (!fs.existsSync(config.backupsDir)) fs.mkdirSync(config.backupsDir, { recursive: true });
}

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function createBackup(reason = 'scheduled') {
  ensureBackupsDir();
  const database = db.getDb();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const tempPath = path.join(config.backupsDir, `sunwai-${stamp}.tmp.db`);
  const archiveName = `sunwai-${stamp}-${reason.replace(/[^a-zA-Z0-9_-]/g, '')}.db.gz`;
  const archivePath = path.join(config.backupsDir, archiveName);

  // SQLite online VACUUM INTO creates a consistent snapshot without locking readers
  const escapedTemp = tempPath.replace(/'/g, "''");
  database.exec(`VACUUM INTO '${escapedTemp}'`);
  const raw = fs.readFileSync(tempPath);
  fs.unlinkSync(tempPath);

  const gzipped = zlib.gzipSync(raw, { level: 6 });
  const checksum = sha256(gzipped);
  fs.writeFileSync(archivePath, gzipped);

  const meta = {
    filename: archiveName,
    reason,
    createdAt: new Date().toISOString(),
    rawBytes: raw.length,
    compressedBytes: gzipped.length,
    sha256: checksum,
  };
  fs.writeFileSync(`${archivePath}.json`, JSON.stringify(meta, null, 2));

  pruneBackups();
  logger.info('Automated backup created', { filename: archiveName, bytes: gzipped.length });
  return meta;
}

function listBackups() {
  ensureBackupsDir();
  return fs.readdirSync(config.backupsDir)
    .filter(f => f.endsWith('.db.gz.json'))
    .map(f => {
      try {
        return JSON.parse(fs.readFileSync(path.join(config.backupsDir, f), 'utf8'));
      } catch {
        return null;
      }
    })
    .filter(Boolean)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function pruneBackups() {
  const all = listBackups();
  const stale = all.slice(config.backupRetention);
  for (const item of stale) {
    try {
      fs.unlinkSync(path.join(config.backupsDir, item.filename));
      fs.unlinkSync(path.join(config.backupsDir, `${item.filename}.json`));
    } catch {}
  }
}

function rollbackToBackup(filename = null) {
  const all = listBackups();
  if (!all.length) throw new Error('No backups available for rollback.');
  const target = filename ? all.find(b => b.filename === filename) : all[0];
  if (!target) throw new Error(`Backup not found: ${filename}`);

  const archivePath = path.join(config.backupsDir, target.filename);
  const gzipped = fs.readFileSync(archivePath);
  const actualHash = sha256(gzipped);
  if (actualHash !== target.sha256) {
    throw new Error('Backup checksum mismatch — refusing unsafe rollback.');
  }

  // Create safety pre-rollback snapshot first
  const safety = createBackup('pre-rollback');

  const restored = zlib.gunzipSync(gzipped);
  db.closeDb();
  const walPath = `${config.dbPath}-wal`;
  const shmPath = `${config.dbPath}-shm`;
  const tmpRestore = `${config.dbPath}.restore.tmp`;
  fs.writeFileSync(tmpRestore, restored);
  if (fs.existsSync(walPath)) fs.unlinkSync(walPath);
  if (fs.existsSync(shmPath)) fs.unlinkSync(shmPath);
  fs.renameSync(tmpRestore, config.dbPath);
  db.reloadDb();

  logger.warn('Database rolled back successfully', { restoredFrom: target.filename, safetyBackup: safety.filename });
  return { restoredFrom: target.filename, safetyBackup: safety.filename, sha256Verified: true };
}

function startScheduler() {
  if (backupTimer) return;
  backupTimer = setInterval(() => {
    try {
      createBackup('scheduled');
    } catch (err) {
      logger.error('Scheduled backup failed', { error: err });
    }
  }, config.backupIntervalMs);
  if (typeof backupTimer.unref === 'function') backupTimer.unref();
}

function stopScheduler() {
  if (backupTimer) {
    clearInterval(backupTimer);
    backupTimer = null;
  }
}

module.exports = { createBackup, listBackups, rollbackToBackup, startScheduler, stopScheduler };
