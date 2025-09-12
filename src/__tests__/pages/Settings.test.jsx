import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import Settings from '../../../app/(dashboard)/settings/page';
import { act } from 'react';

// Mock Next.js router
const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  pathname: '/settings',
  query: {},
  asPath: '/settings',
  back: jest.fn(),
  reload: jest.fn()
};

jest.mock('next/navigation', () => ({
  useRouter: () => mockRouter,
  usePathname: () => '/settings',
  useSearchParams: () => new URLSearchParams()
}));

// Mock localStorage
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};
Object.defineProperty(window, 'localStorage', { value: localStorageMock });

// Mock fetch
global.fetch = jest.fn();

describe('Settings Page', () => {
  const mockSettings = {
    refreshInterval: 30,
    theme: 'light',
    language: 'en',
    notifications: {
      deviceOffline: true,
      lowBattery: true,
      geofenceAlert: false,
      speedAlert: true
    },
    map: {
      defaultZoom: 13,
      defaultCenter: { lat: 40.7128, lng: -74.0060 },
      tileLayer: 'openstreetmap',
      showTrails: true,
      showSatellites: false
    },
    export: {
      format: 'csv',
      includeMetadata: true,
      timezone: 'UTC'
    },
    api: {
      baseUrl: 'http://localhost:3001/api/v1',
      timeout: 10000,
      retryAttempts: 3
    }
  };

  const mockSystemInfo = {
    version: '1.0.0',
    environment: 'development',
    uptime: '2 days, 5 hours',
    totalLocations: 15420,
    storageUsed: '245 MB',
    lastBackup: '2024-01-14T22:00:00Z'
  };

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Setup localStorage mock
    localStorageMock.getItem.mockImplementation((key) => {
      if (key === 'gpsTrackerSettings') {
        return JSON.stringify(mockSettings);
      }
      return null;
    });

    // Setup default fetch responses
    fetch.mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: mockSystemInfo })
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  test('renders settings page with all sections', async () => {
    await act(async () => {
      render(<Settings />);
    });

    expect(screen.getByTestId('settings-container')).toBeInTheDocument();
    expect(screen.getByTestId('general-settings')).toBeInTheDocument();
    expect(screen.getByTestId('notification-settings')).toBeInTheDocument();
    expect(screen.getByTestId('map-settings')).toBeInTheDocument();
    expect(screen.getByTestId('export-settings')).toBeInTheDocument();
    expect(screen.getByTestId('system-settings')).toBeInTheDocument();
  });

  test('loads settings from localStorage', async () => {
    await act(async () => {
      render(<Settings />);
    });

    // Check if settings are loaded correctly
    expect(screen.getByDisplayValue('30')).toBeInTheDocument(); // Refresh interval
    expect(screen.getByDisplayValue('light')).toBeInTheDocument(); // Theme
    expect(screen.getByDisplayValue('en')).toBeInTheDocument(); // Language
  });

  test('updates refresh interval setting', async () => {
    await act(async () => {
      render(<Settings />);
    });

    const refreshIntervalInput = screen.getByTestId('refresh-interval-input');

    await act(async () => {
      fireEvent.change(refreshIntervalInput, { target: { value: '60' } });
    });

    const saveButton = screen.getByTestId('save-settings-button');

    await act(async () => {
      fireEvent.click(saveButton);
    });

    await waitFor(() => {
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'gpsTrackerSettings',
        expect.stringContaining('"refreshInterval":60')
      );
    });

    expect(screen.getByTestId('success-message')).toBeInTheDocument();
  });

  test('toggles theme setting', async () => {
    await act(async () => {
      render(<Settings />);
    });

    const themeSelector = screen.getByTestId('theme-selector');

    await act(async () => {
      fireEvent.change(themeSelector, { target: { value: 'dark' } });
    });

    await act(async () => {
      fireEvent.click(screen.getByTestId('save-settings-button'));
    });

    await waitFor(() => {
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'gpsTrackerSettings',
        expect.stringContaining('"theme":"dark"')
      );
    });
  });

  test('manages notification settings', async () => {
    await act(async () => {
      render(<Settings />);
    });

    const deviceOfflineToggle = screen.getByTestId('notification-device-offline');
    const lowBatteryToggle = screen.getByTestId('notification-low-battery');

    // Check initial states
    expect(deviceOfflineToggle).toBeChecked();
    expect(lowBatteryToggle).toBeChecked();

    // Toggle settings
    await act(async () => {
      fireEvent.click(deviceOfflineToggle);
      fireEvent.click(lowBatteryToggle);
    });

    await act(async () => {
      fireEvent.click(screen.getByTestId('save-settings-button'));
    });

    await waitFor(() => {
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'gpsTrackerSettings',
        expect.stringContaining('"deviceOffline":false')
      );
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'gpsTrackerSettings',
        expect.stringContaining('"lowBattery":false')
      );
    });
  });

  test('configures map settings', async () => {
    await act(async () => {
      render(<Settings />);
    });

    const defaultZoomInput = screen.getByTestId('map-default-zoom');
    const tileLayerSelector = screen.getByTestId('map-tile-layer');
    const showTrailsToggle = screen.getByTestId('map-show-trails');

    await act(async () => {
      fireEvent.change(defaultZoomInput, { target: { value: '15' } });
      fireEvent.change(tileLayerSelector, { target: { value: 'satellite' } });
      fireEvent.click(showTrailsToggle);
    });

    await act(async () => {
      fireEvent.click(screen.getByTestId('save-settings-button'));
    });

    await waitFor(() => {
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'gpsTrackerSettings',
        expect.stringContaining('"defaultZoom":15')
      );
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'gpsTrackerSettings',
        expect.stringContaining('"tileLayer":"satellite"')
      );
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'gpsTrackerSettings',
        expect.stringContaining('"showTrails":false')
      );
    });
  });

  test('handles export settings', async () => {
    await act(async () => {
      render(<Settings />);
    });

    const exportFormatSelector = screen.getByTestId('export-format-selector');
    const includeMetadataToggle = screen.getByTestId('export-include-metadata');
    const timezoneSelector = screen.getByTestId('export-timezone-selector');

    await act(async () => {
      fireEvent.change(exportFormatSelector, { target: { value: 'json' } });
      fireEvent.click(includeMetadataToggle);
      fireEvent.change(timezoneSelector, { target: { value: 'America/New_York' } });
    });

    await act(async () => {
      fireEvent.click(screen.getByTestId('save-settings-button'));
    });

    await waitFor(() => {
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'gpsTrackerSettings',
        expect.stringContaining('"format":"json"')
      );
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'gpsTrackerSettings',
        expect.stringContaining('"includeMetadata":false')
      );
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'gpsTrackerSettings',
        expect.stringContaining('"timezone":"America/New_York"')
      );
    });
  });

  test('displays system information', async () => {
    await act(async () => {
      render(<Settings />);
    });

    await waitFor(() => {
      expect(screen.getByText('1.0.0')).toBeInTheDocument(); // Version
      expect(screen.getByText('development')).toBeInTheDocument(); // Environment
      expect(screen.getByText('2 days, 5 hours')).toBeInTheDocument(); // Uptime
      expect(screen.getByText('15,420')).toBeInTheDocument(); // Total locations
      expect(screen.getByText('245 MB')).toBeInTheDocument(); // Storage used
    });
  });

  test('handles backup and restore', async () => {
    await act(async () => {
      render(<Settings />);
    });

    // Test backup
    const backupButton = screen.getByTestId('backup-button');
    
    // Mock URL.createObjectURL
    global.URL.createObjectURL = jest.fn(() => 'mock-url');
    
    // Mock link element
    const mockLink = {
      click: jest.fn(),
      href: '',
      download: ''
    };
    jest.spyOn(document, 'createElement').mockReturnValue(mockLink);

    await act(async () => {
      fireEvent.click(backupButton);
    });

    expect(mockLink.click).toHaveBeenCalled();
    expect(mockLink.download).toContain('gps-tracker-backup');

    // Test restore
    const restoreInput = screen.getByTestId('restore-input');
    const mockFile = new File(['{"test": "data"}'], 'backup.json', {
      type: 'application/json'
    });

    // Mock FileReader
    const mockFileReader = {
      readAsText: jest.fn(),
      result: '{"test": "data"}',
      onload: null
    };
    jest.spyOn(window, 'FileReader').mockImplementation(() => mockFileReader);

    await act(async () => {
      fireEvent.change(restoreInput, { target: { files: [mockFile] } });
    });

    // Simulate file reader onload
    await act(async () => {
      mockFileReader.onload();
    });

    expect(screen.getByTestId('restore-success-message')).toBeInTheDocument();
  });

  test('validates settings input', async () => {
    await act(async () => {
      render(<Settings />);
    });

    const refreshIntervalInput = screen.getByTestId('refresh-interval-input');

    // Test invalid input
    await act(async () => {
      fireEvent.change(refreshIntervalInput, { target: { value: '-1' } });
    });

    await act(async () => {
      fireEvent.click(screen.getByTestId('save-settings-button'));
    });

    await waitFor(() => {
      expect(screen.getByTestId('validation-error')).toBeInTheDocument();
      expect(screen.getByText(/refresh interval must be positive/i)).toBeInTheDocument();
    });
  });

  test('resets settings to default', async () => {
    await act(async () => {
      render(<Settings />);
    });

    const resetButton = screen.getByTestId('reset-settings-button');

    await act(async () => {
      fireEvent.click(resetButton);
    });

    // Confirm reset
    const confirmButton = screen.getByTestId('confirm-reset-button');

    await act(async () => {
      fireEvent.click(confirmButton);
    });

    await waitFor(() => {
      expect(localStorageMock.removeItem).toHaveBeenCalledWith('gpsTrackerSettings');
    });

    expect(screen.getByTestId('reset-success-message')).toBeInTheDocument();
  });

  test('applies settings immediately for some options', async () => {
    await act(async () => {
      render(<Settings />);
    });

    const themeSelector = screen.getByTestId('theme-selector');

    await act(async () => {
      fireEvent.change(themeSelector, { target: { value: 'dark' } });
    });

    // Should apply theme immediately without save
    await waitFor(() => {
      expect(document.body).toHaveClass('dark-theme');
    });
  });

  test('handles API configuration', async () => {
    await act(async () => {
      render(<Settings />);
    });

    const apiBaseUrlInput = screen.getByTestId('api-base-url-input');
    const apiTimeoutInput = screen.getByTestId('api-timeout-input');

    await act(async () => {
      fireEvent.change(apiBaseUrlInput, { 
        target: { value: 'http://localhost:3002/api/v1' } 
      });
      fireEvent.change(apiTimeoutInput, { target: { value: '15000' } });
    });

    const testConnectionButton = screen.getByTestId('test-connection-button');

    // Mock successful API test
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true, message: 'Connection successful' })
    });

    await act(async () => {
      fireEvent.click(testConnectionButton);
    });

    await waitFor(() => {
      expect(screen.getByTestId('connection-success-message')).toBeInTheDocument();
    });
  });

  test('handles language change', async () => {
    await act(async () => {
      render(<Settings />);
    });

    const languageSelector = screen.getByTestId('language-selector');

    await act(async () => {
      fireEvent.change(languageSelector, { target: { value: 'es' } });
    });

    await act(async () => {
      fireEvent.click(screen.getByTestId('save-settings-button'));
    });

    await waitFor(() => {
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'gpsTrackerSettings',
        expect.stringContaining('"language":"es"')
      );
    });

    // Should show restart notification for language change
    expect(screen.getByTestId('restart-notification')).toBeInTheDocument();
  });

  test('displays storage cleanup options', async () => {
    await act(async () => {
      render(<Settings />);
    });

    expect(screen.getByTestId('cleanup-section')).toBeInTheDocument();

    const cleanupButton = screen.getByTestId('cleanup-old-data-button');

    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ 
        success: true, 
        message: 'Cleanup completed',
        deletedRecords: 1250,
        freedSpace: '125 MB'
      })
    });

    await act(async () => {
      fireEvent.click(cleanupButton);
    });

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith('/api/v1/system/cleanup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ olderThan: 30 }) // Default 30 days
      });
    });

    expect(screen.getByTestId('cleanup-success-message')).toBeInTheDocument();
    expect(screen.getByText(/1,250 records deleted/i)).toBeInTheDocument();
    expect(screen.getByText(/125 MB freed/i)).toBeInTheDocument();
  });
});
