import express from 'express';
import Joi from 'joi';
import { apiLogger } from '../../utils/logger.js';

/**
 * Location routes factory
 * @param {LocationStorage} locationStorage 
 * @returns {express.Router}
 */
export default function createLocationRoutes(locationStorage) {
  const router = express.Router();

  // Validation schemas
  const locationSchema = Joi.object({
    deviceSerial: Joi.string().required(),
    latitude: Joi.number().min(-90).max(90).required(),
    longitude: Joi.number().min(-180).max(180).required(),
    speed: Joi.number().min(0).optional(),
    course: Joi.number().min(0).max(360).optional(),
    altitude: Joi.number().optional(),
    accuracy: Joi.string().valid('high', 'medium', 'low').optional(),
    timestamp: Joi.string().isoDate().optional()
  });

  const querySchema = Joi.object({
    deviceSerial: Joi.string().optional(),
    startDate: Joi.string().isoDate().optional(),
    endDate: Joi.string().isoDate().optional(),
    limit: Joi.number().integer().min(1).max(1000).default(100),
    offset: Joi.number().integer().min(0).default(0),
    sortOrder: Joi.string().valid('asc', 'desc').default('desc')
  });

  const exportSchema = Joi.object({
    format: Joi.string().valid('json', 'csv').default('json'),
    deviceSerial: Joi.string().optional(),
    startDate: Joi.string().isoDate().optional(),
    endDate: Joi.string().isoDate().optional()
  });

  /**
   * GET /locations - Get location history with pagination
   */
  router.get('/', async (req, res) => {
    try {
      // Validate query parameters
      const { error, value } = querySchema.validate(req.query);
      if (error) {
        return res.status(400).json({
          error: 'Validation Error',
          message: error.details[0].message,
          details: error.details
        });
      }

      const result = await locationStorage.getLocationHistory(value);

      res.json({
        success: true,
        data: result.locations,
        pagination: result.pagination,
        timestamp: req.requestTime
      });

    } catch (error) {
      apiLogger.error('Get locations error', { 
        error: error.message,
        query: req.query 
      });
      
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Failed to retrieve location history'
      });
    }
  });

  /**
   * GET /locations/latest - Get latest location
   */
  router.get('/latest', async (req, res) => {
    try {
      const { deviceSerial } = req.query;
      
      if (deviceSerial && typeof deviceSerial !== 'string') {
        return res.status(400).json({
          error: 'Validation Error',
          message: 'deviceSerial must be a string'
        });
      }

      const location = await locationStorage.getLatestLocation(deviceSerial);

      if (!location) {
        return res.status(404).json({
          error: 'Not Found',
          message: 'No location data found'
        });
      }

      res.json({
        success: true,
        data: location,
        timestamp: req.requestTime
      });

    } catch (error) {
      apiLogger.error('Get latest location error', { 
        error: error.message,
        deviceSerial: req.query.deviceSerial 
      });
      
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Failed to retrieve latest location'
      });
    }
  });

  /**
   * GET /locations/export - Export location data
   */
  router.get('/export', async (req, res) => {
    try {
      // Validate query parameters
      const { error, value } = exportSchema.validate(req.query);
      if (error) {
        return res.status(400).json({
          error: 'Validation Error',
          message: error.details[0].message,
          details: error.details
        });
      }

      const exportPath = await locationStorage.exportData(value);
      
      // Set appropriate headers for file download
      const filename = `gps-export-${new Date().toISOString().split('T')[0]}.${value.format}`;
      
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Type', 
        value.format === 'csv' ? 'text/csv' : 'application/json'
      );
      
      res.download(exportPath, filename, (error) => {
        if (error) {
          apiLogger.error('Export download error', { 
            error: error.message,
            exportPath 
          });
          
          if (!res.headersSent) {
            res.status(500).json({
              error: 'Export Error',
              message: 'Failed to download export file'
            });
          }
        }
      });

    } catch (error) {
      apiLogger.error('Export locations error', { 
        error: error.message,
        query: req.query 
      });
      
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Failed to export location data'
      });
    }
  });

  /**
   * POST /locations - Add new location (internal use)
   */
  router.post('/', async (req, res) => {
    try {
      // Validate request body
      const { error, value } = locationSchema.validate(req.body);
      if (error) {
        return res.status(400).json({
          error: 'Validation Error',
          message: error.details[0].message,
          details: error.details
        });
      }

      const success = await locationStorage.storeLocation(value);

      if (!success) {
        return res.status(500).json({
          error: 'Storage Error',
          message: 'Failed to store location data'
        });
      }

      res.status(201).json({
        success: true,
        message: 'Location stored successfully',
        timestamp: req.requestTime
      });

    } catch (error) {
      apiLogger.error('Store location error', { 
        error: error.message,
        body: req.body 
      });
      
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Failed to store location data'
      });
    }
  });

  /**
   * GET /locations/stats - Get location statistics
   */
  router.get('/stats', async (req, res) => {
    try {
      const { deviceSerial, days = 7 } = req.query;
      
      // Calculate date range
      const endDate = new Date();
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - parseInt(days));

      const result = await locationStorage.getLocationHistory({
        deviceSerial,
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        limit: 10000 // Large limit to get all data for stats
      });

      const locations = result.locations;
      
      // Calculate statistics
      const stats = {
        totalLocations: locations.length,
        dateRange: {
          start: startDate.toISOString(),
          end: endDate.toISOString(),
          days: parseInt(days)
        },
        averageSpeed: 0,
        maxSpeed: 0,
        distanceTraveled: 0,
        devices: {}
      };

      if (locations.length > 0) {
        // Speed statistics
        const speeds = locations.filter(loc => loc.speed !== null && loc.speed !== undefined);
        if (speeds.length > 0) {
          stats.averageSpeed = speeds.reduce((sum, loc) => sum + loc.speed, 0) / speeds.length;
          stats.maxSpeed = Math.max(...speeds.map(loc => loc.speed));
        }

        // Distance calculation (basic haversine formula)
        let totalDistance = 0;
        for (let i = 1; i < locations.length; i++) {
          const prev = locations[i - 1];
          const curr = locations[i];
          
          if (prev.latitude && prev.longitude && curr.latitude && curr.longitude) {
            const distance = calculateDistance(
              prev.latitude, prev.longitude,
              curr.latitude, curr.longitude
            );
            totalDistance += distance;
          }
        }
        stats.distanceTraveled = Math.round(totalDistance * 100) / 100; // Round to 2 decimal places

        // Device statistics
        const deviceGroups = locations.reduce((acc, loc) => {
          const serial = loc.deviceSerial || 'unknown';
          if (!acc[serial]) {
            acc[serial] = { count: 0, lastSeen: null };
          }
          acc[serial].count++;
          if (!acc[serial].lastSeen || new Date(loc.timestamp) > new Date(acc[serial].lastSeen)) {
            acc[serial].lastSeen = loc.timestamp;
          }
          return acc;
        }, {});
        
        stats.devices = deviceGroups;
      }

      res.json({
        success: true,
        data: stats,
        timestamp: req.requestTime
      });

    } catch (error) {
      apiLogger.error('Get location stats error', { 
        error: error.message,
        query: req.query 
      });
      
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Failed to calculate location statistics'
      });
    }
  });

  return router;
}

/**
 * Calculate distance between two coordinates using Haversine formula
 * @param {number} lat1 
 * @param {number} lon1 
 * @param {number} lat2 
 * @param {number} lon2 
 * @returns {number} Distance in kilometers
 */
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth's radius in kilometers
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
