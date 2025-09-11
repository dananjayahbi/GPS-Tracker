import winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import path from 'path';
import fs from 'fs';
import config from '../config/index.js';

// Ensure log directory exists
const logDir = config.logging.directory;
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

// Custom format for console output
const consoleFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.colorize(),
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    let msg = `${timestamp} [${level}]: ${message}`;
    if (Object.keys(meta).length > 0) {
      msg += ` ${JSON.stringify(meta)}`;
    }
    return msg;
  })
);

// Custom format for file output
const fileFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.json()
);

// Create the logger
const logger = winston.createLogger({
  level: config.logging.level,
  format: fileFormat,
  defaultMeta: { service: 'gps-tracker-server' },
  transports: [
    // Error log - only errors
    new DailyRotateFile({
      filename: path.join(logDir, 'error-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      level: 'error',
      maxSize: config.logging.maxSize,
      maxFiles: config.logging.maxFiles,
      auditFile: path.join(logDir, 'error-audit.json')
    }),

    // Combined log - all levels
    new DailyRotateFile({
      filename: path.join(logDir, 'combined-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxSize: config.logging.maxSize,
      maxFiles: config.logging.maxFiles,
      auditFile: path.join(logDir, 'combined-audit.json')
    }),

    // GPS data specific log
    new DailyRotateFile({
      filename: path.join(logDir, 'gps-data-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxSize: config.logging.maxSize,
      maxFiles: config.logging.maxFiles,
      auditFile: path.join(logDir, 'gps-data-audit.json'),
      level: 'info'
    })
  ],
  
  // Handle uncaught exceptions and rejections
  exceptionHandlers: [
    new DailyRotateFile({
      filename: path.join(logDir, 'exceptions-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxSize: config.logging.maxSize,
      maxFiles: config.logging.maxFiles
    })
  ],
  
  rejectionHandlers: [
    new DailyRotateFile({
      filename: path.join(logDir, 'rejections-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxSize: config.logging.maxSize,
      maxFiles: config.logging.maxFiles
    })
  ]
});

// Add console transport for development
if (config.server.nodeEnv !== 'production') {
  logger.add(new winston.transports.Console({
    format: consoleFormat
  }));
}

// Create specialized loggers for different components
export const gpsLogger = winston.createLogger({
  level: 'info',
  format: fileFormat,
  defaultMeta: { service: 'gps-parser' },
  transports: [
    new DailyRotateFile({
      filename: path.join(logDir, 'gps-parser-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxSize: config.logging.maxSize,
      maxFiles: config.logging.maxFiles,
      auditFile: path.join(logDir, 'gps-parser-audit.json')
    })
  ]
});

export const tcpLogger = winston.createLogger({
  level: 'info',
  format: fileFormat,
  defaultMeta: { service: 'tcp-server' },
  transports: [
    new DailyRotateFile({
      filename: path.join(logDir, 'tcp-server-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxSize: config.logging.maxSize,
      maxFiles: config.logging.maxFiles,
      auditFile: path.join(logDir, 'tcp-server-audit.json')
    })
  ]
});

export const apiLogger = winston.createLogger({
  level: 'info',
  format: fileFormat,
  defaultMeta: { service: 'api-server' },
  transports: [
    new DailyRotateFile({
      filename: path.join(logDir, 'api-server-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxSize: config.logging.maxSize,
      maxFiles: config.logging.maxFiles,
      auditFile: path.join(logDir, 'api-server-audit.json')
    })
  ]
});

// Add console output for development
if (config.server.nodeEnv !== 'production') {
  [gpsLogger, tcpLogger, apiLogger].forEach(specializedLogger => {
    specializedLogger.add(new winston.transports.Console({
      format: consoleFormat
    }));
  });
}

// Helper functions for structured logging
export const logGpsData = (data, meta = {}) => {
  gpsLogger.info('GPS data received', { data, ...meta });
};

export const logTcpConnection = (action, meta = {}) => {
  tcpLogger.info(`TCP ${action}`, meta);
};

export const logApiRequest = (method, url, meta = {}) => {
  apiLogger.info(`${method} ${url}`, meta);
};

export const logError = (error, context = {}) => {
  logger.error('Application error', {
    error: error.message,
    stack: error.stack,
    ...context
  });
};

export default logger;
