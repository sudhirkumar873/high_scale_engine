// src/services/analyticsService.js
const logger = require('../utils/Logger');
const db = require('../../config/database');

class AnalyticsService {
  constructor() {
    this.dailyAnalyticsModel = null;
    this.telemetryModel = null;
    this.initializeModels();
    
    // Simple in-memory cache for analytics
    this.cache = new Map();
    this.cacheTTL = parseInt(process.env.ANALYTICS_CACHE_TTL || '30000');
  }

  initializeModels() {
    const DailyAnalytics = require('../models/DailyAnalytics');
    const Telemetry = require('../models/Telemetry');
    
    this.dailyAnalyticsModel = new DailyAnalytics(db);
    this.telemetryModel = new Telemetry(db);
  }

  async getVehiclePerformance(vehicleId, days = 1) {
    const cacheKey = `vehicle_perf_${vehicleId}_${days}`;
    const cached = this.cache.get(cacheKey);
    
    if (cached && Date.now() - cached.timestamp < this.cacheTTL) {
      logger.debug(`Cache hit for ${cacheKey}`);
      return cached.data;
    }
    
    try {
      const endDate = new Date();
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);
      startDate.setHours(0, 0, 0, 0);
      
      // Try to get from daily analytics first
      const analyticsResult = await this.dailyAnalyticsModel.getVehiclePerformance(
        vehicleId,
        startDate,
        endDate
      );
      
      let result;
      
      if (analyticsResult.rows.length > 0) {
        // Use pre-aggregated data
        const totalKwhAc = analyticsResult.rows.reduce((sum, row) => sum + (row.total_kwh_ac || 0), 0);
        const totalKwhDc = analyticsResult.rows.reduce((sum, row) => sum + (row.total_kwh_dc || 0), 0);
        const avgEfficiency = analyticsResult.rows.reduce((sum, row) => sum + (row.efficiency || 0), 0) / analyticsResult.rows.length;
        const avgTemp = analyticsResult.rows.reduce((sum, row) => sum + (row.avg_temp || 0), 0) / analyticsResult.rows.length;
        
        result = {
          vehicleId,
          period: `${days} day(s)`,
          totalKwhAc,
          totalKwhDc,
          efficiency: totalKwhDc / (totalKwhAc || 1),
          avgEfficiency,
          avgBatteryTemp: avgTemp,
          dataSource: 'pre_aggregated',
          breakdown: analyticsResult.rows.map(row => ({
            date: row.date,
            dailyKwhAc: row.total_kwh_ac,
            dailyKwhDc: row.total_kwh_dc,
            dailyEfficiency: row.efficiency
          }))
        };
      } else {
        // Fall back to raw data calculation
        result = await this.calculatePerformanceFromRawData(vehicleId, startDate, endDate);
        result.dataSource = 'raw_calculated';
      }
      
      // Cache the result
      this.cache.set(cacheKey, {
        timestamp: Date.now(),
        data: result
      });
      
      return result;
    } catch (error) {
      logger.error('Failed to get vehicle performance:', error);
      throw error;
    }
  }

  async calculatePerformanceFromRawData(vehicleId, startDate, endDate) {
    // Get vehicle data
    const vehicleResult = await this.telemetryModel.getVehicleTelemetry(
      vehicleId,
      startDate,
      endDate
    );
    
    // Get corresponding meter data
    const meterId = `meter_for_${vehicleId}`;
    const meterResult = await this.telemetryModel.getMeterTelemetry(
      meterId,
      startDate,
      endDate
    );
    
    // Calculate totals
    const totalKwhDc = vehicleResult.rows.reduce((sum, row) => sum + (row.kwh_delivered_dc || 0), 0);
    const totalKwhAc = meterResult.rows.reduce((sum, row) => sum + (row.kwh_consumed_ac || 0), 0);
    const avgTemp = vehicleResult.rows.length > 0 
      ? vehicleResult.rows.reduce((sum, row) => sum + (row.battery_temp || 0), 0) / vehicleResult.rows.length
      : 0;
    
    return {
      vehicleId,
      totalKwhAc,
      totalKwhDc,
      efficiency: totalKwhDc / (totalKwhAc || 1),
      avgBatteryTemp: avgTemp,
      readingsCount: {
        vehicle: vehicleResult.rows.length,
        meter: meterResult.rows.length
      }
    };
  }

  async getFleetEfficiency(startDate, endDate) {
    try {
      const result = await this.dailyAnalyticsModel.getFleetEfficiency(startDate, endDate);
      
      const fleetSummary = {
        period: { startDate, endDate },
        totalVehicles: result.rows.length,
        averageEfficiency: 0,
        lowEfficiencyVehicles: [],
        highEfficiencyVehicles: []
      };
      
      if (result.rows.length > 0) {
        const totalEfficiency = result.rows.reduce((sum, row) => sum + (row.avg_efficiency || 0), 0);
        fleetSummary.averageEfficiency = totalEfficiency / result.rows.length;
        
        // Identify outliers
        fleetSummary.lowEfficiencyVehicles = result.rows
          .filter(row => row.avg_efficiency < 0.85)
          .map(row => ({
            vehicleId: row.vehicle_id,
            efficiency: row.avg_efficiency,
            avgTemp: row.avg_temp
          }));
          
        fleetSummary.highEfficiencyVehicles = result.rows
          .filter(row => row.avg_efficiency >= 0.95)
          .map(row => ({
            vehicleId: row.vehicle_id,
            efficiency: row.avg_efficiency,
            avgTemp: row.avg_temp
          }));
      }
      
      return {
        summary: fleetSummary,
        detailed: result.rows
      };
    } catch (error) {
      logger.error('Failed to get fleet efficiency:', error);
      throw error;
    }
  }

  async refreshAnalytics() {
    try {
      await this.dailyAnalyticsModel.refreshMaterializedView();
      logger.info('Refreshed analytics materialized view');
      
      // Clear cache
      this.cache.clear();
      
      return { success: true };
    } catch (error) {
      logger.error('Failed to refresh analytics:', error);
      throw error;
    }
  }

  clearCache() {
    this.cache.clear();
    logger.info('Cleared analytics cache');
    return { cleared: true };
  }
}

module.exports = new AnalyticsService();