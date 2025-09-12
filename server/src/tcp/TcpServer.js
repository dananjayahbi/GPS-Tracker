import net from 'net';
import EventEmitter from 'events';
import { tcpLogger, logError } from '../utils/logger.js';
import config from '../config/index.js';

class TcpServer extends EventEmitter {
  constructor() {
    super();
    this.server = null;
    this.connections = new Map();
    this.connectionCount = 0;
    this.isRunning = false;
  }

  /**
   * Start the TCP server
   */
  start() {
    return new Promise((resolve, reject) => {
      if (this.isRunning) {
        return reject(new Error('TCP server is already running'));
      }

      this.server = net.createServer();
      
      // Configure server settings
      this.server.maxConnections = config.tcp.maxConnections;

      // Handle new connections
      this.server.on('connection', (socket) => {
        this.handleConnection(socket);
      });

      // Handle server events
      this.server.on('listening', () => {
        this.isRunning = true;
        const address = this.server.address();
        tcpLogger.info('TCP server started', { 
          host: address.address, 
          port: address.port 
        });
        resolve(address);
      });

      this.server.on('error', (error) => {
        logError(error, { component: 'tcp-server' });
        if (!this.isRunning) {
          reject(error);
        }
        this.emit('error', error);
      });

      this.server.on('close', () => {
        this.isRunning = false;
        tcpLogger.info('TCP server closed');
        this.emit('close');
      });

      // Start listening
      this.server.listen(config.tcp.port, config.tcp.host);
    });
  }

  /**
   * Handle new TCP connection
   * @param {net.Socket} socket 
   */
  handleConnection(socket) {
    const connectionId = this.generateConnectionId();
    const remoteAddress = `${socket.remoteAddress}:${socket.remotePort}`;
    
    // Store connection
    this.connections.set(connectionId, {
      socket,
      remoteAddress,
      connectedAt: new Date(),
      lastActivity: new Date(),
      dataBuffer: Buffer.alloc(0)
    });

    tcpLogger.info('New TCP connection', { 
      connectionId, 
      remoteAddress,
      totalConnections: this.connections.size 
    });

    // Configure socket
    socket.setKeepAlive(config.tcp.keepAlive);
    socket.setTimeout(config.tcp.timeout);

    // Handle socket events
    socket.on('data', (data) => {
      this.handleData(connectionId, data);
    });

    socket.on('error', (error) => {
      tcpLogger.error('Socket error', { 
        connectionId, 
        remoteAddress, 
        error: error.message 
      });
      this.cleanupConnection(connectionId);
    });

    socket.on('timeout', () => {
      tcpLogger.warn('Socket timeout', { connectionId, remoteAddress });
      socket.destroy();
      this.cleanupConnection(connectionId);
    });

    socket.on('close', (hadError) => {
      tcpLogger.info('Connection closed', { 
        connectionId, 
        remoteAddress, 
        hadError,
        totalConnections: this.connections.size - 1
      });
      this.cleanupConnection(connectionId);
    });

    // Emit connection event
    this.emit('connection', connectionId, socket);
  }

  /**
   * Handle incoming data from GPS device
   * @param {string} connectionId 
   * @param {Buffer} data 
   */
  handleData(connectionId, data) {
    const connection = this.connections.get(connectionId);
    if (!connection) return;

    // Update last activity
    connection.lastActivity = new Date();

    // Append data to buffer
    connection.dataBuffer = Buffer.concat([connection.dataBuffer, data]);

    tcpLogger.debug('Data received', {
      connectionId,
      remoteAddress: connection.remoteAddress,
      dataLength: data.length,
      bufferLength: connection.dataBuffer.length,
      rawData: data.toString('hex')
    });

    // Process buffered data for complete packets
    this.processBuffer(connectionId);
  }

  /**
   * Process buffered data to extract complete GPS packets
   * @param {string} connectionId 
   */
  processBuffer(connectionId) {
    const connection = this.connections.get(connectionId);
    if (!connection) return;

    let buffer = connection.dataBuffer;
    let processed = 0;

    // Look for complete packets in the buffer
    // GF07 packets typically start with specific markers
    while (buffer.length > 0) {
      const packetResult = this.extractPacket(buffer);
      
      if (packetResult.packet) {
        // Found a complete packet
        this.emit('gpsData', {
          connectionId,
          remoteAddress: connection.remoteAddress,
          rawData: packetResult.packet,
          timestamp: new Date()
        });

        // Remove processed data from buffer
        buffer = buffer.slice(packetResult.bytesProcessed);
        processed += packetResult.bytesProcessed;
      } else {
        // No complete packet found, wait for more data
        break;
      }
    }

    // Update buffer
    connection.dataBuffer = buffer;

    // Log processing info
    if (processed > 0) {
      tcpLogger.debug('Buffer processed', {
        connectionId,
        bytesProcessed: processed,
        remainingBufferLength: buffer.length
      });
    }
  }

  /**
   * Extract a complete packet from buffer
   * This is a basic implementation - will be enhanced in GPS parser module
   * @param {Buffer} buffer 
   * @returns {Object} { packet: Buffer|null, bytesProcessed: number }
   */
  extractPacket(buffer) {
    // Basic packet extraction logic
    // GF07 devices often use specific start/end markers
    // This will be enhanced in the GPS protocol parser
    
    if (buffer.length < 10) {
      // Not enough data for a valid packet
      return { packet: null, bytesProcessed: 0 };
    }

    // Look for common GF07 packet patterns
    // Many GPS trackers use 0x78 0x78 as start marker
    const startMarker = Buffer.from([0x78, 0x78]);
    const startIndex = buffer.indexOf(startMarker);

    if (startIndex === -1) {
      // No start marker found, discard buffer
      return { packet: null, bytesProcessed: buffer.length };
    }

    if (startIndex > 0) {
      // Found start marker but not at beginning, discard preceding data
      return { packet: null, bytesProcessed: startIndex };
    }

    // Start marker found at beginning
    if (buffer.length < 4) {
      // Not enough data to read length
      return { packet: null, bytesProcessed: 0 };
    }

    // Read packet length (assuming it's in the 3rd byte)
    const packetLength = buffer[2] + 5; // +5 for header and checksum

    if (buffer.length < packetLength) {
      // Incomplete packet
      return { packet: null, bytesProcessed: 0 };
    }

    // Extract complete packet
    const packet = buffer.slice(0, packetLength);
    
    return { packet, bytesProcessed: packetLength };
  }

  /**
   * Send response back to GPS device
   * @param {string} connectionId 
   * @param {Buffer} data 
   */
  sendResponse(connectionId, data) {
    const connection = this.connections.get(connectionId);
    if (!connection) {
      tcpLogger.warn('Attempted to send data to non-existent connection', { connectionId });
      return false;
    }

    try {
      connection.socket.write(data);
      tcpLogger.debug('Response sent', {
        connectionId,
        remoteAddress: connection.remoteAddress,
        dataLength: data.length
      });
      return true;
    } catch (error) {
      logError(error, { 
        component: 'tcp-server', 
        action: 'send-response',
        connectionId 
      });
      return false;
    }
  }

  /**
   * Clean up connection
   * @param {string} connectionId 
   */
  cleanupConnection(connectionId) {
    const connection = this.connections.get(connectionId);
    if (connection) {
      this.connections.delete(connectionId);
      this.emit('disconnection', connectionId, connection.remoteAddress);
    }
  }

  /**
   * Get server statistics
   */
  getStats() {
    return {
      isRunning: this.isRunning,
      totalConnections: this.connections.size,
      uptime: this.isRunning ? Date.now() - this.startTime : 0,
      connections: Array.from(this.connections.entries()).map(([id, conn]) => ({
        id,
        remoteAddress: conn.remoteAddress,
        connectedAt: conn.connectedAt,
        lastActivity: conn.lastActivity,
        bufferLength: conn.dataBuffer.length
      }))
    };
  }

  /**
   * Stop the TCP server
   */
  stop() {
    return new Promise((resolve) => {
      if (!this.isRunning) {
        return resolve();
      }

      // Close all existing connections
      for (const [connectionId, connection] of this.connections) {
        connection.socket.destroy();
        this.cleanupConnection(connectionId);
      }

      // Close server
      this.server.close(() => {
        tcpLogger.info('TCP server stopped');
        resolve();
      });
    });
  }

  /**
   * Generate unique connection ID
   */
  generateConnectionId() {
    return `conn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

export default TcpServer;
