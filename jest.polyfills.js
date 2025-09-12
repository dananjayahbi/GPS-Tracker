// jest.polyfills.js
// Add TextEncoder/TextDecoder polyfills for Node.js
import { TextEncoder, TextDecoder } from 'util';

global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

// Add other global polyfills if needed
if (typeof globalThis.fetch === 'undefined') {
  global.fetch = require('node-fetch');
}
