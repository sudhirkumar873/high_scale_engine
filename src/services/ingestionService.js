// src/services/ingestionService.js
const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/Logger');
const BatchProcessor = require('../utils/BatchProcessor');
const db = require('../../config/database');

class IngestionService {
  constructor() {
    this.batchProcessor = new BatchProcessor();
    this.telemetryModel = null;
    this.currentStatusModel = null;
    this.dailyAnalyticsModel = null;
    
    // Initialize models
    this.initializeModels();
  }

  initializeModels() {
    const Telemetry = require('../models/Telemetry');
    const CurrentStatus = require('../models/CurrentStatus');
    const DailyAnalytics = require('../models/DailyAnalytics');
    
    this.telemetryModel = new Telemetry(db);
    this.currentStatusModel = new CurrentStatus(db);
    this.dailyAnalyticsModel = new DailyAnalytics(db);
  }

  async ingestMeterTelemetry(data) {
    try {
      // Add to batch for historical storage
      const telemetry = this.batchProcessor.addMeterTelemetry(data);
      
      // Update current status immediately (UPSERT)
      const currentStatus = {
        id: uuidv4(),
        device_id: data.meterId,
        device_type: 'meter',
        kwh_consumed_ac: data.kwhConsumedAc,
        voltage: data.voltage,
        soc: null,
        kwh_delivered_dc: null,
        battery_temp: null
      };
      
      await this.currentStatusModel.upsert(currentStatus);
      
      logger.debug(`Ingested meter telemetry for ${data.meterId}`);
      return { success: true, telemetryId: telemetry.id };
    } catch (error) {
      logger.error('Failed to ingest meter telemetry:', error);
      throw error;
    }
  }

  async ingestVehicleTelemetry(data) {
    try {
      // Add to batch for historical storage
      const telemetry = this.batchProcessor.addVehicleTelemetry(data);
      
      // Update current status immediately (UPSERT)
      const currentStatus = {
        id: uuidv4(),
        device_id: data.vehicleId,
        device_type: 'vehicle',
        kwh_consumed_ac: null,
        voltage: null,
        soc: data.soc,
        kwh_delivered_dc: data.kwhDeliveredDc,
        battery_temp: data.batteryTemp
      };
      
      await this.currentStatusModel.upsert(currentStatus);
      
      // Update daily analytics
      await this.updateDailyAnalytics(data);
      
      logger.debug(`Ingested vehicle telemetry for ${data.vehicleId}`);
      return { success: true, telemetryId: telemetry.id };
    } catch (error) {
      logger.error('Failed to ingest vehicle telemetry:', error);
      throw error;
    }
  }

  async updateDailyAnalytics(vehicleData) {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      // Get meter data for correlation
      const meterId = `meter_for_${vehicleData.vehicleId}`;
      const meterData = await this.getMeterDataForDay(meterId, today);
      
      if (meterData) {
        const analytics = {
          id: uuidv4(),
          vehicle_id: vehicleData.vehicleId,
          date: today,
          total_kwh_ac: meterData.kwh_consumed_ac || 0,
          total_kwh_dc: vehicleData.kwhDeliveredDc,
          efficiency: vehicleData.kwhDeliveredDc / (meterData.kwh_consumed_ac || 1),
          avg_temp: vehicleData.batteryTemp
        };
        
        await this.dailyAnalyticsModel.upsert(analytics);
      }
    } catch (error) {
      logger.warn('Failed to update daily analytics:', error);
      // Don't throw, analytics update shouldn't block ingestion
    }
  }

  async getMeterDataForDay(meterId, date) {
    const startDate = new Date(date);
    const endDate = new Date(date);
    endDate.setDate(endDate.getDate() + 1);
    
    const result = await this.telemetryModel.getMeterTelemetry(meterId, startDate, endDate);
    
    if (result.rows.length > 0) {
      // Sum up all meter readings for the day
      const totalKwh = result.rows.reduce((sum, row) => sum + (row.kwh_consumed_ac || 0), 0);
      return {
        kwh_consumed_ac: totalKwh,
        readings_count: result.rows.length
      };
    }
    
    return null;
  }

  async processBatches() {
    try {
      // Process meter batch
      const meterBatch = await this.batchProcessor.flushMeterBatch();
      if (meterBatch && meterBatch.length > 0) {
        await this.telemetryModel.createBatch(meterBatch);
        logger.info(`Processed ${meterBatch.length} meter records`);
      }
      
      // Process vehicle batch
      const vehicleBatch = await this.batchProcessor.flushVehicleBatch();
      if (vehicleBatch && vehicleBatch.length > 0) {
        await this.telemetryModel.createBatch(vehicleBatch);
        logger.info(`Processed ${vehicleBatch.length} vehicle records`);
      }
    } catch (error) {
      logger.error('Failed to process batches:', error);
      throw error;
    }
  }

  async getCurrentStatus(deviceId) {
    try {
      const result = await this.currentStatusModel.getCurrentStatus(deviceId);
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Failed to get current status:', error);
      throw error;
    }
  }

  async getFleetStatus(deviceType) {
    try {
      const result = await this.currentStatusModel.getFleetStatus(deviceType);
      return result.rows;
    } catch (error) {
      logger.error('Failed to get fleet status:', error);
      throw error;
    }
  }

  async getBatchStats() {
    return this.batchProcessor.getBatchStats();
  }

  async stop() {
    await this.batchProcessor.stop();
  }
}

module.exports = new IngestionService();