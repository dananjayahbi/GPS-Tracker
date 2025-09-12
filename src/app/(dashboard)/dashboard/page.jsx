'use client';

import { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { useLatestLocation, useDevices } from '@/hooks/useGPS';
import { useWebSocket, useLocationUpdates, useDeviceUpdates, useNotifications } from '@/hooks/useWebSocket';
import GPSInfoPanel from '@/components/gps/GPSInfoPanel';
import DeviceConnectionStatus from '@/components/gps/DeviceConnectionStatus';
import DeviceSetupGuide from '@/components/gps/DeviceSetupGuide';

// Dynamically import the map component to avoid SSR issues
const GPSMap = dynamic(() => import('@/components/gps/GPSMap'), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-full bg-gray-100 dark:bg-gray-800 rounded-lg">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
        <p className="text-gray-600 dark:text-gray-400">Loading map...</p>
      </div>
    </div>
  )
});

export default function DashboardPage() {
  // WebSocket connections for real-time updates
  const { isConnected, connectionStatus, lastError } = useWebSocket();
  const { latestLocation: realtimeLocation } = useLocationUpdates();
  const { devices: realtimeDevices } = useDeviceUpdates();
  const { notifications, unreadCount } = useNotifications();

  // Fallback to HTTP for historical data
  const { location: fallbackLocation, isLoading: locationLoading, error: locationError } = useLatestLocation();
  const { devices: fallbackDevices, isLoading: devicesLoading } = useDevices();

  // Use real-time data if available, otherwise fallback to HTTP
  const latestLocation = realtimeLocation || fallbackLocation;
  const devices = (realtimeDevices && realtimeDevices.length > 0) ? realtimeDevices : fallbackDevices;

  // Dashboard state
  const [isRealTimeEnabled, setIsRealTimeEnabled] = useState(true);
  const [refreshInterval, setRefreshInterval] = useState(5000); // 5 seconds default
  const [showSetupGuide, setShowSetupGuide] = useState(false);
  
  // Dashboard statistics
  const [stats, setStats] = useState({
    totalLocations: 0,
    activeDevices: 0,
    lastUpdate: null,
    avgSpeed: 0
  });

  useEffect(() => {
    if (devices) {
      setStats(prevStats => ({
        ...prevStats,
        activeDevices: devices.filter(device => device.isActive).length
      }));
    }
  }, [devices]);

  useEffect(() => {
    if (latestLocation) {
      setStats(prevStats => ({
        ...prevStats,
        lastUpdate: new Date(latestLocation.timestamp),
        avgSpeed: latestLocation.speed || 0
      }));
    }
  }, [latestLocation]);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            GPS Tracking Dashboard
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            Real-time location tracking and monitoring
          </p>
        </div>

        {/* Device Connection Status */}
        <DeviceConnectionStatus 
          className="mb-8"
          onSetupGuide={() => setShowSetupGuide(true)}
        />

        {/* Setup Guide Modal */}
        {showSetupGuide && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="max-w-4xl w-full max-h-[90vh] overflow-y-auto">
              <DeviceSetupGuide 
                isOpen={showSetupGuide}
                onClose={() => setShowSetupGuide(false)}
              />
            </div>
          </div>
        )}

        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
            <div className="flex items-center">
              <div className="p-3 bg-blue-100 dark:bg-blue-900 rounded-full">
                <svg className="w-6 h-6 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Total Locations</p>
                <p className="text-2xl font-semibold text-gray-900 dark:text-white">
                  {stats.totalLocations.toLocaleString()}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
            <div className="flex items-center">
              <div className="p-3 bg-green-100 dark:bg-green-900 rounded-full">
                <svg className="w-6 h-6 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Active Devices</p>
                <p className="text-2xl font-semibold text-gray-900 dark:text-white">
                  {stats.activeDevices}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
            <div className="flex items-center">
              <div className="p-3 bg-yellow-100 dark:bg-yellow-900 rounded-full">
                <svg className="w-6 h-6 text-yellow-600 dark:text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Current Speed</p>
                <p className="text-2xl font-semibold text-gray-900 dark:text-white">
                  {Math.round(stats.avgSpeed)} km/h
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
            <div className="flex items-center">
              <div className="p-3 bg-purple-100 dark:bg-purple-900 rounded-full">
                <svg className="w-6 h-6 text-purple-600 dark:text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Last Update</p>
                <p className="text-sm font-semibold text-gray-900 dark:text-white">
                  {stats.lastUpdate ? stats.lastUpdate.toLocaleTimeString() : 'N/A'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Real-time Controls */}
        <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center space-x-4 mb-4 sm:mb-0">
              <div className="flex items-center">
                <label className="flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isRealTimeEnabled}
                    onChange={(e) => setIsRealTimeEnabled(e.target.checked)}
                    className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 dark:focus:ring-blue-600 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600"
                  />
                  <span className="ml-2 text-sm font-medium text-gray-900 dark:text-gray-300">
                    Real-time Updates
                  </span>
                </label>
              </div>
              
              <div className="flex items-center space-x-2">
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Refresh:
                </label>
                <select
                  value={refreshInterval}
                  onChange={(e) => setRefreshInterval(Number(e.target.value))}
                  className="px-3 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value={1000}>1s</option>
                  <option value={5000}>5s</option>
                  <option value={10000}>10s</option>
                  <option value={30000}>30s</option>
                  <option value={60000}>1m</option>
                </select>
              </div>
            </div>

            <div className="flex items-center space-x-2">
              <div className={`w-3 h-3 rounded-full ${isRealTimeEnabled ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`}></div>
              <span className="text-sm text-gray-600 dark:text-gray-400">
                {isRealTimeEnabled ? 'Live' : 'Paused'}
              </span>
            </div>
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Map Section */}
          <div className="lg:col-span-2">
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 h-[600px]">
              <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                  Live GPS Tracking
                </h2>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Real-time location visualization
                </p>
              </div>
              <div className="p-4 h-[calc(100%-80px)]">
                {locationError ? (
                  <div className="flex items-center justify-center h-full">
                    <div className="text-center">
                      <svg className="w-12 h-12 text-red-500 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.464 0L4.35 16.5c-.77.833.192 2.5 1.732 2.5z" />
                      </svg>
                      <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                        Unable to load map
                      </h3>
                      <p className="text-gray-600 dark:text-gray-400">
                        {locationError}
                      </p>
                    </div>
                  </div>
                ) : (
                  <GPSMap 
                    locations={latestLocation ? [latestLocation] : []}
                    showRoutes={true}
                    centerOnLocation={true}
                    height="100%"
                    className="rounded-lg"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Info Panel */}
          <div className="lg:col-span-1">
            <GPSInfoPanel 
              location={latestLocation}
              devices={devices}
              isLoading={locationLoading || devicesLoading}
              className="h-[600px]"
            />
          </div>
        </div>

        {/* Device Status */}
        {devices && devices.length > 0 && (
          <div className="mt-8">
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
              <div className="p-6 border-b border-gray-200 dark:border-gray-700">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                  Connected Devices
                </h2>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  GPS device status and information
                </p>
              </div>
              <div className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {devices.map((device, index) => (
                    <div key={device.deviceId || index} className="border border-gray-200 dark:border-gray-600 rounded-lg p-4">
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="font-medium text-gray-900 dark:text-white">
                          {device.deviceName || `Device ${device.deviceId || index + 1}`}
                        </h3>
                        <div className={`w-3 h-3 rounded-full ${device.isActive ? 'bg-green-500' : 'bg-red-500'}`}></div>
                      </div>
                      <div className="space-y-1 text-sm text-gray-600 dark:text-gray-400">
                        <p>ID: {device.deviceId || 'Unknown'}</p>
                        <p>Status: {device.isActive ? 'Active' : 'Inactive'}</p>
                        <p>Last Seen: {device.lastSeen ? new Date(device.lastSeen).toLocaleString() : 'Never'}</p>
                        {device.totalLocations && (
                          <p>Locations: {device.totalLocations.toLocaleString()}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
