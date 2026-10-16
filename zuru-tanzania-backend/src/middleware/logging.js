const express = require('express');
const rateLimit = require('express-rate-limit');
const { logger } = require('../config/logger');

// Request log as structured events, replacing morgan's one-off strings. Everything
// flows through the same logger, so production gets uniform JSON lines and log
// aggregation keys off the `event` field rather than parsing prose.
function requestLogger() {
  return function log(req, res, next) {
    const start = process.hrtime.bigint();
    res.on('finish', () => {
      const ms = Number(process.hrtime.bigint() - start) / 1e6;
      const fields = {
        method: req.method,
        path: req.originalUrl.split('?')[0],
        status: res.statusCode,
        ms: Math.round(ms * 100) / 100,
        ip: req.ip,
        ...(req.user?.id ? { userId: req.user.id } : {}),
      };
      // 5xx is our fault and needs an alert; 4xx is the client's, so only note it.
      if (res.statusCode >= 500) logger.error('http.request', fields);
      else if (res.statusCode >= 400) logger.warn('http.request', fields);
      else logger.info('http.request', fields);
    });
    next();
  };
}

// Coarse global ceiling across the whole API. The per-route limiters (auth,
// booking creation) still apply on top: this one exists to stop a single client
// from hammering any endpoint at all, so it is deliberately generous.
function globalLimiter() {
  if (process.env.NODE_ENV === 'test') {
    return (_req, _res, next) => next(); // limits would make the suite flaky
  }
  return rateLimit({
    windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000),
    limit: Number(process.env.RATE_LIMIT_MAX || 300),
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    // Health checks from a load balancer must never be rate limited.
    skip: (req) => req.path === '/health',
    message: { error: { code: 'RATE_LIMITED', message: 'Too many requests, try again later' } },
    handler: (req, res) => {
      logger.warn('http.rate_limited', { path: req.originalUrl.split('?')[0], ip: req.ip });
      res.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Too many requests, try again later' } });
    },
  });
}

module.exports = { requestLogger, globalLimiter };
