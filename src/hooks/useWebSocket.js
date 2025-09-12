import { useEffect, useRef, useCallback, useState } from 'react';
import webSocketClient from '../lib/websocket/client';

/**
 * Custom React hook for WebSocket connection management
 * Provides real-time GPS tracking data via WebSocket instead of HTTP polling
 */
export function useWebSocket() {
  const [isConnected, setIsConnected] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState('disconnected');
  const [lastError, setLastError] = useState(null);
  const connectionListenerRef = useRef(null);
  const isMountedRef = useRef(true);

  // Connection status handler
  const handleConnectionStatus = useCallback((event) => {
    if (!isMountedRef.current) return;
    
    console.log('WebSocket status change:', event);
    setIsConnected(event.type === 'connected');
    setConnectionStatus(event.type);
    
    if (event.type === 'disconnected' && event.code !== 1000) {
      setLastError(`Connection lost: ${event.reason || 'Unknown reason'} (Code: ${event.code})`);
    } else if (event.type === 'connected') {
      setLastError(null);
    } else if (event.type === 'error') {
      setLastError(`Connection error: ${event.error?.message || 'WebSocket connection failed'}`);
    }
  }, []);

  // Initialize WebSocket connection
  useEffect(() => {
    connectionListenerRef.current = handleConnectionStatus;
    webSocketClient.onConnection(handleConnectionStatus);

    // Connect to WebSocket server
    webSocketClient.connect()
      .then(() => {
        if (isMountedRef.current) {
          // Subscribe to essential streams
          webSocketClient.subscribe(['locations', 'devices', 'notifications']);
        }
      })
      .catch((error) => {
        if (isMountedRef.current) {
          setLastError(`Failed to connect: ${error.message}`);
        }
      });

    // Cleanup on unmount
    return () => {
      isMountedRef.current = false;
      webSocketClient.offConnection(handleConnectionStatus);
    };
  }, [handleConnectionStatus]);

  // Get current WebSocket status
  const getStatus = useCallback(() => {
    return webSocketClient.getStatus();
  }, []);

  // Ping server to test connection
  const ping = useCallback(() => {
    webSocketClient.ping();
  }, []);

  // Manually disconnect
  const disconnect = useCallback(() => {
    webSocketClient.disconnect();
  }, []);

  return {
    isConnected,
    connectionStatus,
    lastError,
    getStatus,
    ping,
    disconnect
  };
}

/**
 * Custom React hook for subscribing to GPS location updates via WebSocket
 */
export function useLocationUpdates() {
  const [locations, setLocations] = useState([]);
  const [latestLocation, setLatestLocation] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const messageHandlerRef = useRef(null);
  const isMountedRef = useRef(true);

  // Handle location updates from WebSocket
  const handleLocationUpdate = useCallback((locationData, fullMessage) => {
    if (!isMountedRef.current) return;
    
    console.log('WebSocket location update received:', locationData);
    
    // Update latest location
    setLatestLocation(locationData);
    
    // Add to locations history (keep last 100)
    setLocations(prev => {
      const updated = [locationData, ...prev];
      return updated.slice(0, 100);
    });
    
    setIsLoading(false);
  }, []);

  useEffect(() => {
    messageHandlerRef.current = handleLocationUpdate;
    
    // Register WebSocket message handler
    webSocketClient.onMessage('location_update', handleLocationUpdate);
    
    // Subscribe to location stream if not already subscribed
    if (webSocketClient.getStatus().isConnected) {
      webSocketClient.subscribe(['locations']);
    }

    // Cleanup
    return () => {
      isMountedRef.current = false;
      webSocketClient.offMessage('location_update', handleLocationUpdate);
    };
  }, [handleLocationUpdate]);

  const clearLocations = useCallback(() => {
    setLocations([]);
    setLatestLocation(null);
  }, []);

  return {
    locations,
    latestLocation,
    isLoading,
    clearLocations
  };
}

/**
 * Custom React hook for subscribing to device status updates via WebSocket
 */
export function useDeviceUpdates() {
  const [devices, setDevices] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const messageHandlerRef = useRef(null);
  const isMountedRef = useRef(true);

  // Handle device updates from WebSocket
  const handleDeviceUpdate = useCallback((deviceData, fullMessage) => {
    if (!isMountedRef.current) return;
    
    console.log('WebSocket device update received:', deviceData);
    
    // Update device in list or add if new
    setDevices(prev => {
      const deviceIndex = prev.findIndex(d => d.deviceSerial === deviceData.deviceSerial);
      if (deviceIndex >= 0) {
        // Update existing device
        const updated = [...prev];
        updated[deviceIndex] = { ...updated[deviceIndex], ...deviceData };
        return updated;
      } else {
        // Add new device
        return [...prev, deviceData];
      }
    });
    
    setIsLoading(false);
  }, []);

  useEffect(() => {
    messageHandlerRef.current = handleDeviceUpdate;
    
    // Register WebSocket message handler
    webSocketClient.onMessage('device_update', handleDeviceUpdate);
    
    // Subscribe to device stream if not already subscribed
    if (webSocketClient.getStatus().isConnected) {
      webSocketClient.subscribe(['devices']);
    }

    // Cleanup
    return () => {
      isMountedRef.current = false;
      webSocketClient.offMessage('device_update', handleDeviceUpdate);
    };
  }, [handleDeviceUpdate]);

  const clearDevices = useCallback(() => {
    setDevices([]);
  }, []);

  return {
    devices,
    isLoading,
    clearDevices
  };
}

/**
 * Custom React hook for subscribing to system notifications via WebSocket
 */
export function useNotifications() {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const messageHandlerRef = useRef(null);
  const isMountedRef = useRef(true);

  // Handle notifications from WebSocket
  const handleNotification = useCallback((notificationData, fullMessage) => {
    if (!isMountedRef.current) return;
    
    console.log('WebSocket notification received:', notificationData);
    
    const notification = {
      id: Date.now() + Math.random(),
      ...notificationData,
      timestamp: fullMessage.timestamp || new Date().toISOString(),
      read: false
    };
    
    setNotifications(prev => [notification, ...prev.slice(0, 49)]); // Keep last 50
    setUnreadCount(prev => prev + 1);
  }, []);

  useEffect(() => {
    messageHandlerRef.current = handleNotification;
    
    // Register WebSocket message handler
    webSocketClient.onMessage('notification', handleNotification);
    
    // Subscribe to notification stream if not already subscribed
    if (webSocketClient.getStatus().isConnected) {
      webSocketClient.subscribe(['notifications']);
    }

    // Cleanup
    return () => {
      isMountedRef.current = false;
      webSocketClient.offMessage('notification', handleNotification);
    };
  }, [handleNotification]);

  const markAsRead = useCallback((notificationId) => {
    setNotifications(prev => 
      prev.map(notification => 
        notification.id === notificationId 
          ? { ...notification, read: true }
          : notification
      )
    );
    setUnreadCount(prev => Math.max(0, prev - 1));
  }, []);

  const markAllAsRead = useCallback(() => {
    setNotifications(prev => 
      prev.map(notification => ({ ...notification, read: true }))
    );
    setUnreadCount(0);
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
    setUnreadCount(0);
  }, []);

  return {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    clearNotifications
  };
}
