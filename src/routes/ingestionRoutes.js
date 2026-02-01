// src/routes/ingestionRoutes.js
const express = require('express');
const router = express.Router();
const ingestionController = require('../controllers/ingestionController');
const { validate, schemas } = require('../middleware/validation');
const { ingestionLimiter } = require('../middleware/rateLimiter');

// Ingest meter telemetry
router.post(
  '/meter',
  ingestionLimiter,
  validate(schemas.meterTelemetry),
  ingestionController.ingestMeterTelemetry
);

// Ingest vehicle telemetry
router.post(
  '/vehicle',
  ingestionLimiter,
  validate(schemas.vehicleTelemetry),
  ingestionController.ingestVehicleTelemetry
);

// Batch ingest (for testing/large imports)
router.post(
  '/batch/meter',
  ingestionLimiter,
  ingestionController.batchIngestMeterTelemetry
);

router.post(
  '/batch/vehicle',
  ingestionLimiter,
  ingestionController.batchIngestVehicleTelemetry
);

// Get current status
router.get(
  '/status/:deviceId',
  ingestionController.getCurrentStatus
);

// Get fleet status
router.get(
  '/fleet/:deviceType',
  ingestionController.getFleetStatus
);

// Get ingestion stats
router.get(
  '/stats',
  ingestionController.getIngestionStats
);

module.exports = router;