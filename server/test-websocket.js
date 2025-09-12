/**
 * Simple WebSocket connection test
 * This script tests the WebSocket server connectivity
 */
import WebSocket from 'ws';

const WS_URL = 'ws://localhost:3001';

console.log('Testing WebSocket connection to:', WS_URL);

const ws = new WebSocket(WS_URL);

ws.on('open', () => {
  console.log('✅ WebSocket connected successfully!');
  
  // Send a ping message
  ws.send(JSON.stringify({ type: 'ping' }));
  
  // Subscribe to location updates
  ws.send(JSON.stringify({ 
    type: 'subscribe', 
    streams: ['locations', 'devices', 'notifications'] 
  }));
});

ws.on('message', (data) => {
  try {
    const message = JSON.parse(data.toString());
    console.log('📨 Received message:', message.type, message);
  } catch (error) {
    console.log('📨 Received raw message:', data.toString());
  }
});

ws.on('close', (code, reason) => {
  console.log('❌ WebSocket closed:', code, reason.toString());
  process.exit(0);
});

ws.on('error', (error) => {
  console.error('💥 WebSocket error:', error.message);
  process.exit(1);
});

// Close connection after 5 seconds
setTimeout(() => {
  console.log('🔌 Closing WebSocket connection...');
  ws.close(1000, 'Test complete');
}, 5000);
