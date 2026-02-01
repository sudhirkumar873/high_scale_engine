// src/controllers/ingestionController.js
const ingestionService = require('../services/ingestionService');
const logger = require('../utils/Logger');

class IngestionController {
  async ingestMeterTelemetry(req, res) {
    try {
      const result = await ingestionService.ingestMeterTelemetry(req.body);
      
      res.status(202).json({
        status: 'accepted',
        message: 'Meter telemetry ingested successfully',
        telemetryId: result.telemetryId
      });
    } catch (error) {
      logger.error('Ingestion controller error (meter):', error);
      res.status(500).json({
        error: 'Failed to ingest meter telemetry',
        message: error.message
      });
    }
  }

  async ingestVehicleTelemetry(req, res) {
    try {
      const result = await ingestionService.ingestVehicleTelemetry(req.body);
      
      res.status(202).json({
        status: 'accepted',
        message: 'Vehicle telemetry ingested successfully',
        telemetryId: result.telemetryId
      });
    } catch (error) {
      logger.error('Ingestion controller error (vehicle):', error);
      res.status(500).json({
        error: 'Failed to ingest vehicle telemetry',
        message: error.message
      });
    }
  }

  async batchIngestMeterTelemetry(req, res) {
    try {
      const batch = Array.isArray(req.body) ? req.body : [req.body];
      const results = await Promise.allSettled(
        batch.map(data => ingestionService.ingestMeterTelemetry(data))
      );
      
      const successful = results.filter(r => r.status === 'fulfilled').length;
      const failed = results.filter(r => r.status === 'rejected').length;
      
      res.status(207).json({
        status: 'partial',
        message: `Batch ingestion completed`,
        successful,
        failed,
        results: results.map((r, i) => ({
          index: i,
          status: r.status,
          ...(r.status === 'fulfilled' && { telemetryId: r.value.telemetryId }),
          ...(r.status === 'rejected' && { error: r.reason.message })
        }))
      });
    } catch (error) {
      logger.error('Batch ingestion controller error:', error);
      res.status(500).json({
        error: 'Batch ingestion failed',
        message: error.message
      });
    }
  }

  async batchIngestVehicleTelemetry(req, res) {
    try {
      const batch = Array.isArray(req.body) ? req.body : [req.body];
      const results = await Promise.allSettled(
        batch.map(data => ingestionService.ingestVehicleTelemetry(data))
      );
      
      const successful = results.filter(r => r.status === 'fulfilled').length;
      const failed = results.filter(r => r.status === 'rejected').length;
      
      res.status(207).json({
        status: 'partial',
        message: `Batch ingestion completed`,
        successful,
        failed
      });
    } catch (error) {
      logger.error('Batch ingestion controller error:', error);
      res.status(500).json({
        error: 'Batch ingestion failed',
        message: error.message
      });
    }
  }

  async getCurrentStatus(req, res) {
    try {
      const { deviceId } = req.params;
      const status = await ingestionService.getCurrentStatus(deviceId);
      
      if (!status) {
        return res.status(404).json({
          error: 'Not found',
          message: `No status found for device ${deviceId}`
        });
      }
      
      res.json({
        deviceId: status.device_id,
        deviceType: status.device_type,
        lastUpdated: status.last_updated,
        data: {
          kwhConsumedAc: status.kwh_consumed_ac,
          voltage: status.voltage,
          soc: status.soc,
          kwhDeliveredDc: status.kwh_delivered_dc,
          batteryTemp: status.battery_temp
        }
      });
    } catch (error) {
      logger.error('Get current status error:', error);
      res.status(500).json({
        error: 'Failed to get current status',
        message: error.message
      });
    }
  }

  async getFleetStatus(req, res) {
    try {
      const { deviceType } = req.params;
      const status = await ingestionService.getFleetStatus(deviceType);
      
      res.json({
        deviceType,
        count: status.length,
        devices: status.map(device => ({
          deviceId: device.device_id,
          lastUpdated: device.last_updated,
          data: {
            kwhConsumedAc: device.kwh_consumed_ac,
            voltage: device.voltage,
            soc: device.soc,
            kwhDeliveredDc: device.kwh_delivered_dc,
            batteryTemp: device.battery_temp
          }
        }))
      });
    } catch (error) {
      logger.error('Get fleet status error:', error);
      res.status(500).json({
        error: 'Failed to get fleet status',
        message: error.message
      });
    }
  }

  async getIngestionStats(req, res) {
    try {
      const stats = await ingestionService.getBatchStats();
      
      res.json({
        ingestion: {
          batchSize: stats.batchSize,
          flushInterval: stats.flushInterval,
          currentBatchSizes: {
            meter: stats.meterBatchSize,
            vehicle: stats.vehicleBatchSize
          },
          isFlushing: stats.isFlushing
        }
      });
    } catch (error) {
      logger.error('Get ingestion stats error:', error);
      res.status(500).json({
        error: 'Failed to get ingestion stats',
        message: error.message
      });
    }
  }
}

module.exports = new IngestionController();