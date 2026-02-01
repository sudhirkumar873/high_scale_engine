// src/utils/batchProcessor.js
const { v4: uuidv4 } = require('uuid');
const logger = require('./Logger');

class BatchProcessor {
  constructor(options = {}) {
    this.batchSize = options.batchSize || parseInt(process.env.INGESTION_BATCH_SIZE || '1000');
    this.flushInterval = options.flushInterval || parseInt(process.env.INGESTION_FLUSH_INTERVAL || '5000');
    this.maxRetries = options.maxRetries || parseInt(process.env.MAX_BATCH_RETRIES || '3');
    
    this.meterBatch = [];
    this.vehicleBatch = [];
    this.isFlushing = false;
    this.flushTimer = null;
    
    this.startPeriodicFlush();
  }

  startPeriodicFlush() {
    this.flushTimer = setInterval(() => {
      this.flushAllBatches().catch(error => {
        logger.error('Periodic flush failed:', error);
      });
    }, this.flushInterval);
  }

  addMeterTelemetry(data) {
    const telemetry = {
      id: uuidv4(),
      device_id: data.meterId,
      device_type: 'meter',
      kwh_consumed_ac: data.kwhConsumedAc,
      voltage: data.voltage,
      soc: null,
      kwh_delivered_dc: null,
      battery_temp: null,
      created_at: new Date(data.timestamp)
    };
    
    this.meterBatch.push(telemetry);
    
    // Trigger flush if batch is full
    if (this.meterBatch.length >= this.batchSize) {
      this.flushMeterBatch().catch(error => {
        logger.error('Auto-flush meter batch failed:', error);
      });
    }
    
    return telemetry;
  }

  addVehicleTelemetry(data) {
    const telemetry = {
      id: uuidv4(),
      device_id: data.vehicleId,
      device_type: 'vehicle',
      kwh_consumed_ac: null,
      voltage: null,
      soc: data.soc,
      kwh_delivered_dc: data.kwhDeliveredDc,
      battery_temp: data.batteryTemp,
      created_at: new Date(data.timestamp)
    };
    
    this.vehicleBatch.push(telemetry);
    
    // Trigger flush if batch is full
    if (this.vehicleBatch.length >= this.batchSize) {
      this.flushVehicleBatch().catch(error => {
        logger.error('Auto-flush vehicle batch failed:', error);
      });
    }
    
    return telemetry;
  }

  async flushMeterBatch() {
    if (this.meterBatch.length === 0 || this.isFlushing) return 0;
    
    this.isFlushing = true;
    const batchToProcess = [...this.meterBatch];
    this.meterBatch = [];
    
    try {
      // This would be called by the ingestion service
      // For now, we just return the batch
      this.isFlushing = false;
      return batchToProcess;
    } catch (error) {
      // Re-add failed batch items
      this.meterBatch.unshift(...batchToProcess);
      this.isFlushing = false;
      throw error;
    }
  }

  async flushVehicleBatch() {
    if (this.vehicleBatch.length === 0 || this.isFlushing) return 0;
    
    this.isFlushing = true;
    const batchToProcess = [...this.vehicleBatch];
    this.vehicleBatch = [];
    
    try {
      this.isFlushing = false;
      return batchToProcess;
    } catch (error) {
      this.vehicleBatch.unshift(...batchToProcess);
      this.isFlushing = false;
      throw error;
    }
  }

  async flushAllBatches() {
    if (this.isFlushing) return;
    
    const results = await Promise.allSettled([
      this.flushMeterBatch(),
      this.flushVehicleBatch()
    ]);
    
    const meterResult = results[0];
    const vehicleResult = results[1];
    
    if (meterResult.status === 'fulfilled' && meterResult.value > 0) {
      logger.info(`Flushed ${meterResult.value} meter records`);
    }
    
    if (vehicleResult.status === 'fulfilled' && vehicleResult.value > 0) {
      logger.info(`Flushed ${vehicleResult.value} vehicle records`);
    }
    
    if (meterResult.status === 'rejected') {
      logger.error('Failed to flush meter batch:', meterResult.reason);
    }
    
    if (vehicleResult.status === 'rejected') {
      logger.error('Failed to flush vehicle batch:', vehicleResult.reason);
    }
  }

  getBatchStats() {
    return {
      meterBatchSize: this.meterBatch.length,
      vehicleBatchSize: this.vehicleBatch.length,
      isFlushing: this.isFlushing,
      batchSize: this.batchSize,
      flushInterval: this.flushInterval
    };
  }

  stop() {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
    
    // Flush remaining batches
    return this.flushAllBatches();
  }
}

module.exports = BatchProcessor;