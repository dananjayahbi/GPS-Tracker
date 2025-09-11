import express from 'express';
import { apiLogger } from '../../utils/logger.js';

/**
 * System routes factory
 * @param {LocationStorage} locationStorage 
 * @returns {express.Router}
 */
export default function createSystemRoutes(locationStorage) {
  const router = express.Router();

  /**
   * GET /system/health - Detailed health check
   */
  router.get('/health', async (req, res) => {
    try {
      const health = {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        version: process.env.npm_package_version || '1.0.0',
        environment: process.env.NODE_ENV || 'development',
        uptime: process.uptime(),
        memory: {
          used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024 * 100) / 100,
          total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024 * 100) / 100,
          rss: Math.round(process.memoryUsage().rss / 1024 / 1024 * 100) / 100
        },
        storage: null,
        services: {
          api: 'healthy',
          storage: 'unknown',
          tcp: 'unknown'
        }
      };

      // Check storage health
      try {
        const storageStats = await locationStorage.getStats();
        health.storage = storageStats;
        health.services.storage = 'healthy';
      } catch (error) {
        health.services.storage = 'unhealthy';
        health.storage = { error: error.message };
      }

      // Determine overall health status
      const unhealthyServices = Object.values(health.services).filter(status => status === 'unhealthy');
      if (unhealthyServices.length > 0) {
        health.status = 'degraded';
      }

      const statusCode = health.status === 'healthy' ? 200 : 503;
      res.status(statusCode).json(health);

    } catch (error) {
      apiLogger.error('Health check error', { error: error.message });
      
      res.status(503).json({
        status: 'unhealthy',
        error: 'Health check failed',
        timestamp: new Date().toISOString()
      });
    }
  });

  /**
   * GET /system/stats - System statistics
   */
  router.get('/stats', async (req, res) => {
    try {
      const stats = {
        timestamp: new Date().toISOString(),
        system: {
          uptime: process.uptime(),
          platform: process.platform,
          nodeVersion: process.version,
          memory: {
            used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024 * 100) / 100,
            total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024 * 100) / 100,
            rss: Math.round(process.memoryUsage().rss / 1024 / 1024 * 100) / 100,
            external: Math.round(process.memoryUsage().external / 1024 / 1024 * 100) / 100
          },
          cpu: {
            usage: process.cpuUsage()
          }
        },
        storage: null,
        api: {
          version: process.env.npm_package_version || '1.0.0',
          environment: process.env.NODE_ENV || 'development',
          requestCount: 0 // This would need request counter middleware
        }
      };

      // Get storage statistics
      try {
        stats.storage = await locationStorage.getStats();
      } catch (error) {
        stats.storage = { error: error.message };
      }

      res.json({
        success: true,
        data: stats,
        timestamp: req.requestTime
      });

    } catch (error) {
      apiLogger.error('Get system stats error', { error: error.message });
      
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Failed to retrieve system statistics'
      });
    }
  });

  /**
   * GET /system/logs - Get recent log entries (development only)
   */
  router.get('/logs', async (req, res) => {
    try {
      // Only allow in development environment
      if (process.env.NODE_ENV === 'production') {
        return res.status(403).json({
          error: 'Forbidden',
          message: 'Log access not allowed in production'
        });
      }

      const { lines = 100, level = 'info' } = req.query;

      // This is a basic implementation - in a real system you'd want
      // to use a proper log aggregation system
      const logData = {
        message: 'Log retrieval not fully implemented',
        note: 'In production, use proper log aggregation tools',
        parameters: { lines, level }
      };

      res.json({
        success: true,
        data: logData,
        timestamp: req.requestTime
      });

    } catch (error) {
      apiLogger.error('Get logs error', { error: error.message });
      
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Failed to retrieve logs'
      });
    }
  });

  /**
   * POST /system/cleanup - Cleanup old data
   */
  router.post('/cleanup', async (req, res) => {
    try {
      const { daysToKeep = 30, dryRun = true } = req.body;

      if (typeof daysToKeep !== 'number' || daysToKeep < 1) {
        return res.status(400).json({
          error: 'Validation Error',
          message: 'daysToKeep must be a positive number'
        });
      }

      // Calculate cutoff date
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

      // This would implement actual cleanup logic
      const cleanupResult = {
        dryRun,
        cutoffDate: cutoffDate.toISOString(),
        filesAffected: 0,
        spaceSaved: 0,
        message: dryRun ? 'Dry run completed - no files were actually deleted' : 'Cleanup completed'
      };

      apiLogger.info('Cleanup operation', cleanupResult);

      res.json({
        success: true,
        data: cleanupResult,
        timestamp: req.requestTime
      });

    } catch (error) {
      apiLogger.error('Cleanup error', { error: error.message });
      
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Failed to perform cleanup'
      });
    }
  });

  /**
   * GET /system/config - Get system configuration (safe values only)
   */
  router.get('/config', (req, res) => {
    try {
      const safeConfig = {
        api: {
          version: process.env.npm_package_version || '1.0.0',
          environment: process.env.NODE_ENV || 'development',
          cors: {
            origin: process.env.CORS_ORIGIN || 'http://localhost:3000'
          }
        },
        storage: {
          maxFileSizeMB: process.env.MAX_FILE_SIZE_MB || 100,
          backupIntervalHours: process.env.BACKUP_INTERVAL_HOURS || 24
        },
        tcp: {
          port: process.env.TCP_PORT || 8080,
          maxConnections: process.env.MAX_CONNECTIONS || 100
        },
        features: {
          exportEnabled: true,
          realTimeUpdates: true,
          compression: true,
          backups: true
        }
      };

      res.json({
        success: true,
        data: safeConfig,
        timestamp: req.requestTime
      });

    } catch (error) {
      apiLogger.error('Get config error', { error: error.message });
      
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Failed to retrieve configuration'
      });
    }
  });

  return router;
}
