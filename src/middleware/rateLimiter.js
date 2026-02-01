// src/middleware/rateLimiter.js
const rateLimit = require('express-rate-limit');

const ingestionLimiter = rateLimit({
  windowMs: parseInt(process.env.API_RATE_LIMIT_WINDOW || '60000'),
  max: parseInt(process.env.API_RATE_LIMIT_MAX || '1000'),
  message: {
    error: 'Too many requests from this IP, please try again later.'
  },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: false,
  keyGenerator: (req) => {
    // Use device ID in key if available for more granular limiting
    const deviceId = req.body?.meterId || req.body?.vehicleId || req.ip;
    return `${req.ip}:${deviceId}`;
  }
});

const analyticsLimiter = rateLimit({
  windowMs: 60000, // 1 minute
  max: 100, // 100 requests per minute
  message: {
    error: 'Too many analytics requests, please try again later.'
  },
  standardHeaders: true,
  legacyHeaders: false
});

module.exports = {
  ingestionLimiter,
  analyticsLimiter
};