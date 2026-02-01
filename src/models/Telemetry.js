// src/models/Telemetry.js
class Telemetry {
  constructor(pool) {
    this.pool = pool;
  }

  async createBatch(records) {
    const client = await this.pool.pools.write.connect();
    
    try {
      await client.query('BEGIN');
      
      const placeholders = [];
      const values = [];
      let paramIndex = 1;
      
      for (const record of records) {
        const rowPlaceholders = [];
        rowPlaceholders.push(`$${paramIndex++}`); // id
        rowPlaceholders.push(`$${paramIndex++}`); // device_id
        rowPlaceholders.push(`$${paramIndex++}`); // device_type
        rowPlaceholders.push(`$${paramIndex++}`); // kwh_consumed_ac
        rowPlaceholders.push(`$${paramIndex++}`); // voltage
        rowPlaceholders.push(`$${paramIndex++}`); // soc
        rowPlaceholders.push(`$${paramIndex++}`); // kwh_delivered_dc
        rowPlaceholders.push(`$${paramIndex++}`); // battery_temp
        rowPlaceholders.push(`$${paramIndex++}`); // created_at
        
        placeholders.push(`(${rowPlaceholders.join(', ')})`);
        
        values.push(
          record.id,
          record.device_id,
          record.device_type,
          record.kwh_consumed_ac,
          record.voltage,
          record.soc,
          record.kwh_delivered_dc,
          record.battery_temp,
          record.created_at
        );
      }
      
      const query = `
        INSERT INTO telemetry (
          id, device_id, device_type, kwh_consumed_ac, voltage,
          soc, kwh_delivered_dc, battery_temp, created_at
        ) VALUES ${placeholders.join(', ')}
        ON CONFLICT (id) DO NOTHING
      `;
      
      await client.query(query, values);
      await client.query('COMMIT');
      
      return records.length;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async getVehicleTelemetry(vehicleId, startDate, endDate) {
    const query = `
      SELECT 
        device_id,
        created_at,
        soc,
        kwh_delivered_dc,
        battery_temp
      FROM telemetry
      WHERE device_id = $1
        AND device_type = 'vehicle'
        AND created_at BETWEEN $2 AND $3
      ORDER BY created_at DESC
      LIMIT 10000
    `;
    
    return this.pool.query('read', query, [vehicleId, startDate, endDate]);
  }

  async getMeterTelemetry(meterId, startDate, endDate) {
    const query = `
      SELECT 
        device_id,
        created_at,
        kwh_consumed_ac,
        voltage
      FROM telemetry
      WHERE device_id = $1
        AND device_type = 'meter'
        AND created_at BETWEEN $2 AND $3
      ORDER BY created_at DESC
      LIMIT 10000
    `;
    
    return this.pool.query('read', query, [meterId, startDate, endDate]);
  }

  async getLatestVehicleReadings(vehicleIds) {
    if (!vehicleIds.length) return { rows: [] };
    
    const placeholders = vehicleIds.map((_, i) => `$${i + 1}`).join(', ');
    const query = `
      WITH ranked AS (
        SELECT 
          *,
          ROW_NUMBER() OVER (
            PARTITION BY device_id 
            ORDER BY created_at DESC
          ) as rn
        FROM telemetry
        WHERE device_id IN (${placeholders})
          AND device_type = 'vehicle'
      )
      SELECT 
        device_id,
        soc,
        kwh_delivered_dc,
        battery_temp,
        created_at
      FROM ranked
      WHERE rn = 1
    `;
    
    return this.pool.query('read', query, vehicleIds);
  }
}

module.exports = Telemetry;