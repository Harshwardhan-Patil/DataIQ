import { create } from 'zustand';
import type { WebSocketMessage, TaskResult } from '../types/websocket';




interface WebSocketStore {
  isConnected: boolean;
  isConnecting: boolean;
  error: string | null;
  lastMessage: WebSocketMessage | null;
  reconnectAttempts: number;
  /** Stores the final results of tasks, keyed by task_id */
  taskResults: Record<string, TaskResult>;

  // Actions
  setConnected: (isConnected: boolean) => void;
  setConnecting: (isConnecting: boolean) => void;
  setError: (error: string | null) => void;
  setLastMessage: (message: WebSocketMessage | null) => void;
  incrementReconnectAttempts: () => void;
  resetReconnectAttempts: () => void;
  /** Sets the final result for a given task */
  setTaskResult: (taskId: string, result: TaskResult) => void;
  /** Clears the result for a given task */
  clearTaskResult: (taskId: string) => void;
  reset: () => void;
}

export const useWebSocketStore = create<WebSocketStore>((set) => ({
  isConnected: false,
  isConnecting: false,
  error: null,
  lastMessage: null,
  reconnectAttempts: 0,
  taskResults: {}, // Initial state for task results

  setConnected: (isConnected) => set({
    isConnected,
    isConnecting: false,
    error: isConnected ? null : undefined
  }),

  setConnecting: (isConnecting) => set({ isConnecting }),

  setError: (error) => set({ error, isConnecting: false }),

  setLastMessage: (message) => set({ lastMessage: message }),

  incrementReconnectAttempts: () => set((state) => ({
    reconnectAttempts: state.reconnectAttempts + 1
  })),

  resetReconnectAttempts: () => set({ reconnectAttempts: 0 }),

  setTaskResult: (taskId, result) => set((state) => ({
    taskResults: { ...state.taskResults, [taskId]: result },
  })),

  clearTaskResult: (taskId) => set((state) => {
    const newResults = { ...state.taskResults };
    delete newResults[taskId];
    return { taskResults: newResults };
  }),

  reset: () => set({
    isConnected: false,
    isConnecting: false,
    error: null,
    lastMessage: null,
    reconnectAttempts: 0,
    taskResults: {} // Ensure task results are cleared on reset
  })
}));