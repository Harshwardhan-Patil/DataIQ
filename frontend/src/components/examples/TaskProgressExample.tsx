/**
 * Example Component: Task Progress with Updated Celery Workflow
 * 
 * This demonstrates how to properly integrate with the new backend workflow:
 * Celery Worker → Redis Pub/Sub → FastAPI Subscriber → Socket.IO → Frontend
 * 
 * Message Flow:
 * 1. Task starts → "task_started" event (status: "started", progress: 0)
 * 2. Task progresses → "task_update" events (status: "in_progress", progress: 0-99)
 * 3. Task completes → "task_completed" event (status: "completed", progress: 100)
 * OR
 * 3. Task fails → "task_failed" event (status: "failed")
 */

import { useState } from 'react';
import { useWebSocketMessage } from '../../hooks/useWebSocket';
import type { ProgressUpdate, TaskCompletedMessage, TaskFailedMessage } from '../../types/websocket';
import { Progress } from '../ui/progress';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';

interface TaskProgressExampleProps {
  taskId: string;
  taskName?: string;
}

export const TaskProgressExample = ({ taskId, taskName = 'Data Processing' }: TaskProgressExampleProps) => {
  const [taskState, setTaskState] = useState<{
    status: 'idle' | 'started' | 'in_progress' | 'completed' | 'failed';
    progress: number;
    stage: string;
    message: string;
    timestamp?: string;
    result?: any;
    error?: string;
  }>({
    status: 'idle',
    progress: 0,
    stage: '',
    message: 'Waiting for task to start...',
  });

  // Listen for task started event (NEW in updated workflow)
  useWebSocketMessage<ProgressUpdate>('task_started', (data) => {
    if (data.task_id === taskId) {
      console.log('🚀 Task started:', data);
      setTaskState({
        status: 'started',
        progress: data.progress || 0,
        stage: data.stage || 'initializing',
        message: data.message || 'Task started',
        timestamp: data.timestamp,
      });
    }
  });

  // Listen for progress updates (in_progress status)
  useWebSocketMessage<ProgressUpdate>('task_update', (data) => {
    if (data.task_id === taskId) {
      console.log('📊 Task update:', data);
      setTaskState({
        status: 'in_progress',
        progress: data.progress,
        stage: data.stage,
        message: data.message,
        timestamp: data.timestamp,
      });
    }
  });

  // Listen for task completion
  useWebSocketMessage<TaskCompletedMessage>('task_completed', (data) => {
    if (data.task_id === taskId) {
      console.log('✅ Task completed:', data);
      setTaskState({
        status: 'completed',
        progress: 100,
        stage: data.stage || 'completed',
        message: data.message || 'Task completed successfully!',
        timestamp: data.timestamp,
        result: data.result_ref || data.extra,
      });
    }
  });

  // Listen for task failure
  useWebSocketMessage<TaskFailedMessage>('task_failed', (data) => {
    if (data.task_id === taskId) {
      console.error('❌ Task failed:', data);
      setTaskState({
        status: 'failed',
        progress: data.progress || 0,
        stage: data.stage || 'failed',
        message: data.message || 'Task failed',
        timestamp: data.timestamp,
        error: data.message,
      });
    }
  });

  // Helper to get status badge color
  const getStatusBadge = () => {
    switch (taskState.status) {
      case 'idle':
        return <Badge variant="secondary">Idle</Badge>;
      case 'started':
        return <Badge variant="default">Starting...</Badge>;
      case 'in_progress':
        return <Badge variant="default">In Progress</Badge>;
      case 'completed':
        return <Badge variant="default" className="bg-green-500">Completed</Badge>;
      case 'failed':
        return <Badge variant="destructive">Failed</Badge>;
      default:
        return <Badge variant="outline">Unknown</Badge>;
    }
  };

  // Format timestamp
  const formatTime = (isoString?: string) => {
    if (!isoString) return 'N/A';
    try {
      return new Date(isoString).toLocaleTimeString();
    } catch {
      return 'Invalid time';
    }
  };

  return (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>{taskName}</CardTitle>
            <CardDescription>Task ID: {taskId}</CardDescription>
          </div>
          {getStatusBadge()}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Progress Bar */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="font-medium">Progress</span>
            <span className="text-muted-foreground">{taskState.progress}%</span>
          </div>
          <Progress value={taskState.progress} className="h-2" />
        </div>

        {/* Current Stage */}
        <div className="space-y-1">
          <div className="text-sm font-medium">Current Stage</div>
          <div className="text-sm text-muted-foreground capitalize">
            {taskState.stage || 'N/A'}
          </div>
        </div>

        {/* Status Message */}
        <div className="space-y-1">
          <div className="text-sm font-medium">Status</div>
          <div className="text-sm text-muted-foreground">
            {taskState.message}
          </div>
        </div>

        {/* Timestamp */}
        {taskState.timestamp && (
          <div className="space-y-1">
            <div className="text-sm font-medium">Last Update</div>
            <div className="text-sm text-muted-foreground">
              {formatTime(taskState.timestamp)}
            </div>
          </div>
        )}

        {/* Error Message (if failed) */}
        {taskState.status === 'failed' && taskState.error && (
          <div className="space-y-1 rounded-lg bg-red-50 p-3 dark:bg-red-950">
            <div className="text-sm font-medium text-red-800 dark:text-red-200">Error</div>
            <div className="text-sm text-red-700 dark:text-red-300">
              {taskState.error}
            </div>
          </div>
        )}

        {/* Result (if completed) */}
        {taskState.status === 'completed' && taskState.result && (
          <div className="space-y-1 rounded-lg bg-green-50 p-3 dark:bg-green-950">
            <div className="text-sm font-medium text-green-800 dark:text-green-200">Result</div>
            <div className="text-sm text-green-700 dark:text-green-300">
              {typeof taskState.result === 'string' 
                ? taskState.result 
                : JSON.stringify(taskState.result, null, 2)}
            </div>
          </div>
        )}

        {/* Debug Info (Development Only) */}
        {import.meta.env.DEV && (
          <details className="rounded-lg bg-gray-100 p-3 text-xs dark:bg-gray-800">
            <summary className="cursor-pointer font-medium">Debug Info</summary>
            <pre className="mt-2 overflow-auto">
              {JSON.stringify(taskState, null, 2)}
            </pre>
          </details>
        )}
      </CardContent>
    </Card>
  );
};

export default TaskProgressExample;
