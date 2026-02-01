// src/models/DailyAnalytics.js
class DailyAnalytics {
  constructor(pool) {
    this.pool = pool;
  }

  async upsert(analytics) {
    const query = `
      INSERT INTO daily_analytics (
        id, vehicle_id, date, total_kwh_ac, total_kwh_dc,
        efficiency, avg_temp, last_updated
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      ON CONFLICT (vehicle_id, date) 
      DO UPDATE SET
        total_kwh_ac = EXCLUDED.total_kwh_ac,
        total_kwh_dc = EXCLUDED.total_kwh_dc,
        efficiency = EXCLUDED.efficiency,
        avg_temp = EXCLUDED.avg_temp,
        last_updated = EXCLUDED.last_updated
      RETURNING *
    `;
    
    const values = [
      analytics.id,
      analytics.vehicle_id,
      analytics.date,
      analytics.total_kwh_ac,
      analytics.total_kwh_dc,
      analytics.efficiency,
      analytics.avg_temp,
      new Date()
    ];
    
    return this.pool.query('analytics', query, values);
  }

  async getVehiclePerformance(vehicleId, startDate, endDate) {
    const query = `
      SELECT 
        vehicle_id,
        date,
        total_kwh_ac,
        total_kwh_dc,
        efficiency,
        avg_temp,
        last_updated
      FROM daily_analytics
      WHERE vehicle_id = $1
        AND date BETWEEN $2 AND $3
      ORDER BY date DESC
    `;
    
    return this.pool.query('analytics', query, [vehicleId, startDate, endDate]);
  }

  async getFleetEfficiency(startDate, endDate) {
    const query = `
      SELECT 
        vehicle_id,
        SUM(total_kwh_ac) as total_ac,
        SUM(total_kwh_dc) as total_dc,
        AVG(efficiency) as avg_efficiency,
        AVG(avg_temp) as avg_temp,
        COUNT(*) as days
      FROM daily_analytics
      WHERE date BETWEEN $1 AND $2
      GROUP BY vehicle_id
      HAVING SUM(total_kwh_ac) > 0
      ORDER BY AVG(efficiency) DESC
    `;
    
    return this.pool.query('analytics', query, [startDate, endDate]);
  }

  async refreshMaterializedView() {
    const query = `
      REFRESH MATERIALIZED VIEW CONCURRENTLY daily_analytics
    `;
    
    return this.pool.query('analytics', query);
  }
}

module.exports = DailyAnalytics;