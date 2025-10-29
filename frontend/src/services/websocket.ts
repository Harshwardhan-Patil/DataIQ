import { io, Socket } from 'socket.io-client';
import { API_BASE_URL, WEBSOCKET_CONFIG } from '../utils/constants';
import type { WebSocketMessage } from '../types/websocket';
import { useAuthStore, useWebSocketStore } from '../store';

export class SocketIOService {
  private socket: Socket | null = null;
  private reconnectAttempts = 0;
  private messageHandlers: Set<(message: WebSocketMessage) => void> = new Set();
  private connectionHandlers: Set<(connected: boolean) => void> = new Set();
  private errorHandlers: Set<(error: any) => void> = new Set();

  connect(): void {
    const { tokens } = useAuthStore.getState();

    if (!tokens?.access_token) {
      console.warn('Cannot connect to Socket.IO: No access token');
      return;
    }

    // Disconnect existing connection if any
    if (this.socket) {
      console.log('Disconnecting existing socket before reconnect');
      this.socket.disconnect();
      this.socket = null;
    }

    try {
      console.log('Connecting to Socket.IO at:', API_BASE_URL);

      this.socket = io(API_BASE_URL, {
        // path defaults to '/socket.io' - don't override unless needed
        auth: {
          token: tokens.access_token
        },
        transports: [...WEBSOCKET_CONFIG.TRANSPORTS],
        upgrade: true,  // Allow transport upgrade
        timeout: WEBSOCKET_CONFIG.RECONNECT_INTERVAL * 2,
        reconnectionAttempts: WEBSOCKET_CONFIG.MAX_RECONNECT_ATTEMPTS,
        reconnectionDelay: WEBSOCKET_CONFIG.RECONNECT_INTERVAL,
        reconnectionDelayMax: 10000,
        autoConnect: true,
        forceNew: true,
        withCredentials: false  // Set to true if you need credentials
      });

      this.setupEventHandlers();

      console.log('Socket.IO instance created, waiting for connection...');
    } catch (error) {
      console.error('Socket.IO connection error:', error);
      this.notifyErrorHandlers(error);
    }
  }

  private setupEventHandlers(): void {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      console.log('✅ Socket.IO connected successfully');
      console.log('Socket ID:', this.socket?.id);
      console.log('Transport:', this.socket?.io.engine.transport.name);

      this.reconnectAttempts = 0;
      this.notifyConnectionHandlers(true);

      useWebSocketStore.getState().setConnected(true);
      useWebSocketStore.getState().resetReconnectAttempts();

      // this.startPing();
    });

    this.socket.on('disconnect', (reason) => {
      console.log('❌ Socket.IO disconnected:', reason);
      this.notifyConnectionHandlers(false);
    });

    this.socket.on('connect_error', (error) => {
      console.error('❌ Socket.IO connection error:', error.message);
      this.notifyErrorHandlers(error);

      // Check if the error is due to an authentication problem
      // The actual error message depends on your server implementation.
      // Common messages include 'Authentication error', 'Invalid token', or a specific error code.
      if (error.message.includes('Authentication error') || error.message.includes('Invalid token')) {
        console.error('Authentication failed. Stopping reconnection attempts.');
        // Stop the client from automatically trying to reconnect
        this.disconnect();

        // Here you would typically trigger a logout or token refresh
        // For example: useAuthStore.getState().logout();
      }

      this.reconnectAttempts++;

      useWebSocketStore.getState().incrementReconnectAttempts();
      useWebSocketStore.getState().setError(error.message);

      console.log('Reconnect attempts:', this.reconnectAttempts);
    });

    this.socket.on('error', (error) => {
      console.error('❌ Socket.IO error:', error);
      this.notifyErrorHandlers(error);
    });

    // Listen for connection confirmation
    this.socket.on('connection', (data) => {
      console.log('📨 Connection confirmation received:', data);
      this.notifyMessageHandlers({
        type: 'connection',
        data,
        timestamp: new Date().toISOString()
      });
    });

    // Listen for all message types
    this.socket.on('progress_update', (data) => {
      console.log('📊 Progress update:', data);
      this.notifyMessageHandlers({
        type: 'progress_update',
        data,
        timestamp: new Date().toISOString()
      });
    });

    // NEW: Listen for task start notification (from Celery via Redis Pub/Sub)
    this.socket.on('task_started', (data) => {
      console.log('🚀 Task started:', data);
      this.notifyMessageHandlers({
        type: 'task_started',
        data,
        timestamp: data.timestamp || new Date().toISOString()
      });
    });

    this.socket.on('task_completed', (data) => {
      console.log('✅ Task completed:', data);
      this.notifyMessageHandlers({
        type: 'task_completed',
        data,
        timestamp: new Date().toISOString()
      });
    });

    this.socket.on('task_failed', (data) => {
      console.log('❌ Task failed:', data);
      this.notifyMessageHandlers({
        type: 'task_failed',
        data,
        timestamp: new Date().toISOString()
      });
    });

    this.socket.on('data_preview', (data) => {
      console.log('👀 Data preview:', data);
      this.notifyMessageHandlers({
        type: 'data_preview',
        data,
        timestamp: new Date().toISOString()
      });
    });

    this.socket.on('task_update', (data) => {
      console.log('🔄 Task update:', data);
      this.notifyMessageHandlers({
        type: 'task_update',
        data,
        timestamp: new Date().toISOString()
      });
    });

    this.socket.on('task_subscribed', (data) => {
      console.log('✅ Task subscribed:', data);
      this.notifyMessageHandlers({
        type: 'task_subscribed',
        data,
        timestamp: new Date().toISOString()
      });
    });

    this.socket.on('task_unsubscribed', (data) => {
      console.log('✅ Task unsubscribed:', data);
      this.notifyMessageHandlers({
        type: 'task_unsubscribed',
        data,
        timestamp: new Date().toISOString()
      });
    });

    // this.socket.on('pong', (data) => {
    //   // Don't log pongs to avoid noise
    //   this.notifyMessageHandlers({
    //     type: 'pong',
    //     data,
    //     timestamp: new Date().toISOString()
    //   });
    // });

    // // Log all events for debugging (optional - remove in production)
    // this.socket.onAny((eventName, ...args) => {
    //   if (eventName !== 'pong') {  // Don't log pings/pongs
    //     console.log(`📨 Socket event: ${eventName}`, args);
    //   }
    // });
  }

  subscribeToTask(taskId: string): void {
    if (this.socket?.connected) {
      console.log(`📝 Subscribing to task: ${taskId}`);
      this.socket.emit('subscribe_task', { task_id: taskId });
    } else {
      console.warn('Cannot subscribe to task: Socket not connected');
    }
  }

  unsubscribeFromTask(taskId: string): void {
    if (this.socket?.connected) {
      console.log(`📝 Unsubscribing from task: ${taskId}`);
      this.socket.emit('unsubscribe_task', { task_id: taskId });
    } else {
      console.warn('Cannot unsubscribe from task: Socket not connected');
    }
  }

  // ping(): void {
  //   if (this.socket?.connected) {
  //     this.socket.emit('ping', { timestamp: new Date().toISOString() });
  //   }
  // }

  send(event: string, data: any): void {
    if (this.socket?.connected) {
      console.log(`📤 Sending event: ${event}`, data);
      this.socket.emit(event, data);
    } else {
      console.warn(`Cannot send event ${event}: Socket not connected`);
    }
  }

  disconnect(): void {
    console.log('🔌 Disconnecting Socket.IO...');
    // this.stopPing();

    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }

    this.reconnectAttempts = 0;
  }

  // private startPing(): void {
  //   this.stopPing(); // Clear any existing timer
  //   const pingInterval = WEBSOCKET_CONFIG?.PING_INTERVAL || 30000;

  //   this.pingTimer = window.setInterval(() => {
  //     this.ping();
  //   }, pingInterval);
  // }

  // private stopPing(): void {
  //   if (this.pingTimer) {
  //     clearInterval(this.pingTimer);
  //     this.pingTimer = null;
  //   }
  // }

  onMessage(handler: (message: WebSocketMessage) => void): () => void {
    this.messageHandlers.add(handler);
    return () => this.messageHandlers.delete(handler);
  }

  onConnection(handler: (connected: boolean) => void): () => void {
    this.connectionHandlers.add(handler);
    return () => this.connectionHandlers.delete(handler);
  }

  onError(handler: (error: any) => void): () => void {
    this.errorHandlers.add(handler);
    return () => this.errorHandlers.delete(handler);
  }

  private notifyMessageHandlers(message: WebSocketMessage): void {
    this.messageHandlers.forEach((handler) => {
      try {
        handler(message);
      } catch (error) {
        console.error('Error in message handler:', error);
      }
    });
  }

  private notifyConnectionHandlers(connected: boolean): void {
    this.connectionHandlers.forEach((handler) => {
      try {
        handler(connected);
      } catch (error) {
        console.error('Error in connection handler:', error);
      }
    });
  }

  private notifyErrorHandlers(error: any): void {
    this.errorHandlers.forEach((handler) => {
      try {
        handler(error);
      } catch (error) {
        console.error('Error in error handler:', error);
      }
    });
  }

  isConnected(): boolean {
    return this.socket?.connected || false;
  }

  getSocket(): Socket | null {
    return this.socket;
  }
}

// Singleton instance
export const socketService = new SocketIOService();

// Export for backward compatibility
export const websocketService = socketService;