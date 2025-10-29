# Celery Quick Start Guide

This guide will help you quickly set up and run the updated Celery-based background task system.

---

## Prerequisites

- **Python 3.11+**
- **Redis** (running on `localhost:6379` or set `REDIS_URL`)
- **MongoDB** (running on `localhost:27017` or set `MONGODB_URL`)
- **Linux/WSL2/Docker** for production (Windows only supports solo pool)

---

## Installation

```bash
cd backend
pip install -r requirements.txt
```

---

## Environment Variables

Create a `.env` file in `backend/` directory:

```env
# MongoDB
MONGODB_URL=mongodb://localhost:27017
MONGODB_DB_NAME=dataiq

# Redis
REDIS_URL=redis://localhost:6379/0

# Security (generate a secure key for production)
SECRET_KEY=your-secret-key-here

# First superuser
FIRST_SUPERUSER=admin@dataiq.com
FIRST_SUPERUSER_PASSWORD=changeme
```

---

## Running the System

### Option 1: Local Development (Separate Terminals)

#### Terminal 1: FastAPI Server
```bash
cd backend
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

#### Terminal 2: Celery Worker
```bash
cd backend

# On Linux/WSL2/Mac:
celery -A app.core.celery_app:celery_app worker \
  --loglevel=info \
  --concurrency=4 \
  --pool=prefork \
  --prefetch-multiplier=1 \
  --max-tasks-per-child=100

# On Windows (solo pool only - not recommended for production):
celery -A app.core.celery_app:celery_app worker \
  --loglevel=info \
  --pool=solo
```

#### Terminal 3 (Optional): Celery Flower (Monitoring UI)
```bash
cd backend
celery -A app.core.celery_app:celery_app flower --port=5555
# Access at http://localhost:5555
```

---

### Option 2: Docker Compose (Recommended)

Create `docker-compose.yml`:

```yaml
version: '3.8'

services:
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 3s
      retries: 5

  mongo:
    image: mongo:7
    ports:
      - "27017:27017"
    volumes:
      - mongo_data:/data/db
    environment:
      - MONGO_INITDB_DATABASE=dataiq

  web:
    build:
      context: ./backend
      dockerfile: Dockerfile
    ports:
      - "8000:8000"
    environment:
      - REDIS_URL=redis://redis:6379/0
      - MONGODB_URL=mongodb://mongo:27017
      - MONGODB_DB_NAME=dataiq
    depends_on:
      - redis
      - mongo
    command: uvicorn app.main:app --host 0.0.0.0 --port 8000

  worker:
    build:
      context: ./backend
      dockerfile: Dockerfile
    environment:
      - REDIS_URL=redis://redis:6379/0
      - MONGODB_URL=mongodb://mongo:27017
      - MONGODB_DB_NAME=dataiq
    depends_on:
      - redis
      - mongo
    command: celery -A app.core.celery_app:celery_app worker --loglevel=info --concurrency=4 --pool=prefork

  flower:
    build:
      context: ./backend
      dockerfile: Dockerfile
    ports:
      - "5555:5555"
    environment:
      - REDIS_URL=redis://redis:6379/0
    depends_on:
      - redis
    command: celery -A app.core.celery_app:celery_app flower --port=5555

volumes:
  mongo_data:
```

Run with:
```bash
docker-compose up -d
```

---

## Verifying the Setup

### 1. Check FastAPI is Running
```bash
curl http://localhost:8000/
# Should return: {"message": "Welcome to DataIQ API", ...}
```

### 2. Check Redis Pub/Sub Subscriber
Look for this in FastAPI logs:
```
✅ Redis Pub/Sub subscriber started for task updates
Subscribed to Redis channel: task_updates
Redis subscriber listener loop started
```

### 3. Check Celery Worker
```bash
celery -A app.core.celery_app:celery_app inspect ping
# Should return: {'worker@hostname': {'ok': 'pong'}}
```

### 4. Check Active Tasks
```bash
celery -A app.core.celery_app:celery_app inspect active
```

---

## Testing a Task

### Via Python:
```python
from app.tasks.data_cleaning import data_profiling_task

# Queue a task
result = data_profiling_task.delay(
    dataset_id="507f1f77bcf86cd799439011",
    user_id="user123"
)

# Check task status
print(f"Task ID: {result.id}")
print(f"Status: {result.status}")
print(f"Result: {result.result}")
```

### Via API:
```bash
curl -X POST http://localhost:8000/api/v1/datasets/{dataset_id}/profile \
  -H "Authorization: Bearer YOUR_TOKEN"
```

---

## Monitoring Progress Updates

### WebSocket Client (JavaScript):
```javascript
const socket = io('http://localhost:8000');

socket.on('connect', () => {
  console.log('Connected to Socket.IO');
});

socket.on('task_update', (data) => {
  console.log('Task Update:', data);
  // data = { task_id, status, progress, stage, message, timestamp }
});

socket.on('task_completed', (data) => {
  console.log('Task Completed:', data);
});

socket.on('task_failed', (data) => {
  console.error('Task Failed:', data);
});
```

---

## Common Issues and Solutions

### Issue 1: "MongoDB client not initialized"
**Solution**: Make sure the Celery worker has started properly and the `worker_process_init` signal fired.

```bash
# Check worker logs for:
"Initializing MongoDB and Redis clients for Celery worker process..."
"MongoDB client initialized successfully. Database: dataiq"
```

### Issue 2: "Redis client not initialized"
**Solution**: Verify Redis is running and the `REDIS_URL` is correct.

```bash
# Test Redis connection:
redis-cli ping
# Should return: PONG
```

### Issue 3: Frontend not receiving updates
**Solution**: Check that the FastAPI Redis subscriber is running.

```bash
# Check FastAPI logs for:
"✅ Redis Pub/Sub subscriber started for task updates"

# Test Redis Pub/Sub manually:
redis-cli
> SUBSCRIBE task_updates
# In another terminal:
redis-cli
> PUBLISH task_updates '{"user_id":"test","task_id":"123","status":"in_progress"}'
```

### Issue 4: Celery worker crashes on Windows
**Solution**: Use WSL2 or Docker. Windows only supports the `solo` pool which doesn't provide true parallelism.

```bash
# Windows workaround (development only):
celery -A app.core.celery_app:celery_app worker --pool=solo --loglevel=info
```

### Issue 5: Tasks stuck in PENDING
**Solution**: Worker may not be running or task routing may be incorrect.

```bash
# Check if worker is consuming from the correct queue:
celery -A app.core.celery_app:celery_app inspect active_queues

# Check task routes in celery_app.py
```

---

## Production Deployment Checklist

- [ ] Use Linux-based workers (prefork pool)
- [ ] Set `SECRET_KEY` in environment (not in code)
- [ ] Use proper MongoDB connection string with authentication
- [ ] Enable Redis password authentication
- [ ] Set appropriate `worker_concurrency` based on CPU cores
- [ ] Configure `task_time_limit` and `task_soft_time_limit`
- [ ] Set up monitoring (Flower, Prometheus, or custom)
- [ ] Configure proper logging (centralized logs)
- [ ] Use HTTPS for FastAPI and WebSocket connections
- [ ] Set up health checks for all services
- [ ] Configure auto-restart on failure (systemd, supervisor, k8s)
- [ ] Implement result backend cleanup (old task results)

---

## Useful Commands

### Celery Inspection:
```bash
# Active tasks
celery -A app.core.celery_app:celery_app inspect active

# Registered tasks
celery -A app.core.celery_app:celery_app inspect registered

# Worker stats
celery -A app.core.celery_app:celery_app inspect stats

# Scheduled tasks
celery -A app.core.celery_app:celery_app inspect scheduled

# Reserved tasks
celery -A app.core.celery_app:celery_app inspect reserved
```

### Task Control:
```bash
# Revoke a task
celery -A app.core.celery_app:celery_app control revoke TASK_ID

# Purge all tasks
celery -A app.core.celery_app:celery_app purge

# Shutdown worker
celery -A app.core.celery_app:celery_app control shutdown
```

### Redis Monitoring:
```bash
redis-cli
> INFO
> PUBSUB CHANNELS
> PUBSUB NUMSUB task_updates
> MONITOR  # Watch all commands (debugging only)
```

---

## Architecture Diagram

```
┌─────────────┐
│   Frontend  │
└──────┬──────┘
       │ WebSocket/Socket.IO
       ▼
┌─────────────────┐
│   FastAPI App   │
│  + Redis Sub    │
└────┬────────┬───┘
     │        │
     │        │ Subscribe
     │        ▼
     │   ┌─────────┐
     │   │  Redis  │◄────── Publish
     │   │ Pub/Sub │
     │   └─────────┘
     │        ▲
     │        │
     ▼        │
┌─────────┐  │
│ MongoDB │  │
└────▲────┘  │
     │       │
     │       │
┌────┴───────┴──────┐
│  Celery Workers   │
│  (Prefork Pool)   │
└───────────────────┘
```

---

## Support

For issues or questions, refer to:
- [CELERY_UPDATE_SUMMARY.md](./CELERY_UPDATE_SUMMARY.md) - Detailed changes
- [implementation_update.md](./implementation_update.md) - Original requirements
- [Bug_tracking.md](./Bug_tracking.md) - Known issues

---

**Last Updated**: October 16, 2025
