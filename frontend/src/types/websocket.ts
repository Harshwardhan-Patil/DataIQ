// WebSocket message types

export type WebSocketMessageType =
  | 'connection'
  | 'progress_update'
  | 'task_started'         // NEW: Initial task start notification
  | 'task_update'          // Progress updates (in_progress status)
  | 'task_completed'
  | 'task_failed'
  | 'task_subscribed'
  | 'task_unsubscribed'
  | 'data_preview'
  | 'data_cleaning'
  | 'data_profiling'
  | 'error'
  | 'ping'
  | 'pong';

export interface WebSocketMessage<T = any> {
  type: WebSocketMessageType;
  data: T;
  timestamp: string;
  task_id?: string;
}

// Payload structure from Redis Pub/Sub (Celery → FastAPI → Frontend)
export interface ProgressUpdate {
  user_id: string;         // User to notify
  task_id: string;         // Celery task ID
  status: string;          // "started" | "in_progress" | "completed" | "failed"
  progress: number;        // 0-100
  stage: string;           // Current processing stage
  message: string;         // Human-readable status message
  timestamp: string;       // ISO 8601 timestamp
  result_ref?: string;     // Optional: Reference to stored result (Mongo ID, S3 URL, etc.)
  extra?: Record<string, any>; // Optional: Additional metadata
}

export interface TaskCompletedMessage {
  user_id: string;
  task_id: string;
  status: 'completed';
  progress: 100;
  stage: string;
  message: string;
  timestamp: string;
  result_ref?: string;     // Reference to stored result
  extra?: Record<string, any>;
}

export interface TaskResult {
  status: 'completed' | 'failed';
  data?: any;
  error?: string;
}

export interface TaskFailedMessage {
  user_id: string;
  task_id: string;
  status: 'failed';
  progress: number;
  stage: string;
  message: string;         // Error description
  timestamp: string;
  extra?: Record<string, any>;
}

export interface TaskUpdateMessage {
  user_id: string;
  task_id: string;
  status: 'in_progress' | 'started';
  progress: number;
  stage: string;
  message: string;
  timestamp: string;
  result_ref?: string;
  extra?: Record<string, any>;
  eta?: string;            // Backward compatibility
  qualityMetrics?: any;    // Backward compatibility
}

export interface WebSocketState {
  isConnected: boolean;
  isConnecting: boolean;
  error: string | null;
  lastMessage: WebSocketMessage | null;
}
