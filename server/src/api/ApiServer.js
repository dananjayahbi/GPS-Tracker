import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import morgan from 'morgan';
import config from '../config/index.js';
import { apiLogger } from '../utils/logger.js';
import locationRoutes from './routes/locations.js';
import systemRoutes from './routes/system.js';
import deviceRoutes from './routes/devices.js';

class ApiServer {
  constructor(locationStorage, diagnostics = null, webSocketServer = null) {
    this.app = express();
    this.locationStorage = locationStorage;
    this.diagnostics = diagnostics;
    this.webSocketServer = webSocketServer;
    this.server = null;
    this.setupMiddleware();
    this.setupRoutes();
    this.setupErrorHandling();
  }

  /**
   * Setup middleware
   */
  setupMiddleware() {
    // Diagnostic middleware (if available)
    if (this.diagnostics) {
      this.app.use(this.diagnostics.createExpressMiddleware());
    }

    // Security middleware
    this.app.use(helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'"],
          imgSrc: ["'self'", "data:", "https:"],
          connectSrc: ["'self'"],
          fontSrc: ["'self'"],
          objectSrc: ["'none'"],
          mediaSrc: ["'self'"],
          frameSrc: ["'none'"],
        },
      },
      crossOriginEmbedderPolicy: false
    }));

    // CORS configuration
    this.app.use(cors(config.cors));

    // Compression
    this.app.use(compression());

    // Rate limiting
    const limiter = rateLimit({
      windowMs: config.security.rateLimitWindowMinutes * 60 * 1000,
      max: config.security.rateLimitRequests,
      message: {
        error: 'Too many requests',
        message: 'Rate limit exceeded. Please try again later.'
      },
      standardHeaders: true,
      legacyHeaders: false,
    });
    this.app.use(limiter);

    // Request logging (with OPTIONS filtering to reduce noise)
    if (config.logging.enableRequestLogging) {
      this.app.use(morgan('combined', {
        stream: {
          write: (message) => apiLogger.info(message.trim())
        },
        skip: (req, res) => {
          // Skip logging OPTIONS requests to reduce noise
          return req.method === 'OPTIONS';
        }
      }));
    }

    // Body parsing
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // Request timestamp
    this.app.use((req, res, next) => {
      req.requestTime = new Date().toISOString();
      next();
    });
  }

  /**
   * Setup API routes
   */
  setupRoutes() {
    const apiPrefix = config.server.apiPrefix;

    // Pass storage to routes
    this.app.use(`${apiPrefix}/locations`, locationRoutes(this.locationStorage));
    this.app.use(`${apiPrefix}/system`, systemRoutes(this.locationStorage));
    this.app.use(`${apiPrefix}/devices`, deviceRoutes(this.locationStorage));

    // Health check endpoint
    this.app.get('/health', (req, res) => {
      if (this.diagnostics) {
        res.json(this.diagnostics.getHealthStatus());
      } else {
        res.json({
          status: 'healthy',
          timestamp: new Date().toISOString(),
          version: process.env.npm_package_version || '1.0.0',
          environment: config.server.nodeEnv
        });
      }
    });

    // Diagnostic endpoint
    if (this.diagnostics) {
      this.app.get('/diagnostics', (req, res) => {
        res.json(this.diagnostics.getDiagnostics());
      });
    }

    // API documentation endpoint
    this.app.get(`${apiPrefix}/docs`, (req, res) => {
      res.json({
        title: 'GPS Tracker API',
        version: '1.0.0',
        description: 'REST API for GPS tracking system',
        endpoints: {
          locations: {
            'GET /locations': 'Get location history with pagination',
            'GET /locations/latest': 'Get latest location',
            'GET /locations/export': 'Export location data',
            'POST /locations': 'Add new location (internal use)'
          },
          system: {
            'GET /system/stats': 'Get system statistics',
            'GET /system/health': 'Get detailed health information'
          },
          devices: {
            'GET /devices': 'Get list of tracked devices',
            'GET /devices/:serial': 'Get device information'
          }
        }
      });
    });

    // 404 handler for API routes
    this.app.use(`${apiPrefix}/*`, (req, res) => {
      res.status(404).json({
        error: 'Not Found',
        message: 'API endpoint not found',
        path: req.path,
        method: req.method
      });
    });
  }

  /**
   * Setup error handling
   */
  setupErrorHandling() {
    // Global error handler
    this.app.use((error, req, res, next) => {
      apiLogger.error('API error', {
        error: error.message,
        stack: error.stack,
        method: req.method,
        path: req.path,
        body: req.body,
        query: req.query
      });

      // Don't leak error details in production
      const isDevelopment = config.server.nodeEnv === 'development';
      
      res.status(error.status || 500).json({
        error: 'Internal Server Error',
        message: isDevelopment ? error.message : 'An error occurred',
        ...(isDevelopment && { stack: error.stack }),
        timestamp: new Date().toISOString()
      });
    });

    // Handle uncaught exceptions
    process.on('uncaughtException', (error) => {
      apiLogger.error('Uncaught exception', {
        error: error.message,
        stack: error.stack
      });
      
      // Graceful shutdown
      this.shutdown();
    });

    // Handle unhandled promise rejections
    process.on('unhandledRejection', (reason, promise) => {
      apiLogger.error('Unhandled rejection', {
        reason: reason?.message || reason,
        promise: promise.toString()
      });
    });
  }

  /**
   * Start the API server
   */
  start() {
    return new Promise((resolve, reject) => {
      try {
        this.server = this.app.listen(config.server.port, config.server.host, () => {
          apiLogger.info('API server started', {
            host: config.server.host,
            port: config.server.port,
            environment: config.server.nodeEnv,
            apiPrefix: config.server.apiPrefix
          });
          resolve(this.server); // Return the server instance for WebSocket attachment
        });

        this.server.on('error', (error) => {
          apiLogger.error('API server error', { error: error.message });
          reject(error);
        });

      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Stop the API server
   */
  stop() {
    return new Promise((resolve) => {
      if (this.server) {
        this.server.close(() => {
          apiLogger.info('API server stopped');
          resolve();
        });
      } else {
        resolve();
      }
    });
  }

  /**
   * Graceful shutdown
   */
  async shutdown() {
    apiLogger.info('Starting graceful shutdown...');
    
    try {
      await this.stop();
      process.exit(0);
    } catch (error) {
      apiLogger.error('Error during shutdown', { error: error.message });
      process.exit(1);
    }
  }

  /**
   * Get Express app instance
   */
  getApp() {
    return this.app;
  }
}

export default ApiServer;
