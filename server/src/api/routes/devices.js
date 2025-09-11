import express from 'express';
import { apiLogger } from '../../utils/logger.js';

/**
 * Device routes factory
 * @param {LocationStorage} locationStorage 
 * @returns {express.Router}
 */
export default function createDeviceRoutes(locationStorage) {
  const router = express.Router();

  /**
   * GET /devices - Get list of tracked devices
   */
  router.get('/', async (req, res) => {
    try {
      const { days = 7 } = req.query;
      
      // Calculate date range
      const endDate = new Date();
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - parseInt(days));

      // Get all locations in the time range
      const result = await locationStorage.getLocationHistory({
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        limit: 10000 // Large limit to get all data
      });

      // Group locations by device serial
      const deviceMap = new Map();

      result.locations.forEach(location => {
        const serial = location.deviceSerial || 'unknown';
        
        if (!deviceMap.has(serial)) {
          deviceMap.set(serial, {
            deviceSerial: serial,
            firstSeen: location.timestamp,
            lastSeen: location.timestamp,
            totalLocations: 0,
            lastLocation: null,
            status: 'unknown'
          });
        }

        const device = deviceMap.get(serial);
        device.totalLocations++;
        
        // Update first/last seen
        if (new Date(location.timestamp) < new Date(device.firstSeen)) {
          device.firstSeen = location.timestamp;
        }
        if (new Date(location.timestamp) > new Date(device.lastSeen)) {
          device.lastSeen = location.timestamp;
          device.lastLocation = {
            latitude: location.latitude,
            longitude: location.longitude,
            timestamp: location.timestamp,
            speed: location.speed,
            course: location.course
          };
        }
      });

      // Convert map to array and determine status
      const devices = Array.from(deviceMap.values()).map(device => {
        const lastSeenTime = new Date(device.lastSeen);
        const hoursSinceLastSeen = (Date.now() - lastSeenTime.getTime()) / (1000 * 60 * 60);
        
        // Determine device status based on last seen time
        if (hoursSinceLastSeen < 1) {
          device.status = 'active';
        } else if (hoursSinceLastSeen < 24) {
          device.status = 'idle';
        } else {
          device.status = 'offline';
        }

        return device;
      });

      // Sort by last seen (most recent first)
      devices.sort((a, b) => new Date(b.lastSeen) - new Date(a.lastSeen));

      res.json({
        success: true,
        data: {
          devices,
          summary: {
            totalDevices: devices.length,
            activeDevices: devices.filter(d => d.status === 'active').length,
            idleDevices: devices.filter(d => d.status === 'idle').length,
            offlineDevices: devices.filter(d => d.status === 'offline').length,
            dateRange: {
              start: startDate.toISOString(),
              end: endDate.toISOString(),
              days: parseInt(days)
            }
          }
        },
        timestamp: req.requestTime
      });

    } catch (error) {
      apiLogger.error('Get devices error', { 
        error: error.message,
        query: req.query 
      });
      
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Failed to retrieve device list'
      });
    }
  });

  /**
   * GET /devices/:serial - Get specific device information
   */
  router.get('/:serial', async (req, res) => {
    try {
      const { serial } = req.params;
      const { days = 30 } = req.query;

      if (!serial) {
        return res.status(400).json({
          error: 'Validation Error',
          message: 'Device serial is required'
        });
      }

      // Calculate date range
      const endDate = new Date();
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - parseInt(days));

      // Get locations for this device
      const result = await locationStorage.getLocationHistory({
        deviceSerial: serial,
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        limit: 10000,
        sortOrder: 'desc'
      });

      if (result.locations.length === 0) {
        return res.status(404).json({
          error: 'Not Found',
          message: `No data found for device ${serial}`
        });
      }

      const locations = result.locations;
      const latest = locations[0];
      const oldest = locations[locations.length - 1];

      // Calculate statistics
      const stats = {
        totalLocations: locations.length,
        dateRange: {
          start: oldest.timestamp,
          end: latest.timestamp,
          requestedDays: parseInt(days)
        },
        movement: {
          averageSpeed: 0,
          maxSpeed: 0,
          totalDistance: 0
        },
        coverage: {
          bounds: null,
          uniquePositions: 0
        }
      };

      // Speed statistics
      const speedData = locations.filter(loc => 
        loc.speed !== null && loc.speed !== undefined && loc.speed >= 0
      );
      
      if (speedData.length > 0) {
        stats.movement.averageSpeed = 
          Math.round(speedData.reduce((sum, loc) => sum + loc.speed, 0) / speedData.length * 100) / 100;
        stats.movement.maxSpeed = Math.max(...speedData.map(loc => loc.speed));
      }

      // Distance calculation
      let totalDistance = 0;
      for (let i = 1; i < locations.length; i++) {
        const prev = locations[i];
        const curr = locations[i - 1];
        
        if (prev.latitude && prev.longitude && curr.latitude && curr.longitude) {
          const distance = calculateDistance(
            prev.latitude, prev.longitude,
            curr.latitude, curr.longitude
          );
          totalDistance += distance;
        }
      }
      stats.movement.totalDistance = Math.round(totalDistance * 100) / 100;

      // Coverage bounds
      const validLocations = locations.filter(loc => 
        loc.latitude !== null && loc.longitude !== null &&
        loc.latitude >= -90 && loc.latitude <= 90 &&
        loc.longitude >= -180 && loc.longitude <= 180
      );

      if (validLocations.length > 0) {
        const latitudes = validLocations.map(loc => loc.latitude);
        const longitudes = validLocations.map(loc => loc.longitude);
        
        stats.coverage.bounds = {
          north: Math.max(...latitudes),
          south: Math.min(...latitudes),
          east: Math.max(...longitudes),
          west: Math.min(...longitudes)
        };

        // Count unique positions (rounded to ~10m precision)
        const uniquePositions = new Set(
          validLocations.map(loc => 
            `${Math.round(loc.latitude * 1000)},${Math.round(loc.longitude * 1000)}`
          )
        );
        stats.coverage.uniquePositions = uniquePositions.size;
      }

      // Device status
      const lastSeenTime = new Date(latest.timestamp);
      const hoursSinceLastSeen = (Date.now() - lastSeenTime.getTime()) / (1000 * 60 * 60);
      
      let status = 'unknown';
      if (hoursSinceLastSeen < 1) {
        status = 'active';
      } else if (hoursSinceLastSeen < 24) {
        status = 'idle';
      } else {
        status = 'offline';
      }

      const deviceInfo = {
        deviceSerial: serial,
        status,
        lastSeen: latest.timestamp,
        firstSeen: oldest.timestamp,
        hoursSinceLastSeen: Math.round(hoursSinceLastSeen * 100) / 100,
        currentLocation: {
          latitude: latest.latitude,
          longitude: latest.longitude,
          timestamp: latest.timestamp,
          speed: latest.speed,
          course: latest.course,
          altitude: latest.altitude,
          accuracy: latest.accuracy
        },
        statistics: stats
      };

      res.json({
        success: true,
        data: deviceInfo,
        timestamp: req.requestTime
      });

    } catch (error) {
      apiLogger.error('Get device info error', { 
        error: error.message,
        serial: req.params.serial,
        query: req.query 
      });
      
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Failed to retrieve device information'
      });
    }
  });

  /**
   * GET /devices/:serial/route - Get device route/track
   */
  router.get('/:serial/route', async (req, res) => {
    try {
      const { serial } = req.params;
      const { 
        startDate,
        endDate,
        simplify = 'true',
        maxPoints = 1000 
      } = req.query;

      if (!serial) {
        return res.status(400).json({
          error: 'Validation Error',
          message: 'Device serial is required'
        });
      }

      // Default to last 24 hours if no date range specified
      const end = endDate ? new Date(endDate) : new Date();
      const start = startDate ? new Date(startDate) : new Date(end.getTime() - 24 * 60 * 60 * 1000);

      // Get locations for this device
      const result = await locationStorage.getLocationHistory({
        deviceSerial: serial,
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        limit: parseInt(maxPoints) * 2, // Get more than needed for filtering
        sortOrder: 'asc'
      });

      let routePoints = result.locations
        .filter(loc => 
          loc.latitude !== null && loc.longitude !== null &&
          loc.latitude >= -90 && loc.latitude <= 90 &&
          loc.longitude >= -180 && loc.longitude <= 180
        )
        .map(loc => ({
          latitude: loc.latitude,
          longitude: loc.longitude,
          timestamp: loc.timestamp,
          speed: loc.speed,
          course: loc.course,
          altitude: loc.altitude
        }));

      // Simplify route if requested
      if (simplify === 'true' && routePoints.length > parseInt(maxPoints)) {
        routePoints = simplifyRoute(routePoints, parseInt(maxPoints));
      }

      // Calculate route statistics
      let totalDistance = 0;
      let maxSpeed = 0;
      let averageSpeed = 0;
      
      if (routePoints.length > 1) {
        for (let i = 1; i < routePoints.length; i++) {
          const prev = routePoints[i - 1];
          const curr = routePoints[i];
          
          const distance = calculateDistance(
            prev.latitude, prev.longitude,
            curr.latitude, curr.longitude
          );
          totalDistance += distance;
          
          if (curr.speed && curr.speed > maxSpeed) {
            maxSpeed = curr.speed;
          }
        }

        const speedData = routePoints.filter(p => p.speed !== null && p.speed !== undefined);
        if (speedData.length > 0) {
          averageSpeed = speedData.reduce((sum, p) => sum + p.speed, 0) / speedData.length;
        }
      }

      const routeData = {
        deviceSerial: serial,
        dateRange: {
          start: start.toISOString(),
          end: end.toISOString()
        },
        points: routePoints,
        statistics: {
          totalPoints: routePoints.length,
          originalPoints: result.locations.length,
          totalDistance: Math.round(totalDistance * 100) / 100,
          maxSpeed: Math.round(maxSpeed * 100) / 100,
          averageSpeed: Math.round(averageSpeed * 100) / 100,
          duration: routePoints.length > 0 ? 
            new Date(routePoints[routePoints.length - 1].timestamp) - new Date(routePoints[0].timestamp) : 0
        }
      };

      res.json({
        success: true,
        data: routeData,
        timestamp: req.requestTime
      });

    } catch (error) {
      apiLogger.error('Get device route error', { 
        error: error.message,
        serial: req.params.serial,
        query: req.query 
      });
      
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Failed to retrieve device route'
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

/**
 * Simplify route by removing intermediate points
 * @param {Array} points 
 * @param {number} maxPoints 
 * @returns {Array}
 */
function simplifyRoute(points, maxPoints) {
  if (points.length <= maxPoints) {
    return points;
  }

  // Simple algorithm: take every nth point plus start and end
  const simplified = [points[0]]; // Always include start
  const step = Math.floor(points.length / (maxPoints - 2));
  
  for (let i = step; i < points.length - 1; i += step) {
    simplified.push(points[i]);
  }
  
  simplified.push(points[points.length - 1]); // Always include end
  
  return simplified;
}
