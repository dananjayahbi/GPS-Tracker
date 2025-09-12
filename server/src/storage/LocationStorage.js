import fs from 'fs/promises';
import path from 'path';
import { createReadStream, createWriteStream } from 'fs';
import { createGzip, createGunzip } from 'zlib';
import { pipeline } from 'stream/promises';
import config from '../config/index.js';
import logger from '../utils/logger.js';

/**
 * File-based storage system for GPS location data
 * Provides CRUD operations, data rotation, backup, and compression
 */
class LocationStorage {
  constructor() {
    this.dataDir = config.storage.dataDirectory;
    this.backupDir = path.join(this.dataDir, 'backups');
    this.currentFile = null;
    this.currentDate = null;
    this.initialized = false;
  }

  /**
   * Initialize storage system
   */
  async initialize() {
    try {
      // Create directories if they don't exist
      await fs.mkdir(this.dataDir, { recursive: true });
      await fs.mkdir(this.backupDir, { recursive: true });
      
      // Set current file based on date
      await this.rotateIfNeeded();
      
      this.initialized = true;
      logger.info('Location storage initialized', { 
        dataDir: this.dataDir,
        currentFile: this.currentFile 
      });
      
      // Start backup interval
      this.startBackupInterval();
      
    } catch (error) {
      logger.error('Failed to initialize location storage', { error: error.message });
      throw error;
    }
  }

  /**
   * Store location data
   * @param {Object} locationData - GPS location data
   * @returns {Promise<boolean>}
   */
  async storeLocation(locationData) {
    if (!this.initialized) {
      await this.initialize();
    }

    try {
      // Check if we need to rotate to a new file
      await this.rotateIfNeeded();

      // Prepare location record
      const record = {
        id: this.generateId(),
        timestamp: new Date().toISOString(),
        receivedAt: new Date().toISOString(),
        ...locationData
      };

      // Read current data
      const currentData = await this.readCurrentFile();
      
      // Add new record
      currentData.locations.push(record);
      currentData.lastUpdated = record.timestamp;
      currentData.totalRecords = currentData.locations.length;

      // Write back to file
      await this.writeCurrentFile(currentData);

      logger.debug('Location stored', { 
        id: record.id,
        deviceSerial: record.deviceSerial,
        timestamp: record.timestamp 
      });

      return true;
    } catch (error) {
      logger.error('Failed to store location', { 
        error: error.message,
        locationData 
      });
      return false;
    }
  }

  /**
   * Get latest location
   * @param {string} deviceSerial - Device serial number (optional)
   * @returns {Promise<Object|null>}
   */
  async getLatestLocation(deviceSerial = null) {
    try {
      const currentData = await this.readCurrentFile();
      
      let locations = currentData.locations;
      
      if (deviceSerial) {
        locations = locations.filter(loc => loc.deviceSerial === deviceSerial);
      }

      if (locations.length === 0) {
        return null;
      }

      // Return the most recent location
      return locations[locations.length - 1];
    } catch (error) {
      logger.error('Failed to get latest location', { error: error.message });
      return null;
    }
  }

  /**
   * Get location history with pagination
   * @param {Object} options - Query options
   * @returns {Promise<Object>}
   */
  async getLocationHistory(options = {}) {
    const {
      deviceSerial = null,
      startDate = null,
      endDate = null,
      limit = 100,
      offset = 0,
      sortOrder = 'desc' // 'asc' or 'desc'
    } = options;

    try {
      let allLocations = [];

      // Get current day data
      const currentData = await this.readCurrentFile();
      allLocations = [...currentData.locations];

      // If date range spans multiple days, read additional files
      if (startDate || endDate) {
        const additionalFiles = await this.getRelevantFiles(startDate, endDate);
        
        for (const file of additionalFiles) {
          if (file !== this.currentFile) {
            const data = await this.readDataFile(file);
            allLocations = [...allLocations, ...data.locations];
          }
        }
      }

      // Apply filters
      let filteredLocations = allLocations;

      if (deviceSerial) {
        filteredLocations = filteredLocations.filter(
          loc => loc.deviceSerial === deviceSerial
        );
      }

      if (startDate) {
        const start = new Date(startDate);
        filteredLocations = filteredLocations.filter(
          loc => new Date(loc.timestamp) >= start
        );
      }

      if (endDate) {
        const end = new Date(endDate);
        filteredLocations = filteredLocations.filter(
          loc => new Date(loc.timestamp) <= end
        );
      }

      // Sort locations
      filteredLocations.sort((a, b) => {
        const timeA = new Date(a.timestamp);
        const timeB = new Date(b.timestamp);
        return sortOrder === 'desc' ? timeB - timeA : timeA - timeB;
      });

      // Apply pagination
      const total = filteredLocations.length;
      const paginatedLocations = filteredLocations.slice(offset, offset + limit);

      return {
        locations: paginatedLocations,
        pagination: {
          total,
          limit,
          offset,
          hasMore: offset + limit < total
        }
      };
    } catch (error) {
      logger.error('Failed to get location history', { 
        error: error.message, 
        options 
      });
      return { locations: [], pagination: { total: 0, limit, offset, hasMore: false } };
    }
  }

  /**
   * Get storage statistics
   * @returns {Promise<Object>}
   */
  async getStats() {
    try {
      const currentData = await this.readCurrentFile();
      const files = await fs.readdir(this.dataDir);
      
      // Count all location files
      const locationFiles = files.filter(file => 
        file.startsWith('locations-') && file.endsWith('.json')
      );

      let totalLocations = currentData.totalRecords || 0;
      let totalFiles = locationFiles.length;
      let oldestDate = null;
      let newestDate = null;

      // Calculate total size
      let totalSize = 0;
      for (const file of locationFiles) {
        const filePath = path.join(this.dataDir, file);
        const stats = await fs.stat(filePath);
        totalSize += stats.size;
      }

      // Find date range
      if (currentData.locations.length > 0) {
        const timestamps = currentData.locations.map(loc => new Date(loc.timestamp));
        newestDate = new Date(Math.max(...timestamps));
        oldestDate = new Date(Math.min(...timestamps));
      }

      return {
        totalLocations,
        totalFiles,
        totalSizeBytes: totalSize,
        totalSizeMB: Math.round(totalSize / (1024 * 1024) * 100) / 100,
        oldestDate: oldestDate ? oldestDate.toISOString() : null,
        newestDate: newestDate ? newestDate.toISOString() : null,
        currentFile: this.currentFile,
        dataDirectory: this.dataDir
      };
    } catch (error) {
      logger.error('Failed to get storage stats', { error: error.message });
      return null;
    }
  }

  /**
   * Export location data
   * @param {Object} options - Export options
   * @returns {Promise<string>} File path of exported data
   */
  async exportData(options = {}) {
    const {
      format = 'json', // 'json', 'csv'
      deviceSerial = null,
      startDate = null,
      endDate = null
    } = options;

    try {
      const history = await this.getLocationHistory({
        deviceSerial,
        startDate,
        endDate,
        limit: 10000, // Large limit for export
        sortOrder: 'asc'
      });

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `gps-export-${timestamp}.${format}`;
      const exportPath = path.join(this.dataDir, 'exports', filename);

      // Ensure export directory exists
      await fs.mkdir(path.dirname(exportPath), { recursive: true });

      if (format === 'csv') {
        await this.exportToCsv(history.locations, exportPath);
      } else {
        await fs.writeFile(exportPath, JSON.stringify({
          exportedAt: new Date().toISOString(),
          totalRecords: history.locations.length,
          options,
          data: history.locations
        }, null, 2));
      }

      logger.info('Data exported', { 
        format, 
        recordCount: history.locations.length,
        exportPath 
      });

      return exportPath;
    } catch (error) {
      logger.error('Failed to export data', { error: error.message, options });
      throw error;
    }
  }

  /**
   * Export data to CSV format
   * @param {Array} locations 
   * @param {string} filePath 
   */
  async exportToCsv(locations, filePath) {
    const headers = [
      'id', 'timestamp', 'deviceSerial', 'latitude', 'longitude', 
      'speed', 'course', 'altitude', 'accuracy', 'valid'
    ];

    const csvLines = [headers.join(',')];

    for (const location of locations) {
      const row = headers.map(header => {
        let value = location[header];
        if (value === null || value === undefined) {
          value = '';
        } else if (typeof value === 'string' && value.includes(',')) {
          value = `"${value}"`;
        }
        return value;
      });
      csvLines.push(row.join(','));
    }

    await fs.writeFile(filePath, csvLines.join('\n'));
  }

  /**
   * Read current data file
   * @returns {Promise<Object>}
   */
  async readCurrentFile() {
    try {
      const data = await fs.readFile(this.currentFile, 'utf8');
      return JSON.parse(data);
    } catch (error) {
      if (error.code === 'ENOENT') {
        // File doesn't exist, create new structure
        return {
          created: new Date().toISOString(),
          lastUpdated: new Date().toISOString(),
          totalRecords: 0,
          locations: []
        };
      }
      throw error;
    }
  }

  /**
   * Write data to current file
   * @param {Object} data 
   */
  async writeCurrentFile(data) {
    await fs.writeFile(this.currentFile, JSON.stringify(data, null, 2));
  }

  /**
   * Read any data file
   * @param {string} filePath 
   * @returns {Promise<Object>}
   */
  async readDataFile(filePath) {
    const data = await fs.readFile(filePath, 'utf8');
    return JSON.parse(data);
  }

  /**
   * Rotate files if needed (daily rotation)
   */
  async rotateIfNeeded() {
    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
    
    if (this.currentDate !== today) {
      this.currentDate = today;
      this.currentFile = path.join(this.dataDir, `locations-${today}.json`);
      
      logger.info('File rotation', { 
        currentFile: this.currentFile,
        date: today 
      });
    }
  }

  /**
   * Get relevant files for date range
   * @param {string} startDate 
   * @param {string} endDate 
   * @returns {Promise<Array>}
   */
  async getRelevantFiles(startDate, endDate) {
    const files = await fs.readdir(this.dataDir);
    const locationFiles = files
      .filter(file => file.startsWith('locations-') && file.endsWith('.json'))
      .map(file => ({
        name: file,
        date: file.replace('locations-', '').replace('.json', ''),
        path: path.join(this.dataDir, file)
      }));

    // Filter by date range if provided
    if (startDate || endDate) {
      return locationFiles
        .filter(file => {
          const fileDate = new Date(file.date);
          if (startDate && fileDate < new Date(startDate)) return false;
          if (endDate && fileDate > new Date(endDate)) return false;
          return true;
        })
        .map(file => file.path);
    }

    return locationFiles.map(file => file.path);
  }

  /**
   * Start backup interval
   */
  startBackupInterval() {
    const intervalMs = config.storage.backupIntervalHours * 60 * 60 * 1000;
    
    setInterval(async () => {
      try {
        await this.createBackup();
      } catch (error) {
        logger.error('Backup failed', { error: error.message });
      }
    }, intervalMs);

    logger.info('Backup interval started', { 
      intervalHours: config.storage.backupIntervalHours 
    });
  }

  /**
   * Create backup of current data
   */
  async createBackup() {
    try {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const backupFile = path.join(this.backupDir, `backup-${timestamp}.json.gz`);
      
      // Compress and backup current file
      await pipeline(
        createReadStream(this.currentFile),
        createGzip(),
        createWriteStream(backupFile)
      );

      logger.info('Backup created', { backupFile });
    } catch (error) {
      logger.error('Backup creation failed', { error: error.message });
    }
  }

  /**
   * Generate unique ID for location record
   * @returns {string}
   */
  generateId() {
    return `loc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

export default LocationStorage;
