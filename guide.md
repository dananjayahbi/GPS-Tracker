# GPS Tracker User Guide

## Table of Contents
1. [Introduction](#introduction)
2. [System Requirements](#system-requirements)
3. [Initial Setup](#initial-setup)
4. [GF07 Device Configuration](#gf07-device-configuration)
5. [Using the Dashboard](#using-the-dashboard)
6. [Map Interface](#map-interface)
7. [Device Management](#device-management)
8. [Troubleshooting](#troubleshooting)
9. [Advanced Features](#advanced-features)
10. [Maintenance](#maintenance)

---

## Introduction

Welcome to your personal GPS tracking application! This comprehensive system allows you to track GF07 GPS devices in real-time using a modern web interface. The application consists of a Node.js backend server that receives GPS data and a React frontend for visualization and control.

### What You Can Do:
- ✅ Track multiple GPS devices in real-time
- ✅ View location history on interactive maps
- ✅ Export tracking data for analysis
- ✅ Set up geofencing and alerts
- ✅ Monitor device connectivity status
- ✅ Access comprehensive device statistics

---

## System Requirements

### Minimum Requirements:
- **Operating System**: Windows 10/11, macOS 10.14+, or Linux Ubuntu 18.04+
- **Node.js**: Version 18.0 or higher
- **RAM**: 4GB minimum, 8GB recommended
- **Storage**: 2GB free space
- **Network**: Internet connection for device communication
- **Browser**: Chrome 90+, Firefox 88+, Safari 14+, or Edge 90+

### Hardware Requirements:
- **GPS Device**: GF07 GPS Tracker with active SIM card
- **SIM Card**: Data plan enabled (minimum 100MB/month)
- **Router**: Port forwarding capability (for remote access)

---

## Initial Setup

### Step 1: Download and Install

1. **Clone the Repository:**
   ```bash
   git clone https://github.com/yourusername/gps-tracker.git
   cd gps-tracker
   ```

2. **Install Dependencies:**
   ```bash
   # Install backend dependencies
   cd server
   npm install

   # Install frontend dependencies
   cd ../
   npm install
   ```

### Step 2: Environment Configuration

1. **Create Environment File:**
   ```bash
   # In the server directory
   cp .env.example .env
   ```

2. **Configure Settings:**
   ```env
   # Server Configuration
   NODE_ENV=development
   PORT=3001
   TCP_PORT=8080

   # Logging
   LOG_LEVEL=info
   ENABLE_REQUEST_LOGGING=false

   # Security (for production)
   JWT_SECRET=your-secret-key
   CORS_ORIGIN=http://localhost:3000
   ```

### Step 3: Start the Application

1. **Start Backend Server:**
   ```bash
   cd server
   npm run dev
   ```

2. **Start Frontend (in new terminal):**
   ```bash
   npm run dev
   ```

3. **Access Application:**
   Open your browser to: `http://localhost:3000`

---

## GF07 Device Configuration

### Step 1: Prepare Your Device

1. **Unbox and Inspect:**
   - Locate your GF07 GPS tracker
   - Find the IMEI number (usually on a sticker)
   - Note down the IMEI for later reference

2. **SIM Card Setup:**
   - Insert an active SIM card with data plan
   - Ensure the SIM card has no PIN lock
   - Verify data services are enabled

### Step 2: Power On and Initial Setup

1. **Power On:**
   - Press and hold power button for 3 seconds
   - Wait for LED indicators to activate
   - Blue LED = Network connection
   - Green LED = GPS signal acquired

2. **Test Basic Functionality:**
   - Call the SIM card number from your phone
   - Device should respond or show activity

### Step 3: Configure Server Connection

Send the following SMS commands to your device's SIM card number:

#### Set Server Address (Local Setup):
```sms
IP,127.0.0.1,8080#
```

#### For Remote Access (using Ngrok):
```sms
IP,your-ngrok-domain,8080#
```

#### Set Update Interval (30 seconds):
```sms
upload,30#
```

#### Enable GPS Tracking:
```sms
gprs,1#
```

#### Set Device Password (optional but recommended):
```sms
password,123456#
```

### Step 4: Verify Connection

1. **Check Server Logs:**
   - Look for incoming connections in terminal
   - Should see device IMEI in connection logs

2. **Dashboard Verification:**
   - Device status should show "Connected"
   - Location updates should appear on map
   - Device should appear in device list

---

## Using the Dashboard

### Main Dashboard Overview

The dashboard is your central control hub with several key sections:

#### 1. Device Connection Status
- **Green (Connected)**: Device is active and sending data
- **Yellow (Searching)**: Looking for device connection
- **Blue (Setup Required)**: Device needs configuration
- **Red (Offline)**: Server or network issues

#### 2. Statistics Cards
- **Total Locations**: Cumulative location records
- **Active Devices**: Currently connected devices
- **Last Update**: Timestamp of most recent data
- **Average Speed**: Current movement metrics

#### 3. Real-time Controls
- **Real-time Updates**: Toggle live location updates
- **Refresh Interval**: Set update frequency
- **Auto-zoom**: Automatically center map on device

### Navigation Menu

#### Main Sections:
- **Dashboard**: Overview and real-time monitoring
- **Map**: Detailed map view with full controls
- **Devices**: Device management and configuration
- **Settings**: Application preferences
- **Export**: Data export and reporting

---

## Map Interface

### Map Features

#### 1. Interactive Map Controls
- **Zoom**: Mouse wheel or +/- buttons
- **Pan**: Click and drag to move
- **Fullscreen**: Expand map to full window
- **Layer Selection**: Choose map style (satellite, terrain, etc.)

#### 2. Device Markers
- **Current Position**: Real-time device location
- **Location History**: Trail of previous positions
- **Device Info**: Click marker for details

#### 3. Map Tools
- **Geofencing**: Draw virtual boundaries
- **Measurement**: Distance and area calculation
- **Export View**: Save current map view

### Advanced Map Features

#### Route Visualization:
- View complete travel history
- Color-coded by speed or time
- Interactive timeline scrubbing

#### Heatmap View:
- Visualize frequently visited areas
- Identify patterns and routines
- Export heatmap data

---

## Device Management

### Adding New Devices

1. **Navigate to Devices Section**
2. **Click "Add New Device"**
3. **Enter Device Information:**
   - Device Name (friendly identifier)
   - IMEI Number (from device label)
   - Description (optional)
   - Device Type (GF07)

### Device Settings

#### Individual Device Configuration:
- **Update Interval**: How often device reports location
- **Geofencing**: Set virtual boundaries
- **Alerts**: Configure notifications
- **History Retention**: Data storage duration

#### Bulk Operations:
- Update multiple devices simultaneously
- Export device configurations
- Import device lists from CSV

### Device Status Monitoring

#### Real-time Status Indicators:
- **Online/Offline**: Current connection status
- **Battery Level**: Device power status (if supported)
- **Signal Strength**: GPS and cellular signal quality
- **Last Seen**: Timestamp of last communication

---

## Troubleshooting

### Common Issues and Solutions

#### 1. Device Not Connecting

**Symptoms:**
- Device shows as "Setup Required"
- No location updates appearing
- Server logs show no connections

**Solutions:**
- Verify SIM card has active data plan
- Check SMS commands were sent correctly
- Ensure device is powered on (blue LED active)
- Verify server is running on correct ports
- Check firewall settings allow port 8080

#### 2. Intermittent Location Updates

**Symptoms:**
- Location updates are sporadic
- Large gaps in tracking history
- Device shows connected but no data

**Solutions:**
- Move device outdoors for better GPS signal
- Increase update interval (reduce frequency)
- Check data plan hasn't been exhausted
- Restart device by power cycling

#### 3. Inaccurate Location Data

**Symptoms:**
- Location appears in wrong place
- Erratic movement patterns
- Impossible speeds recorded

**Solutions:**
- Wait for GPS to acquire full signal (5-10 minutes)
- Ensure clear view of sky from device
- Check for sources of GPS interference
- Calibrate device position (some models support)

#### 4. Web Application Issues

**Symptoms:**
- Map not loading properly
- Dashboard shows connection errors
- Real-time updates not working

**Solutions:**
- Refresh browser page
- Clear browser cache and cookies
- Check if backend server is running
- Verify WebSocket connections in browser dev tools
- Try different browser or incognito mode

### Advanced Troubleshooting

#### Network Diagnostics:
```bash
# Check if ports are open
netstat -an | grep 8080
netstat -an | grep 3001

# Test TCP connection to device port
telnet localhost 8080
```

#### Server Logs:
```bash
# View real-time logs
tail -f server/logs/combined.log

# Check for errors
grep "ERROR" server/logs/combined.log
```

---

## Advanced Features

### Geofencing

#### Creating Geofences:
1. Open Map interface
2. Click "Geofence" tool
3. Draw boundary on map
4. Set alert conditions
5. Save geofence configuration

#### Geofence Types:
- **Circular**: Define radius from center point
- **Polygon**: Draw custom shape boundaries
- **Route-based**: Follow road networks

### Data Export and Reporting

#### Available Export Formats:
- **CSV**: Spreadsheet-compatible location data
- **JSON**: Raw data for developers
- **KML**: Google Earth compatible
- **GPX**: GPS exchange format

#### Export Options:
- **Date Range**: Specify time period
- **Device Filter**: Select specific devices
- **Data Fields**: Choose included information
- **Compression**: ZIP for large datasets

### API Integration

The application provides REST API endpoints for integration:

#### Authentication:
```javascript
// Get API token
POST /api/auth/login
{
  "username": "admin",
  "password": "your-password"
}
```

#### Get Location Data:
```javascript
// Fetch recent locations
GET /api/locations?limit=100&deviceSerial=IMEI123

// Get specific device info
GET /api/devices/IMEI123
```

---

## Maintenance

### Regular Maintenance Tasks

#### Daily:
- Check device connection status
- Monitor data usage on SIM cards
- Verify real-time updates are working

#### Weekly:
- Review location data accuracy
- Check system logs for errors
- Update device configurations if needed

#### Monthly:
- Export and backup location data
- Clean up old log files
- Update application if new versions available
- Renew SIM card data plans

### System Monitoring

#### Key Metrics to Watch:
- **Server Uptime**: Application availability
- **Memory Usage**: System resource consumption
- **Database Size**: Storage space usage
- **Network Traffic**: Data consumption patterns

#### Performance Optimization:
- Regular database cleanup of old records
- Log file rotation and compression
- Browser cache management
- Network bandwidth monitoring

### Data Backup

#### Automated Backups:
```bash
# Setup daily backup script
crontab -e

# Add backup job (daily at 2 AM)
0 2 * * * /path/to/backup-script.sh
```

#### Manual Backup:
1. Export all location data via web interface
2. Save device configurations
3. Backup application configuration files
4. Store backups in secure location

---

## Security Considerations

### Device Security:
- Change default device passwords
- Use strong SMS command passwords
- Monitor for unauthorized access
- Regular firmware updates (if available)

### Application Security:
- Use HTTPS in production
- Implement strong authentication
- Regular security updates
- Firewall configuration
- Access logging and monitoring

### Data Privacy:
- Location data is sensitive information
- Implement data retention policies
- Secure data transmission
- User access controls
- GDPR compliance considerations

---

## Support and Resources

### Getting Help:
- Check this guide first
- Search issues on GitHub repository
- Contact support via email
- Community forums and discussions

### Useful Resources:
- GF07 Device Manual
- GPS Technical Documentation
- Node.js and React Documentation
- OpenStreetMap Documentation

### Version Information:
- Application Version: 1.0.0
- Last Updated: 2024-01-12
- Compatible Device Models: GF07, GF07s
- Supported Protocols: TCP/UDP GPS protocols

---

*This guide is continuously updated. Please check for the latest version regularly.*
