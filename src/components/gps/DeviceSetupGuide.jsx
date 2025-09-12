'use client';

import { useState } from 'react';

/**
 * Device Setup Guide Component
 * Provides step-by-step instructions for connecting GF07 GPS device
 */
export default function DeviceSetupGuide({ 
  isOpen = false, 
  onClose = null,
  className = '' 
}) {
  const [currentStep, setCurrentStep] = useState(0);
  const [setupType, setSetupType] = useState('first-time'); // 'first-time' or 'troubleshooting'

  const setupSteps = {
    'first-time': [
      {
        title: 'Prepare Your GF07 GPS Device',
        content: (
          <div className="space-y-4">
            <p>Before connecting your GPS tracker, ensure you have:</p>
            <ul className="list-disc ml-6 space-y-2">
              <li>GF07 GPS tracker device (fully charged)</li>
              <li>Active SIM card with data plan</li>
              <li>Device IMEI number (usually printed on device label)</li>
              <li>This tracking application running on your computer</li>
            </ul>
            <div className="bg-blue-50 dark:bg-blue-900/20 p-3 rounded-md">
              <p className="text-sm font-medium text-blue-800 dark:text-blue-200">
                💡 Tip: Write down your device IMEI number for easy reference
              </p>
            </div>
          </div>
        )
      },
      {
        title: 'Insert SIM Card and Power On',
        content: (
          <div className="space-y-4">
            <ol className="list-decimal ml-6 space-y-3">
              <li>Insert your active SIM card into the GF07 device</li>
              <li>Press and hold the power button for 3 seconds</li>
              <li>Wait for the LED indicators to show network connection</li>
              <li>The device should show a steady blue light when connected</li>
            </ol>
            <div className="bg-amber-50 dark:bg-amber-900/20 p-3 rounded-md">
              <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
                ⚠️ Make sure your SIM card has an active data plan for GPS transmission
              </p>
            </div>
          </div>
        )
      },
      {
        title: 'Configure Device Connection',
        content: (
          <div className="space-y-4">
            <p>The GF07 device needs to connect to this application:</p>
            <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-md">
              <h4 className="font-medium mb-2">Connection Settings:</h4>
              <div className="space-y-2 text-sm">
                <div>Server Address: <code className="bg-gray-200 dark:bg-gray-700 px-2 py-1 rounded">localhost</code></div>
                <div>Port: <code className="bg-gray-200 dark:bg-gray-700 px-2 py-1 rounded">8080</code></div>
                <div>Protocol: <code className="bg-gray-200 dark:bg-gray-700 px-2 py-1 rounded">TCP</code></div>
              </div>
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              For remote access, you'll need to configure port forwarding or use a service like Ngrok.
            </p>
          </div>
        )
      },
      {
        title: 'Send Configuration SMS',
        content: (
          <div className="space-y-4">
            <p>Send the following SMS commands to your GF07 device number:</p>
            <div className="space-y-3">
              <div className="bg-green-50 dark:bg-green-900/20 p-3 rounded-md">
                <h5 className="font-medium text-green-800 dark:text-green-200 mb-2">Set Server IP & Port:</h5>
                <code className="bg-green-100 dark:bg-green-800 px-2 py-1 rounded text-sm">
                  IP,127.0.0.1,8080#
                </code>
              </div>
              <div className="bg-blue-50 dark:bg-blue-900/20 p-3 rounded-md">
                <h5 className="font-medium text-blue-800 dark:text-blue-200 mb-2">Set Update Interval (30 seconds):</h5>
                <code className="bg-blue-100 dark:bg-blue-800 px-2 py-1 rounded text-sm">
                  upload,30#
                </code>
              </div>
              <div className="bg-purple-50 dark:bg-purple-900/20 p-3 rounded-md">
                <h5 className="font-medium text-purple-800 dark:text-purple-200 mb-2">Enable GPS Tracking:</h5>
                <code className="bg-purple-100 dark:bg-purple-800 px-2 py-1 rounded text-sm">
                  gprs,1#
                </code>
              </div>
            </div>
          </div>
        )
      },
      {
        title: 'Verify Connection',
        content: (
          <div className="space-y-4">
            <p>After sending the configuration SMS:</p>
            <ol className="list-decimal ml-6 space-y-2">
              <li>Wait 2-3 minutes for the device to process settings</li>
              <li>Check that the server status shows "GPS Active"</li>
              <li>Look for your device in the dashboard device list</li>
              <li>Verify that location updates appear on the map</li>
            </ol>
            <div className="bg-green-50 dark:bg-green-900/20 p-3 rounded-md">
              <p className="text-sm font-medium text-green-800 dark:text-green-200">
                ✅ Success! Your GPS device should now be tracking and sending location data.
              </p>
            </div>
          </div>
        )
      }
    ],
    'troubleshooting': [
      {
        title: 'Device Not Connecting',
        content: (
          <div className="space-y-4">
            <h4 className="font-medium">Common connection issues:</h4>
            <ul className="list-disc ml-6 space-y-2">
              <li>Check SIM card has active data plan</li>
              <li>Verify device is powered on (blue LED steady)</li>
              <li>Ensure server application is running</li>
              <li>Check firewall settings allow port 8080</li>
              <li>Verify SMS commands were sent correctly</li>
            </ul>
          </div>
        )
      },
      {
        title: 'No Location Updates',
        content: (
          <div className="space-y-4">
            <h4 className="font-medium">GPS signal troubleshooting:</h4>
            <ul className="list-disc ml-6 space-y-2">
              <li>Move device outdoors for better GPS signal</li>
              <li>Wait 5-10 minutes for GPS lock</li>
              <li>Check device has clear view of sky</li>
              <li>Verify upload interval is not too long</li>
              <li>Restart device by power cycling</li>
            </ul>
          </div>
        )
      }
    ]
  };

  const steps = setupSteps[setupType];

  if (!isOpen && onClose) return null;

  return (
    <div className={`bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 ${className}`} id="device-setup-guide">
      {/* Header */}
      <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
          GPS Device Setup Guide
        </h2>
        {onClose && (
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {/* Setup Type Selector */}
      <div className="p-6 border-b border-gray-200 dark:border-gray-700">
        <div className="flex space-x-4">
          <button
            onClick={() => { setSetupType('first-time'); setCurrentStep(0); }}
            className={`px-4 py-2 rounded-md font-medium transition-colors ${
              setupType === 'first-time'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
            }`}
          >
            First Time Setup
          </button>
          <button
            onClick={() => { setSetupType('troubleshooting'); setCurrentStep(0); }}
            className={`px-4 py-2 rounded-md font-medium transition-colors ${
              setupType === 'troubleshooting'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
            }`}
          >
            Troubleshooting
          </button>
        </div>
      </div>

      {/* Steps Progress */}
      {setupType === 'first-time' && (
        <div className="p-6 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center space-x-4">
            {steps.map((_, index) => (
              <div key={index} className="flex items-center">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                    index <= currentStep
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-200 dark:bg-gray-700 text-gray-500'
                  }`}
                >
                  {index + 1}
                </div>
                {index < steps.length - 1 && (
                  <div className={`w-8 h-1 mx-2 ${
                    index < currentStep ? 'bg-blue-600' : 'bg-gray-200 dark:bg-gray-700'
                  }`} />
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Step Content */}
      <div className="p-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          {steps[currentStep]?.title}
        </h3>
        <div className="text-gray-700 dark:text-gray-300">
          {steps[currentStep]?.content}
        </div>
      </div>

      {/* Navigation */}
      {setupType === 'first-time' && (
        <div className="flex justify-between p-6 border-t border-gray-200 dark:border-gray-700">
          <button
            onClick={() => setCurrentStep(Math.max(0, currentStep - 1))}
            disabled={currentStep === 0}
            className="px-4 py-2 rounded-md font-medium text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Previous
          </button>
          <button
            onClick={() => setCurrentStep(Math.min(steps.length - 1, currentStep + 1))}
            disabled={currentStep === steps.length - 1}
            className="px-4 py-2 rounded-md font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {currentStep === steps.length - 1 ? 'Complete' : 'Next'}
          </button>
        </div>
      )}
    </div>
  );
}
