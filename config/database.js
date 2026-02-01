// config/database.js
const { Pool } = require('pg');
require('dotenv').config();

class DatabasePool {
  constructor() {
    // Parse DATABASE_URL to extract components if needed
    const connectionString = process.env.DATABASE_URL;
    
    const sslConfig = process.env.NODE_ENV === 'production' || process.env.SSL_MODE === 'require' 
      ? { rejectUnauthorized: false }
      : false;

    const baseConfig = {
      connectionString,
      ssl: sslConfig,
      max: parseInt(process.env.DATABASE_MAX_CONNECTIONS || 20),
      idleTimeoutMillis: parseInt(process.env.DATABASE_IDLE_TIMEOUT || 10000),
      connectionTimeoutMillis: parseInt(process.env.DATABASE_CONNECTION_TIMEOUT || 5000),
    };

    this.pools = {
      write: new Pool({
        ...baseConfig,
        max: 10,
      }),
      read: new Pool({
        ...baseConfig,
        max: 5,
      }),
      analytics: new Pool({
        ...baseConfig,
        max: 5,
      })
    };
  }


  async query(poolName, text, params) {
    const pool = this.pools[poolName] || this.pools.write;
    const start = Date.now();
    
    try {
      const result = await pool.query(text, params);
      const duration = Date.now() - start;
      
      if (duration > 2000) {
        console.warn(`Slow query (${duration}ms): ${text.substring(0, 200)}...`);
      }
      
      return result;
    } catch (error) {
      console.error('Database query error:', {
        message: error.message,
        code: error.code,
        query: text.substring(0, 200),
      });
      
      if (error.code === 'ECONNREFUSED' || error.code === 'ETIMEDOUT') {
        throw new Error(`Database connection failed: ${error.message}`);
      }
      
      throw error;
    }
  }

  async transaction(poolName, callback) {
    const pool = this.pools[poolName] || this.pools.write;
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');
      const result = await callback(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async close() {
    await Promise.all([
      this.pools.write.end(),
      this.pools.read.end(),
      this.pools.analytics.end()
    ]);
  }
}

module.exports = new DatabasePool();