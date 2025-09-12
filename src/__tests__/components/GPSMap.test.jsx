import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import GPSMap from '../../components/gps/GPSMap';
import { act } from 'react';

// Mock Leaflet map
const mockMap = {
  setView: jest.fn(),
  getZoom: jest.fn(() => 13),
  getCenter: jest.fn(() => ({ lat: 40.7128, lng: -74.0060 })),
  on: jest.fn(),
  off: jest.fn(),
  remove: jest.fn(),
  fitBounds: jest.fn(),
  getBounds: jest.fn(() => ({
    getNorthEast: () => ({ lat: 40.8, lng: -73.9 }),
    getSouthWest: () => ({ lat: 40.6, lng: -74.1 })
  })),
  invalidateSize: jest.fn()
};

const mockMarker = {
  addTo: jest.fn(() => mockMarker),
  setLatLng: jest.fn(() => mockMarker),
  bindPopup: jest.fn(() => mockMarker),
  remove: jest.fn(),
  on: jest.fn(),
  off: jest.fn()
};

const mockPolyline = {
  addTo: jest.fn(() => mockPolyline),
  setLatLngs: jest.fn(() => mockPolyline),
  remove: jest.fn(),
  getBounds: jest.fn(() => ({
    isValid: () => true,
    getNorthEast: () => ({ lat: 40.8, lng: -73.9 }),
    getSouthWest: () => ({ lat: 40.6, lng: -74.1 })
  }))
};

// Enhanced Leaflet mock
jest.mock('leaflet', () => ({
  map: jest.fn(() => mockMap),
  tileLayer: jest.fn(() => ({
    addTo: jest.fn()
  })),
  marker: jest.fn(() => mockMarker),
  polyline: jest.fn(() => mockPolyline),
  icon: jest.fn(() => ({})),
  latLng: jest.fn((lat, lng) => ({ lat, lng })),
  latLngBounds: jest.fn(() => ({
    extend: jest.fn(),
    isValid: () => true
  }))
}));

// Mock fetch
global.fetch = jest.fn();

describe('GPSMap Component', () => {
  const mockLocations = [
    {
      id: '1',
      deviceSerial: 'GPS001',
      latitude: 40.7128,
      longitude: -74.0060,
      timestamp: '2024-01-15T10:00:00Z',
      altitude: 10,
      speed: 0,
      course: 0,
      satellites: 8
    },
    {
      id: '2',
      deviceSerial: 'GPS001',
      latitude: 40.7589,
      longitude: -73.9851,
      timestamp: '2024-01-15T10:05:00Z',
      altitude: 15,
      speed: 25,
      course: 45,
      satellites: 9
    },
    {
      id: '3',
      deviceSerial: 'GPS002',
      latitude: 40.6892,
      longitude: -74.0445,
      timestamp: '2024-01-15T10:03:00Z',
      altitude: 5,
      speed: 10,
      course: 180,
      satellites: 7
    }
  ];

  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks();
    
    // Mock successful fetch response
    fetch.mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        data: mockLocations,
        total: mockLocations.length
      })
    });

    // Clear DOM
    document.body.innerHTML = '';
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  test('renders GPS map component', async () => {
    await act(async () => {
      render(<GPSMap />);
    });

    expect(screen.getByTestId('gps-map-container')).toBeInTheDocument();
  });

  test('displays loading state initially', async () => {
    render(<GPSMap />);

    expect(screen.getByTestId('loading-spinner')).toBeInTheDocument();
    expect(screen.getByText(/loading map/i)).toBeInTheDocument();
  });

  test('loads and displays GPS locations', async () => {
    await act(async () => {
      render(<GPSMap />);
    });

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith('/api/v1/locations?limit=1000');
    });

    // Verify map initialization
    expect(screen.getByTestId('gps-map-container')).toBeInTheDocument();
  });

  test('handles device filter changes', async () => {
    await act(async () => {
      render(<GPSMap />);
    });

    await waitFor(() => {
      expect(screen.getByTestId('device-filter')).toBeInTheDocument();
    });

    const deviceFilter = screen.getByTestId('device-filter');
    
    await act(async () => {
      fireEvent.change(deviceFilter, { target: { value: 'GPS001' } });
    });

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith('/api/v1/locations?deviceSerial=GPS001&limit=1000');
    });
  });

  test('handles date range filtering', async () => {
    await act(async () => {
      render(<GPSMap />);
    });

    await waitFor(() => {
      expect(screen.getByTestId('date-from-input')).toBeInTheDocument();
    });

    const dateFromInput = screen.getByTestId('date-from-input');
    const dateToInput = screen.getByTestId('date-to-input');

    await act(async () => {
      fireEvent.change(dateFromInput, { target: { value: '2024-01-15' } });
      fireEvent.change(dateToInput, { target: { value: '2024-01-16' } });
    });

    const applyFilterButton = screen.getByTestId('apply-filter-button');
    
    await act(async () => {
      fireEvent.click(applyFilterButton);
    });

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('from=2024-01-15')
      );
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('to=2024-01-16')
      );
    });
  });

  test('toggles real-time updates', async () => {
    jest.useFakeTimers();

    await act(async () => {
      render(<GPSMap />);
    });

    await waitFor(() => {
      expect(screen.getByTestId('realtime-toggle')).toBeInTheDocument();
    });

    const realtimeToggle = screen.getByTestId('realtime-toggle');

    await act(async () => {
      fireEvent.click(realtimeToggle);
    });

    // Fast-forward timer to trigger update
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });

    expect(fetch).toHaveBeenCalledTimes(2); // Initial load + real-time update

    jest.useRealTimers();
  });

  test('displays error message on fetch failure', async () => {
    fetch.mockRejectedValueOnce(new Error('Network error'));

    await act(async () => {
      render(<GPSMap />);
    });

    await waitFor(() => {
      expect(screen.getByTestId('error-message')).toBeInTheDocument();
      expect(screen.getByText(/failed to load gps data/i)).toBeInTheDocument();
    });
  });

  test('handles map interaction events', async () => {
    await act(async () => {
      render(<GPSMap />);
    });

    await waitFor(() => {
      expect(mockMap.on).toHaveBeenCalledWith('moveend', expect.any(Function));
      expect(mockMap.on).toHaveBeenCalledWith('zoomend', expect.any(Function));
    });
  });

  test('shows location popup on marker click', async () => {
    await act(async () => {
      render(<GPSMap />);
    });

    await waitFor(() => {
      expect(mockMarker.bindPopup).toHaveBeenCalled();
    });

    // Verify popup content includes location details
    const popupCall = mockMarker.bindPopup.mock.calls[0][0];
    expect(popupCall).toContain('GPS001');
    expect(popupCall).toContain('40.7128');
    expect(popupCall).toContain('-74.0060');
  });

  test('updates map view when locations change', async () => {
    const { rerender } = await act(async () => {
      return render(<GPSMap />);
    });

    // Wait for initial load
    await waitFor(() => {
      expect(fetch).toHaveBeenCalled();
    });

    // Simulate new data
    const newLocations = [
      ...mockLocations,
      {
        id: '4',
        deviceSerial: 'GPS001',
        latitude: 40.7500,
        longitude: -73.9800,
        timestamp: '2024-01-15T10:10:00Z',
        altitude: 20,
        speed: 30,
        course: 90,
        satellites: 10
      }
    ];

    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        success: true,
        data: newLocations,
        total: newLocations.length
      })
    });

    await act(async () => {
      rerender(<GPSMap />);
    });

    // Verify map bounds are updated
    await waitFor(() => {
      expect(mockMap.fitBounds).toHaveBeenCalled();
    });
  });

  test('handles keyboard navigation', async () => {
    await act(async () => {
      render(<GPSMap />);
    });

    const mapContainer = screen.getByTestId('gps-map-container');

    await act(async () => {
      fireEvent.keyDown(mapContainer, { key: 'ArrowUp', code: 'ArrowUp' });
    });

    // Verify map responds to keyboard events
    expect(mockMap.on).toHaveBeenCalledWith('keydown', expect.any(Function));
  });

  test('exports location data', async () => {
    // Mock URL.createObjectURL
    global.URL.createObjectURL = jest.fn(() => 'mock-url');
    global.URL.revokeObjectURL = jest.fn();

    // Mock link element
    const mockLink = {
      click: jest.fn(),
      href: '',
      download: ''
    };
    jest.spyOn(document, 'createElement').mockReturnValue(mockLink);

    await act(async () => {
      render(<GPSMap />);
    });

    await waitFor(() => {
      expect(screen.getByTestId('export-button')).toBeInTheDocument();
    });

    const exportButton = screen.getByTestId('export-button');

    await act(async () => {
      fireEvent.click(exportButton);
    });

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith('/api/v1/locations/export');
      expect(mockLink.click).toHaveBeenCalled();
    });
  });

  test('handles component cleanup', async () => {
    const { unmount } = await act(async () => {
      return render(<GPSMap />);
    });

    await act(async () => {
      unmount();
    });

    // Verify cleanup
    expect(mockMap.remove).toHaveBeenCalled();
    expect(mockMap.off).toHaveBeenCalled();
  });

  test('responsive map resize', async () => {
    await act(async () => {
      render(<GPSMap />);
    });

    // Simulate window resize
    await act(async () => {
      global.dispatchEvent(new Event('resize'));
    });

    await waitFor(() => {
      expect(mockMap.invalidateSize).toHaveBeenCalled();
    });
  });

  test('displays statistics panel', async () => {
    await act(async () => {
      render(<GPSMap />);
    });

    await waitFor(() => {
      expect(screen.getByTestId('stats-panel')).toBeInTheDocument();
      expect(screen.getByText(/total locations/i)).toBeInTheDocument();
      expect(screen.getByText(/active devices/i)).toBeInTheDocument();
    });
  });

  test('handles geolocation', async () => {
    const mockGeolocation = {
      getCurrentPosition: jest.fn((success) =>
        success({
          coords: {
            latitude: 40.7128,
            longitude: -74.0060
          }
        })
      )
    };

    Object.defineProperty(global.navigator, 'geolocation', {
      value: mockGeolocation,
      writable: true
    });

    await act(async () => {
      render(<GPSMap />);
    });

    const locateButton = screen.getByTestId('locate-button');

    await act(async () => {
      fireEvent.click(locateButton);
    });

    await waitFor(() => {
      expect(mockGeolocation.getCurrentPosition).toHaveBeenCalled();
      expect(mockMap.setView).toHaveBeenCalledWith([40.7128, -74.0060], expect.any(Number));
    });
  });
});
