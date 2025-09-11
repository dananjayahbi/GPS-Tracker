# GPS Tracker Server

## Overview
Backend server for GPS tracking system that receives data from GF07 GPS devices via TCP connection and provides REST API for the frontend application.

## Features
- TCP server for GPS device communication
- REST API for location data
- Real-time data processing
- File-based data storage
- Comprehensive logging
- Security features

## Setup

1. Copy environment variables:
```bash
cp .env.example .env
```

2. Install dependencies:
```bash
npm install
```

3. Start development server:
```bash
npm run dev
```

## API Endpoints

### Location Data
- `GET /api/v1/locations` - Get location history
- `GET /api/v1/locations/latest` - Get latest location
- `POST /api/v1/locations` - Add new location (internal use)

### System
- `GET /api/v1/health` - Health check
- `GET /api/v1/stats` - System statistics

## GPS Device Configuration

Configure your GF07 device to connect to this server:
```
adminip123456 [server_host] [tcp_port]
timer123456 30
```

## Development

Run with nodemon for auto-restart:
```bash
npm run dev
```

Run tests:
```bash
npm test
```
