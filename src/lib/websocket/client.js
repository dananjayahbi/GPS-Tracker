/**
 * WebSocket client for real-time GPS tracking communication
 * Replaces excessive HTTP polling with efficient WebSocket connections
 */
class WebSocketClient {
  constructor() {
    this.ws = null;
    this.isConnected = false;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 1000; // Start with 1 second
    this.subscriptions = new Set();
    this.messageHandlers = new Map();
    this.connectionListeners = new Set();
    this.debug = process.env.NODE_ENV === 'development';
  }

  /**
   * Connect to WebSocket server
   * @param {string} url - WebSocket server URL
   */
  connect(url = 'ws://localhost:3001') {
    if (this.isConnected) {
      this.log('Already connected to WebSocket server');
      return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
      try {
        // Validate URL format
        if (!url.startsWith('ws://') && !url.startsWith('wss://')) {
          throw new Error(`Invalid WebSocket URL format: ${url}`);
        }

        this.log(`Connecting to WebSocket server: ${url}`);
        this.log(`Browser WebSocket support: ${typeof WebSocket !== 'undefined'}`);
        this.ws = new WebSocket(url);

        this.ws.onopen = () => {
          this.isConnected = true;
          this.reconnectAttempts = 0;
          this.reconnectDelay = 1000;
          this.log('WebSocket connected successfully');
          
          // Notify connection listeners
          this.connectionListeners.forEach(listener => {
            try {
              listener({ type: 'connected', timestamp: new Date().toISOString() });
            } catch (error) {
              console.error('Error in connection listener:', error);
            }
          });

          // Resubscribe to previously subscribed streams
          if (this.subscriptions.size > 0) {
            this.subscribe(Array.from(this.subscriptions));
          }

          resolve();
        };

        this.ws.onmessage = (event) => {
          this.handleMessage(event.data);
        };

        this.ws.onclose = (event) => {
          this.isConnected = false;
          this.log(`WebSocket closed: ${event.code} - ${event.reason}`);
          
          // Notify connection listeners
          this.connectionListeners.forEach(listener => {
            try {
              listener({ 
                type: 'disconnected', 
                code: event.code, 
                reason: event.reason,
                timestamp: new Date().toISOString()
              });
            } catch (error) {
              console.error('Error in connection listener:', error);
            }
          });

          // Attempt to reconnect if not a manual close
          if (event.code !== 1000 && this.reconnectAttempts < this.maxReconnectAttempts) {
            this.attemptReconnect(url);
          }
        };

        this.ws.onerror = (error) => {
          this.log('WebSocket error occurred:', error);
          this.log('WebSocket readyState:', this.ws ? this.ws.readyState : 'no socket');
          this.log('Connection details:', { url, isConnected: this.isConnected });
          
          // Notify connection listeners about error
          this.connectionListeners.forEach(listener => {
            try {
              listener({ 
                type: 'error', 
                error: error,
                timestamp: new Date().toISOString()
              });
            } catch (listenerError) {
              console.error('Error in connection listener:', listenerError);
            }
          });
          
          reject(error);
        };

      } catch (error) {
        this.log('Failed to create WebSocket connection:', error);
        reject(error);
      }
    });
  }

  /**
   * Attempt to reconnect to WebSocket server
   * @param {string} url - WebSocket server URL
   */
  attemptReconnect(url) {
    this.reconnectAttempts++;
    const delay = Math.min(this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1), 30000);
    
    this.log(`Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts}) in ${delay}ms`);
    
    setTimeout(() => {
      this.connect(url).catch(error => {
        this.log('Reconnection failed:', error);
      });
    }, delay);
  }

  /**
   * Handle incoming WebSocket messages
   * @param {string} data - Raw message data
   */
  handleMessage(data) {
    try {
      const message = JSON.parse(data);
      this.log('WebSocket message received:', message.type);

      // Handle system messages
      switch (message.type) {
        case 'connection':
          this.log('Connection acknowledged by server');
          break;
        case 'pong':
          this.log('Pong received from server');
          break;
        case 'subscribed':
          this.log('Subscribed to streams:', message.streams);
          break;
        case 'unsubscribed':
          this.log('Unsubscribed from streams:', message.streams);
          break;
        case 'server_shutdown':
          this.log('Server is shutting down:', message.message);
          break;
        default:
          // Handle data messages
          this.notifyHandlers(message.type, message);
      }

    } catch (error) {
      this.log('Error parsing WebSocket message:', error, data);
    }
  }

  /**
   * Subscribe to data streams
   * @param {string[]} streams - Array of stream names
   */
  subscribe(streams) {
    if (!this.isConnected) {
      // Store subscriptions for when we connect
      streams.forEach(stream => this.subscriptions.add(stream));
      this.log('Stored subscriptions for when connected:', streams);
      return;
    }

    streams.forEach(stream => this.subscriptions.add(stream));
    
    this.send({
      type: 'subscribe',
      streams: streams
    });

    this.log('Subscribed to streams:', streams);
  }

  /**
   * Unsubscribe from data streams
   * @param {string[]} streams - Array of stream names
   */
  unsubscribe(streams) {
    streams.forEach(stream => this.subscriptions.delete(stream));
    
    if (this.isConnected) {
      this.send({
        type: 'unsubscribe',
        streams: streams
      });
    }

    this.log('Unsubscribed from streams:', streams);
  }

  /**
   * Register message handler for specific message type
   * @param {string} type - Message type
   * @param {Function} handler - Handler function
   */
  onMessage(type, handler) {
    if (!this.messageHandlers.has(type)) {
      this.messageHandlers.set(type, new Set());
    }
    this.messageHandlers.get(type).add(handler);
    this.log(`Registered handler for message type: ${type}`);
  }

  /**
   * Remove message handler
   * @param {string} type - Message type
   * @param {Function} handler - Handler function
   */
  offMessage(type, handler) {
    if (this.messageHandlers.has(type)) {
      this.messageHandlers.get(type).delete(handler);
    }
  }

  /**
   * Register connection status listener
   * @param {Function} listener - Listener function
   */
  onConnection(listener) {
    this.connectionListeners.add(listener);
  }

  /**
   * Remove connection status listener
   * @param {Function} listener - Listener function
   */
  offConnection(listener) {
    this.connectionListeners.delete(listener);
  }

  /**
   * Notify registered handlers of incoming messages
   * @param {string} type - Message type
   * @param {Object} message - Full message object
   */
  notifyHandlers(type, message) {
    if (this.messageHandlers.has(type)) {
      this.messageHandlers.get(type).forEach(handler => {
        try {
          handler(message.data, message);
        } catch (error) {
          console.error(`Error in message handler for ${type}:`, error);
        }
      });
    }
  }

  /**
   * Send message to WebSocket server
   * @param {Object} data - Data to send
   */
  send(data) {
    if (!this.isConnected || !this.ws) {
      this.log('Cannot send message - not connected', data);
      return false;
    }

    try {
      this.ws.send(JSON.stringify(data));
      return true;
    } catch (error) {
      this.log('Error sending WebSocket message:', error);
      return false;
    }
  }

  /**
   * Send ping to server to test connection
   */
  ping() {
    this.send({ type: 'ping', timestamp: new Date().toISOString() });
  }

  /**
   * Get connection status
   * @returns {Object} Connection status information
   */
  getStatus() {
    return {
      isConnected: this.isConnected,
      reconnectAttempts: this.reconnectAttempts,
      subscriptions: Array.from(this.subscriptions),
      readyState: this.ws ? this.ws.readyState : null
    };
  }

  /**
   * Disconnect from WebSocket server
   */
  disconnect() {
    if (this.ws) {
      this.log('Manually disconnecting from WebSocket server');
      this.ws.close(1000, 'Manual disconnect');
      this.ws = null;
    }
    this.isConnected = false;
    this.reconnectAttempts = this.maxReconnectAttempts; // Prevent auto-reconnect
  }

  /**
   * Log debug messages (only in development)
   * @param {...any} args - Arguments to log
   */
  log(...args) {
    if (this.debug) {
      console.log('[WebSocket]', ...args);
    }
  }
}

// Create singleton instance
const webSocketClient = new WebSocketClient();

export default webSocketClient;
