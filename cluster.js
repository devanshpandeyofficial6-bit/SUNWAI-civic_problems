'use strict';

/**
 * Horizontal Scaling Runner — forks stateless Node.js worker processes
 * across available CPU cores with automatic crash recovery & graceful shutdown.
 * Usage: WORKERS=4 node cluster.js
 */

const cluster = require('cluster');
const os = require('os');
const config = require('./lib/config');
const logger = require('./lib/logger');

if (cluster.isPrimary) {
  const desired = config.workers === 'auto'
    ? Math.max(2, Math.min(4, os.cpus().length))
    : Math.max(1, Number.parseInt(config.workers, 10) || 2);

  logger.info('Starting SUNWAI horizontal cluster', { workers: desired, port: config.port });
  for (let i = 0; i < desired; i++) {
    cluster.fork();
  }

  let shuttingDown = false;
  cluster.on('exit', (worker, code, signal) => {
    if (shuttingDown) return;
    logger.warn('Worker exited unexpectedly — restarting', { workerPid: worker.process.pid, code, signal });
    cluster.fork();
  });

  const stop = (sig) => {
    shuttingDown = true;
    logger.info('Shutting down cluster', { signal: sig });
    for (const id of Object.keys(cluster.workers)) {
      cluster.workers[id].process.kill(sig);
    }
    setTimeout(() => process.exit(0), 4000).unref();
  };
  process.on('SIGTERM', () => stop('SIGTERM'));
  process.on('SIGINT', () => stop('SIGINT'));
} else {
  const { startServer } = require('./server');
  // Only one worker needs background schedulers in production; cluster-safe SQLite WAL handles writes
  const runBg = cluster.worker.id === 1;
  startServer({ startBackground: runBg });
}
