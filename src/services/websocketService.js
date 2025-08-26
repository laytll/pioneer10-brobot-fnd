import io from 'socket.io-client';
import API_CONFIG from '../config/api';
import logger from '../utils/logger';

class WebSocketService {
  constructor() {
    this.socket = null;
    this.isConnected = false;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 1000; // Start with 1 second
    this.listeners = new Map(); // Use a Map of Sets for multiple listeners per event
  }

  connect() {
    logger.info('🔌 Connecting to WebSocket server at:', API_CONFIG.BASE_URL);
    
    // Disconnect existing connection if any
    this.disconnect();
    
    this.socket = io(API_CONFIG.BASE_URL, {
      transports: ['websocket', 'polling'], // Try WebSocket first, fallback to polling
      timeout: 10000,
      forceNew: true,
      reconnection: true,
      reconnectionAttempts: this.maxReconnectAttempts,
      reconnectionDelay: this.reconnectDelay,
    });

    // Connection events
    this.socket.on('connect', () => {
      logger.info('✅ WebSocket connected successfully');
      this.isConnected = true;
      this.reconnectAttempts = 0;
      this.reconnectDelay = 1000; // Reset delay on successful connection
      
      // Re-subscribe all active listeners
      for (const [eventType] of this.listeners) {
        if (this.listeners.get(eventType)?.size > 0) {
          logger.info(`🔔 Re-subscribing to ${eventType} after reconnect.`);
          this.socket.emit(`subscribe_${eventType}`);
        }
      }
      this.emit('connection_status', { connected: true });
    });

    this.socket.on('disconnect', (reason) => {
      logger.warn('❌ WebSocket disconnected:', reason);
      this.isConnected = false;
      this.emit('connection_status', { connected: false, reason });
    });

    this.socket.on('connect_error', (error) => {
      logger.error('🔥 WebSocket connection error:', error.message);
      this.isConnected = false;
      this.reconnectAttempts++;
      
      if (this.reconnectAttempts >= this.maxReconnectAttempts) {
  logger.error('❌ Maximum reconnection attempts reached');
        this.emit('connection_error', { 
          error: 'Failed to connect after maximum attempts',
          attempts: this.reconnectAttempts 
        });
      } else {
        // Exponential backoff for reconnection delay
        this.reconnectDelay = Math.min(this.reconnectDelay * 1.5, 10000);
      }
    });

    this.socket.on('status', (data) => {
      logger.debug('📊 Server status:', data);
    });

    return this.socket;
  }

  disconnect() {
    if (this.socket) {
  logger.info('🔌 Disconnecting WebSocket...');
      this.socket.disconnect();
      this.socket = null;
      this.isConnected = false;
      // Do not clear listeners on disconnect, so they can be re-established on reconnect
    }
  }

  /**
   * Subscribe a callback to a specific event type.
   * @param {string} eventType - The event to subscribe to (e.g., 'combined', 'poses', 'video').
   * @param {Function} callback - The function to call when the event is received.
   */
  subscribe(eventType, callback) {
    if (!this.socket) {
      logger.error(`❌ WebSocket not connected - cannot subscribe to ${eventType}`);
      return;
    }

    if (!this.listeners.has(eventType)) {
      this.listeners.set(eventType, new Set());
    }

    const listenerSet = this.listeners.get(eventType);

    // If this is the first listener for this event type, send the subscription message to the server.
    if (listenerSet.size === 0) {
      logger.info(`🔔 Subscribing to ${eventType} updates...`);
      this.socket.emit(`subscribe_${eventType}`);
      
      // Add a generic handler that distributes the event to all registered callbacks.
      this.socket.on(`${eventType}_update`, (data) => {
        this.listeners.get(eventType)?.forEach(cb => cb(data));
      });
      // Also handle the legacy 'data' event name for compatibility
      this.socket.on(`${eventType}_data`, (data) => {
        this.listeners.get(eventType)?.forEach(cb => cb(data));
      });
    }

    // Add the new callback to the set.
    listenerSet.add(callback);
    logger.debug(`Added listener for ${eventType}. Total listeners: ${listenerSet.size}`);
  }

  /**
   * Unsubscribe a callback from a specific event type.
   * @param {string} eventType - The event to unsubscribe from.
   * @param {Function} callback - The specific callback to remove.
   */
  unsubscribe(eventType, callback) {
    if (!this.socket) return;

    const listenerSet = this.listeners.get(eventType);
    if (!listenerSet || !listenerSet.has(callback)) {
      return; // Nothing to do
    }

    // Remove the callback from the set.
    listenerSet.delete(callback);
    logger.debug(`Removed listener for ${eventType}. Remaining listeners: ${listenerSet.size}`);

    // If this was the last listener for this event, unsubscribe from the server.
    if (listenerSet.size === 0) {
      logger.info(`🔕 Unsubscribing from ${eventType} updates as there are no more listeners.`);
      this.socket.emit(`unsubscribe_${eventType}`);
      this.socket.off(`${eventType}_update`);
      this.socket.off(`${eventType}_data`);
      this.listeners.delete(eventType);
    }
  }

  // Clean up all subscriptions
  unsubscribeAll() {
    logger.info('🔕 Unsubscribing from all WebSocket events...');
    for (const eventType of this.listeners.keys()) {
      this.socket.emit(`unsubscribe_${eventType}`);
      this.socket.off(`${eventType}_update`);
      this.socket.off(`${eventType}_data`);
    }
    this.listeners.clear();
  }

  // Generic event emitter for internal events
  on(event, callback) {
    if (!this._eventHandlers) {
      this._eventHandlers = new Map();
    }
    
    if (!this._eventHandlers.has(event)) {
      this._eventHandlers.set(event, []);
    }
    
    this._eventHandlers.get(event).push(callback);
  }

  // Remove event handlers for a given event (used in cleanup)
  off(event) {
    if (this._eventHandlers && this._eventHandlers.has(event)) {
      this._eventHandlers.delete(event);
    }
  }

  // Generic event emitter
  emit(event, data) {
    if (this._eventHandlers && this._eventHandlers.has(event)) {
      this._eventHandlers.get(event).forEach(callback => callback(data));
    }
  }

  // Get connection status
  getConnectionStatus() {
    return {
      connected: this.isConnected,
      socketId: this.socket?.id || null,
      reconnectAttempts: this.reconnectAttempts
    };
  }

  // Method to check if WebSocket is available and connected
  isReady() {
    return this.socket && this.isConnected;
  }
}

// Create singleton instance
const websocketService = new WebSocketService();

export default websocketService;
