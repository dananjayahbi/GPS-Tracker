'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { gpsApi, apiHelpers } from '../lib/api/client';

/**
 * Hook for fetching and managing latest location data
 * @param {string} deviceSerial - Optional device serial filter
 * @param {number} refreshInterval - Refresh interval in milliseconds (default: 30000)
 * @returns {Object} { location, loading, error, refetch }
 */
export const useLatestLocation = (deviceSerial = null, refreshInterval = 30000) => {
  const [location, setLocation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const intervalRef = useRef(null);

  const fetchLocation = useCallback(async () => {
    try {
      setError(null);
      const data = await apiHelpers.getLatestLocationSafe(deviceSerial);
      setLocation(data);
    } catch (err) {
      setError(apiHelpers.formatError(err));
    } finally {
      setLoading(false);
    }
  }, [deviceSerial]);

  useEffect(() => {
    fetchLocation();

    if (refreshInterval > 0) {
      intervalRef.current = setInterval(fetchLocation, refreshInterval);
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [fetchLocation, refreshInterval]);

  return {
    location,
    loading,
    error,
    refetch: fetchLocation
  };
};

/**
 * Hook for fetching location history with pagination
 * @param {Object} initialParams - Initial query parameters
 * @returns {Object} { locations, pagination, loading, error, loadMore, refetch, updateParams }
 */
export const useLocationHistory = (initialParams = {}) => {
  const [locations, setLocations] = useState([]);
  const [pagination, setPagination] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [params, setParams] = useState(initialParams);

  const fetchLocations = useCallback(async (isLoadMore = false) => {
    try {
      if (!isLoadMore) {
        setLoading(true);
        setError(null);
      } else {
        setLoadingMore(true);
      }

      const currentParams = isLoadMore 
        ? { ...params, offset: locations.length }
        : params;

      const result = await apiHelpers.getLocationHistorySafe(currentParams);
      
      if (result.error) {
        setError(result.error);
      } else {
        if (isLoadMore) {
          setLocations(prev => [...prev, ...result.locations]);
        } else {
          setLocations(result.locations);
        }
        setPagination(result.pagination);
      }
    } catch (err) {
      setError(apiHelpers.formatError(err));
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [params, locations.length]);

  const loadMore = useCallback(() => {
    if (pagination.hasMore && !loadingMore) {
      fetchLocations(true);
    }
  }, [fetchLocations, pagination.hasMore, loadingMore]);

  const updateParams = useCallback((newParams) => {
    setParams({ ...params, ...newParams });
    setLocations([]);
  }, [params]);

  useEffect(() => {
    fetchLocations();
  }, [params]);

  return {
    locations,
    pagination,
    loading,
    loadingMore,
    error,
    loadMore,
    refetch: () => fetchLocations(false),
    updateParams
  };
};

/**
 * Hook for fetching device list
 * @param {Object} initialParams - Initial query parameters
 * @param {number} refreshInterval - Refresh interval in milliseconds (default: 60000)
 * @returns {Object} { devices, summary, loading, error, refetch }
 */
export const useDevices = (initialParams = {}, refreshInterval = 60000) => {
  const [devices, setDevices] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const intervalRef = useRef(null);

  const fetchDevices = useCallback(async () => {
    try {
      setError(null);
      const result = await apiHelpers.getDeviceListSafe(initialParams);
      
      if (result.error) {
        setError(result.error);
      } else {
        setDevices(result.devices);
        setSummary(result.summary);
      }
    } catch (err) {
      setError(apiHelpers.formatError(err));
    } finally {
      setLoading(false);
    }
  }, [initialParams]);

  useEffect(() => {
    fetchDevices();

    if (refreshInterval > 0) {
      intervalRef.current = setInterval(fetchDevices, refreshInterval);
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [fetchDevices, refreshInterval]);

  return {
    devices,
    summary,
    loading,
    error,
    refetch: fetchDevices
  };
};

/**
 * Hook for fetching device route/track data
 * @param {string} deviceSerial - Device serial number
 * @param {Object} params - Query parameters
 * @returns {Object} { route, loading, error, refetch }
 */
export const useDeviceRoute = (deviceSerial, params = {}) => {
  const [route, setRoute] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchRoute = useCallback(async () => {
    if (!deviceSerial) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      
      const response = await gpsApi.devices.getRoute(deviceSerial, params);
      setRoute(response.data?.data || null);
    } catch (err) {
      setError(apiHelpers.formatError(err));
    } finally {
      setLoading(false);
    }
  }, [deviceSerial, params]);

  useEffect(() => {
    fetchRoute();
  }, [fetchRoute]);

  return {
    route,
    loading,
    error,
    refetch: fetchRoute
  };
};

/**
 * Hook for fetching system statistics
 * @param {number} refreshInterval - Refresh interval in milliseconds (default: 30000)
 * @returns {Object} { stats, loading, error, refetch }
 */
export const useSystemStats = (refreshInterval = 30000) => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const intervalRef = useRef(null);

  const fetchStats = useCallback(async () => {
    try {
      setError(null);
      const response = await gpsApi.system.getStats();
      setStats(response.data?.data || null);
    } catch (err) {
      setError(apiHelpers.formatError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();

    if (refreshInterval > 0) {
      intervalRef.current = setInterval(fetchStats, refreshInterval);
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [fetchStats, refreshInterval]);

  return {
    stats,
    loading,
    error,
    refetch: fetchStats
  };
};

/**
 * Hook for managing real-time GPS updates with WebSocket-like polling
 * @param {Object} options - Configuration options
 * @returns {Object} { isConnected, connectionStatus, lastUpdate, error, connect, disconnect }
 */
export const useRealTimeGPS = (options = {}) => {
  const {
    deviceSerial = null,
    interval = 10000, // 10 seconds
    autoConnect = true,
    onLocationUpdate = null
  } = options;

  const [isConnected, setIsConnected] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState('disconnected'); // disconnected, connecting, connected, error
  const [lastUpdate, setLastUpdate] = useState(null);
  const [error, setError] = useState(null);
  const intervalRef = useRef(null);

  const pollForUpdates = useCallback(async () => {
    try {
      const location = await apiHelpers.getLatestLocationSafe(deviceSerial);
      
      if (location) {
        setLastUpdate(new Date());
        setConnectionStatus('connected');
        
        if (onLocationUpdate) {
          onLocationUpdate(location);
        }
      }
      
      setError(null);
    } catch (err) {
      setError(apiHelpers.formatError(err));
      setConnectionStatus('error');
    }
  }, [deviceSerial, onLocationUpdate]);

  const connect = useCallback(() => {
    if (isConnected) return;

    setIsConnected(true);
    setConnectionStatus('connecting');
    
    // Start polling
    pollForUpdates();
    intervalRef.current = setInterval(pollForUpdates, interval);
  }, [isConnected, pollForUpdates, interval]);

  const disconnect = useCallback(() => {
    setIsConnected(false);
    setConnectionStatus('disconnected');
    
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (autoConnect) {
      connect();
    }

    return () => {
      disconnect();
    };
  }, [autoConnect, connect, disconnect]);

  return {
    isConnected,
    connectionStatus,
    lastUpdate,
    error,
    connect,
    disconnect
  };
};

/**
 * Hook for managing GPS data export
 * @returns {Object} { exportData, isExporting, error }
 */
export const useGPSExport = () => {
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState(null);

  const exportData = useCallback(async (params = {}, filename = null) => {
    setIsExporting(true);
    setError(null);

    try {
      const defaultFilename = `gps-export-${new Date().toISOString().split('T')[0]}.${params.format || 'json'}`;
      const success = await apiHelpers.downloadExport(params, filename || defaultFilename);
      
      if (!success) {
        setError('Failed to download export file');
      }
    } catch (err) {
      setError(apiHelpers.formatError(err));
    } finally {
      setIsExporting(false);
    }
  }, []);

  return {
    exportData,
    isExporting,
    error
  };
};
