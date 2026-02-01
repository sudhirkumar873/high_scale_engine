// src/controllers/analyticsController.js
const analyticsService = require('../services/analyticsService');
const db = require('../../config/database');
const logger = require('../utils/Logger');

class AnalyticsController {
  async getVehiclePerformance(req, res) {
    try {
      const { vehicleId } = req.params;
      const { days } = req.query;
      
      const performance = await analyticsService.getVehiclePerformance(
        vehicleId,
        parseInt(days) || 1
      );
      
      res.json({
        vehicleId,
        ...performance
      });
    } catch (error) {
      logger.error('Get vehicle performance error:', error);
      res.status(500).json({
        error: 'Failed to get vehicle performance',
        message: error.message
      });
    }
  }

  async getFleetEfficiency(req, res) {
    try {
      const { startDate, endDate } = req.query;
      
      const start = startDate ? new Date(startDate) : new Date();
      start.setDate(start.getDate() - 7); // Default to last 7 days
      
      const end = endDate ? new Date(endDate) : new Date();
      
      const efficiency = await analyticsService.getFleetEfficiency(start, end);
      
      res.json({
        period: {
          startDate: start,
          endDate: end
        },
        ...efficiency
      });
    } catch (error) {
      logger.error('Get fleet efficiency error:', error);
      res.status(500).json({
        error: 'Failed to get fleet efficiency',
        message: error.message
      });
    }
  }

  async getSystemHealth(req, res) {
    try {
      // Check database connections
      const dbChecks = await Promise.allSettled([
        db.query('write', 'SELECT 1 as health'),
        db.query('read', 'SELECT 1 as health'),
        db.query('analytics', 'SELECT 1 as health')
      ]);
      
      const dbHealth = dbChecks.map((check, i) => ({
        pool: ['write', 'read', 'analytics'][i],
        healthy: check.status === 'fulfilled',
        error: check.status === 'rejected' ? check.reason.message : null
      }));
      
      // Get database stats
      const statsQuery = `
        SELECT 
          (SELECT COUNT(*) FROM telemetry) as total_telemetry,
          (SELECT COUNT(*) FROM current_status) as active_devices,
          (SELECT COUNT(*) FROM daily_analytics) as analytics_entries,
          (SELECT MAX(created_at) FROM telemetry) as latest_reading
      `;
      
      const statsResult = await db.query('analytics', statsQuery);
      
      res.json({
        status: 'healthy',
        timestamp: new Date(),
        database: {
          connections: dbHealth,
          stats: statsResult.rows[0]
        },
        memory: {
          used: process.memoryUsage().heapUsed,
          total: process.memoryUsage().heapTotal,
          rss: process.memoryUsage().rss
        },
        uptime: process.uptime()
      });
    } catch (error) {
      logger.error('Get system health error:', error);
      res.status(500).json({
        status: 'unhealthy',
        error: error.message
      });
    }
  }

  async refreshAnalytics(req, res) {
    try {
      // Simple auth check (in production, use proper authentication)
      const authHeader = req.headers['authorization'];
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized' });
      }
      
      const result = await analyticsService.refreshAnalytics();
      res.json(result);
    } catch (error) {
      logger.error('Refresh analytics error:', error);
      res.status(500).json({
        error: 'Failed to refresh analytics',
        message: error.message
      });
    }
  }

  async clearCache(req, res) {
    try {
      const authHeader = req.headers['authorization'];
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized' });
      }
      
      const result = await analyticsService.clearCache();
      res.json(result);
    } catch (error) {
      logger.error('Clear cache error:', error);
      res.status(500).json({
        error: 'Failed to clear cache',
        message: error.message
      });
    }
  }
}

module.exports = new AnalyticsController();