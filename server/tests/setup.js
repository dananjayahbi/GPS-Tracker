// Jest setup file for global test configuration
import { jest } from '@jest/globals';

// Increase timeout for integration tests
jest.setTimeout(15000);

// Mock console.log for cleaner test output
const originalConsoleLog = console.log;
const originalConsoleError = console.error;

beforeAll(() => {
  // Suppress most console output during tests unless DEBUG is set
  if (!process.env.DEBUG) {
    console.log = jest.fn();
    console.error = jest.fn();
  }
});

afterAll(() => {
  // Restore console methods
  console.log = originalConsoleLog;
  console.error = originalConsoleError;
});

// Global test utilities
global.testUtils = {
  sleep: (ms) => new Promise(resolve => setTimeout(resolve, ms)),
  
  // Helper to clean up test files
  cleanupTestFiles: async (directories) => {
    const fs = require('fs').promises;
    for (const dir of directories) {
      try {
        await fs.rmdir(dir, { recursive: true });
      } catch (error) {
        // Ignore cleanup errors
      }
    }
  },
  
  // Helper to wait for server to be ready
  waitForServer: async (port, maxAttempts = 10) => {
    const net = require('net');
    
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        await new Promise((resolve, reject) => {
          const socket = new net.Socket();
          socket.setTimeout(1000);
          
          socket.on('connect', () => {
            socket.destroy();
            resolve();
          });
          
          socket.on('timeout', () => {
            socket.destroy();
            reject(new Error('Timeout'));
          });
          
          socket.on('error', (error) => {
            socket.destroy();
            reject(error);
          });
          
          socket.connect(port, 'localhost');
        });
        
        return; // Server is ready
      } catch (error) {
        if (attempt === maxAttempts - 1) {
          throw new Error(`Server not ready after ${maxAttempts} attempts`);
        }
        await global.testUtils.sleep(100);
      }
    }
  }
};
