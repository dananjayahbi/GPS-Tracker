import axios from 'axios';

// Create axios instance with default configuration
const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api/v1',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor
api.interceptors.request.use(
  (config) => {
    // Add API key if available
    const apiKey = process.env.NEXT_PUBLIC_API_KEY;
    if (apiKey) {
      config.headers['X-API-Key'] = apiKey;
    }
    
    // Add timestamp
    config.headers['X-Request-Time'] = new Date().toISOString();
    
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    // Handle common errors
    if (error.response) {
      // Server responded with error status
      const { status, data } = error.response;
      
      switch (status) {
        case 401:
          console.error('Unauthorized access');
          break;
        case 403:
          console.error('Forbidden access');
          break;
        case 404:
          console.error('Resource not found');
          break;
        case 429:
          console.error('Rate limit exceeded');
          break;
        case 500:
          console.error('Server error');
          break;
        default:
          console.error('API error:', data?.message || error.message);
      }
    } else if (error.request) {
      // Network error
      console.error('Network error:', error.message);
    } else {
      console.error('Request error:', error.message);
    }
    
    return Promise.reject(error);
  }
);

// API client functions
export const gpsApi = {
  // Location endpoints
  locations: {
    /**
     * Get location history with pagination
     * @param {Object} params - Query parameters
     * @returns {Promise}
     */
    getHistory: (params = {}) => {
      return api.get('/locations', { params });
    },

    /**
     * Get latest location
     * @param {string} deviceSerial - Optional device serial filter
     * @returns {Promise}
     */
    getLatest: (deviceSerial = null) => {
      const params = deviceSerial ? { deviceSerial } : {};
      return api.get('/locations/latest', { params });
    },

    /**
     * Get location statistics
     * @param {Object} params - Query parameters
     * @returns {Promise}
     */
    getStats: (params = {}) => {
      return api.get('/locations/stats', { params });
    },

    /**
     * Export location data
     * @param {Object} params - Export parameters
     * @returns {Promise}
     */
    export: (params = {}) => {
      return api.get('/locations/export', { 
        params,
        responseType: 'blob' // For file download
      });
    },

    /**
     * Add new location (internal use)
     * @param {Object} locationData - Location data
     * @returns {Promise}
     */
    create: (locationData) => {
      return api.post('/locations', locationData);
    }
  },

  // Device endpoints
  devices: {
    /**
     * Get list of tracked devices
     * @param {Object} params - Query parameters
     * @returns {Promise}
     */
    getList: (params = {}) => {
      return api.get('/devices', { params });
    },

    /**
     * Get specific device information
     * @param {string} serial - Device serial number
     * @param {Object} params - Query parameters
     * @returns {Promise}
     */
    getInfo: (serial, params = {}) => {
      return api.get(`/devices/${serial}`, { params });
    },

    /**
     * Get device route/track
     * @param {string} serial - Device serial number
     * @param {Object} params - Query parameters
     * @returns {Promise}
     */
    getRoute: (serial, params = {}) => {
      return api.get(`/devices/${serial}/route`, { params });
    }
  },

  // System endpoints
  system: {
    /**
     * Get system health
     * @returns {Promise}
     */
    getHealth: () => {
      return api.get('/system/health');
    },

    /**
     * Get system statistics
     * @returns {Promise}
     */
    getStats: () => {
      return api.get('/system/stats');
    },

    /**
     * Get system configuration
     * @returns {Promise}
     */
    getConfig: () => {
      return api.get('/system/config');
    },

    /**
     * Cleanup old data
     * @param {Object} params - Cleanup parameters
     * @returns {Promise}
     */
    cleanup: (params = {}) => {
      return api.post('/system/cleanup', params);
    }
  },

  // Utility functions
  utils: {
    /**
     * Test API connectivity
     * @returns {Promise}
     */
    testConnection: () => {
      return api.get('/health');
    },

    /**
     * Get API documentation
     * @returns {Promise}
     */
    getDocs: () => {
      return api.get('/docs');
    }
  }
};

// Helper functions for common operations
export const apiHelpers = {
  /**
   * Fetch latest location with error handling
   * @param {string} deviceSerial - Optional device serial
   * @returns {Promise<Object|null>}
   */
  async getLatestLocationSafe(deviceSerial = null) {
    try {
      const response = await gpsApi.locations.getLatest(deviceSerial);
      return response.data?.data || null;
    } catch (error) {
      // Log as warning instead of error for non-critical failures
      if (error.code === 'NETWORK_ERROR' || error.message === 'Network Error') {
        console.warn('Cannot connect to location service (fallback to WebSocket data)');
      } else {
        console.warn('Failed to fetch latest location (non-critical):', error.message);
      }
      return null;
    }
  },

  /**
   * Fetch location history with error handling
   * @param {Object} params - Query parameters
   * @returns {Promise<Object>}
   */
  async getLocationHistorySafe(params = {}) {
    try {
      const response = await gpsApi.locations.getHistory(params);
      return {
        locations: response.data?.data || [],
        pagination: response.data?.pagination || {},
        error: null
      };
    } catch (error) {
      // Handle different types of errors more gracefully
      let errorMessage = 'Failed to fetch location history';
      
      if (error.code === 'NETWORK_ERROR' || error.message === 'Network Error') {
        errorMessage = 'Cannot connect to server. Please check if the backend is running.';
      } else if (error.response?.status === 404) {
        errorMessage = 'Location service not found';
      } else if (error.response?.status >= 500) {
        errorMessage = 'Server error. Please try again later.';
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      console.warn('Location history fetch failed (non-critical):', errorMessage);
      return {
        locations: [],
        pagination: {},
        error: errorMessage
      };
    }
  },

  /**
   * Fetch device list with error handling
   * @param {Object} params - Query parameters
   * @returns {Promise<Object>}
   */
  async getDeviceListSafe(params = {}) {
    try {
      const response = await gpsApi.devices.getList(params);
      return {
        devices: response.data?.data?.devices || [],
        summary: response.data?.data?.summary || {},
        error: null
      };
    } catch (error) {
      console.error('Failed to fetch device list:', error);
      return {
        devices: [],
        summary: {},
        error: error.message
      };
    }
  },

  /**
   * Download exported data
   * @param {Object} params - Export parameters
   * @param {string} filename - Filename for download
   */
  async downloadExport(params = {}, filename = 'gps-export.json') {
    try {
      const response = await gpsApi.locations.export(params);
      
      // Create blob and download
      const blob = new Blob([response.data], { 
        type: response.headers['content-type'] 
      });
      
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      return true;
    } catch (error) {
      console.error('Failed to download export:', error);
      return false;
    }
  },

  /**
   * Format error message for display
   * @param {Error} error - Error object
   * @returns {string}
   */
  formatError(error) {
    if (error.response?.data?.message) {
      return error.response.data.message;
    } else if (error.message) {
      return error.message;
    } else {
      return 'An unknown error occurred';
    }
  }
};

export default api;
