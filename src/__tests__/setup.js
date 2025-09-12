import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { jest } from '@jest/globals';

// Mock Next.js dynamic imports
jest.mock('next/dynamic', () => {
  return function dynamic(importFunc, options = {}) {
    const { lazy, Suspense } = require('react');
    const Component = lazy(importFunc);
    
    return function DynamicComponent(props) {
      const { createElement } = require('react');
      return createElement(
        Suspense,
        { fallback: options.loading?.() || createElement('div', null, 'Loading...') },
        createElement(Component, props)
      );
    };
  };
});

// Mock Leaflet and React-Leaflet
jest.mock('leaflet', () => ({
  map: jest.fn(() => ({
    setView: jest.fn(),
    addLayer: jest.fn(),
    removeLayer: jest.fn(),
    on: jest.fn(),
    off: jest.fn(),
    remove: jest.fn(),
  })),
  tileLayer: jest.fn(() => ({
    addTo: jest.fn(),
  })),
  marker: jest.fn(() => ({
    addTo: jest.fn(),
    bindPopup: jest.fn(),
    setLatLng: jest.fn(),
  })),
  popup: jest.fn(),
  icon: jest.fn(),
  divIcon: jest.fn(),
  polyline: jest.fn(() => ({
    addTo: jest.fn(),
    setLatLngs: jest.fn(),
  })),
}));

jest.mock('react-leaflet', () => ({
  MapContainer: ({ children, ...props }) => (
    <div data-testid="map-container" {...props}>
      {children}
    </div>
  ),
  TileLayer: (props) => <div data-testid="tile-layer" {...props} />,
  Marker: ({ children, ...props }) => (
    <div data-testid="marker" {...props}>
      {children}
    </div>
  ),
  Popup: ({ children, ...props }) => (
    <div data-testid="popup" {...props}>
      {children}
    </div>
  ),
  Polyline: (props) => <div data-testid="polyline" {...props} />,
}));

// Mock API client
jest.mock('@/lib/api/client', () => ({
  apiClient: {
    getLatestLocation: jest.fn(),
    getLocationHistory: jest.fn(),
    getDevices: jest.fn(),
    getSystemInfo: jest.fn(),
    exportData: jest.fn(),
  }
}));

// Mock hooks
jest.mock('@/hooks/useGPS', () => ({
  useLatestLocation: jest.fn(),
  useLocationHistory: jest.fn(),
  useDevices: jest.fn(),
  useRealTimeGPS: jest.fn(),
}));

// Mock data generators for tests
export const mockLocation = {
  id: 'test-location-1',
  deviceId: 'TEST_DEVICE_001',
  timestamp: '2024-01-15T10:30:00.000Z',
  latitude: 51.5074,
  longitude: -0.1278,
  altitude: 85,
  speed: 25,
  heading: 180,
  accuracy: 8,
  satellites: 8,
  signalStrength: 85,
  batteryLevel: 75,
};

export const mockDevice = {
  deviceId: 'TEST_DEVICE_001',
  deviceName: 'Test GPS Tracker',
  isActive: true,
  lastSeen: '2024-01-15T10:30:00.000Z',
  totalLocations: 1543,
  batteryLevel: 75,
  signalStrength: 85,
  firmware: 'v2.1.3',
  imei: '123456789012345',
  carrier: 'Test Carrier',
  lastLocation: mockLocation,
};

export const mockLocationHistory = Array.from({ length: 10 }, (_, i) => ({
  ...mockLocation,
  id: `test-location-${i + 1}`,
  timestamp: new Date(Date.now() - i * 60000).toISOString(),
  latitude: mockLocation.latitude + (Math.random() - 0.5) * 0.01,
  longitude: mockLocation.longitude + (Math.random() - 0.5) * 0.01,
}));

// Test utilities
export const createMockHookReturnValue = (data, loading = false, error = null) => ({
  data,
  isLoading: loading,
  error,
  refetch: jest.fn(),
  isValidating: loading,
  mutate: jest.fn(),
});

export const renderWithProviders = (ui, options = {}) => {
  // You can add providers here if needed (Theme, Context, etc.)
  return render(ui, {
    ...options,
  });
};

// Custom matchers
expect.extend({
  toBeValidGPSCoordinate(received) {
    const { latitude, longitude } = received;
    const isValidLat = typeof latitude === 'number' && latitude >= -90 && latitude <= 90;
    const isValidLng = typeof longitude === 'number' && longitude >= -180 && longitude <= 180;
    
    if (isValidLat && isValidLng) {
      return {
        message: () => `expected ${received} not to be valid GPS coordinates`,
        pass: true,
      };
    } else {
      return {
        message: () => `expected ${received} to be valid GPS coordinates`,
        pass: false,
      };
    }
  },
  
  toHaveValidTimestamp(received) {
    const timestamp = received.timestamp || received;
    const date = new Date(timestamp);
    const isValid = !isNaN(date.getTime());
    
    if (isValid) {
      return {
        message: () => `expected ${timestamp} not to be a valid timestamp`,
        pass: true,
      };
    } else {
      return {
        message: () => `expected ${timestamp} to be a valid timestamp`,
        pass: false,
      };
    }
  },
});

// Global test setup
beforeEach(() => {
  // Clear all mocks before each test
  jest.clearAllMocks();
  
  // Reset any global state if needed
  localStorage.clear();
  sessionStorage.clear();
});

// Cleanup after all tests
afterAll(() => {
  jest.restoreAllMocks();
});
