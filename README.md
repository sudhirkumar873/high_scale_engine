<!-- # High-Scale Energy Ingestion Engine

A production-ready Node.js application for ingesting and analyzing telemetry data from 10,000+ Smart Meters and EV Fleets, handling 14.4+ million records daily.

## Features

- **High-Scale Ingestion**: Batch processing with configurable batch sizes
- **Real-time Analytics**: Pre-aggregated analytics with caching
- **Database Partitioning**: Monthly partitions for time-series data
- **Multiple Connection Pools**: Separate pools for write, read, and analytics
- **Monitoring**: Built-in metrics and logging
- **Fault Tolerance**: Retry logic and graceful degradation

## Architecture

### Data Flow
1. Telemetry arrives via HTTP API (meter and vehicle streams)
2. Data is added to in-memory batches
3. Current status is updated immediately (UPSERT)
4. Batches are flushed to PostgreSQL periodically
5. Analytics are pre-calculated and cached
6. APIs provide real-time and historical insights

### Database Schema
- **telemetry**: Historical time-series data (partitioned by month)
- **current_status**: Latest device readings (hot storage)
- **daily_analytics**: Pre-aggregated analytics (materialized view)

## Setup Instructions

### 1. Prerequisites
- Node.js 18+
- PostgreSQL 13+
- 8GB+ RAM recommended

### 2. Install Dependencies
```bash
npm install


Energy Ingestion Engine API Documentation
📋 Table of Contents
Project Overview

API Reference

Data Models

Testing Guide

Performance Metrics

Deployment Guide

Troubleshooting

🚀 Project Overview
The Energy Ingestion Engine is a high-performance system designed to process telemetry data from 10,000+ Smart Meters and EV Fleets, handling 14.4+ million records daily. The system provides real-time analytics on power efficiency and vehicle performance.

Key Capabilities
High-throughput ingestion: 166+ records/second sustained

Real-time correlation: Matches meter and vehicle data

Efficiency monitoring: Detects power loss (<85% efficiency)

Scalable architecture: Designed for 10K+ devices

Technology Stack
Backend: Node.js + Express.js

Database: PostgreSQL 13+

Monitoring: Winston logging + Custom metrics

Performance: Connection pooling + Batch processing

🔗 API Reference
preapre the readme file for me with everything you gave for api to postman req and res with urls
Energy Ingestion Engine API Documentation
📋 Table of Contents
Project Overview

Quick Start

API Reference

Request/Response Examples

Testing Guide

Data Models

Performance Metrics

Deployment

Troubleshooting

🚀 Project Overview
A high-performance system for processing telemetry data from 10,000+ Smart Meters and EV Fleets, handling 14.4+ million records daily with real-time analytics on power efficiency.

Key Features
High-scale ingestion: 166+ records/second sustained

Real-time correlation: Matches meter and vehicle data

Efficiency monitoring: Alerts on <85% efficiency

Batch processing: Configurable batch sizes and intervals

Cached analytics: Pre-aggregated metrics for fast queries

⚡ Quick Start
Installation
bash
# Clone repository
git clone <repository-url>
cd energy-ingestion-engine

# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Edit .env with your database credentials

# Setup database
npm run setup-db

# Start server
npm start
Test Connection
bash
# Health check
curl http://localhost:3000/health

# Test database
curl http://localhost:3000/api/test-db

Base URL
text
http://localhost:3000
All Endpoints at a Glance
Method	Endpoint	Description	Status Codes
GET	/health	System health check	200
GET	/api/test-db	Database connection test	200, 500
POST	/api/v1/ingestion/meter	Ingest meter telemetry	202, 400, 429
POST	/api/v1/ingestion/vehicle	Ingest vehicle telemetry	202, 400, 429
POST	/api/v1/ingestion/batch/meter	Batch ingest meter data	207, 400, 429
POST	/api/v1/ingestion/batch/vehicle	Batch ingest vehicle data	207, 400, 429
GET	/api/v1/ingestion/status/:deviceId	Get device current status	200, 404
GET	/api/v1/ingestion/fleet/:deviceType	Get fleet status	200
GET	/api/v1/ingestion/stats	Get ingestion statistics	200
GET	/api/v1/analytics/performance/:vehicleId	Get vehicle performance	200, 404
GET	/api/v1/analytics/fleet/efficiency	Get fleet efficiency	200
GET	/api/v1/analytics/health	Get system health	200
POST	/api/v1/analytics/refresh	Refresh analytics (Admin)	200, 401
POST	/api/v1/analytics/cache/clear	Clear cache (Admin)	200, 401
Request/Response Examples
1. Health Check
URL: GET http://localhost:3000/health

Response:

json
{
  "status": "healthy",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "service": "energy-ingestion-engine",
  "version": "1.0.0"
}
2. Test Database Connection
URL: GET http://localhost:3000/api/test-db

Response (Success):

json
{
  "success": true,
  "database": {
    "time": "2024-01-15T10:30:00.123Z",
    "version": "PostgreSQL 15.3",
    "connection": "OK"
  }
}
Response (Error):

json
{
  "success": false,
  "error": "connection refused",
  "details": "Database connection failed"
}
3. Ingest Meter Telemetry
URL: POST http://localhost:3000/api/v1/ingestion/meter

Request Body:

json
{
  "meterId": "meter_001",
  "kwhConsumedAc": 15.5,
  "voltage": 240.2,
  "timestamp": "2024-01-15T10:30:00Z"
}
Response:

json
{
  "status": "accepted",
  "message": "Meter telemetry ingested successfully",
  "telemetryId": "a1b2c3d4-e5f6-7890-abcd-ef1234567890"
}
4. Ingest Vehicle Telemetry
URL: POST http://localhost:3000/api/v1/ingestion/vehicle

Request Body:

json
{
  "vehicleId": "vehicle_001",
  "soc": 85.5,
  "kwhDeliveredDc": 12.8,
  "batteryTemp": 28.5,
  "timestamp": "2024-01-15T10:30:00Z"
}
Response:

json
{
  "status": "accepted",
  "message": "Vehicle telemetry ingested successfully",
  "telemetryId": "b2c3d4e5-f6g7-8901-bcde-f23456789012"
}
5. Batch Ingest Meter Telemetry
URL: POST http://localhost:3000/api/v1/ingestion/batch/meter

Request Body:

json
[
  {
    "meterId": "meter_001",
    "kwhConsumedAc": 15.5,
    "voltage": 240.2,
    "timestamp": "2024-01-15T10:30:00Z"
  },
  {
    "meterId": "meter_002",
    "kwhConsumedAc": 22.3,
    "voltage": 238.7,
    "timestamp": "2024-01-15T10:31:00Z"
  }
]
Response:

json
{
  "status": "partial",
  "message": "Batch ingestion completed",
  "successful": 2,
  "failed": 0,
  "results": [
    {
      "index": 0,
      "status": "fulfilled",
      "telemetryId": "c3d4e5f6-g7h8-9012-cdef-345678901234"
    },
    {
      "index": 1,
      "status": "fulfilled",
      "telemetryId": "d4e5f6g7-h8i9-0123-defg-456789012345"
    }
  ]
}
6. Batch Ingest Vehicle Telemetry
URL: POST http://localhost:3000/api/v1/ingestion/batch/vehicle

Request Body:

json
[
  {
    "vehicleId": "vehicle_001",
    "soc": 85.5,
    "kwhDeliveredDc": 12.8,
    "batteryTemp": 28.5,
    "timestamp": "2024-01-15T10:30:00Z"
  },
  {
    "vehicleId": "vehicle_002",
    "soc": 72.3,
    "kwhDeliveredDc": 18.2,
    "batteryTemp": 31.2,
    "timestamp": "2024-01-15T10:31:00Z"
  }
]
Response:

json
{
  "status": "partial",
  "message": "Batch ingestion completed",
  "successful": 2,
  "failed": 0
}
7. Get Current Status
URL: GET http://localhost:3000/api/v1/ingestion/status/{deviceId}

Example: GET http://localhost:3000/api/v1/ingestion/status/meter_001

Response:

json
{
  "deviceId": "meter_001",
  "deviceType": "meter",
  "lastUpdated": "2024-01-15T10:30:00.000Z",
  "data": {
    "kwhConsumedAc": 15.5,
    "voltage": 240.2,
    "soc": null,
    "kwhDeliveredDc": null,
    "batteryTemp": null
  }
}
8. Get Fleet Status
URL: GET http://localhost:3000/api/v1/ingestion/fleet/{deviceType}

Example: GET http://localhost:3000/api/v1/ingestion/fleet/vehicle

Response:

json
{
  "deviceType": "vehicle",
  "count": 2,
  "devices": [
    {
      "deviceId": "vehicle_001",
      "lastUpdated": "2024-01-15T10:30:00.000Z",
      "data": {
        "kwhConsumedAc": null,
        "voltage": null,
        "soc": 85.5,
        "kwhDeliveredDc": 12.8,
        "batteryTemp": 28.5
      }
    },
    {
      "deviceId": "vehicle_002",
      "lastUpdated": "2024-01-15T10:29:00.000Z",
      "data": {
        "kwhConsumedAc": null,
        "voltage": null,
        "soc": 72.3,
        "kwhDeliveredDc": 18.2,
        "batteryTemp": 31.2
      }
    }
  ]
}
9. Get Ingestion Stats
URL: GET http://localhost:3000/api/v1/ingestion/stats

Response:

json
{
  "ingestion": {
    "batchSize": 1000,
    "flushInterval": 5000,
    "currentBatchSizes": {
      "meter": 45,
      "vehicle": 128
    },
    "isFlushing": false
  }
}
10. Get Vehicle Performance
URL: GET http://localhost:3000/api/v1/analytics/performance/{vehicleId}?days={days}

Example: GET http://localhost:3000/api/v1/analytics/performance/vehicle_001?days=1

Response:

json
{
  "vehicleId": "vehicle_001",
  "period": "1 day(s)",
  "totalKwhAc": 45.5,
  "totalKwhDc": 38.2,
  "efficiency": 0.8396,
  "avgEfficiency": 0.8396,
  "avgBatteryTemp": 29.8,
  "dataSource": "pre_aggregated",
  "breakdown": [
    {
      "date": "2024-01-15T00:00:00.000Z",
      "dailyKwhAc": 45.5,
      "dailyKwhDc": 38.2,
      "dailyEfficiency": 0.8396
    }
  ]
}
11. Get Fleet Efficiency
URL: GET http://localhost:3000/api/v1/analytics/fleet/efficiency?startDate=2024-01-01&endDate=2024-01-15

Response:

json
{
  "period": {
    "startDate": "2024-01-01T00:00:00.000Z",
    "endDate": "2024-01-15T23:59:59.999Z"
  },
  "summary": {
    "totalVehicles": 3,
    "averageEfficiency": 0.872,
    "lowEfficiencyVehicles": [
      {
        "vehicleId": "vehicle_003",
        "efficiency": 0.723,
        "avgTemp": 42.3
      }
    ],
    "highEfficiencyVehicles": [
      {
        "vehicleId": "vehicle_001",
        "efficiency": 0.965,
        "avgTemp": 28.5
      }
    ]
  },
  "detailed": [
    {
      "vehicle_id": "vehicle_001",
      "total_ac": 150.5,
      "total_dc": 145.2,
      "avg_efficiency": 0.965,
      "avg_temp": 28.5,
      "days": 15
    }
  ]
}
12. Get System Health
URL: GET http://localhost:3000/api/v1/analytics/health

Response:

json
{
  "status": "healthy",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "database": {
    "connections": [
      {
        "pool": "write",
        "healthy": true,
        "error": null
      },
      {
        "pool": "read",
        "healthy": true,
        "error": null
      },
      {
        "pool": "analytics",
        "healthy": true,
        "error": null
      }
    ],
    "stats": {
      "total_telemetry": 14523,
      "active_devices": 45,
      "analytics_entries": 120,
      "latest_reading": "2024-01-15T10:29:45.123Z"
    }
  },
  "memory": {
    "used": 123456789,
    "total": 234567890,
    "rss": 345678901
  },
  "uptime": 3600.5
} -->
