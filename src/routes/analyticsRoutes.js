// src/routes/analyticsRoutes.js
const express = require('express');
const router = express.Router();
const analyticsController = require('../controllers/analyticsController');
const { validate, schemas } = require('../middleware/validation');
const { analyticsLimiter } = require('../middleware/rateLimiter');

// Vehicle performance analytics
router.get(
  '/performance/:vehicleId',
  analyticsLimiter,
  validate(schemas.analyticsQuery),
  analyticsController.getVehiclePerformance
);

// Fleet efficiency analytics
router.get(
  '/fleet/efficiency',
  analyticsLimiter,
  analyticsController.getFleetEfficiency
);

// System health
router.get(
  '/health',
  analyticsController.getSystemHealth
);

// Refresh analytics (admin endpoint)
router.post(
  '/refresh',
  analyticsController.refreshAnalytics
);

// Clear cache (admin endpoint)
router.post(
  '/cache/clear',
  analyticsController.clearCache
);

module.exports = router;