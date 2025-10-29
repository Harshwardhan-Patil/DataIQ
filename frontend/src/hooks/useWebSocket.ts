import { useEffect, useCallback } from 'react';
import { socketService } from '../services/websocket';
import { useWebSocketStore } from '../store';
import { useAuthStore } from '../store';
import type { ProgressUpdate } from '../types/websocket';

export const useWebSocket = () => {
  const isAuthenticated = useAuthStore(state => state.isAuthenticated);
  const isConnected = useWebSocketStore(state => state.isConnected);
  const lastMessage = useWebSocketStore(state => state.lastMessage);
  const setConnected = useWebSocketStore(state => state.setConnected);
  const setConnecting = useWebSocketStore(state => state.setConnecting);
  const setError = useWebSocketStore(state => state.setError);
  const setLastMessage = useWebSocketStore(state => state.setLastMessage);
  const setTaskResult = useWebSocketStore(state => state.setTaskResult); // ✨ Get the new setter
  const incrementReconnectAttempts = useWebSocketStore(state => state.incrementReconnectAttempts);
  const resetReconnectAttempts = useWebSocketStore(state => state.resetReconnectAttempts);


  // Connect to WebSocket
  const connect = useCallback(() => {
    if (!isAuthenticated) {
      console.warn('Cannot connect: User not authenticated');
      return;
    }

    setConnecting(true);
    socketService.connect();
  }, [isAuthenticated, setConnecting]);

  // Disconnect from WebSocket
  const disconnect = useCallback(() => {
    socketService.disconnect();
    setConnected(false);
  }, [setConnected]);

  // Send message
  const sendMessage = useCallback((event: string, data: any) => {
    socketService.send(event, data);
  }, []);

  // Subscribe to task updates
  const subscribeToTask = useCallback((taskId: string) => {
    socketService.subscribeToTask(taskId);
  }, []);

  // Unsubscribe from task updates
  const unsubscribeFromTask = useCallback((taskId: string) => {
    socketService.unsubscribeFromTask(taskId);
  }, []);

  // Setup WebSocket event handlers
  useEffect(() => {
    if (!isAuthenticated) return;

    const unsubscribeConnection = socketService.onConnection((connected) => {
      setConnected(connected);
      if (connected) {
        resetReconnectAttempts();
      } else {
        incrementReconnectAttempts();
      }
    });

    const unsubscribeMessage = socketService.onMessage((message) => {
      setLastMessage(message);

      // Handle task completion (from Celery via Redis Pub/Sub)
      if (message.type === 'task_completed' && message.data?.task_id) {
        setTaskResult(message.data.task_id, {
          status: 'completed',
          data: message.data.result_ref || message.data.result || message.data
        });
      }
      // Handle task failure (from Celery via Redis Pub/Sub)
      else if (message.type === 'task_failed' && message.data?.task_id) {
        setTaskResult(message.data.task_id, {
          status: 'failed',
          error: message.data.message || message.data.error || 'Task failed'
        });
      }
      // Handle task started event (from Celery via Redis Pub/Sub)
      else if (message.type === 'task_started' && message.data?.task_id) {
        console.log(`🚀 Task ${message.data.task_id} started:`, message.data);
        // You can add state updates here if needed (e.g., show "Task starting..." notification)
      }
    });

    const unsubscribeError = socketService.onError((error) => {
      setError(error.message || 'Socket.IO error');
    });

    // Auto-connect when authenticated
    connect();

    return () => {
      unsubscribeConnection();
      unsubscribeMessage();
      unsubscribeError();
      disconnect();
    };
  }, [
    isAuthenticated,
    connect,
    disconnect,
    setConnected,
    setError,
    setLastMessage,
    setTaskResult,
    incrementReconnectAttempts,
    resetReconnectAttempts,
  ]);

  return {
    isConnected,
    lastMessage,
    connect,
    disconnect,
    sendMessage,
    subscribeToTask,
    unsubscribeFromTask,
  };
};

// Hook for listening to specific message types
export const useWebSocketMessage = <T = any>(
  messageType: string,
  handler: (data: T) => void
) => {
  const { lastMessage } = useWebSocketStore();

  useEffect(() => {
    if (lastMessage && lastMessage.type === messageType) {
      handler(lastMessage.data);
    }
  }, [lastMessage, messageType, handler]);
};

// Hook for listening to progress updates
export const useProgressUpdates = (
  taskId: string,
  onProgress: (progress: ProgressUpdate) => void
) => {
  useWebSocketMessage<ProgressUpdate>('progress_update', (data) => {
    if (data.task_id === taskId) {
      onProgress(data);
    }
  });
};


export const useTaskSubscription = (
  taskId: string | null,
  callbacks: {
    onComplete: (data: any) => void;
    onError: (error: string) => void;
  }
) => {
  const taskResult = useWebSocketStore((state) => (taskId ? state.taskResults[taskId] : undefined));
  const clearTaskResult = useWebSocketStore((state) => state.clearTaskResult);

  useEffect(() => {
    if (!taskResult || !taskId) return;
    console.log("TaskResult", taskResult);
    if (taskResult.status === 'completed') {
      callbacks.onComplete(taskResult.data);
      // Clean up the result from the store to prevent re-triggering
      clearTaskResult(taskId);
    } else if (taskResult.status === 'failed') {
      callbacks.onError(taskResult.error || 'An unknown error occurred.');
      clearTaskResult(taskId);
    }

  }, [taskResult, taskId, callbacks, clearTaskResult]);
};