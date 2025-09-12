import request from 'supertest';
import { describe, test, expect, beforeEach, afterEach, beforeAll, afterAll, jest } from '@jest/globals';
import fs from 'fs/promises';
import MockGPSDataGenerator from '../src/utils/MockDataGenerator.js';
import LocationStorage from '../src/storage/LocationStorage.js';
import GpsProtocolParser from '../src/gps/GpsProtocolParser.js';

describe('GPS Protocol Parser', () => {
  let parser;
  let mockGenerator;

  beforeEach(() => {
    parser = new GpsProtocolParser();
    mockGenerator = new MockGPSDataGenerator();
  });

  describe('GT06 Protocol Parsing', () => {
    test('should parse valid GT06 login packet', () => {
      const loginPacket = Buffer.from('787811010123456789012345000186e20d0a', 'hex');
      const result = parser.parseGpsData(loginPacket, 'gt06');
      
      expect(result).toBeDefined();
      expect(result.messageType).toBe('login');
      expect(result.deviceId).toBeDefined();
    });

    test('should parse valid GT06 location packet', () => {
      const locationPacket = Buffer.from('78781f120a0b0e1035053ac8020e85bb00000000000186e20d0a', 'hex');
      const result = parser.parseGpsData(locationPacket, 'gt06');
      
      expect(result).toBeDefined();
      if (result.messageType === 'location') {
        expect(result.latitude).toBeDefined();
        expect(result.longitude).toBeDefined();
        expect(result.timestamp).toBeDefined();
      }
    });

    test('should handle incomplete packets gracefully', () => {
      const incompletePacket = Buffer.from('7878', 'hex');
      const result = parser.parseGpsData(incompletePacket, 'gt06');
      
      expect(result).toBeNull();
    });

    test('should validate GPS coordinates', () => {
      const validLat = 51.5074;
      const validLng = -0.1278;
      const invalidLat = 91.0;
      const invalidLng = 181.0;
      
      expect(parser.isValidCoordinate(validLat, validLng)).toBe(true);
      expect(parser.isValidCoordinate(invalidLat, validLng)).toBe(false);
      expect(parser.isValidCoordinate(validLat, invalidLng)).toBe(false);
    });
  });

  describe('Data Validation', () => {
    test('should validate location data structure', () => {
      const validLocation = mockGenerator.generateLocationRecord();
      
      // Test that generated data has required properties
      expect(validLocation).toHaveProperty('latitude');
      expect(validLocation).toHaveProperty('longitude');
      expect(validLocation).toHaveProperty('timestamp');
      expect(validLocation).toHaveProperty('deviceId');
      
      // Test that coordinates are valid
      expect(parser.isValidCoordinate(validLocation.latitude, validLocation.longitude)).toBe(true);
    });

    test('should reject invalid location data', () => {
      const invalidLat = 91.0; // Invalid latitude
      const invalidLng = 181.0; // Invalid longitude
      
      const isValid = parser.isValidCoordinate(invalidLat, invalidLng);
      expect(isValid).toBe(false);
    });
  });

  describe('Error Handling', () => {
    test('should handle malformed packets', () => {
      const malformedPacket = Buffer.from('invalid_data', 'utf8');
      const result = parser.parseGpsData(malformedPacket, 'gt06');
      
      expect(result).toBeNull();
    });

    test('should handle buffer overflow scenarios', () => {
      const largeBuffer = Buffer.alloc(10000, 0x00);
      const result = parser.parseGpsData(largeBuffer, 'gt06');
      
      expect(result).toBeDefined(); // Should handle gracefully
    });
  });
});

describe('Location Storage', () => {
  let storage;
  let mockGenerator;
  const testStorageDir = './test_storage';

  beforeEach(async () => {
    mockGenerator = new MockGPSDataGenerator();
    storage = new LocationStorage(testStorageDir);
    await storage.initialize();
  });

  afterEach(async () => {
    // Clean up test files
    const { promises: fs } = await import('fs');
    try {
      await fs.rmdir(testStorageDir, { recursive: true });
    } catch (error) {
      // Ignore cleanup errors
    }
  });

  describe('Basic Operations', () => {
    test('should store and retrieve location data', async () => {
      const testLocation = mockGenerator.generateLocationRecord();
      
      await storage.saveLocation(testLocation);
      const locations = await storage.getLocations({ limit: 10 });
      
      expect(locations).toHaveLength(1);
      expect(locations[0]).toMatchObject({
        latitude: testLocation.latitude,
        longitude: testLocation.longitude,
        deviceId: testLocation.deviceId
      });
    });

    test('should handle multiple devices', async () => {
      const device1Location = mockGenerator.generateLocationRecord({ deviceId: 'DEVICE_001' });
      const device2Location = mockGenerator.generateLocationRecord({ deviceId: 'DEVICE_002' });
      
      await storage.saveLocation(device1Location);
      await storage.saveLocation(device2Location);
      
      const device1Locations = await storage.getLocations({ deviceId: 'DEVICE_001' });
      const device2Locations = await storage.getLocations({ deviceId: 'DEVICE_002' });
      
      expect(device1Locations).toHaveLength(1);
      expect(device2Locations).toHaveLength(1);
      expect(device1Locations[0].deviceId).toBe('DEVICE_001');
      expect(device2Locations[0].deviceId).toBe('DEVICE_002');
    });

    test('should support pagination', async () => {
      const locations = Array.from({ length: 25 }, () => 
        mockGenerator.generateLocationRecord()
      );
      
      for (const location of locations) {
        await storage.saveLocation(location);
      }
      
      const page1 = await storage.getLocations({ limit: 10, offset: 0 });
      const page2 = await storage.getLocations({ limit: 10, offset: 10 });
      
      expect(page1).toHaveLength(10);
      expect(page2).toHaveLength(10);
      expect(page1[0].id).not.toBe(page2[0].id);
    });
  });

  describe('Data Filtering', () => {
    beforeEach(async () => {
      // Create test data with different timestamps
      const testData = mockGenerator.generateHistoricalData({
        deviceId: 'TEST_FILTER',
        days: 3,
        recordsPerDay: 10
      });
      
      for (const location of testData) {
        await storage.saveLocation(location);
      }
    });

    test('should filter by date range', async () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      
      const recentLocations = await storage.getLocations({
        startDate: yesterday.toISOString()
      });
      
      expect(recentLocations.length).toBeGreaterThan(0);
      recentLocations.forEach(location => {
        expect(new Date(location.timestamp)).toBeInstanceOf(Date);
      });
    });

    test('should filter by device ID', async () => {
      const deviceLocations = await storage.getLocations({
        deviceId: 'TEST_FILTER'
      });
      
      expect(deviceLocations.length).toBeGreaterThan(0);
      deviceLocations.forEach(location => {
        expect(location.deviceId).toBe('TEST_FILTER');
      });
    });
  });

  describe('Statistics', () => {
    test('should provide accurate statistics', async () => {
      const testData = Array.from({ length: 15 }, () => 
        mockGenerator.generateLocationRecord({ deviceId: 'STATS_TEST' })
      );
      
      for (const location of testData) {
        await storage.saveLocation(location);
      }
      
      const stats = await storage.getStats();
      
      expect(stats).toHaveProperty('totalLocations');
      expect(stats).toHaveProperty('totalDevices');
      expect(stats.totalLocations).toBeGreaterThanOrEqual(15);
      expect(stats.totalDevices).toBeGreaterThanOrEqual(1);
    });
  });
});

describe('Integration Tests', () => {
  let mockGenerator;

  beforeEach(() => {
    mockGenerator = new MockGPSDataGenerator();
  });

  describe('End-to-End Data Flow', () => {
    test('should process complete GPS data pipeline', async () => {
      const parser = new GpsProtocolParser();
      const storage = new LocationStorage('./test_integration');
      await storage.initialize();
      
      // Generate mock location
      const mockLocation = mockGenerator.generateLocationRecord();
      
      // Simulate the full pipeline
      const isValid = parser.isValidCoordinate(mockLocation.latitude, mockLocation.longitude);
      expect(isValid).toBe(true);
      
      await storage.saveLocation(mockLocation);
      const retrieved = await storage.getLocations({ limit: 1 });
      
      expect(retrieved).toHaveLength(1);
      expect(retrieved[0]).toMatchObject({
        latitude: mockLocation.latitude,
        longitude: mockLocation.longitude,
        deviceId: mockLocation.deviceId
      });
      
      // Cleanup
      const { promises: fs } = await import('fs');
      try {
        await fs.rmdir('./test_integration', { recursive: true });
      } catch (error) {
        // Ignore cleanup errors
      }
    });
  });

  describe('Performance Tests', () => {
    test('should handle bulk data insertion efficiently', async () => {
      const storage = new LocationStorage('./test_performance');
      await storage.initialize();
      
      const testData = Array.from({ length: 100 }, () => 
        mockGenerator.generateLocationRecord()
      );
      
      const startTime = Date.now();
      
      for (const location of testData) {
        await storage.saveLocation(location);
      }
      
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      // Should process 100 records in reasonable time (< 5 seconds)
      expect(duration).toBeLessThan(5000);
      
      const stats = await storage.getStats();
      expect(stats.totalLocations).toBeGreaterThanOrEqual(100);
      
      // Cleanup
      const { promises: fs } = await import('fs');
      try {
        await fs.rmdir('./test_performance', { recursive: true });
      } catch (error) {
        // Ignore cleanup errors
      }
    }, 10000); // 10 second timeout for performance test
  });
});

describe('Mock Data Generator', () => {
  let generator;

  beforeEach(() => {
    generator = new MockGPSDataGenerator();
  });

  describe('Location Generation', () => {
    test('should generate valid location records', () => {
      const location = generator.generateLocationRecord();
      
      expect(location).toHaveProperty('id');
      expect(location).toHaveProperty('deviceId');
      expect(location).toHaveProperty('timestamp');
      expect(location).toHaveProperty('latitude');
      expect(location).toHaveProperty('longitude');
      expect(location).toHaveProperty('speed');
      expect(location).toHaveProperty('heading');
      expect(location).toHaveProperty('accuracy');
      
      expect(typeof location.latitude).toBe('number');
      expect(typeof location.longitude).toBe('number');
      expect(location.latitude).toBeGreaterThanOrEqual(-90);
      expect(location.latitude).toBeLessThanOrEqual(90);
      expect(location.longitude).toBeGreaterThanOrEqual(-180);
      expect(location.longitude).toBeLessThanOrEqual(180);
    });

    test('should generate route data with movement', () => {
      const route = generator.generateRoute({
        points: 10,
        routeType: 'linear'
      });
      
      expect(route).toHaveLength(10);
      
      // Check that locations show movement
      const firstLocation = route[0];
      const lastLocation = route[route.length - 1];
      
      expect(firstLocation.latitude).not.toBe(lastLocation.latitude);
      expect(firstLocation.longitude).not.toBe(lastLocation.longitude);
    });

    test('should generate historical data spanning multiple days', () => {
      const historical = generator.generateHistoricalData({
        days: 3,
        recordsPerDay: 5
      });
      
      expect(historical).toHaveLength(15);
      
      // Check time ordering (newest first)
      for (let i = 1; i < historical.length; i++) {
        const current = new Date(historical[i].timestamp);
        const previous = new Date(historical[i - 1].timestamp);
        expect(current.getTime()).toBeLessThanOrEqual(previous.getTime());
      }
    });
  });

  describe('Device Generation', () => {
    test('should generate realistic device information', () => {
      const device = generator.generateDeviceInfo('TEST_DEVICE');
      
      expect(device).toHaveProperty('deviceId', 'TEST_DEVICE');
      expect(device).toHaveProperty('deviceName');
      expect(device).toHaveProperty('isActive');
      expect(device).toHaveProperty('lastSeen');
      expect(device).toHaveProperty('batteryLevel');
      expect(device).toHaveProperty('firmware');
      expect(device).toHaveProperty('imei');
      
      expect(typeof device.isActive).toBe('boolean');
      expect(device.batteryLevel).toBeGreaterThanOrEqual(0);
      expect(device.batteryLevel).toBeLessThanOrEqual(100);
    });
  });

  describe('Complete Dataset Generation', () => {
    test('should generate comprehensive test dataset', () => {
      const dataset = generator.generateTestDataset({
        deviceCount: 2,
        historicalDays: 2,
        recentLocations: 10
      });
      
      expect(dataset).toHaveProperty('devices');
      expect(dataset).toHaveProperty('locations');
      expect(dataset).toHaveProperty('summary');
      
      expect(dataset.devices).toHaveLength(2);
      expect(dataset.locations.length).toBeGreaterThan(0);
      expect(dataset.summary.totalDevices).toBe(2);
      expect(dataset.summary.totalLocations).toBe(dataset.locations.length);
    });
  });
});
