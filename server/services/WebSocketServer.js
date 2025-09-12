import { WebSocketServer } from 'ws';
import logger from '../src/utils/logger.js';

/**
 * WebSocket Server for real-time GPS tracking communication
 * Replaces excessive HTTP polling with efficient WebSocket connections
 */
export class WebSocketServerManager {
  constructor() {
    this.wss = null;
    this.clients = new Set();
    this.isRunning = false;
  }

  /**
   * Initialize and start the WebSocket server
   * @param {number} port - Port to run WebSocket server on
   * @param {Object} httpServer - HTTP server instance to attach to
   */
  async start(port = 3002, httpServer = null) {
    try {
      const options = httpServer ? { server: httpServer } : { port };
      this.wss = new WebSocketServer(options);

      this.setupEventHandlers();
      this.isRunning = true;

      logger.info('WebSocket server started', {
        service: 'websocket-server',
        port: port,
        attachedToHttp: !!httpServer
      });

      return this.wss;
    } catch (error) {
      logger.error('Failed to start WebSocket server', {
        service: 'websocket-server',
        error: error.message,
        stack: error.stack
      });
      throw error;
    }
  }

  /**
   * Set up WebSocket server event handlers
   */
  setupEventHandlers() {
    this.wss.on('connection', (ws, request) => {
      const clientId = this.generateClientId();
      ws.clientId = clientId;
      this.clients.add(ws);

      logger.info('WebSocket client connected', {
        service: 'websocket-server',
        clientId: clientId,
        clientCount: this.clients.size,
        remoteAddress: request.socket.remoteAddress
      });

      // Send welcome message
      this.sendToClient(ws, {
        type: 'connection',
        status: 'connected',
        clientId: clientId,
        timestamp: new Date().toISOString()
      });

      // Handle incoming messages
      ws.on('message', (message) => {
        this.handleClientMessage(ws, message);
      });

      // Handle client disconnect
      ws.on('close', (code, reason) => {
        this.clients.delete(ws);
        logger.info('WebSocket client disconnected', {
          service: 'websocket-server',
          clientId: clientId,
          code: code,
          reason: reason.toString(),
          clientCount: this.clients.size
        });
      });

      // Handle errors
      ws.on('error', (error) => {
        logger.error('WebSocket client error', {
          service: 'websocket-server',
          clientId: clientId,
          error: error.message
        });
      });

      // Set up ping/pong for connection health
      ws.isAlive = true;
      ws.on('pong', () => {
        ws.isAlive = true;
      });
    });

    // Set up connection health monitoring
    this.setupHealthMonitoring();
  }

  /**
   * Handle incoming messages from WebSocket clients
   * @param {WebSocket} ws - WebSocket connection
   * @param {Buffer} message - Raw message data
   */
  handleClientMessage(ws, message) {
    try {
      const data = JSON.parse(message.toString());
      
      logger.debug('WebSocket message received', {
        service: 'websocket-server',
        clientId: ws.clientId,
        messageType: data.type
      });

      switch (data.type) {
        case 'ping':
          this.sendToClient(ws, { type: 'pong', timestamp: new Date().toISOString() });
          break;
          
        case 'subscribe':
          // Subscribe to specific data streams
          ws.subscriptions = ws.subscriptions || new Set();
          if (data.streams) {
            data.streams.forEach(stream => ws.subscriptions.add(stream));
          }
          this.sendToClient(ws, { 
            type: 'subscribed', 
            streams: Array.from(ws.subscriptions),
            timestamp: new Date().toISOString()
          });
          break;
          
        case 'unsubscribe':
          // Unsubscribe from data streams
          if (ws.subscriptions && data.streams) {
            data.streams.forEach(stream => ws.subscriptions.delete(stream));
          }
          this.sendToClient(ws, { 
            type: 'unsubscribed', 
            streams: data.streams,
            timestamp: new Date().toISOString()
          });
          break;
          
        default:
          logger.warn('Unknown WebSocket message type', {
            service: 'websocket-server',
            clientId: ws.clientId,
            messageType: data.type
          });
      }
    } catch (error) {
      logger.error('Error processing WebSocket message', {
        service: 'websocket-server',
        clientId: ws.clientId,
        error: error.message,
        message: message.toString()
      });
    }
  }

  /**
   * Send message to a specific client
   * @param {WebSocket} ws - WebSocket connection
   * @param {Object} data - Data to send
   */
  sendToClient(ws, data) {
    if (ws.readyState === ws.OPEN) {
      try {
        ws.send(JSON.stringify(data));
      } catch (error) {
        logger.error('Error sending WebSocket message', {
          service: 'websocket-server',
          clientId: ws.clientId,
          error: error.message
        });
      }
    }
  }

  /**
   * Broadcast message to all connected clients
   * @param {Object} data - Data to broadcast
   * @param {string} stream - Stream identifier for filtering
   */
  broadcast(data, stream = null) {
    const message = {
      ...data,
      timestamp: new Date().toISOString()
    };

    let sentCount = 0;
    this.clients.forEach(ws => {
      // Check if client is subscribed to this stream
      if (stream && ws.subscriptions && !ws.subscriptions.has(stream)) {
        return;
      }

      if (ws.readyState === ws.OPEN) {
        try {
          ws.send(JSON.stringify(message));
          sentCount++;
        } catch (error) {
          logger.error('Error broadcasting WebSocket message', {
            service: 'websocket-server',
            clientId: ws.clientId,
            error: error.message
          });
        }
      }
    });

    logger.debug('WebSocket broadcast sent', {
      service: 'websocket-server',
      stream: stream,
      sentToClients: sentCount,
      totalClients: this.clients.size
    });
  }

  /**
   * Broadcast GPS location update
   * @param {Object} locationData - GPS location data
   */
  broadcastLocationUpdate(locationData) {
    this.broadcast({
      type: 'location_update',
      data: locationData
    }, 'locations');
  }

  /**
   * Broadcast device status update
   * @param {Object} deviceData - Device status data
   */
  broadcastDeviceUpdate(deviceData) {
    this.broadcast({
      type: 'device_update',
      data: deviceData
    }, 'devices');
  }

  /**
   * Broadcast system notification
   * @param {Object} notification - Notification data
   */
  broadcastNotification(notification) {
    this.broadcast({
      type: 'notification',
      data: notification
    }, 'notifications');
  }

  /**
   * Set up connection health monitoring
   */
  setupHealthMonitoring() {
    const interval = setInterval(() => {
      this.clients.forEach(ws => {
        if (!ws.isAlive) {
          logger.info('Terminating inactive WebSocket connection', {
            service: 'websocket-server',
            clientId: ws.clientId
          });
          return ws.terminate();
        }

        ws.isAlive = false;
        ws.ping();
      });
    }, 30000); // Check every 30 seconds

    this.wss.on('close', () => {
      clearInterval(interval);
    });
  }

  /**
   * Generate unique client ID
   * @returns {string} - Unique client identifier
   */
  generateClientId() {
    return `client_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Get server statistics
   * @returns {Object} - Server statistics
   */
  getStats() {
    return {
      isRunning: this.isRunning,
      clientCount: this.clients.size,
      uptime: this.wss ? Date.now() - this.startTime : 0
    };
  }

  /**
   * Gracefully stop the WebSocket server
   */
  async stop() {
    if (!this.wss) return;

    logger.info('Stopping WebSocket server...', {
      service: 'websocket-server'
    });

    // Notify all clients of shutdown
    this.broadcast({
      type: 'server_shutdown',
      message: 'Server is shutting down'
    });

    // Close all client connections
    this.clients.forEach(ws => {
      ws.close(1001, 'Server shutdown');
    });

    // Close the server
    return new Promise((resolve) => {
      this.wss.close(() => {
        this.isRunning = false;
        logger.info('WebSocket server stopped', {
          service: 'websocket-server'
        });
        resolve();
      });
    });
  }
}

export default WebSocketServerManager;
