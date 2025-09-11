import { gpsLogger } from '../utils/logger.js';

/**
 * GPS Protocol Parser for GF07 and similar GPS tracking devices
 * Handles parsing of binary GPS data packets into structured location data
 */
class GpsProtocolParser {
  constructor() {
    this.supportedProtocols = ['gf07', 'gt06', 'concox'];
    this.packetBuffer = Buffer.alloc(0);
  }

  /**
   * Parse GPS data packet and extract location information
   * @param {Buffer} rawData - Raw binary data from GPS device
   * @param {string} protocol - Protocol type (default: 'gf07')
   * @returns {Object|null} Parsed GPS data or null if invalid
   */
  parseGpsData(rawData, protocol = 'gf07') {
    try {
      switch (protocol.toLowerCase()) {
        case 'gf07':
        case 'gt06':
          return this.parseGT06Protocol(rawData);
        case 'concox':
          return this.parseConcoxProtocol(rawData);
        default:
          return this.parseGenericProtocol(rawData);
      }
    } catch (error) {
      gpsLogger.error('GPS parsing error', {
        error: error.message,
        rawData: rawData.toString('hex'),
        protocol
      });
      return null;
    }
  }

  /**
   * Parse GT06/GF07 protocol packets
   * Packet structure: [Start][Length][Protocol][Data][Serial][Error Check][Stop]
   * @param {Buffer} data 
   * @returns {Object|null}
   */
  parseGT06Protocol(data) {
    if (data.length < 10) {
      return null;
    }

    // Check start bytes (0x78 0x78)
    if (data[0] !== 0x78 || data[1] !== 0x78) {
      gpsLogger.warn('Invalid GT06 start marker', { 
        expected: '7878', 
        received: data.slice(0, 2).toString('hex') 
      });
      return null;
    }

    const length = data[2];
    const protocolNumber = data[3];

    // Check if we have complete packet
    if (data.length < length + 5) { // +5 for header, serial, checksum, stop
      return null;
    }

    // Verify stop bytes (0x0D 0x0A)
    const stopIndex = length + 3;
    if (data[stopIndex] !== 0x0D || data[stopIndex + 1] !== 0x0A) {
      gpsLogger.warn('Invalid GT06 stop marker');
      return null;
    }

    // Extract serial number
    const serialNumber = data.readUInt16BE(length + 1);

    // Parse based on protocol number
    switch (protocolNumber) {
      case 0x12: // Location data
        return this.parseLocationData(data.slice(4, 4 + length - 1), serialNumber);
      case 0x13: // Status data
        return this.parseStatusData(data.slice(4, 4 + length - 1), serialNumber);
      case 0x16: // Alarm data
        return this.parseAlarmData(data.slice(4, 4 + length - 1), serialNumber);
      case 0x1A: // GPS and LBS data
        return this.parseGpsLbsData(data.slice(4, 4 + length - 1), serialNumber);
      default:
        gpsLogger.info('Unknown GT06 protocol number', { protocolNumber });
        return null;
    }
  }

  /**
   * Parse location data (Protocol 0x12)
   * @param {Buffer} data 
   * @param {number} serialNumber 
   * @returns {Object}
   */
  parseLocationData(data, serialNumber) {
    if (data.length < 20) {
      return null;
    }

    // Extract timestamp (6 bytes: YY MM DD HH MM SS)
    const year = 2000 + data[0];
    const month = data[1] - 1; // JavaScript months are 0-indexed
    const day = data[2];
    const hour = data[3];
    const minute = data[4];
    const second = data[5];
    
    const timestamp = new Date(year, month, day, hour, minute, second);

    // Extract GPS info byte
    const gpsInfo = data[6];
    const gpsSignalCount = gpsInfo & 0x0F;
    const gpsSignalLength = (gpsInfo & 0xF0) >> 4;

    // Extract latitude (4 bytes)
    const latRaw = data.readUInt32BE(7);
    const latitude = this.convertCoordinate(latRaw, 'latitude');

    // Extract longitude (4 bytes)
    const lngRaw = data.readUInt32BE(11);
    const longitude = this.convertCoordinate(lngRaw, 'longitude');

    // Extract speed (1 byte, km/h)
    const speed = data[15];

    // Extract course/heading (2 bytes)
    const courseAndStatus = data.readUInt16BE(16);
    const course = courseAndStatus & 0x03FF; // Last 10 bits
    const gpsRealTime = (courseAndStatus & 0x2000) !== 0;
    const gpsPositioned = (courseAndStatus & 0x1000) !== 0;

    // Extract additional status if available
    let altitude = null;
    let odometer = null;
    
    if (data.length > 18) {
      // Some variants include altitude and odometer
      altitude = data.readInt16BE(18);
    }

    const locationData = {
      deviceSerial: serialNumber,
      timestamp: timestamp.toISOString(),
      latitude,
      longitude,
      speed,
      course,
      altitude,
      gpsInfo: {
        positioned: gpsPositioned,
        realTime: gpsRealTime,
        signalCount: gpsSignalCount,
        signalLength: gpsSignalLength
      },
      accuracy: this.calculateAccuracy(gpsSignalCount, gpsSignalLength),
      valid: gpsPositioned && latitude !== 0 && longitude !== 0,
      protocolType: 'gt06',
      rawData: data.toString('hex')
    };

    gpsLogger.info('Location data parsed', locationData);
    return locationData;
  }

  /**
   * Parse status data (Protocol 0x13)
   * @param {Buffer} data 
   * @param {number} serialNumber 
   * @returns {Object}
   */
  parseStatusData(data, serialNumber) {
    if (data.length < 5) {
      return null;
    }

    const statusInfo = {
      deviceSerial: serialNumber,
      timestamp: new Date().toISOString(),
      protocolType: 'gt06-status',
      status: {
        terminalInfo: data[0],
        batteryLevel: data[1],
        gsmSignal: data[2],
        charging: (data[3] & 0x01) !== 0,
        acc: (data[3] & 0x02) !== 0,
        armed: (data[3] & 0x04) !== 0
      },
      rawData: data.toString('hex')
    };

    gpsLogger.info('Status data parsed', statusInfo);
    return statusInfo;
  }

  /**
   * Parse alarm data (Protocol 0x16)
   * @param {Buffer} data 
   * @param {number} serialNumber 
   * @returns {Object}
   */
  parseAlarmData(data, serialNumber) {
    // Alarm data typically includes location data plus alarm type
    const locationData = this.parseLocationData(data.slice(1), serialNumber);
    
    if (!locationData) {
      return null;
    }

    const alarmType = data[0];
    const alarmTypes = {
      0x01: 'SOS',
      0x02: 'Power Cut',
      0x03: 'Vibration',
      0x04: 'Fence In',
      0x05: 'Fence Out',
      0x06: 'Over Speed',
      0x09: 'Moving',
      0x0A: 'Into GPS Blind Area',
      0x0B: 'Out of GPS Blind Area',
      0x0C: 'Power On',
      0x0D: 'GPS First Fix',
      0x0E: 'Low Battery',
      0x0F: 'Low Battery Power Off'
    };

    const alarmData = {
      ...locationData,
      alarmType: alarmTypes[alarmType] || `Unknown (${alarmType})`,
      alarmCode: alarmType,
      protocolType: 'gt06-alarm'
    };

    gpsLogger.warn('Alarm data received', alarmData);
    return alarmData;
  }

  /**
   * Parse GPS and LBS data (Protocol 0x1A)
   * @param {Buffer} data 
   * @param {number} serialNumber 
   * @returns {Object}
   */
  parseGpsLbsData(data, serialNumber) {
    // This is an extended format that includes both GPS and cell tower data
    // Implementation depends on specific device variant
    gpsLogger.info('GPS+LBS data received', { 
      serialNumber, 
      dataLength: data.length,
      rawData: data.toString('hex') 
    });
    
    // For now, try to parse as standard location data
    return this.parseLocationData(data, serialNumber);
  }

  /**
   * Parse Concox protocol packets
   * @param {Buffer} data 
   * @returns {Object|null}
   */
  parseConcoxProtocol(data) {
    // Placeholder for Concox protocol parsing
    gpsLogger.info('Concox protocol not fully implemented', { 
      dataLength: data.length,
      rawData: data.toString('hex') 
    });
    return null;
  }

  /**
   * Generic protocol parser for unknown formats
   * @param {Buffer} data 
   * @returns {Object|null}
   */
  parseGenericProtocol(data) {
    gpsLogger.info('Generic protocol parsing attempted', { 
      dataLength: data.length,
      rawData: data.toString('hex') 
    });
    return null;
  }

  /**
   * Convert raw coordinate to decimal degrees
   * @param {number} raw - Raw coordinate value
   * @param {string} type - 'latitude' or 'longitude'
   * @returns {number}
   */
  convertCoordinate(raw, type) {
    // GPS coordinates are typically stored as degrees * 30000 * 60
    const decimal = raw / (30000 * 60);
    
    // Apply hemisphere correction based on coordinate type
    if (type === 'latitude') {
      return decimal <= 90 ? decimal : decimal - 180;
    } else {
      return decimal <= 180 ? decimal : decimal - 360;
    }
  }

  /**
   * Calculate GPS accuracy based on signal information
   * @param {number} signalCount 
   * @param {number} signalLength 
   * @returns {string}
   */
  calculateAccuracy(signalCount, signalLength) {
    if (signalCount >= 6 && signalLength >= 4) {
      return 'high';
    } else if (signalCount >= 4 && signalLength >= 3) {
      return 'medium';
    } else {
      return 'low';
    }
  }

  /**
   * Validate GPS coordinates
   * @param {number} latitude 
   * @param {number} longitude 
   * @returns {boolean}
   */
  isValidCoordinate(latitude, longitude) {
    return (
      latitude >= -90 && latitude <= 90 &&
      longitude >= -180 && longitude <= 180 &&
      !(latitude === 0 && longitude === 0)
    );
  }

  /**
   * Generate acknowledgment packet for GPS device
   * @param {number} serialNumber 
   * @param {number} protocolNumber 
   * @returns {Buffer}
   */
  generateAckPacket(serialNumber, protocolNumber) {
    const ackPacket = Buffer.alloc(10);
    
    // Start bytes
    ackPacket[0] = 0x78;
    ackPacket[1] = 0x78;
    
    // Length
    ackPacket[2] = 0x05;
    
    // Protocol number
    ackPacket[3] = protocolNumber;
    
    // Serial number
    ackPacket.writeUInt16BE(serialNumber, 4);
    
    // Calculate CRC
    const crc = this.calculateCRC(ackPacket.slice(2, 6));
    ackPacket.writeUInt16BE(crc, 6);
    
    // Stop bytes
    ackPacket[8] = 0x0D;
    ackPacket[9] = 0x0A;
    
    return ackPacket;
  }

  /**
   * Calculate CRC16 checksum
   * @param {Buffer} data 
   * @returns {number}
   */
  calculateCRC(data) {
    let crc = 0xFFFF;
    
    for (let i = 0; i < data.length; i++) {
      crc ^= data[i] << 8;
      
      for (let j = 0; j < 8; j++) {
        if (crc & 0x8000) {
          crc = (crc << 1) ^ 0x1021;
        } else {
          crc <<= 1;
        }
      }
    }
    
    return crc & 0xFFFF;
  }
}

export default GpsProtocolParser;
