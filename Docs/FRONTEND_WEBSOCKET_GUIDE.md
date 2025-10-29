# Frontend WebSocket Integration Guide

**Updated**: October 16, 2025  
**Backend Version**: Celery + Redis Pub/Sub + FastAPI

## Overview

This guide explains how the frontend integrates with the updated backend workflow for real-time task updates.

---

## Architecture Flow

```
┌──────────────┐
│   Frontend   │
│  (React +    │
│  Socket.IO)  │
└──────▲───────┘
       │
       │ Socket.IO events:
       │ - task_started
       │ - task_update
       │ - task_completed
       │ - task_failed
       │
┌──────┴───────┐
│   FastAPI    │
│ + Socket.IO  │
│ + Redis Sub  │
└──────▲───────┘
       │
       │ Redis Pub/Sub
       │ Channel: "task_updates"
       │
┌──────┴───────┐
│    Celery    │
│   Workers    │
└──────────────┘
```

---

## Event Types

### 1. **`task_started`** (NEW)
Sent when a task begins execution.

**Payload:**
```typescript
{
  user_id: string;
  task_id: string;
  status: "started";
  progress: 0;
  stage: string;           // e.g., "starting", "initializing"
  message: string;         // e.g., "Starting data profiling"
  timestamp: string;       // ISO 8601 format
}
```

---

### 2. **`task_update`**
Sent during task execution to report progress.

**Payload:**
```typescript
{
  user_id: string;
  task_id: string;
  status: "in_progress";
  progress: number;        // 0-100
  stage: string;           // e.g., "analyzing", "cleaning", "validating"
  message: string;         // e.g., "Handling missing values"
  timestamp: string;
}
```

---

### 3. **`task_completed`**
Sent when a task finishes successfully.

**Payload:**
```typescript
{
  user_id: string;
  task_id: string;
  status: "completed";
  progress: 100;
  stage: string;           // e.g., "completed"
  message: string;         // e.g., "Data profiling completed"
  timestamp: string;
  result_ref?: string;     // Reference to stored result (Mongo ID, S3 URL)
}
```

**Note:** Heavy data is NOT sent directly. Use `result_ref` to fetch full results from API.

---

### 4. **`task_failed`**
Sent when a task fails.

**Payload:**
```typescript
{
  user_id: string;
  task_id: string;
  status: "failed";
  progress: number;        // Progress at failure
  stage: string;           // Stage where it failed
  message: string;         // Error description
  timestamp: string;
}
```

---

## How to Use

### Basic Usage with Hooks

```typescript
import { useWebSocketMessage } from '@/hooks/useWebSocket';
import type { ProgressUpdate, TaskCompletedMessage } from '@/types/websocket';

function MyComponent() {
  const [taskProgress, setTaskProgress] = useState(0);

  // Listen for progress updates
  useWebSocketMessage<ProgressUpdate>('task_update', (data) => {
    if (data.task_id === myTaskId) {
      setTaskProgress(data.progress);
      console.log(`${data.stage}: ${data.message}`);
    }
  });

  // Listen for completion
  useWebSocketMessage<TaskCompletedMessage>('task_completed', (data) => {
    if (data.task_id === myTaskId) {
      console.log('Task completed!', data.result_ref);
      // Fetch full results from API using result_ref
    }
  });

  return <Progress value={taskProgress} />;
}
```

---

### Complete Example with All Events

```typescript
import { useWebSocketMessage } from '@/hooks/useWebSocket';

function DataProfilingComponent({ datasetId }: { datasetId: string }) {
  const [taskState, setTaskState] = useState({
    status: 'idle',
    progress: 0,
    message: '',
  });

  // 1. Task Started
  useWebSocketMessage('task_started', (data) => {
    if (data.task_id === taskId) {
      setTaskState({ 
        status: 'started', 
        progress: 0, 
        message: data.message 
      });
    }
  });

  // 2. Progress Updates
  useWebSocketMessage('task_update', (data) => {
    if (data.task_id === taskId) {
      setTaskState({ 
        status: 'in_progress', 
        progress: data.progress, 
        message: data.message 
      });
    }
  });

  // 3. Task Completed
  useWebSocketMessage('task_completed', (data) => {
    if (data.task_id === taskId) {
      setTaskState({ 
        status: 'completed', 
        progress: 100, 
        message: 'Complete!' 
      });
      
      // Fetch full result from API
      if (data.result_ref) {
        fetchResult(data.result_ref);
      }
    }
  });

  // 4. Task Failed
  useWebSocketMessage('task_failed', (data) => {
    if (data.task_id === taskId) {
      setTaskState({ 
        status: 'failed', 
        progress: data.progress, 
        message: data.message 
      });
    }
  });

  return (
    <div>
      <Progress value={taskState.progress} />
      <p>{taskState.message}</p>
    </div>
  );
}
```

---

### Using the Task Subscription Hook

For cleaner code, use the `useTaskSubscription` hook:

```typescript
import { useTaskSubscription } from '@/hooks/useWebSocket';

function MyComponent({ taskId }: { taskId: string }) {
  useTaskSubscription(taskId, {
    onComplete: (data) => {
      console.log('Task completed!', data);
      // Handle completion
    },
    onError: (error) => {
      console.error('Task failed:', error);
      // Handle error
    },
  });

  return <div>Processing...</div>;
}
```

---

## Connection Management

### Auto-Connection
The WebSocket connects automatically when the user is authenticated:

```typescript
// In App.tsx
function App() {
  useWebSocket(); // Auto-connects on mount
  return <YourApp />;
}
```

### Manual Connection
```typescript
import { useWebSocket } from '@/hooks/useWebSocket';

function MyComponent() {
  const { connect, disconnect, isConnected } = useWebSocket();

  return (
    <button onClick={() => connect()}>
      {isConnected ? 'Connected' : 'Disconnected'}
    </button>
  );
}
```

---

## Best Practices

### 1. **Filter by Task ID**
Always check if the event is for your task:

```typescript
useWebSocketMessage('task_update', (data) => {
  if (data.task_id !== myTaskId) return; // Ignore other tasks
  // Handle your task update
});
```

### 2. **Don't Expect Heavy Data in Events**
Events contain only metadata. Fetch full results from API:

```typescript
useWebSocketMessage('task_completed', async (data) => {
  if (data.result_ref) {
    // Fetch full result from API endpoint
    const result = await api.get(`/results/${data.result_ref}`);
  }
});
```

### 3. **Handle Connection Errors**
```typescript
const { isConnected, error } = useWebSocketStore();

if (!isConnected) {
  return <Alert>WebSocket disconnected. Reconnecting...</Alert>;
}
```

### 4. **Clean Up Subscriptions**
The hooks automatically clean up, but if using raw socket:

```typescript
useEffect(() => {
  const unsubscribe = socketService.onMessage((msg) => {
    // Handle message
  });

  return () => unsubscribe(); // Clean up
}, []);
```

---

## TypeScript Types

All types are defined in `src/types/websocket.ts`:

```typescript
import type {
  ProgressUpdate,
  TaskCompletedMessage,
  TaskFailedMessage,
  TaskUpdateMessage,
  WebSocketMessage,
} from '@/types/websocket';
```

---

## Debugging

### Enable Debug Logging
Socket.IO logs are enabled by default in development:

```typescript
// In websocket.ts
console.log('📊 Progress update:', data);
console.log('✅ Task completed:', data);
console.log('❌ Task failed:', data);
```

### Monitor Connection
```typescript
const { isConnected, error, lastMessage } = useWebSocketStore();

console.log('Connected:', isConnected);
console.log('Error:', error);
console.log('Last message:', lastMessage);
```

### Check Socket Status
```typescript
import { socketService } from '@/services/websocket';

console.log('Socket connected:', socketService.isConnected());
console.log('Socket instance:', socketService.getSocket());
```

---

## Common Issues

### Issue 1: Not Receiving Events
**Check:**
1. WebSocket is connected (`isConnected === true`)
2. User is authenticated
3. Task ID matches the event's `task_id`
4. Backend Redis Pub/Sub subscriber is running

**Debug:**
```bash
# Check FastAPI logs for:
✅ Redis Pub/Sub subscriber started for task updates
Subscribed to Redis channel: task_updates

# Check browser console for:
✅ Socket.IO connected successfully
📊 Progress update: { task_id: "...", ... }
```

---

### Issue 2: Events for Wrong User
Events are user-specific. The backend filters by `user_id`, so you should only receive events for tasks you created.

---

### Issue 3: Duplicate Events
If you're receiving duplicate events, check:
1. Not initializing WebSocket multiple times
2. Not subscribing to the same event in multiple places
3. Proper cleanup in `useEffect` return functions

---

## Example Components

See `src/components/examples/TaskProgressExample.tsx` for a complete working example.

---

## Migration from Old Code

If migrating from the old async-based backend:

### Old Code:
```typescript
// ❌ Old: Expected different event structure
useWebSocketMessage('progress_update', (data) => {
  // data.progress, data.message (no user_id, no timestamp)
});
```

### New Code:
```typescript
// ✅ New: Updated payload structure
useWebSocketMessage('task_update', (data) => {
  // data includes: user_id, task_id, status, progress, stage, message, timestamp
});
```

### Added Events:
- `task_started` - New event when task begins

---

## Testing

### Mock WebSocket Events (Unit Tests)
```typescript
import { socketService } from '@/services/websocket';

// Simulate event
socketService['notifyMessageHandlers']({
  type: 'task_update',
  data: {
    user_id: 'test-user',
    task_id: 'test-task',
    status: 'in_progress',
    progress: 50,
    stage: 'processing',
    message: 'Processing data...',
    timestamp: new Date().toISOString(),
  },
  timestamp: new Date().toISOString(),
});
```

---

## Performance Considerations

1. **Event Throttling**: Progress updates are sent at reasonable intervals (not every millisecond)
2. **Lightweight Payloads**: Events contain only metadata, not heavy data
3. **User Filtering**: Only receive events for your user_id
4. **Auto Cleanup**: WebSocket disconnects when user logs out

---

## Security

- **Authentication**: Socket.IO requires valid JWT token
- **User Isolation**: Events are filtered by user_id on the backend
- **CORS**: Configured in backend to allow your frontend domain
- **No Sensitive Data**: Events don't contain full datasets, only references

---

## Support

For issues:
1. Check browser console for WebSocket errors
2. Check backend logs for Redis Pub/Sub messages
3. Verify Celery workers are running
4. See [CELERY_UPDATE_SUMMARY.md](./CELERY_UPDATE_SUMMARY.md)

---

**Last Updated**: October 16, 2025
