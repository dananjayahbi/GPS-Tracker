'use client';

import { MapPin, Clock, Navigation, Signal, Battery, Activity } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

/**
 * GPS Information Panel Component
 * Displays current GPS status and location information
 */
export default function GPSInfoPanel({
  currentLocation = null,
  devices = [],
  systemStats = null,
  connectionStatus = 'disconnected',
  lastUpdate = null,
  className = ''
}) {
  
  // Format coordinates for display
  const formatCoordinates = (lat, lng) => {
    if (lat === null || lng === null) return 'N/A';
    return `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
  };

  // Format speed for display
  const formatSpeed = (speed) => {
    if (speed === null || speed === undefined) return 'N/A';
    return `${speed} km/h`;
  };

  // Format course/heading for display
  const formatCourse = (course) => {
    if (course === null || course === undefined) return 'N/A';
    return `${course}°`;
  };

  // Get connection status info
  const getConnectionStatusInfo = () => {
    switch (connectionStatus) {
      case 'connected':
        return { color: 'text-green-600', icon: Signal, text: 'Connected' };
      case 'connecting':
        return { color: 'text-yellow-600', icon: Signal, text: 'Connecting...' };
      case 'error':
        return { color: 'text-red-600', icon: Signal, text: 'Connection Error' };
      default:
        return { color: 'text-gray-600', icon: Signal, text: 'Disconnected' };
    }
  };

  const statusInfo = getConnectionStatusInfo();
  const StatusIcon = statusInfo.icon;

  return (
    <div className={`bg-white rounded-lg shadow-md p-6 ${className}`}>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-gray-900">GPS Status</h2>
        <div className="flex items-center gap-2">
          <StatusIcon className={`w-4 h-4 ${statusInfo.color}`} />
          <span className={`text-sm font-medium ${statusInfo.color}`}>
            {statusInfo.text}
          </span>
        </div>
      </div>

      {/* Current Location Info */}
      {currentLocation ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            {/* Coordinates */}
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-blue-600 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-gray-700">Coordinates</p>
                <p className="text-sm text-gray-900 font-mono">
                  {formatCoordinates(currentLocation.latitude, currentLocation.longitude)}
                </p>
              </div>
            </div>

            {/* Timestamp */}
            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-green-600 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-gray-700">Last Update</p>
                <p className="text-sm text-gray-900">
                  {formatDistanceToNow(new Date(currentLocation.timestamp), { addSuffix: true })}
                </p>
                <p className="text-xs text-gray-500">
                  {new Date(currentLocation.timestamp).toLocaleString()}
                </p>
              </div>
            </div>

            {/* Speed */}
            {currentLocation.speed !== null && (
              <div className="flex items-start gap-3">
                <Activity className="w-5 h-5 text-purple-600 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-gray-700">Speed</p>
                  <p className="text-sm text-gray-900">
                    {formatSpeed(currentLocation.speed)}
                  </p>
                </div>
              </div>
            )}

            {/* Course/Heading */}
            {currentLocation.course !== null && (
              <div className="flex items-start gap-3">
                <Navigation className="w-5 h-5 text-orange-600 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-gray-700">Heading</p>
                  <p className="text-sm text-gray-900">
                    {formatCourse(currentLocation.course)}
                  </p>
                </div>
              </div>
            )}

            {/* Altitude */}
            {currentLocation.altitude !== null && (
              <div className="flex items-start gap-3">
                <div className="w-5 h-5 bg-brown-600 rounded mt-0.5"></div>
                <div>
                  <p className="text-sm font-medium text-gray-700">Altitude</p>
                  <p className="text-sm text-gray-900">
                    {currentLocation.altitude}m
                  </p>
                </div>
              </div>
            )}

            {/* Accuracy */}
            {currentLocation.accuracy && (
              <div className="flex items-start gap-3">
                <Signal className="w-5 h-5 text-teal-600 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-gray-700">Accuracy</p>
                  <p className="text-sm text-gray-900 capitalize">
                    {currentLocation.accuracy}
                  </p>
                </div>
              </div>
            )}

            {/* Device Serial */}
            {currentLocation.deviceSerial && (
              <div className="flex items-start gap-3">
                <div className="w-5 h-5 bg-gray-600 rounded mt-0.5"></div>
                <div>
                  <p className="text-sm font-medium text-gray-700">Device</p>
                  <p className="text-sm text-gray-900 font-mono">
                    {currentLocation.deviceSerial}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* GPS Quality Indicator */}
          {currentLocation.gpsInfo && (
            <div className="border-t pt-4">
              <p className="text-sm font-medium text-gray-700 mb-2">GPS Signal Quality</p>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-600">Positioned:</span>
                  <span className={`text-xs font-medium ${
                    currentLocation.gpsInfo.positioned ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {currentLocation.gpsInfo.positioned ? 'Yes' : 'No'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-600">Satellites:</span>
                  <span className="text-xs font-medium text-gray-900">
                    {currentLocation.gpsInfo.signalCount || 'N/A'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-600">Real-time:</span>
                  <span className={`text-xs font-medium ${
                    currentLocation.gpsInfo.realTime ? 'text-green-600' : 'text-yellow-600'
                  }`}>
                    {currentLocation.gpsInfo.realTime ? 'Yes' : 'No'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="text-center py-8">
          <MapPin className="w-12 h-12 text-gray-400 mx-auto mb-3" />
          <p className="text-gray-500">No GPS data available</p>
          <p className="text-sm text-gray-400">Waiting for location updates...</p>
        </div>
      )}

      {/* Last Update Timestamp */}
      {lastUpdate && (
        <div className="border-t pt-4 mt-4">
          <div className="flex items-center justify-between text-xs text-gray-500">
            <span>Last data refresh:</span>
            <span>{formatDistanceToNow(lastUpdate, { addSuffix: true })}</span>
          </div>
        </div>
      )}

      {/* Device Summary */}
      {devices.length > 0 && (
        <div className="border-t pt-4 mt-4">
          <p className="text-sm font-medium text-gray-700 mb-2">Connected Devices</p>
          <div className="space-y-1">
            {devices.slice(0, 3).map((device, index) => (
              <div key={device.deviceSerial || index} className="flex items-center justify-between text-xs">
                <span className="text-gray-600 font-mono">{device.deviceSerial}</span>
                <span className={`font-medium ${
                  device.status === 'active' ? 'text-green-600' :
                  device.status === 'idle' ? 'text-yellow-600' : 'text-red-600'
                }`}>
                  {device.status}
                </span>
              </div>
            ))}
            {devices.length > 3 && (
              <p className="text-xs text-gray-500">
                +{devices.length - 3} more devices
              </p>
            )}
          </div>
        </div>
      )}

      {/* System Stats Summary */}
      {systemStats && (
        <div className="border-t pt-4 mt-4">
          <p className="text-sm font-medium text-gray-700 mb-2">System Status</p>
          <div className="grid grid-cols-2 gap-4 text-xs">
            {systemStats.storage && (
              <div>
                <span className="text-gray-600">Total Locations:</span>
                <span className="ml-1 font-medium text-gray-900">
                  {systemStats.storage.totalLocations?.toLocaleString() || 'N/A'}
                </span>
              </div>
            )}
            <div>
              <span className="text-gray-600">Uptime:</span>
              <span className="ml-1 font-medium text-gray-900">
                {systemStats.system?.uptime ? 
                  Math.round(systemStats.system.uptime / 60) + 'm' : 'N/A'}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
