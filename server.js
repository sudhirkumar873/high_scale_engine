require('dotenv').config();
require('express-async-errors');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const logger = require('./src/utils/Logger');
const errorHandler = require('./src/middleware/errorHandler');
const ingestionRoutes = require('./src/routes/ingestionRoutes');
const analyticsRoutes = require('./src/routes/analyticsRoutes');
const ingestionService = require('./src/services/ingestionService');

const app = express();
const PORT = process.env.PORT || 3000;
function parseDatabaseUrl() {
  const url = process.env.DATABASE_URL;
  if (!url) return { host: 'undefined', port: 'undefined', name: 'undefined' };
  
  try {
    const urlObj = new URL(url);
    const host = urlObj.hostname;
    const port = urlObj.port || '5432';
    const name = urlObj.pathname.replace('/', '');
    
    return { host, port, name };
  } catch (error) {
    const matches = url.match(/postgresql:\/\/(?:[^@]+@)?([^:]+)(?::(\d+))?\/(.+)(?:\?|$)/);
    if (matches) {
      return {
        host: matches[1] || 'unknown',
        port: matches[2] || '5432',
        name: matches[3] || 'unknown'
      };
    }
    return { host: 'unknown', port: 'unknown', name: 'unknown' };
  }
}

// Middleware
app.use(helmet());
app.use(cors());
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.use((req, res, next) => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    logger.info(`${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms`, {
      method: req.method,
      url: req.originalUrl,
      status: res.statusCode,
      duration,
      userAgent: req.get('user-agent')
    });
  });
  
  next();
});

app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date(),
    service: 'energy-ingestion-engine',
    version: '1.0.0'
  });
});

// API Routes
app.use('/api/v1/ingestion', ingestionRoutes);
app.use('/api/v1/analytics', analyticsRoutes);
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Cannot ${req.method} ${req.url}`
  });
});

app.use(errorHandler);
const gracefulShutdown = async () => {
  logger.info('Received shutdown signal, initiating graceful shutdown...');
  
  try {
    server.close(async () => {
      logger.info('HTTP server closed');
      await ingestionService.stop();
      logger.info('Ingestion service stopped');
      const db = require('./config/database');
      await db.close();
      logger.info('Database connections closed');
      
      logger.info('Shutdown complete');
      process.exit(0);
    });
    setTimeout(() => {
      logger.error('Could not close connections in time, forcefully shutting down');
      process.exit(1);
    }, 30000);
    
  } catch (error) {
    logger.error('Error during shutdown:', error);
    process.exit(1);
  }
};

const server = app.listen(PORT, () => {
  const dbInfo = parseDatabaseUrl();
  logger.info(`Energy Ingestion Engine started on port ${PORT}`);
  logger.info(`Environment: ${process.env.NODE_ENV}`);
  logger.info(`Database: ${dbInfo.host}:${dbInfo.port}/${dbInfo.name}`);
  setInterval(async () => {
    try {
      await ingestionService.processBatches();
    } catch (error) {
      logger.error('Batch processing failed:', error);
    }
  }, parseInt(process.env.INGESTION_FLUSH_INTERVAL || '5000'));
});

process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', error);
  gracefulShutdown();
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

module.exports = app; 