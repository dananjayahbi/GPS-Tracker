import winston from 'winston';
import path from 'path';
import fs from 'fs/promises';

/**
 * Advanced Diagnostic and Monitoring System
 * Provides comprehensive logging, performance monitoring, and diagnostic capabilities
 */
class DiagnosticSystem {
  constructor(options = {}) {
    this.config = {
      logLevel: options.logLevel || 'info',
      logDirectory: options.logDirectory || './logs',
      enablePerformanceMonitoring: options.enablePerformanceMonitoring !== false,
      enableMemoryMonitoring: options.enableMemoryMonitoring !== false,
      enableDebugMode: options.enableDebugMode || false,
      maxLogFiles: options.maxLogFiles || 10,
      maxLogSize: options.maxLogSize || '10M',
      ...options
    };
    
    this.metrics = {
      requests: {
        total: 0,
        successful: 0,
        failed: 0,
        averageResponseTime: 0,
        responseTimes: []
      },
      tcp: {
        connections: 0,
        totalConnections: 0,
        packetsReceived: 0,
        packetsProcessed: 0,
        packetErrors: 0
      },
      gps: {
        locationsReceived: 0,
        locationsStored: 0,
        locationErrors: 0,
        devicesActive: 0
      },
      system: {
        uptime: Date.now(),
        memoryUsage: [],
        cpuUsage: []
      }
    };
    
    this.performanceTracker = new Map();
    this.alertHandlers = new Map();
    this.isInitialized = false;
  }

  /**
   * Initialize the diagnostic system
   */
  async init() {
    if (this.isInitialized) return;

    try {
      // Ensure log directory exists
      await this.ensureLogDirectory();
      
      // Initialize Winston logger
      await this.initializeLogger();
      
      // Start monitoring systems
      if (this.config.enablePerformanceMonitoring) {
        this.startPerformanceMonitoring();
      }
      
      if (this.config.enableMemoryMonitoring) {
        this.startMemoryMonitoring();
      }
      
      this.isInitialized = true;
      this.logger.info('Diagnostic system initialized successfully');
      
    } catch (error) {
      console.error('Failed to initialize diagnostic system:', error);
      throw error;
    }
  }

  /**
   * Ensure log directory exists
   */
  async ensureLogDirectory() {
    try {
      await fs.access(this.config.logDirectory);
    } catch (error) {
      await fs.mkdir(this.config.logDirectory, { recursive: true });
    }
  }

  /**
   * Initialize Winston logger with multiple transports
   */
  async initializeLogger() {
    const logFormat = winston.format.combine(
      winston.format.timestamp(),
      winston.format.errors({ stack: true }),
      winston.format.json()
    );

    const consoleFormat = winston.format.combine(
      winston.format.colorize(),
      winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
      winston.format.printf(({ timestamp, level, message, ...meta }) => {
        const metaStr = Object.keys(meta).length ? JSON.stringify(meta, null, 2) : '';
        return `${timestamp} [${level}]: ${message} ${metaStr}`;
      })
    );

    this.logger = winston.createLogger({
      level: this.config.logLevel,
      format: logFormat,
      transports: [
        // Console transport with colored output
        new winston.transports.Console({
          format: consoleFormat,
          level: this.config.enableDebugMode ? 'debug' : 'info'
        }),
        
        // File transport for all logs
        new winston.transports.File({
          filename: path.join(this.config.logDirectory, 'application.log'),
          maxsize: this.config.maxLogSize,
          maxFiles: this.config.maxLogFiles,
          tailable: true
        }),
        
        // Separate file for errors
        new winston.transports.File({
          filename: path.join(this.config.logDirectory, 'error.log'),
          level: 'error',
          maxsize: this.config.maxLogSize,
          maxFiles: this.config.maxLogFiles,
          tailable: true
        }),
        
        // Separate file for TCP/GPS specific logs
        new winston.transports.File({
          filename: path.join(this.config.logDirectory, 'gps.log'),
          level: 'debug',
          maxsize: this.config.maxLogSize,
          maxFiles: this.config.maxLogFiles,
          tailable: true,
          format: winston.format.combine(
            logFormat,
            winston.format((info) => {
              return ['tcp', 'gps', 'location', 'device'].some(tag => 
                info.message.toLowerCase().includes(tag) || 
                (info.tags && info.tags.includes(tag))
              ) ? info : false;
            })()
          )
        })
      ]
    });
  }

  /**
   * Start performance monitoring
   */
  startPerformanceMonitoring() {
    setInterval(() => {
      this.collectPerformanceMetrics();
    }, 120000); // Collect every 2 minutes (reduced frequency)
  }

  /**
   * Start memory monitoring
   */
  startMemoryMonitoring() {
    setInterval(() => {
      this.collectMemoryMetrics();
    }, 60000); // Collect every minute
  }

  /**
   * Collect performance metrics
   */
  collectPerformanceMetrics() {
    const memUsage = process.memoryUsage();
    const cpuUsage = process.cpuUsage();
    
    this.metrics.system.memoryUsage.push({
      timestamp: Date.now(),
      rss: memUsage.rss,
      heapUsed: memUsage.heapUsed,
      heapTotal: memUsage.heapTotal,
      external: memUsage.external
    });
    
    // Keep only last 100 measurements
    if (this.metrics.system.memoryUsage.length > 100) {
      this.metrics.system.memoryUsage.shift();
    }
    
    // Check for memory alerts (reduced threshold and frequency to prevent spam)
    const memoryUsagePercent = (memUsage.heapUsed / memUsage.heapTotal) * 100;
    if (memoryUsagePercent > 95) { // Only alert at 95% usage instead of 80%
      // Only trigger alert once every 5 minutes to prevent spam
      const lastAlert = this.lastMemoryAlert || 0;
      const now = Date.now();
      if (now - lastAlert > 300000) { // 5 minutes
        this.triggerAlert('HIGH_MEMORY_USAGE', {
          usage: memoryUsagePercent,
          heapUsed: memUsage.heapUsed,
          heapTotal: memUsage.heapTotal
        });
        this.lastMemoryAlert = now;
      }
    }
  }

  /**
   * Collect memory metrics
   */
  collectMemoryMetrics() {
    const memUsage = process.memoryUsage();
    
    this.logger.debug('Memory usage', {
      rss: `${Math.round(memUsage.rss / 1024 / 1024)}MB`,
      heapUsed: `${Math.round(memUsage.heapUsed / 1024 / 1024)}MB`,
      heapTotal: `${Math.round(memUsage.heapTotal / 1024 / 1024)}MB`,
      external: `${Math.round(memUsage.external / 1024 / 1024)}MB`,
      tags: ['system', 'memory']
    });
  }

  /**
   * Start performance tracking for an operation
   */
  startPerformanceTracking(operationId, metadata = {}) {
    this.performanceTracker.set(operationId, {
      startTime: process.hrtime.bigint(),
      startMemory: process.memoryUsage().heapUsed,
      metadata
    });
  }

  /**
   * End performance tracking for an operation
   */
  endPerformanceTracking(operationId, additionalMetadata = {}) {
    const tracking = this.performanceTracker.get(operationId);
    if (!tracking) {
      this.logger.warn(`Performance tracking not found for operation: ${operationId}`);
      return null;
    }

    const endTime = process.hrtime.bigint();
    const endMemory = process.memoryUsage().heapUsed;
    const duration = Number(endTime - tracking.startTime) / 1000000; // Convert to milliseconds
    const memoryDelta = endMemory - tracking.startMemory;

    const result = {
      operationId,
      duration,
      memoryDelta,
      ...tracking.metadata,
      ...additionalMetadata
    };

    this.performanceTracker.delete(operationId);

    this.logger.debug('Performance tracking completed', {
      ...result,
      tags: ['performance']
    });

    // Update metrics
    if (operationId.startsWith('api_')) {
      this.updateAPIMetrics(duration, true);
    }

    return result;
  }

  /**
   * Update API metrics
   */
  updateAPIMetrics(responseTime, successful = true) {
    this.metrics.requests.total++;
    
    if (successful) {
      this.metrics.requests.successful++;
    } else {
      this.metrics.requests.failed++;
    }

    this.metrics.requests.responseTimes.push(responseTime);
    
    // Keep only last 1000 response times
    if (this.metrics.requests.responseTimes.length > 1000) {
      this.metrics.requests.responseTimes.shift();
    }

    // Calculate average response time
    this.metrics.requests.averageResponseTime = 
      this.metrics.requests.responseTimes.reduce((a, b) => a + b, 0) / 
      this.metrics.requests.responseTimes.length;
  }

  /**
   * Update TCP metrics
   */
  updateTCPMetrics(event, data = {}) {
    switch (event) {
      case 'connection':
        this.metrics.tcp.connections++;
        this.metrics.tcp.totalConnections++;
        break;
      case 'disconnection':
        this.metrics.tcp.connections--;
        break;
      case 'packet_received':
        this.metrics.tcp.packetsReceived++;
        break;
      case 'packet_processed':
        this.metrics.tcp.packetsProcessed++;
        break;
      case 'packet_error':
        this.metrics.tcp.packetErrors++;
        break;
    }

    this.logger.debug(`TCP event: ${event}`, {
      event,
      data,
      currentConnections: this.metrics.tcp.connections,
      tags: ['tcp', 'metrics']
    });
  }

  /**
   * Update GPS metrics
   */
  updateGPSMetrics(event, data = {}) {
    switch (event) {
      case 'location_received':
        this.metrics.gps.locationsReceived++;
        break;
      case 'location_stored':
        this.metrics.gps.locationsStored++;
        break;
      case 'location_error':
        this.metrics.gps.locationErrors++;
        break;
      case 'device_active':
        this.metrics.gps.devicesActive = data.count || this.metrics.gps.devicesActive;
        break;
    }

    this.logger.debug(`GPS event: ${event}`, {
      event,
      data,
      tags: ['gps', 'metrics']
    });
  }

  /**
   * Get comprehensive system diagnostics
   */
  getDiagnostics() {
    const uptime = Date.now() - this.metrics.system.uptime;
    const memUsage = process.memoryUsage();
    
    return {
      system: {
        uptime: uptime,
        uptimeFormatted: this.formatUptime(uptime),
        nodeVersion: process.version,
        platform: process.platform,
        memory: {
          rss: memUsage.rss,
          heapUsed: memUsage.heapUsed,
          heapTotal: memUsage.heapTotal,
          external: memUsage.external
        }
      },
      metrics: {
        ...this.metrics,
        system: {
          ...this.metrics.system,
          uptime: uptime
        }
      },
      performance: {
        activeTrackingOperations: this.performanceTracker.size,
        averageResponseTime: this.metrics.requests.averageResponseTime
      },
      logs: {
        level: this.config.logLevel,
        directory: this.config.logDirectory
      }
    };
  }

  /**
   * Format uptime duration
   */
  formatUptime(milliseconds) {
    const seconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) return `${days}d ${hours % 24}h ${minutes % 60}m`;
    if (hours > 0) return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
    if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
    return `${seconds}s`;
  }

  /**
   * Register alert handler
   */
  registerAlertHandler(alertType, handler) {
    this.alertHandlers.set(alertType, handler);
  }

  /**
   * Trigger alert
   */
  triggerAlert(alertType, data) {
    this.logger.warn(`Alert triggered: ${alertType}`, { alertType, data, tags: ['alert'] });
    
    const handler = this.alertHandlers.get(alertType);
    if (handler) {
      try {
        handler(alertType, data);
      } catch (error) {
        this.logger.error('Alert handler failed', { alertType, error: error.message });
      }
    }
  }

  /**
   * Health check endpoint data
   */
  getHealthStatus() {
    const memUsage = process.memoryUsage();
    const uptime = Date.now() - this.metrics.system.uptime;
    
    // Determine health status
    let status = 'healthy';
    const issues = [];
    
    // Check memory usage
    const memoryUsagePercent = (memUsage.heapUsed / memUsage.heapTotal) * 100;
    if (memoryUsagePercent > 90) {
      status = 'critical';
      issues.push('High memory usage');
    } else if (memoryUsagePercent > 80) {
      status = 'warning';
      issues.push('Elevated memory usage');
    }
    
    // Check error rates
    const errorRate = this.metrics.requests.total > 0 
      ? (this.metrics.requests.failed / this.metrics.requests.total) * 100 
      : 0;
    
    if (errorRate > 50) {
      status = 'critical';
      issues.push('High error rate');
    } else if (errorRate > 20) {
      status = 'warning';
      issues.push('Elevated error rate');
    }
    
    return {
      status,
      timestamp: new Date().toISOString(),
      uptime: this.formatUptime(uptime),
      memory: {
        used: Math.round(memUsage.heapUsed / 1024 / 1024),
        total: Math.round(memUsage.heapTotal / 1024 / 1024),
        usage: Math.round(memoryUsagePercent)
      },
      requests: {
        total: this.metrics.requests.total,
        successful: this.metrics.requests.successful,
        failed: this.metrics.requests.failed,
        errorRate: Math.round(errorRate * 100) / 100
      },
      tcp: {
        connections: this.metrics.tcp.connections,
        packetsProcessed: this.metrics.tcp.packetsProcessed,
        errors: this.metrics.tcp.packetErrors
      },
      issues: issues.length > 0 ? issues : null
    };
  }

  /**
   * Create Express middleware for request logging and performance tracking
   */
  createExpressMiddleware() {
    return (req, res, next) => {
      const operationId = `api_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      // Skip verbose logging for OPTIONS requests (CORS preflight)
      const isOptionsRequest = req.method === 'OPTIONS';
      
      // Start performance tracking
      this.startPerformanceTracking(operationId, {
        method: req.method,
        url: req.url,
        userAgent: req.get('User-Agent'),
        ip: req.ip
      });

      // Log request (reduced logging for OPTIONS)
      if (!isOptionsRequest) {
        this.logger.info('HTTP Request', {
          method: req.method,
          url: req.url,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          operationId,
          tags: ['http', 'request']
        });
      }

      // Override res.end to capture response details
      const originalEnd = res.end;
      res.end = (...args) => {
        // End performance tracking
        const perfResult = this.endPerformanceTracking(operationId, {
          statusCode: res.statusCode,
          contentLength: res.get('Content-Length')
        });

        // Log response (reduced logging for OPTIONS)
        if (!isOptionsRequest) {
          this.logger.info('HTTP Response', {
            method: req.method,
            url: req.url,
            statusCode: res.statusCode,
            duration: perfResult ? perfResult.duration : 'unknown',
            operationId,
            tags: ['http', 'response']
          });
        }

        // Update metrics
        this.updateAPIMetrics(
          perfResult ? perfResult.duration : 0,
          res.statusCode < 400
        );

        // Call original end method
        originalEnd.apply(res, args);
      };

      next();
    };
  }

  /**
   * Graceful shutdown
   */
  async shutdown() {
    this.logger.info('Shutting down diagnostic system...');
    
    if (this.logger) {
      // Wait for any pending log writes
      await new Promise(resolve => {
        if (this.logger.transports) {
          this.logger.end(() => resolve());
        } else {
          resolve();
        }
      });
    }
    
    this.isInitialized = false;
  }
}

export default DiagnosticSystem;
