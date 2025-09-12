import { faker } from '@faker-js/faker';

/**
 * GPS Mock Data Generator
 * Generates realistic GPS tracking data for testing and development
 */
class MockGPSDataGenerator {
  constructor() {
    // Default coordinates for testing (London center)
    this.baseLocation = {
      latitude: 51.5074,
      longitude: -0.1278
    };
    
    this.deviceIds = ['GF07_001', 'GF07_002', 'GF07_TEST', 'SIMULATOR_01'];
    this.currentSequence = 1;
  }

  /**
   * Generate a single realistic GPS location record
   * @param {Object} options - Configuration options
   * @returns {Object} GPS location record
   */
  generateLocationRecord(options = {}) {
    const {
      deviceId = faker.helpers.arrayElement(this.deviceIds),
      baseLatitude = this.baseLocation.latitude,
      baseLongitude = this.baseLocation.longitude,
      radius = 0.01, // ~1km radius
      timestamp = new Date(),
      speed = null,
      heading = null,
      accuracy = null
    } = options;

    // Generate coordinates within radius of base location
    const latOffset = (Math.random() - 0.5) * 2 * radius;
    const lngOffset = (Math.random() - 0.5) * 2 * radius;

    return {
      id: `loc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      deviceId,
      timestamp: timestamp.toISOString(),
      latitude: baseLatitude + latOffset,
      longitude: baseLongitude + lngOffset,
      altitude: Math.round(Math.random() * 200 + 50), // 50-250m
      speed: speed !== null ? speed : Math.round(Math.random() * 50), // 0-50 km/h
      heading: heading !== null ? heading : Math.round(Math.random() * 360), // 0-360 degrees
      accuracy: accuracy !== null ? accuracy : Math.round(Math.random() * 10 + 5), // 5-15m
      satellites: Math.round(Math.random() * 8 + 4), // 4-12 satellites
      signalStrength: Math.round(Math.random() * 100),
      batteryLevel: Math.round(Math.random() * 100),
      raw: {
        protocol: 'GT06',
        sequence: this.currentSequence++,
        originalPacket: this.generateMockPacket(deviceId)
      }
    };
  }

  /**
   * Generate a series of GPS locations simulating movement
   * @param {Object} options - Configuration options
   * @returns {Array} Array of GPS location records
   */
  generateRoute(options = {}) {
    const {
      deviceId = 'SIMULATOR_01',
      startLocation = this.baseLocation,
      points = 20,
      intervalMinutes = 1,
      maxSpeedKmh = 30,
      routeType = 'random' // 'random', 'circular', 'linear'
    } = options;

    const locations = [];
    let currentLat = startLocation.latitude;
    let currentLng = startLocation.longitude;
    let currentTime = new Date();
    let currentHeading = Math.random() * 360;

    for (let i = 0; i < points; i++) {
      // Calculate movement based on route type
      let latDelta, lngDelta;
      
      switch (routeType) {
        case 'circular':
          const angle = (i / points) * 2 * Math.PI;
          const radius = 0.005; // ~500m radius
          latDelta = Math.cos(angle) * radius - currentLat + startLocation.latitude;
          lngDelta = Math.sin(angle) * radius - currentLng + startLocation.longitude;
          break;
          
        case 'linear':
          latDelta = (Math.random() - 0.5) * 0.001; // Small random variation
          lngDelta = 0.002; // Move consistently east
          break;
          
        default: // random
          latDelta = (Math.random() - 0.5) * 0.002;
          lngDelta = (Math.random() - 0.5) * 0.002;
      }

      currentLat += latDelta;
      currentLng += lngDelta;
      
      // Update heading based on movement
      if (latDelta !== 0 || lngDelta !== 0) {
        currentHeading = Math.atan2(lngDelta, latDelta) * 180 / Math.PI;
        if (currentHeading < 0) currentHeading += 360;
      }

      // Calculate realistic speed based on distance moved
      const distance = Math.sqrt(latDelta * latDelta + lngDelta * lngDelta) * 111320; // Convert to meters
      const timeHours = intervalMinutes / 60;
      const speed = Math.min((distance / 1000) / timeHours, maxSpeedKmh);

      locations.push(this.generateLocationRecord({
        deviceId,
        baseLatitude: currentLat,
        baseLongitude: currentLng,
        radius: 0,
        timestamp: new Date(currentTime),
        speed: Math.round(speed),
        heading: Math.round(currentHeading),
        accuracy: Math.round(Math.random() * 5 + 3) // 3-8m for moving device
      }));

      currentTime.setMinutes(currentTime.getMinutes() + intervalMinutes);
    }

    return locations;
  }

  /**
   * Generate historical GPS data for testing
   * @param {Object} options - Configuration options
   * @returns {Array} Array of historical GPS records
   */
  generateHistoricalData(options = {}) {
    const {
      deviceId = 'SIMULATOR_01',
      days = 7,
      recordsPerDay = 100,
      startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000)
    } = options;

    const records = [];
    const baseTime = new Date(startDate);

    for (let day = 0; day < days; day++) {
      for (let record = 0; record < recordsPerDay; record++) {
        const timestamp = new Date(baseTime);
        timestamp.setDate(timestamp.getDate() + day);
        timestamp.setMinutes(timestamp.getMinutes() + (record * 1440 / recordsPerDay));

        records.push(this.generateLocationRecord({
          deviceId,
          timestamp,
          baseLatitude: this.baseLocation.latitude + (Math.random() - 0.5) * 0.02,
          baseLongitude: this.baseLocation.longitude + (Math.random() - 0.5) * 0.02,
          radius: 0.005
        }));
      }
    }

    return records.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  }

  /**
   * Generate mock TCP packet data
   * @param {string} deviceId - Device identifier
   * @returns {string} Hex-encoded mock packet
   */
  generateMockPacket(deviceId) {
    // Simplified mock packet - in reality this would be proper binary protocol
    const imei = deviceId.replace(/[^0-9]/g, '').padEnd(15, '0');
    const lat = Math.round(this.baseLocation.latitude * 1000000).toString(16).padStart(8, '0');
    const lng = Math.round(this.baseLocation.longitude * 1000000).toString(16).padStart(8, '0');
    
    return `78781f120a0b0e1035${lat}${lng}0000${imei}0d0a`;
  }

  /**
   * Generate device information for testing
   * @param {string} deviceId - Device identifier
   * @returns {Object} Device information
   */
  generateDeviceInfo(deviceId) {
    const isActive = Math.random() > 0.2; // 80% chance of being active
    
    return {
      deviceId,
      deviceName: `GPS Tracker ${deviceId.split('_')[1] || '001'}`,
      isActive,
      lastSeen: isActive ? new Date() : faker.date.recent({ days: 7 }),
      totalLocations: Math.round(Math.random() * 10000 + 100),
      batteryLevel: Math.round(Math.random() * 100),
      signalStrength: Math.round(Math.random() * 100),
      firmware: `v${Math.floor(Math.random() * 3) + 1}.${Math.floor(Math.random() * 10)}.${Math.floor(Math.random() * 10)}`,
      imei: deviceId.replace(/[^0-9]/g, '').padEnd(15, '0'),
      carrier: faker.helpers.arrayElement(['Vodafone', 'EE', 'O2', 'Three', 'T-Mobile']),
      lastLocation: this.generateLocationRecord({ deviceId })
    };
  }

  /**
   * Generate complete test dataset
   * @param {Object} options - Configuration options
   * @returns {Object} Complete test dataset
   */
  generateTestDataset(options = {}) {
    const {
      deviceCount = 3,
      historicalDays = 7,
      recentLocations = 50
    } = options;

    const devices = [];
    const allLocations = [];

    // Generate devices and their data
    for (let i = 0; i < deviceCount; i++) {
      const deviceId = `TEST_DEVICE_${String(i + 1).padStart(3, '0')}`;
      const device = this.generateDeviceInfo(deviceId);
      devices.push(device);

      // Generate historical data
      const historical = this.generateHistoricalData({
        deviceId,
        days: historicalDays,
        recordsPerDay: 50
      });

      // Generate recent locations
      const recent = this.generateRoute({
        deviceId,
        points: recentLocations,
        intervalMinutes: 2,
        routeType: 'random'
      });

      allLocations.push(...historical, ...recent);
    }

    return {
      devices,
      locations: allLocations.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)),
      summary: {
        totalDevices: devices.length,
        activeDevices: devices.filter(d => d.isActive).length,
        totalLocations: allLocations.length,
        dateRange: {
          earliest: allLocations[allLocations.length - 1]?.timestamp,
          latest: allLocations[0]?.timestamp
        }
      }
    };
  }

  /**
   * Generate real-time simulation data
   * @param {string} deviceId - Device identifier
   * @returns {Object} Real-time location update
   */
  generateRealTimeUpdate(deviceId = 'REALTIME_SIM') {
    const now = new Date();
    
    // Simulate slight movement from last known position
    const lastLat = this.baseLocation.latitude + (Math.random() - 0.5) * 0.001;
    const lastLng = this.baseLocation.longitude + (Math.random() - 0.5) * 0.001;

    return this.generateLocationRecord({
      deviceId,
      baseLatitude: lastLat,
      baseLongitude: lastLng,
      radius: 0.0001, // Very small movement
      timestamp: now,
      accuracy: Math.round(Math.random() * 3 + 2) // 2-5m for stationary/slow movement
    });
  }
}

export default MockGPSDataGenerator;
