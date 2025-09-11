import config from './src/config/index.js';
import logger from './src/utils/logger.js';
import TcpServer from './src/tcp/TcpServer.js';
import GpsProtocolParser from './src/gps/GpsProtocolParser.js';
import LocationStorage from './src/storage/LocationStorage.js';
import ApiServer from './src/api/ApiServer.js';

/**
 * Main GPS Tracker Server
 * Coordinates TCP server for GPS data reception and API server for web interface
 */
class GpsTrackerServer {
  constructor() {
    this.tcpServer = new TcpServer();
    this.gpsParser = new GpsProtocolParser();
    this.locationStorage = new LocationStorage();
    this.apiServer = new ApiServer(this.locationStorage);
    this.isShuttingDown = false;
  }

  /**
   * Start all server components
   */
  async start() {
    try {
      logger.info('Starting GPS Tracker Server...', {
        environment: config.server.nodeEnv,
        tcpPort: config.tcp.port,
        apiPort: config.server.port
      });

      // Initialize storage first
      await this.locationStorage.initialize();
      logger.info('Location storage initialized');

      // Start TCP server for GPS devices
      await this.tcpServer.start();
      logger.info('TCP server started', { port: config.tcp.port });

      // Start API server for web interface
      await this.apiServer.start();
      logger.info('API server started', { port: config.server.port });

      // Setup TCP server event handlers
      this.setupTcpEventHandlers();

      // Setup graceful shutdown
      this.setupGracefulShutdown();

      logger.info('GPS Tracker Server fully started and ready', {
        tcpPort: config.tcp.port,
        apiPort: config.server.port,
        environment: config.server.nodeEnv
      });

    } catch (error) {
      logger.error('Failed to start GPS Tracker Server', { 
        error: error.message,
        stack: error.stack 
      });
      process.exit(1);
    }
  }

  /**
   * Setup TCP server event handlers
   */
  setupTcpEventHandlers() {
    // Handle new GPS device connections
    this.tcpServer.on('connection', (connectionId, socket) => {
      logger.info('GPS device connected', { 
        connectionId,
        remoteAddress: socket.remoteAddress 
      });
    });

    // Handle GPS device disconnections
    this.tcpServer.on('disconnection', (connectionId, remoteAddress) => {
      logger.info('GPS device disconnected', { 
        connectionId,
        remoteAddress 
      });
    });

    // Handle incoming GPS data
    this.tcpServer.on('gpsData', async (gpsDataEvent) => {
      await this.handleGpsData(gpsDataEvent);
    });

    // Handle TCP server errors
    this.tcpServer.on('error', (error) => {
      logger.error('TCP server error', { error: error.message });
    });
  }

  /**
   * Handle incoming GPS data from devices
   * @param {Object} gpsDataEvent 
   */
  async handleGpsData(gpsDataEvent) {
    const { connectionId, remoteAddress, rawData, timestamp } = gpsDataEvent;

    try {
      logger.debug('Processing GPS data', {
        connectionId,
        remoteAddress,
        dataLength: rawData.length,
        timestamp
      });

      // Parse GPS data using protocol parser
      const parsedData = this.gpsParser.parseGpsData(rawData);

      if (!parsedData) {
        logger.warn('Failed to parse GPS data', {
          connectionId,
          remoteAddress,
          rawDataHex: rawData.toString('hex')
        });
        return;
      }

      logger.info('GPS data parsed successfully', {
        connectionId,
        deviceSerial: parsedData.deviceSerial,
        latitude: parsedData.latitude,
        longitude: parsedData.longitude,
        timestamp: parsedData.timestamp
      });

      // Store location data
      const stored = await this.locationStorage.storeLocation(parsedData);

      if (!stored) {
        logger.error('Failed to store location data', {
          connectionId,
          deviceSerial: parsedData.deviceSerial
        });
        return;
      }

      // Generate acknowledgment if supported by protocol
      if (parsedData.deviceSerial && parsedData.protocolType === 'gt06') {
        const ackPacket = this.gpsParser.generateAckPacket(
          parsedData.deviceSerial,
          0x12 // Location data protocol
        );
        
        this.tcpServer.sendResponse(connectionId, ackPacket);
        
        logger.debug('Acknowledgment sent', {
          connectionId,
          deviceSerial: parsedData.deviceSerial
        });
      }

    } catch (error) {
      logger.error('Error handling GPS data', {
        error: error.message,
        stack: error.stack,
        connectionId,
        remoteAddress,
        rawDataHex: rawData.toString('hex')
      });
    }
  }

  /**
   * Setup graceful shutdown handlers
   */
  setupGracefulShutdown() {
    const shutdown = async (signal) => {
      if (this.isShuttingDown) {
        return;
      }

      this.isShuttingDown = true;
      logger.info(`Received ${signal}, starting graceful shutdown...`);

      try {
        // Stop accepting new connections
        await this.tcpServer.stop();
        logger.info('TCP server stopped');

        // Stop API server
        await this.apiServer.stop();
        logger.info('API server stopped');

        logger.info('Graceful shutdown completed');
        process.exit(0);

      } catch (error) {
        logger.error('Error during shutdown', { 
          error: error.message,
          stack: error.stack 
        });
        process.exit(1);
      }
    };

    // Handle various shutdown signals
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGUSR1', () => shutdown('SIGUSR1'));
    process.on('SIGUSR2', () => shutdown('SIGUSR2'));

    // Handle uncaught exceptions
    process.on('uncaughtException', (error) => {
      logger.error('Uncaught exception', {
        error: error.message,
        stack: error.stack
      });
      
      shutdown('uncaughtException');
    });

    // Handle unhandled promise rejections
    process.on('unhandledRejection', (reason, promise) => {
      logger.error('Unhandled promise rejection', {
        reason: reason?.message || reason,
        promise: promise.toString()
      });
      
      shutdown('unhandledRejection');
    });
  }

  /**
   * Get server status information
   */
  getStatus() {
    return {
      isRunning: this.tcpServer.isRunning,
      tcpStats: this.tcpServer.getStats(),
      startTime: this.startTime,
      uptime: Date.now() - this.startTime
    };
  }
}

// Create and start the server if this file is run directly
if (import.meta.url === `file://${process.argv[1]}`) {
  const server = new GpsTrackerServer();
  server.start().catch(error => {
    logger.error('Failed to start server', { 
      error: error.message,
      stack: error.stack 
    });
    process.exit(1);
  });
}

export default GpsTrackerServer;
