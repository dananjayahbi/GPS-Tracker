import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config();

const config = {
  // Server Configuration
  server: {
    port: parseInt(process.env.PORT) || 3001,
    host: process.env.HOST || '0.0.0.0',
    nodeEnv: process.env.NODE_ENV || 'development',
    apiPrefix: process.env.API_PREFIX || '/api/v1'
  },

  // TCP Server Configuration
  tcp: {
    port: parseInt(process.env.TCP_PORT) || 8080,
    host: process.env.TCP_HOST || '0.0.0.0',
    maxConnections: parseInt(process.env.MAX_CONNECTIONS) || 100,
    keepAlive: true,
    timeout: 300000 // 5 minutes
  },

  // CORS Configuration
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key']
  },

  // Data Storage
  storage: {
    dataDirectory: process.env.DATA_DIRECTORY || './data',
    maxFileSizeMB: parseInt(process.env.MAX_FILE_SIZE_MB) || 100,
    backupIntervalHours: parseInt(process.env.BACKUP_INTERVAL_HOURS) || 24,
    compressionEnabled: true
  },

  // Security
  security: {
    apiKey: process.env.API_KEY || 'development-key-change-in-production',
    jwtSecret: process.env.JWT_SECRET || 'development-jwt-secret',
    rateLimitRequests: parseInt(process.env.RATE_LIMIT_REQUESTS) || 100,
    rateLimitWindowMinutes: parseInt(process.env.RATE_LIMIT_WINDOW_MINUTES) || 15
  },

  // Logging
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    directory: process.env.LOG_DIRECTORY || './logs',
    maxSize: process.env.LOG_MAX_SIZE || '20m',
    maxFiles: process.env.LOG_MAX_FILES || '14d',
    enableRequestLogging: process.env.ENABLE_REQUEST_LOGGING === 'true'
  },

  // Development
  development: {
    debugMode: process.env.DEBUG_MODE === 'true',
    mockGpsData: process.env.MOCK_GPS_DATA === 'true'
  }
};

export default config;
