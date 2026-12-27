'use strict';

const logger = require('./logger');

const registry = new Map();

class CircuitBreaker {
  constructor(name, { failureThreshold = 5, resetTimeoutMs = 30000, timeoutMs = 4000 } = {}) {
    this.name = name;
    this.failureThreshold = failureThreshold;
    this.resetTimeoutMs = resetTimeoutMs;
    this.timeoutMs = timeoutMs;
    this.state = 'CLOSED'; // CLOSED | OPEN | HALF_OPEN
    this.failures = 0;
    this.successes = 0;
    this.lastFailureAt = null;
    this.openedAt = null;
    this.totalTrips = 0;
    registry.set(name, this);
  }

  async execute(fn, fallback) {
    if (this.state === 'OPEN') {
      if (Date.now() - this.openedAt >= this.resetTimeoutMs) {
        this.state = 'HALF_OPEN';
        logger.info('Circuit breaker transitioning to HALF_OPEN', { breaker: this.name });
      } else {
        if (typeof fallback === 'function') return fallback(new Error(`Circuit ${this.name} is OPEN`));
        throw new Error(`Circuit breaker ${this.name} is OPEN`);
      }
    }

    let timer;
    try {
      const result = await Promise.race([
        Promise.resolve().then(fn),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error(`Timeout after ${this.timeoutMs}ms`)), this.timeoutMs);
        }),
      ]);
      clearTimeout(timer);
      this.onSuccess();
      return result;
    } catch (err) {
      clearTimeout(timer);
      this.onFailure(err);
      if (typeof fallback === 'function') return fallback(err);
      throw err;
    }
  }

  onSuccess() {
    this.failures = 0;
    this.successes += 1;
    if (this.state === 'HALF_OPEN') {
      this.state = 'CLOSED';
      this.openedAt = null;
      logger.info('Circuit breaker recovered to CLOSED', { breaker: this.name });
    }
  }

  onFailure(err) {
    this.failures += 1;
    this.lastFailureAt = new Date().toISOString();
    if (this.state === 'HALF_OPEN' || this.failures >= this.failureThreshold) {
      this.state = 'OPEN';
      this.openedAt = Date.now();
      this.totalTrips += 1;
      logger.warn('Circuit breaker TRIPPED to OPEN', {
        breaker: this.name,
        failures: this.failures,
        error: err.message,
      });
    }
  }

  status() {
    return {
      name: this.name,
      state: this.state,
      failures: this.failures,
      successes: this.successes,
      totalTrips: this.totalTrips,
      lastFailureAt: this.lastFailureAt,
    };
  }
}

function getAllBreakerStatuses() {
  return Array.from(registry.values()).map(b => b.status());
}

module.exports = { CircuitBreaker, getAllBreakerStatuses };
