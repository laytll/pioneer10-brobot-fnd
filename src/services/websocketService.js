import io from 'socket.io-client';
import API_CONFIG from '../config/api';

class WebSocketService {
  constructor() {
    this.socket = null;
    this.isConnected = false;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 1000; // Start with 1 second
    this.listeners = new Map(); // Store event listeners for cleanup
  }

  connect() {
    console.log('🔌 Connecting to WebSocket server at:', API_CONFIG.BASE_URL);
    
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
      console.log('✅ WebSocket connected successfully');
      this.isConnected = true;
      this.reconnectAttempts = 0;
      this.reconnectDelay = 1000; // Reset delay on successful connection
      this.emit('connection_status', { connected: true });
    });

    this.socket.on('disconnect', (reason) => {
      console.log('❌ WebSocket disconnected:', reason);
      this.isConnected = false;
      this.emit('connection_status', { connected: false, reason });
    });

    this.socket.on('connect_error', (error) => {
      console.error('🔥 WebSocket connection error:', error.message);
      this.isConnected = false;
      this.reconnectAttempts++;
      
      if (this.reconnectAttempts >= this.maxReconnectAttempts) {
        console.error('❌ Maximum reconnection attempts reached');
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
      console.log('📊 Server status:', data);
    });

    return this.socket;
  }

  disconnect() {
    if (this.socket) {
      console.log('🔌 Disconnecting WebSocket...');
      this.socket.disconnect();
      this.socket = null;
      this.isConnected = false;
    }
  }

  // Subscribe to pose updates (real-time keypoint data)
  subscribeToPoses(callback) {
    if (!this.socket) {
      console.error('❌ WebSocket not connected - cannot subscribe to poses');
      return;
    }

    console.log('🔔 Subscribing to pose updates...');
    this.socket.emit('subscribe_poses');
    
    // Listen for pose updates
    this.socket.on('pose_update', callback);
    this.socket.on('pose_data', callback); // Initial data on subscription
    
    // Store listener for cleanup
    this.listeners.set('poses', callback);
  }

  // Subscribe to video updates (real-time video frames)
  subscribeToVideo(callback) {
    if (!this.socket) {
      console.error('❌ WebSocket not connected - cannot subscribe to video');
      return;
    }

    console.log('📹 Subscribing to video updates...');
    this.socket.emit('subscribe_video');
    
    // Listen for video updates
    this.socket.on('video_update', callback);
    this.socket.on('video_frame', callback); // Initial frame on subscription
    
    // Store listener for cleanup
    this.listeners.set('video', callback);
  }

  // Subscribe to combined updates (both poses and video)
  subscribeToCombined(callback) {
    if (!this.socket) {
      console.error('❌ WebSocket not connected - cannot subscribe to combined data');
      return;
    }

    console.log('🔔📹 Subscribing to combined updates...');
    this.socket.emit('subscribe_combined');
    
    // Listen for combined updates
    this.socket.on('combined_update', callback);
    this.socket.on('combined_data', callback); // Initial data on subscription
    
    // Store listener for cleanup
    this.listeners.set('combined', callback);
  }

  // Unsubscribe from specific event type
  unsubscribe(eventType) {
    if (!this.socket) return;

    const callback = this.listeners.get(eventType);
    if (callback) {
      // Remove the specific listeners
      switch (eventType) {
        case 'poses':
          this.socket.off('pose_update', callback);
          this.socket.off('pose_data', callback);
          break;
        case 'video':
          this.socket.off('video_update', callback);
          this.socket.off('video_frame', callback);
          break;
        case 'combined':
          this.socket.off('combined_update', callback);
          this.socket.off('combined_data', callback);
          break;
        default:
          console.warn(`Unknown event type: ${eventType}`);
          break;
      }
      
      this.listeners.delete(eventType);
      console.log(`🔕 Unsubscribed from ${eventType} updates`);
    }
  }

  // Clean up all subscriptions
  unsubscribeAll() {
    console.log('🔕 Unsubscribing from all WebSocket events...');
    
    // eslint-disable-next-line no-unused-vars
    for (const [eventType, callback] of this.listeners) {
      this.unsubscribe(eventType);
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
