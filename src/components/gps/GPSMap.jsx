'use client';

import { useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix for default markers in React-Leaflet
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: '/images/marker-icon-2x.png',
  iconUrl: '/images/marker-icon.png',
  shadowUrl: '/images/marker-shadow.png',
});

// Custom GPS marker icon
const gpsIcon = new L.Icon({
  iconUrl: '/images/gps-marker.png',
  iconRetinaUrl: '/images/gps-marker-2x.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowUrl: '/images/marker-shadow.png',
  shadowSize: [41, 41]
});

// Current location marker icon
const currentLocationIcon = new L.Icon({
  iconUrl: '/images/current-location-marker.png',
  iconRetinaUrl: '/images/current-location-marker-2x.png',
  iconSize: [30, 30],
  iconAnchor: [15, 15],
  popupAnchor: [0, -15],
  className: 'current-location-marker'
});

// Component to update map center when location changes
function MapCenterUpdater({ center, zoom }) {
  const map = useMap();
  
  useEffect(() => {
    if (center) {
      map.setView(center, zoom || map.getZoom());
    }
  }, [center, zoom, map]);
  
  return null;
}

/**
 * Main GPS Map Component
 * @param {Object} props
 * @param {Array} props.locations - Array of location objects
 * @param {Object} props.currentLocation - Current/latest location
 * @param {Array} props.route - Route points for polyline
 * @param {Object} props.center - Map center coordinates
 * @param {number} props.zoom - Map zoom level
 * @param {string} props.height - Map container height
 * @param {boolean} props.showRoute - Whether to show route polyline
 * @param {boolean} props.showControls - Whether to show map controls
 * @param {Function} props.onLocationClick - Callback for location marker clicks
 * @param {Function} props.onMapClick - Callback for map clicks
 */
export default function GPSMap({
  locations = [],
  currentLocation = null,
  route = [],
  center = [40.7128, -74.0060], // Default to NYC
  zoom = 13,
  height = '400px',
  showRoute = true,
  showControls = true,
  onLocationClick = null,
  onMapClick = null,
  className = ''
}) {
  const mapRef = useRef(null);

  // Determine map center based on current location or provided center
  const mapCenter = currentLocation 
    ? [currentLocation.latitude, currentLocation.longitude]
    : center;

  // Handle map click events
  const handleMapClick = (e) => {
    if (onMapClick) {
      onMapClick({
        latitude: e.latlng.lat,
        longitude: e.latlng.lng
      });
    }
  };

  // Handle location marker clicks
  const handleLocationClick = (location) => {
    if (onLocationClick) {
      onLocationClick(location);
    }
  };

  // Format timestamp for display
  const formatTimestamp = (timestamp) => {
    return new Date(timestamp).toLocaleString();
  };

  // Format speed for display
  const formatSpeed = (speed) => {
    if (speed === null || speed === undefined) return 'N/A';
    return `${speed} km/h`;
  };

  // Generate route polyline points
  const routePoints = route.map(point => [point.latitude, point.longitude]);

  return (
    <div className={`gps-map-container ${className}`} style={{ height }}>
      <MapContainer
        center={mapCenter}
        zoom={zoom}
        style={{ height: '100%', width: '100%' }}
        ref={mapRef}
        eventHandlers={{
          click: handleMapClick
        }}
        zoomControl={showControls}
        attributionControl={showControls}
      >
        {/* Tile Layer */}
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />

        {/* Update map center when current location changes */}
        <MapCenterUpdater center={mapCenter} zoom={zoom} />

        {/* Current Location Marker */}
        {currentLocation && (
          <Marker
            position={[currentLocation.latitude, currentLocation.longitude]}
            icon={currentLocationIcon}
            eventHandlers={{
              click: () => handleLocationClick(currentLocation)
            }}
          >
            <Popup>
              <div className="p-2">
                <h3 className="font-semibold text-sm mb-2">Current Location</h3>
                <div className="space-y-1 text-xs">
                  <div>
                    <span className="font-medium">Coordinates:</span> 
                    {currentLocation.latitude.toFixed(6)}, {currentLocation.longitude.toFixed(6)}
                  </div>
                  <div>
                    <span className="font-medium">Time:</span> 
                    {formatTimestamp(currentLocation.timestamp)}
                  </div>
                  {currentLocation.speed !== null && (
                    <div>
                      <span className="font-medium">Speed:</span> 
                      {formatSpeed(currentLocation.speed)}
                    </div>
                  )}
                  {currentLocation.altitude !== null && (
                    <div>
                      <span className="font-medium">Altitude:</span> 
                      {currentLocation.altitude}m
                    </div>
                  )}
                  {currentLocation.accuracy && (
                    <div>
                      <span className="font-medium">Accuracy:</span> 
                      {currentLocation.accuracy}
                    </div>
                  )}
                </div>
              </div>
            </Popup>
          </Marker>
        )}

        {/* Historical Location Markers */}
        {locations.map((location, index) => (
          <Marker
            key={location.id || index}
            position={[location.latitude, location.longitude]}
            icon={gpsIcon}
            eventHandlers={{
              click: () => handleLocationClick(location)
            }}
          >
            <Popup>
              <div className="p-2">
                <h3 className="font-semibold text-sm mb-2">Location #{index + 1}</h3>
                <div className="space-y-1 text-xs">
                  <div>
                    <span className="font-medium">Coordinates:</span> 
                    {location.latitude.toFixed(6)}, {location.longitude.toFixed(6)}
                  </div>
                  <div>
                    <span className="font-medium">Time:</span> 
                    {formatTimestamp(location.timestamp)}
                  </div>
                  {location.deviceSerial && (
                    <div>
                      <span className="font-medium">Device:</span> 
                      {location.deviceSerial}
                    </div>
                  )}
                  {location.speed !== null && (
                    <div>
                      <span className="font-medium">Speed:</span> 
                      {formatSpeed(location.speed)}
                    </div>
                  )}
                  {location.course !== null && (
                    <div>
                      <span className="font-medium">Heading:</span> 
                      {location.course}°
                    </div>
                  )}
                </div>
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Route Polyline */}
        {showRoute && routePoints.length > 1 && (
          <Polyline
            positions={routePoints}
            color="#3B82F6"
            weight={3}
            opacity={0.7}
            dashArray="5, 10"
          />
        )}
      </MapContainer>

      {/* Map Legend */}
      {showControls && (
        <div className="absolute bottom-4 left-4 bg-white p-2 rounded shadow-md z-[1000]">
          <div className="text-xs space-y-1">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-red-500 rounded-full"></div>
              <span>Current Location</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
              <span>Historical Location</span>
            </div>
            {showRoute && (
              <div className="flex items-center gap-2">
                <div className="w-4 h-0.5 bg-blue-400 border-dashed border-blue-400" style={{ borderWidth: '1px 0' }}></div>
                <span>Route</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
