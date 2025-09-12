'use client';

import { useState, useEffect } from 'react';
import { useWebSocket } from '@/hooks/useWebSocket';

/**
 * Device Connection Status Component
 * Provides user-friendly indicators for device connection status
 * without showing technical error messages
 */
export default function DeviceConnectionStatus({ 
  className = '',
  showDetails = true,
  onSetupGuide = null 
}) {
  const { isConnected, connectionStatus, lastError } = useWebSocket();
  const [deviceConnectionState, setDeviceConnectionState] = useState('checking');
  const [lastDeviceActivity, setLastDeviceActivity] = useState(null);
  const [retryAttempts, setRetryAttempts] = useState(0);

  // Connection states: 'connected', 'disconnected', 'checking', 'setup-needed'
  useEffect(() => {
    if (!isConnected) {
      setDeviceConnectionState('disconnected');
    } else {
      // Check if we're getting actual GPS data
      const checkDeviceActivity = () => {
        // This will be enhanced when we get actual device data
        const now = Date.now();
        if (lastDeviceActivity && (now - lastDeviceActivity < 30000)) {
          setDeviceConnectionState('connected');
        } else if (retryAttempts < 3) {
          setDeviceConnectionState('checking');
        } else {
          setDeviceConnectionState('setup-needed');
        }
      };

      const activityTimer = setInterval(checkDeviceActivity, 5000);
      return () => clearInterval(activityTimer);
    }
  }, [isConnected, lastDeviceActivity, retryAttempts]);

  const getStatusConfig = () => {
    switch (deviceConnectionState) {
      case 'connected':
        return {
          icon: '🟢',
          status: 'Connected',
          message: 'GPS device is active and sending data',
          color: 'text-green-600 dark:text-green-400',
          bgColor: 'bg-green-50 dark:bg-green-900/20',
          borderColor: 'border-green-200 dark:border-green-800',
          actionButton: null
        };
      case 'checking':
        return {
          icon: '🟡',
          status: 'Searching...',
          message: 'Looking for GPS device connection',
          color: 'text-yellow-600 dark:text-yellow-400',
          bgColor: 'bg-yellow-50 dark:bg-yellow-900/20',
          borderColor: 'border-yellow-200 dark:border-yellow-800',
          actionButton: null
        };
      case 'disconnected':
        return {
          icon: '🔴',
          status: 'Server Disconnected',
          message: 'Cannot connect to tracking server',
          color: 'text-red-600 dark:text-red-400',
          bgColor: 'bg-red-50 dark:bg-red-900/20',
          borderColor: 'border-red-200 dark:border-red-800',
          actionButton: {
            text: 'Retry Connection',
            action: () => window.location.reload()
          }
        };
      case 'setup-needed':
      default:
        return {
          icon: '📍',
          status: 'Setup Required',
          message: 'Connect your GF07 GPS device to start tracking',
          color: 'text-blue-600 dark:text-blue-400',
          bgColor: 'bg-blue-50 dark:bg-blue-900/20',
          borderColor: 'border-blue-200 dark:border-blue-800',
          actionButton: {
            text: 'Setup Guide',
            action: onSetupGuide || (() => {
              // Scroll to setup guide or open modal
              const guideElement = document.getElementById('device-setup-guide');
              if (guideElement) {
                guideElement.scrollIntoView({ behavior: 'smooth' });
              }
            })
          }
        };
    }
  };

  const statusConfig = getStatusConfig();

  return (
    <div className={`rounded-lg border-2 ${statusConfig.borderColor} ${statusConfig.bgColor} p-4 ${className}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <span className="text-2xl">{statusConfig.icon}</span>
          <div>
            <div className={`font-semibold ${statusConfig.color}`}>
              {statusConfig.status}
            </div>
            {showDetails && (
              <div className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                {statusConfig.message}
              </div>
            )}
          </div>
        </div>
        
        {statusConfig.actionButton && (
          <button
            onClick={statusConfig.actionButton.action}
            className={`px-4 py-2 rounded-md font-medium transition-colors ${
              deviceConnectionState === 'setup-needed'
                ? 'bg-blue-600 hover:bg-blue-700 text-white'
                : 'bg-gray-600 hover:bg-gray-700 text-white'
            }`}
          >
            {statusConfig.actionButton.text}
          </button>
        )}
      </div>

      {/* Progress indicator for checking state */}
      {deviceConnectionState === 'checking' && (
        <div className="mt-3">
          <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-1">
            <div className="bg-yellow-500 h-1 rounded-full animate-pulse" style={{width: '60%'}}></div>
          </div>
        </div>
      )}

      {/* Connection details (optional) */}
      {showDetails && deviceConnectionState === 'connected' && lastDeviceActivity && (
        <div className="mt-3 text-xs text-gray-500 dark:text-gray-400">
          Last update: {new Date(lastDeviceActivity).toLocaleTimeString()}
        </div>
      )}
    </div>
  );
}

/**
 * Compact version for header/navigation use
 */
export function DeviceConnectionIndicator({ onClick = null }) {
  const { isConnected } = useWebSocket();
  const [deviceState, setDeviceState] = useState('setup-needed');

  const getIndicatorConfig = () => {
    switch (deviceState) {
      case 'connected':
        return {
          icon: '🟢',
          text: 'GPS Active',
          color: 'text-green-600 dark:text-green-400'
        };
      case 'checking':
        return {
          icon: '🟡',
          text: 'Searching...',
          color: 'text-yellow-600 dark:text-yellow-400'
        };
      case 'disconnected':
        return {
          icon: '🔴',
          text: 'Offline',
          color: 'text-red-600 dark:text-red-400'
        };
      default:
        return {
          icon: '📍',
          text: 'Setup GPS',
          color: 'text-blue-600 dark:text-blue-400'
        };
    }
  };

  const config = getIndicatorConfig();

  return (
    <button
      onClick={onClick}
      className={`flex items-center space-x-2 px-3 py-2 rounded-md transition-colors hover:bg-gray-100 dark:hover:bg-gray-800 ${config.color}`}
    >
      <span>{config.icon}</span>
      <span className="text-sm font-medium">{config.text}</span>
    </button>
  );
}
