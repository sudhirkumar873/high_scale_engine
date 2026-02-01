// src/scripts/setupDatabase.js
const { Client } = require('pg');
require('dotenv').config();

async function setupDatabase() {
  console.log('Starting database setup...');
  console.log('Using DATABASE_URL:', process.env.DATABASE_URL ? 'Yes' : 'No');
  
  // Parse the DATABASE_URL to get connection details
  const connectionString = process.env.DATABASE_URL;
  
  if (!connectionString) {
    console.error('ERROR: DATABASE_URL is not set in .env file');
    process.exit(1);
  }

  const sslConfig = process.env.NODE_ENV === 'production' || process.env.SSL_MODE === 'require' 
    ? { rejectUnauthorized: false }
    : false;

  // Create client for the target database
  const client = new Client({
    connectionString,
    ssl: sslConfig
  });
  
  try {
    await client.connect();
    console.log(' Connected to Render.com PostgreSQL database');
    
    // Check if tables exist
    console.log('Checking existing tables...');
    
    // Create telemetry table
    await client.query(`
      CREATE TABLE IF NOT EXISTS telemetry (
        id VARCHAR(255) PRIMARY KEY,
        device_id VARCHAR(255) NOT NULL,
        device_type VARCHAR(50) NOT NULL,
        kwh_consumed_ac DOUBLE PRECISION,
        voltage DOUBLE PRECISION,
        soc DOUBLE PRECISION,
        kwh_delivered_dc DOUBLE PRECISION,
        battery_temp DOUBLE PRECISION,
        created_at TIMESTAMP NOT NULL
      )
    `);
    console.log(' Created telemetry table');
    
    // Create current_status table
    await client.query(`
      CREATE TABLE IF NOT EXISTS current_status (
        id VARCHAR(255) PRIMARY KEY,
        device_id VARCHAR(255) UNIQUE NOT NULL,
        device_type VARCHAR(50) NOT NULL,
        kwh_consumed_ac DOUBLE PRECISION,
        voltage DOUBLE PRECISION,
        soc DOUBLE PRECISION,
        kwh_delivered_dc DOUBLE PRECISION,
        battery_temp DOUBLE PRECISION,
        last_updated TIMESTAMP DEFAULT NOW()
      )
    `);
    console.log(' Created current_status table');
    
    // Create daily_analytics table
    await client.query(`
      CREATE TABLE IF NOT EXISTS daily_analytics (
        id VARCHAR(255) PRIMARY KEY,
        vehicle_id VARCHAR(255) NOT NULL,
        date DATE NOT NULL,
        total_kwh_ac DOUBLE PRECISION DEFAULT 0,
        total_kwh_dc DOUBLE PRECISION DEFAULT 0,
        efficiency DOUBLE PRECISION DEFAULT 0,
        avg_temp DOUBLE PRECISION DEFAULT 0,
        last_updated TIMESTAMP DEFAULT NOW(),
        UNIQUE(vehicle_id, date)
      )
    `);
    console.log(' Created daily_analytics table');
    
    // Create indexes
    console.log('Creating indexes...');
    
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_telemetry_device_date 
      ON telemetry(device_id, created_at DESC)
    `);
    
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_telemetry_type_date 
      ON telemetry(device_type, created_at DESC)
    `);
    
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_telemetry_date 
      ON telemetry(created_at DESC)
    `);
    
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_current_status_device 
      ON current_status(device_id)
    `);
    
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_current_status_type 
      ON current_status(device_type, last_updated DESC)
    `);
    
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_daily_analytics_vehicle_date 
      ON daily_analytics(vehicle_id, date DESC)
    `);
    
    console.log(' All indexes created');
    
    // Create materialized view
    console.log('Creating materialized view...');
    
    try {
      await client.query(`
        CREATE MATERIALIZED VIEW IF NOT EXISTS daily_analytics_mv AS
        SELECT 
          v.device_id as vehicle_id,
          DATE(v.created_at) as date,
          COALESCE(SUM(m.kwh_consumed_ac), 0) as total_kwh_ac,
          SUM(v.kwh_delivered_dc) as total_kwh_dc,
          CASE 
            WHEN COALESCE(SUM(m.kwh_consumed_ac), 0) > 0 
            THEN SUM(v.kwh_delivered_dc) / SUM(m.kwh_consumed_ac)
            ELSE 0 
          END as efficiency,
          AVG(v.battery_temp) as avg_temp,
          NOW() as last_updated
        FROM telemetry v
        LEFT JOIN telemetry m ON v.device_id = REPLACE(m.device_id, 'meter_for_', '')
          AND DATE(v.created_at) = DATE(m.created_at)
          AND m.device_type = 'meter'
        WHERE v.device_type = 'vehicle'
          AND v.created_at >= NOW() - INTERVAL '30 days'
        GROUP BY v.device_id, DATE(v.created_at)
      `);
      
      await client.query(`
        CREATE UNIQUE INDEX IF NOT EXISTS idx_daily_analytics_mv 
        ON daily_analytics_mv(vehicle_id, date)
      `);
      
      console.log(' Materialized view created');
    } catch (mvError) {
      console.warn(' Could not create materialized view (might already exist):', mvError.message);
    }
    
    // Show table counts
    const tableCounts = await client.query(`
      SELECT 
        (SELECT COUNT(*) FROM telemetry) as telemetry_count,
        (SELECT COUNT(*) FROM current_status) as current_status_count,
        (SELECT COUNT(*) FROM daily_analytics) as analytics_count
    `);
    
    console.log('\n Database Summary:');
    console.log('===================');
    console.log(`Telemetry records: ${tableCounts.rows[0].telemetry_count}`);
    console.log(`Current status records: ${tableCounts.rows[0].current_status_count}`);
    console.log(`Analytics records: ${tableCounts.rows[0].analytics_count}`);
    
    console.log('\n Database setup completed successfully!');
    console.log('You can now start the server with: npm start');
    
  } catch (error) {
    console.error(' Database setup failed:', error.message);
    console.error('Error details:', error);
    
    if (error.code === '28P01') {
      console.error('\n Hint: Check your DATABASE_URL credentials in .env file');
    } else if (error.code === 'ENOTFOUND') {
      console.error('\n Hint: Check your DATABASE_URL hostname in .env file');
    } else if (error.code === 'ECONNREFUSED') {
      console.error('\n Hint: Database connection refused. Check if:');
      console.error('1. The database is running on Render.com');
      console.error('2. Your IP is whitelisted in Render.com (if required)');
      console.error('3. The database URL is correct');
    }
    
    process.exit(1);
  } finally {
    if (client) {
      await client.end();
    }
  }
}

// Test database connection
async function testConnection() {
  console.log('Testing database connection...');
  
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
  });
  
  try {
    await client.connect();
    const result = await client.query('SELECT NOW() as time, version() as version');
    console.log(' Connection successful!');
    console.log(`Database time: ${result.rows[0].time}`);
    console.log(`PostgreSQL version: ${result.rows[0].version.split(',')[0]}`);
    await client.end();
    return true;
  } catch (error) {
    console.error(' Connection failed:', error.message);
    console.error('Full DATABASE_URL (with hidden password):', 
      process.env.DATABASE_URL.replace(/:[^:@]+@/, ':****@'));
    return false;
  }
}

// Run setup
if (require.main === module) {
  (async () => {
    // console.log(' Energy Ingestion Engine - Database Setup');
    // console.log('===========================================\n');
    
    // First test connection
    const connected = await testConnection();
    if (!connected) {
      console.log('\n Cannot proceed without database connection');
      process.exit(1);
    }
    
    // Run setup
    await setupDatabase();
  })();
}

module.exports = { setupDatabase, testConnection };