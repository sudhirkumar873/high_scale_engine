// src/models/CurrentStatus.js
class CurrentStatus {
  constructor(pool) {
    this.pool = pool;
  }

  async upsert(device) {
    const query = `
      INSERT INTO current_status (
        id, device_id, device_type, kwh_consumed_ac, voltage,
        soc, kwh_delivered_dc, battery_temp, last_updated
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      ON CONFLICT (device_id) 
      DO UPDATE SET
        device_type = EXCLUDED.device_type,
        kwh_consumed_ac = EXCLUDED.kwh_consumed_ac,
        voltage = EXCLUDED.voltage,
        soc = EXCLUDED.soc,
        kwh_delivered_dc = EXCLUDED.kwh_delivered_dc,
        battery_temp = EXCLUDED.battery_temp,
        last_updated = EXCLUDED.last_updated
      RETURNING *
    `;
    
    const values = [
      device.id,
      device.device_id,
      device.device_type,
      device.kwh_consumed_ac,
      device.voltage,
      device.soc,
      device.kwh_delivered_dc,
      device.battery_temp,
      new Date()
    ];
    
    return this.pool.query('write', query, values);
  }

  async batchUpsert(devices) {
    const client = await this.pool.pools.write.connect();
    
    try {
      await client.query('BEGIN');
      
      for (const device of devices) {
        const query = `
          INSERT INTO current_status (
            id, device_id, device_type, kwh_consumed_ac, voltage,
            soc, kwh_delivered_dc, battery_temp, last_updated
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
          ON CONFLICT (device_id) 
          DO UPDATE SET
            device_type = EXCLUDED.device_type,
            kwh_consumed_ac = EXCLUDED.kwh_consumed_ac,
            voltage = EXCLUDED.voltage,
            soc = EXCLUDED.soc,
            kwh_delivered_dc = EXCLUDED.kwh_delivered_dc,
            battery_temp = EXCLUDED.battery_temp,
            last_updated = EXCLUDED.last_updated
        `;
        
        const values = [
          device.id,
          device.device_id,
          device.device_type,
          device.kwh_consumed_ac,
          device.voltage,
          device.soc,
          device.kwh_delivered_dc,
          device.battery_temp,
          new Date()
        ];
        
        await client.query(query, values);
      }
      
      await client.query('COMMIT');
      return devices.length;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async getCurrentStatus(deviceId) {
    const query = `
      SELECT 
        device_id,
        device_type,
        kwh_consumed_ac,
        voltage,
        soc,
        kwh_delivered_dc,
        battery_temp,
        last_updated
      FROM current_status
      WHERE device_id = $1
    `;
    
    return this.pool.query('read', query, [deviceId]);
  }

  async getFleetStatus(deviceType) {
    const query = `
      SELECT 
        device_id,
        device_type,
        soc,
        battery_temp,
        last_updated
      FROM current_status
      WHERE device_type = $1
        AND last_updated > NOW() - INTERVAL '5 minutes'
      ORDER BY last_updated DESC
      LIMIT 1000
    `;
    
    return this.pool.query('read', query, [deviceType]);
  }
}

module.exports = CurrentStatus;