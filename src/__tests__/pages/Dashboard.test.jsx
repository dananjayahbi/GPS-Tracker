import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import Dashboard from '../../../app/(dashboard)/dashboard/page';
import { act } from 'react';

// Mock Next.js router
const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  pathname: '/dashboard',
  query: {},
  asPath: '/dashboard',
  back: jest.fn(),
  reload: jest.fn()
};

jest.mock('next/navigation', () => ({
  useRouter: () => mockRouter,
  usePathname: () => '/dashboard',
  useSearchParams: () => new URLSearchParams()
}));

// Mock components
jest.mock('../../../components/layout/Header', () => {
  return function MockHeader() {
    return <div data-testid="header">Header</div>;
  };
});

jest.mock('../../../components/layout/Sidebar', () => {
  return function MockSidebar() {
    return <div data-testid="sidebar">Sidebar</div>;
  };
});

jest.mock('../../../components/charts/LocationChart', () => {
  return function MockLocationChart({ data }) {
    return (
      <div data-testid="location-chart">
        Chart with {data?.length || 0} data points
      </div>
    );
  };
});

jest.mock('../../../components/maps/GPSMap', () => {
  return function MockGPSMap() {
    return <div data-testid="gps-map">GPS Map</div>;
  };
});

// Mock fetch
global.fetch = jest.fn();

// Mock Chart.js
jest.mock('chart.js/auto', () => ({
  Chart: {
    register: jest.fn(),
  },
}));

describe('Dashboard Page', () => {
  const mockStats = {
    totalLocations: 1250,
    activeDevices: 5,
    lastUpdate: '2024-01-15T10:30:00Z',
    locationsToday: 180,
    averageSpeed: 45.2,
    totalDistance: 2847.5
  };

  const mockRecentLocations = [
    {
      id: '1',
      deviceSerial: 'GPS001',
      latitude: 40.7128,
      longitude: -74.0060,
      timestamp: '2024-01-15T10:25:00Z',
      speed: 25,
      address: 'New York, NY'
    },
    {
      id: '2',
      deviceSerial: 'GPS002',
      latitude: 40.7589,
      longitude: -73.9851,
      timestamp: '2024-01-15T10:20:00Z',
      speed: 0,
      address: 'Times Square, NY'
    },
    {
      id: '3',
      deviceSerial: 'GPS003',
      latitude: 40.6892,
      longitude: -74.0445,
      timestamp: '2024-01-15T10:15:00Z',
      speed: 35,
      address: 'Brooklyn, NY'
    }
  ];

  const mockDevices = [
    {
      deviceSerial: 'GPS001',
      lastSeen: '2024-01-15T10:25:00Z',
      status: 'online',
      batteryLevel: 85,
      signalStrength: 'good'
    },
    {
      deviceSerial: 'GPS002',
      lastSeen: '2024-01-15T10:20:00Z',
      status: 'online',
      batteryLevel: 92,
      signalStrength: 'excellent'
    },
    {
      deviceSerial: 'GPS003',
      lastSeen: '2024-01-15T10:15:00Z',
      status: 'offline',
      batteryLevel: 15,
      signalStrength: 'poor'
    }
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Setup default fetch responses
    fetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: mockStats })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: mockRecentLocations })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: mockDevices })
      });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  test('renders dashboard page with all components', async () => {
    await act(async () => {
      render(<Dashboard />);
    });

    expect(screen.getByTestId('dashboard-container')).toBeInTheDocument();
    expect(screen.getByTestId('header')).toBeInTheDocument();
    expect(screen.getByTestId('sidebar')).toBeInTheDocument();
  });

  test('displays loading state initially', async () => {
    render(<Dashboard />);

    expect(screen.getByTestId('loading-spinner')).toBeInTheDocument();
    expect(screen.getByText(/loading dashboard/i)).toBeInTheDocument();
  });

  test('loads and displays statistics cards', async () => {
    await act(async () => {
      render(<Dashboard />);
    });

    await waitFor(() => {
      expect(screen.getByTestId('stats-total-locations')).toBeInTheDocument();
      expect(screen.getByTestId('stats-active-devices')).toBeInTheDocument();
      expect(screen.getByTestId('stats-locations-today')).toBeInTheDocument();
      expect(screen.getByTestId('stats-average-speed')).toBeInTheDocument();
    });

    expect(screen.getByText('1,250')).toBeInTheDocument(); // Total locations
    expect(screen.getByText('5')).toBeInTheDocument(); // Active devices
    expect(screen.getByText('180')).toBeInTheDocument(); // Locations today
    expect(screen.getByText('45.2 km/h')).toBeInTheDocument(); // Average speed
  });

  test('displays recent locations table', async () => {
    await act(async () => {
      render(<Dashboard />);
    });

    await waitFor(() => {
      expect(screen.getByTestId('recent-locations-table')).toBeInTheDocument();
    });

    expect(screen.getByText('GPS001')).toBeInTheDocument();
    expect(screen.getByText('GPS002')).toBeInTheDocument();
    expect(screen.getByText('GPS003')).toBeInTheDocument();
    expect(screen.getByText('New York, NY')).toBeInTheDocument();
    expect(screen.getByText('Times Square, NY')).toBeInTheDocument();
    expect(screen.getByText('Brooklyn, NY')).toBeInTheDocument();
  });

  test('displays device status indicators', async () => {
    await act(async () => {
      render(<Dashboard />);
    });

    await waitFor(() => {
      expect(screen.getByTestId('device-status-list')).toBeInTheDocument();
    });

    expect(screen.getByTestId('device-GPS001-status')).toBeInTheDocument();
    expect(screen.getByTestId('device-GPS002-status')).toBeInTheDocument();
    expect(screen.getByTestId('device-GPS003-status')).toBeInTheDocument();

    // Check status indicators
    expect(screen.getByText(/online/i)).toBeInTheDocument();
    expect(screen.getByText(/offline/i)).toBeInTheDocument();
    expect(screen.getByText('85%')).toBeInTheDocument(); // Battery level
    expect(screen.getByText('92%')).toBeInTheDocument();
    expect(screen.getByText('15%')).toBeInTheDocument();
  });

  test('handles refresh functionality', async () => {
    await act(async () => {
      render(<Dashboard />);
    });

    await waitFor(() => {
      expect(screen.getByTestId('refresh-button')).toBeInTheDocument();
    });

    const refreshButton = screen.getByTestId('refresh-button');

    // Reset fetch mock for refresh test
    fetch.mockClear();
    fetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: mockStats })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: mockRecentLocations })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: mockDevices })
      });

    await act(async () => {
      fireEvent.click(refreshButton);
    });

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledTimes(3); // Stats, locations, devices
    });
  });

  test('handles API error gracefully', async () => {
    fetch.mockRejectedValueOnce(new Error('API Error'));

    await act(async () => {
      render(<Dashboard />);
    });

    await waitFor(() => {
      expect(screen.getByTestId('error-message')).toBeInTheDocument();
      expect(screen.getByText(/failed to load dashboard data/i)).toBeInTheDocument();
    });
  });

  test('auto-refreshes data periodically', async () => {
    jest.useFakeTimers();

    await act(async () => {
      render(<Dashboard />);
    });

    // Wait for initial load
    await waitFor(() => {
      expect(fetch).toHaveBeenCalledTimes(3);
    });

    // Reset fetch mock
    fetch.mockClear();
    fetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: mockStats })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: mockRecentLocations })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: mockDevices })
      });

    // Fast-forward timer
    await act(async () => {
      jest.advanceTimersByTime(30000); // 30 seconds
    });

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledTimes(3); // Auto-refresh calls
    });

    jest.useRealTimers();
  });

  test('displays chart component with data', async () => {
    await act(async () => {
      render(<Dashboard />);
    });

    await waitFor(() => {
      expect(screen.getByTestId('location-chart')).toBeInTheDocument();
    });

    expect(screen.getByText(/Chart with 3 data points/)).toBeInTheDocument();
  });

  test('navigates to detailed views', async () => {
    await act(async () => {
      render(<Dashboard />);
    });

    await waitFor(() => {
      expect(screen.getByTestId('view-all-locations-button')).toBeInTheDocument();
    });

    const viewAllButton = screen.getByTestId('view-all-locations-button');

    await act(async () => {
      fireEvent.click(viewAllButton);
    });

    expect(mockRouter.push).toHaveBeenCalledWith('/map');
  });

  test('filters data by date range', async () => {
    await act(async () => {
      render(<Dashboard />);
    });

    await waitFor(() => {
      expect(screen.getByTestId('date-range-filter')).toBeInTheDocument();
    });

    const dateFromInput = screen.getByTestId('date-from-input');
    const dateToInput = screen.getByTestId('date-to-input');

    await act(async () => {
      fireEvent.change(dateFromInput, { target: { value: '2024-01-14' } });
      fireEvent.change(dateToInput, { target: { value: '2024-01-15' } });
    });

    const applyFilterButton = screen.getByTestId('apply-filter-button');

    // Reset fetch mock
    fetch.mockClear();
    fetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: mockStats })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: mockRecentLocations })
      });

    await act(async () => {
      fireEvent.click(applyFilterButton);
    });

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('from=2024-01-14')
      );
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('to=2024-01-15')
      );
    });
  });

  test('handles device selection', async () => {
    await act(async () => {
      render(<Dashboard />);
    });

    await waitFor(() => {
      expect(screen.getByTestId('device-selector')).toBeInTheDocument();
    });

    const deviceSelector = screen.getByTestId('device-selector');

    await act(async () => {
      fireEvent.change(deviceSelector, { target: { value: 'GPS001' } });
    });

    // Should filter data for selected device
    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('deviceSerial=GPS001')
      );
    });
  });

  test('displays real-time updates indicator', async () => {
    await act(async () => {
      render(<Dashboard />);
    });

    await waitFor(() => {
      expect(screen.getByTestId('realtime-indicator')).toBeInTheDocument();
    });

    const realtimeToggle = screen.getByTestId('realtime-toggle');

    await act(async () => {
      fireEvent.click(realtimeToggle);
    });

    expect(screen.getByTestId('realtime-indicator')).toHaveClass('active');
  });

  test('responsive layout adjustments', async () => {
    // Mock window resize
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 768,
    });

    await act(async () => {
      render(<Dashboard />);
    });

    await act(async () => {
      global.dispatchEvent(new Event('resize'));
    });

    await waitFor(() => {
      expect(screen.getByTestId('dashboard-container')).toHaveClass('mobile-layout');
    });
  });

  test('handles keyboard shortcuts', async () => {
    await act(async () => {
      render(<Dashboard />);
    });

    const dashboardContainer = screen.getByTestId('dashboard-container');

    // Test refresh shortcut (Ctrl+R)
    await act(async () => {
      fireEvent.keyDown(dashboardContainer, {
        key: 'r',
        ctrlKey: true,
        preventDefault: jest.fn()
      });
    });

    // Should trigger refresh
    await waitFor(() => {
      expect(fetch).toHaveBeenCalled();
    });
  });

  test('displays notification badges', async () => {
    const alertDevices = [
      { ...mockDevices[2], status: 'offline', alert: 'Low battery' }
    ];

    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true, data: alertDevices })
    });

    await act(async () => {
      render(<Dashboard />);
    });

    await waitFor(() => {
      expect(screen.getByTestId('alert-badge')).toBeInTheDocument();
      expect(screen.getByText('1')).toBeInTheDocument(); // Alert count
    });
  });
});
