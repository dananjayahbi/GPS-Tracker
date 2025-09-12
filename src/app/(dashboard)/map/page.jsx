'use client';

import { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { useLocationHistory, useDevices } from '@/hooks/useGPS';
import { useWebSocket, useLocationUpdates } from '@/hooks/useWebSocket';

// Dynamically import the map component to avoid SSR issues
const GPSMap = dynamic(() => import('@/components/gps/GPSMap'), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-full bg-gray-100 dark:bg-gray-800">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
        <p className="text-gray-600 dark:text-gray-400">Loading map...</p>
      </div>
    </div>
  )
});

export default function MapPage() {
  const [selectedDevice, setSelectedDevice] = useState('all');
  const [timeRange, setTimeRange] = useState('24h');
  const [showRoutes, setShowRoutes] = useState(true);
  const [isRealTimeEnabled, setIsRealTimeEnabled] = useState(true);
  const [showControls, setShowControls] = useState(true);

  // WebSocket connection for real-time updates
  const { isConnected, connectionStatus, lastError } = useWebSocket();
  const { locations: realtimeLocations, latestLocation } = useLocationUpdates();

  // Fetch historical location data and devices
  const { locations: historicalLocations, isLoading: locationsLoading, error: locationsError } = useLocationHistory({
    deviceId: selectedDevice === 'all' ? null : selectedDevice,
    limit: 1000,
    timeRange
  });

  const { devices, isLoading: devicesLoading } = useDevices();

  // Combine historical and real-time locations
  const allLocations = [
    ...(realtimeLocations || []),
    ...(historicalLocations || [])
  ].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  // Filter locations based on selected device
  const filteredLocations = selectedDevice === 'all' 
    ? allLocations 
    : allLocations?.filter(loc => loc.deviceSerial === selectedDevice || loc.deviceId === selectedDevice) || [];

  return (
    <div className="h-screen flex flex-col bg-gray-900">
      {/* WebSocket Status Indicator */}
      {!isConnected && (
        <div className="bg-yellow-500 text-yellow-900 px-4 py-2 text-sm text-center">
          WebSocket {connectionStatus === 'disconnected' ? 'disconnected' : 'connecting'} - Using cached data
          {lastError && ` (${lastError})`}
        </div>
      )}

      {/* Header Controls */}
      {showControls && (
        <div className="bg-white dark:bg-gray-800 shadow-lg z-10 relative">
          <div className="px-6 py-4">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              {/* Title */}
              <div>
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                  GPS Map View
                </h1>
                <p className="text-gray-600 dark:text-gray-400">
                  Full-screen interactive tracking map
                </p>
              </div>

              {/* Controls */}
              <div className="flex flex-wrap items-center gap-4">
                {/* Device Filter */}
                <div className="flex items-center space-x-2">
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Device:
                  </label>
                  <select
                    value={selectedDevice}
                    onChange={(e) => setSelectedDevice(e.target.value)}
                    className="px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="all">All Devices</option>
                    {devices?.map((device, index) => (
                      <option key={device.deviceId || index} value={device.deviceId || `device-${index}`}>
                        {device.deviceName || `Device ${device.deviceId || index + 1}`}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Time Range Filter */}
                <div className="flex items-center space-x-2">
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Time:
                  </label>
                  <select
                    value={timeRange}
                    onChange={(e) => setTimeRange(e.target.value)}
                    className="px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="1h">Last Hour</option>
                    <option value="6h">Last 6 Hours</option>
                    <option value="24h">Last 24 Hours</option>
                    <option value="7d">Last 7 Days</option>
                    <option value="30d">Last 30 Days</option>
                  </select>
                </div>

                {/* Map Options */}
                <div className="flex items-center space-x-4">
                  <label className="flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showRoutes}
                      onChange={(e) => setShowRoutes(e.target.checked)}
                      className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 dark:focus:ring-blue-600 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600"
                    />
                    <span className="ml-2 text-sm font-medium text-gray-900 dark:text-gray-300">
                      Show Routes
                    </span>
                  </label>

                  <label className="flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isRealTimeEnabled}
                      onChange={(e) => setIsRealTimeEnabled(e.target.checked)}
                      className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 dark:focus:ring-blue-600 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600"
                    />
                    <span className="ml-2 text-sm font-medium text-gray-900 dark:text-gray-300">
                      Real-time
                    </span>
                  </label>
                </div>

                {/* Toggle Controls Button */}
                <button
                  onClick={() => setShowControls(false)}
                  className="p-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700"
                  title="Hide controls"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Status Bar */}
            <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
              <div className="flex items-center space-x-6 text-sm text-gray-600 dark:text-gray-400">
                <div className="flex items-center space-x-2">
                  <div className={`w-3 h-3 rounded-full ${isRealTimeEnabled ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`}></div>
                  <span>{isRealTimeEnabled ? 'Live Updates' : 'Static View'}</span>
                </div>
                <div>
                  Showing: {filteredLocations?.length || 0} locations
                </div>
                <div>
                  Devices: {selectedDevice === 'all' ? (devices?.length || 0) : 1}
                </div>
              </div>

              {locationsError && (
                <div className="flex items-center space-x-2 text-red-600 dark:text-red-400">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.464 0L4.35 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                  <span className="text-sm">Error loading data</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Floating Controls Toggle (when hidden) */}
      {!showControls && (
        <button
          onClick={() => setShowControls(true)}
          className="absolute top-4 left-4 z-20 p-3 bg-white dark:bg-gray-800 shadow-lg rounded-lg text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
          title="Show controls"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
      )}

      {/* Map Container */}
      <div className="flex-1 relative">
        {locationsLoading ? (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-100 dark:bg-gray-800">
            <div className="text-center">
              <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-500 mx-auto mb-4"></div>
              <p className="text-gray-600 dark:text-gray-400">Loading GPS data...</p>
            </div>
          </div>
        ) : locationsError ? (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-100 dark:bg-gray-800">
            <div className="text-center">
              <svg className="w-16 h-16 text-red-500 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.464 0L4.35 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
              <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                Unable to load GPS data
              </h3>
              <p className="text-gray-600 dark:text-gray-400 mb-4">
                {locationsError}
              </p>
              <button
                onClick={() => window.location.reload()}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              >
                Retry
              </button>
            </div>
          </div>
        ) : (
          <GPSMap
            locations={filteredLocations || []}
            showRoutes={showRoutes}
            centerOnLocation={true}
            height="100%"
            fullScreen={true}
            enableDrawing={false}
            showScale={true}
            showMiniMap={true}
          />
        )}
      </div>

      {/* Floating Stats Panel */}
      <div className="absolute bottom-4 right-4 z-10 bg-white dark:bg-gray-800 shadow-lg rounded-lg p-4 max-w-xs">
        <h3 className="font-semibold text-gray-900 dark:text-white mb-2">
          Map Statistics
        </h3>
        <div className="space-y-1 text-sm text-gray-600 dark:text-gray-400">
          <div className="flex justify-between">
            <span>Total Points:</span>
            <span className="font-medium text-gray-900 dark:text-white">
              {filteredLocations?.length || 0}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Time Range:</span>
            <span className="font-medium text-gray-900 dark:text-white">
              {timeRange}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Device Filter:</span>
            <span className="font-medium text-gray-900 dark:text-white">
              {selectedDevice === 'all' ? 'All' : selectedDevice}
            </span>
          </div>
          {filteredLocations && filteredLocations.length > 0 && (
            <div className="flex justify-between">
              <span>Latest Update:</span>
              <span className="font-medium text-gray-900 dark:text-white">
                {new Date(filteredLocations[0]?.timestamp).toLocaleTimeString()}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
