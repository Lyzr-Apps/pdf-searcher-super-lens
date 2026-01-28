/**
 * Iframe Logger - Pushes all console logs to parent window
 *
 * This utility intercepts console methods (log, error, warn, info, debug)
 * and forwards them to the parent window via postMessage for display
 * in the parent app's log component.
 */

export type LogLevel = 'log' | 'error' | 'warn' | 'info' | 'debug';

export interface LogMessage {
  source: 'vite-app';
  type: LogLevel;
  data: unknown[];
  timestamp: string;
}

// Store original console methods
const originalConsole = {
  log: console.log.bind(console),
  error: console.error.bind(console),
  warn: console.warn.bind(console),
  info: console.info.bind(console),
  debug: console.debug.bind(console),
};

// Check if running in iframe
const isInIframe = (): boolean => {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true; // If we can't access window.top, we're in a cross-origin iframe
  }
};

// Send log to parent window
const sendToParent = (level: LogLevel, args: unknown[]): void => {
  if (!isInIframe() || typeof window === 'undefined') return;

  try {
    // Format data for parent - serialize objects, handle errors
    const data = args.map(arg => {
      if (arg === null) return 'null';
      if (arg === undefined) return 'undefined';
      if (arg instanceof Error) {
        return { message: arg.message, stack: arg.stack };
      }
      if (typeof arg === 'object') {
        try {
          JSON.stringify(arg); // Test if serializable
          return arg;
        } catch {
          return String(arg);
        }
      }
      return arg;
    });

    // Use vite-app format that parent expects
    const message: LogMessage = {
      source: 'vite-app',
      type: level,
      data,
      timestamp: new Date().toISOString(),
    };

    window.parent.postMessage(message, '*');
  } catch (e) {
    // Silently fail if postMessage fails
    originalConsole.error('Failed to send log to parent:', e);
  }
};

// Create intercepted console method
const createInterceptedMethod = (level: LogLevel) => {
  return (...args: unknown[]): void => {
    // Always call original console method
    originalConsole[level](...args);

    // Send to parent if in iframe
    sendToParent(level, args);
  };
};

// Initialize the iframe logger
let isInitialized = false;

export const initIframeLogger = (): void => {
  if (isInitialized) return;
  if (typeof window === 'undefined') return;

  // Intercept all console methods
  console.log = createInterceptedMethod('log');
  console.error = createInterceptedMethod('error');
  console.warn = createInterceptedMethod('warn');
  console.info = createInterceptedMethod('info');
  console.debug = createInterceptedMethod('debug');

  isInitialized = true;

  // Send initialization message
  if (isInIframe()) {
    window.parent.postMessage({
      source: 'vite-app',
      type: 'info',
      data: ['Next.js app iframe logger initialized'],
      timestamp: new Date().toISOString(),
    }, '*');
  }
};

// Restore original console methods
export const restoreConsole = (): void => {
  console.log = originalConsole.log;
  console.error = originalConsole.error;
  console.warn = originalConsole.warn;
  console.info = originalConsole.info;
  console.debug = originalConsole.debug;
  isInitialized = false;
};

// Manual log send (for cases where you want to send without console)
export const sendLogToParent = (level: LogLevel, ...args: unknown[]): void => {
  sendToParent(level, args);
};

// Auto-initialize if in browser
if (typeof window !== 'undefined') {
  initIframeLogger();
}
