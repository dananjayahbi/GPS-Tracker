import config from './src/config/index.js';
import logger from './src/utils/logger.js';
import TcpServer from './src/tcp/TcpServer.js';
import GpsProtocolParser from './src/gps/GpsProtocolParser.js';
import LocationStorage from './src/storage/LocationStorage.js';
import ApiServer from './src/api/ApiServer.js';
import DiagnosticSystem from './src/utils/DiagnosticSystem.js';
import { WebSocketServerManager } from './services/WebSocketServer.js';

/**
 * Main GPS Tracker Server
 * Coordinates TCP server for GPS data reception and API server for web interface
 */
class GpsTrackerServer {
  constructor() {
    this.tcpServer = new TcpServer();
    this.gpsParser = new GpsProtocolParser();
    this.locationStorage = new LocationStorage();
    this.diagnostics = new DiagnosticSystem({
      logLevel: config.server.nodeEnv === 'development' ? 'info' : 'warn', // Reduced from 'debug' to 'info'
      enableDebugMode: false, // Disable debug mode to reduce logging
      enableMemoryMonitoring: true,
      enablePerformanceMonitoring: false, // Disable performance monitoring to reduce logs
      logDirectory: './logs'
    });
    this.webSocketServer = new WebSocketServerManager();
    this.apiServer = new ApiServer(this.locationStorage, this.diagnostics, this.webSocketServer);
    this.isShuttingDown = false;
    this.startTime = Date.now();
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

      // Initialize diagnostic system first
      await this.diagnostics.init();
      logger.info('Diagnostic system initialized');

      // Initialize storage
      await this.locationStorage.initialize();
      logger.info('Location storage initialized');

      // Start TCP server for GPS devices
      await this.tcpServer.start();
      logger.info('TCP server started', { port: config.tcp.port });

      // Start API server for web interface
      const httpServer = await this.apiServer.start();
      logger.info('API server started', { port: config.server.port });

      // Start WebSocket server attached to HTTP server
      await this.webSocketServer.start(null, httpServer);
      logger.info('WebSocket server started', { attachedToHttpServer: true });

      // Setup TCP server event handlers
      this.setupTcpEventHandlers();

      // Setup graceful shutdown
      this.setupGracefulShutdown();

      // Setup alert handlers
      this.setupAlertHandlers();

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
      this.diagnostics.updateTCPMetrics('connection', {
        connectionId,
        remoteAddress: socket.remoteAddress
      });
      
      logger.info('GPS device connected', { 
        connectionId,
        remoteAddress: socket.remoteAddress 
      });
    });

    // Handle GPS device disconnections
    this.tcpServer.on('disconnection', (connectionId, remoteAddress) => {
      this.diagnostics.updateTCPMetrics('disconnection', {
        connectionId,
        remoteAddress
      });
      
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
      this.diagnostics.updateTCPMetrics('packet_error', { error: error.message });
      logger.error('TCP server error', { error: error.message });
    });
  }

  /**
   * Handle incoming GPS data from devices
   * @param {Object} gpsDataEvent 
   */
  async handleGpsData(gpsDataEvent) {
    const { connectionId, remoteAddress, rawData, timestamp } = gpsDataEvent;
    const operationId = `gps_${connectionId}_${Date.now()}`;

    try {
      // Start performance tracking
      this.diagnostics.startPerformanceTracking(operationId, {
        connectionId,
        remoteAddress,
        dataLength: rawData.length
      });

      this.diagnostics.updateTCPMetrics('packet_received', {
        connectionId,
        dataLength: rawData.length
      });

      logger.debug('Processing GPS data', {
        connectionId,
        remoteAddress,
        dataLength: rawData.length,
        timestamp
      });

      // Parse GPS data using protocol parser
      const parsedData = this.gpsParser.parseGpsData(rawData);

      if (!parsedData) {
        this.diagnostics.updateGPSMetrics('location_error', {
          reason: 'parse_failed',
          connectionId
        });
        
        logger.warn('Failed to parse GPS data', {
          connectionId,
          remoteAddress,
          rawDataHex: rawData.toString('hex')
        });
        return;
      }

      this.diagnostics.updateGPSMetrics('location_received', {
        deviceSerial: parsedData.deviceSerial,
        connectionId
      });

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
        this.diagnostics.updateGPSMetrics('location_error', {
          reason: 'storage_failed',
          deviceSerial: parsedData.deviceSerial
        });
        
        logger.error('Failed to store location data', {
          connectionId,
          deviceSerial: parsedData.deviceSerial
        });
        return;
      }

      this.diagnostics.updateGPSMetrics('location_stored', {
        deviceSerial: parsedData.deviceSerial
      });

      // Broadcast location update via WebSocket
      if (this.webSocketServer) {
        this.webSocketServer.broadcastLocationUpdate({
          deviceSerial: parsedData.deviceSerial,
          latitude: parsedData.latitude,
          longitude: parsedData.longitude,
          timestamp: parsedData.timestamp,
          speed: parsedData.speed,
          altitude: parsedData.altitude,
          satelliteCount: parsedData.satelliteCount
        });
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

      this.diagnostics.updateTCPMetrics('packet_processed', {
        connectionId,
        deviceSerial: parsedData.deviceSerial
      });

      // End performance tracking
      this.diagnostics.endPerformanceTracking(operationId, {
        success: true,
        deviceSerial: parsedData.deviceSerial
      });

    } catch (error) {
      this.diagnostics.updateGPSMetrics('location_error', {
        reason: 'exception',
        error: error.message,
        connectionId
      });
      
      this.diagnostics.endPerformanceTracking(operationId, {
        success: false,
        error: error.message
      });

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

        // Stop WebSocket server
        if (this.webSocketServer) {
          await this.webSocketServer.stop();
          logger.info('WebSocket server stopped');
        }

        // Shutdown diagnostic system
        await this.diagnostics.shutdown();
        logger.info('Diagnostic system shutdown');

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
   * Setup alert handlers for system monitoring
   */
  setupAlertHandlers() {
    // High memory usage alert
    this.diagnostics.registerAlertHandler('HIGH_MEMORY_USAGE', (alertType, data) => {
      logger.warn('High memory usage detected', {
        usage: data.usage,
        heapUsed: Math.round(data.heapUsed / 1024 / 1024) + 'MB',
        heapTotal: Math.round(data.heapTotal / 1024 / 1024) + 'MB',
        alert: alertType
      });
    });

    // High error rate alert
    this.diagnostics.registerAlertHandler('HIGH_ERROR_RATE', (alertType, data) => {
      logger.error('High error rate detected', {
        errorRate: data.errorRate,
        totalRequests: data.totalRequests,
        failedRequests: data.failedRequests,
        alert: alertType
      });
    });

    // TCP connection overload alert
    this.diagnostics.registerAlertHandler('TCP_OVERLOAD', (alertType, data) => {
      logger.warn('TCP server overload detected', {
        connections: data.connections,
        maxConnections: data.maxConnections,
        alert: alertType
      });
    });
  }

  /**
   * Get server status information
   */
  getStatus() {
    return {
      isRunning: this.tcpServer.isRunning,
      tcpStats: this.tcpServer.getStats(),
      diagnostics: this.diagnostics.getDiagnostics(),
      startTime: this.startTime,
      uptime: Date.now() - this.startTime
    };
  }
}

// Create and start the server if this file is run directly
// Start server if this file is run directly
console.log('File loaded, checking if this is main module...');
console.log('import.meta.url:', import.meta.url);
console.log('process.argv[1]:', process.argv[1]);

// Always start the server for now
console.log('Starting GPS Tracker Server...');
const server = new GpsTrackerServer();
server.start().catch(error => {
  console.error('Failed to start server:', error.message);
  logger.error('Failed to start server', {
    error: error.message,
    stack: error.stack 
  });
  process.exit(1);
});

export default GpsTrackerServer;