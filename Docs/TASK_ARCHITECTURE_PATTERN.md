# 🏗️ Task Architecture Pattern - Complete Guide

## Overview

This document defines the **standard pattern** for all Celery tasks in DataIQ. Every task follows the same architecture for consistency, scalability, and maintainability.

---

## 🎯 Core Architecture

```
┌──────────────┐         ┌───────────┐         ┌──────────────┐         ┌──────────────┐
│ Celery Task  │ ──────> │  MongoDB  │ <─────  │   FastAPI    │ ──────> │   Frontend   │
│  (Worker)    │  Store  │  (Heavy   │  Fetch  │  Redis Sub   │ Socket  │  (React)     │
│              │  Data   │   Data)   │  on     │  (Enricher)  │         │              │
└──────────────┘         └───────────┘  Notify └──────────────┘         └──────────────┘
        │                                           ▲
        │                                           │
        └──────> Redis Pub/Sub ────────────────────┘
                 (Lightweight
                  Notification)
```

---

## 📋 Standard Pattern for All Tasks

### 1. **Task Structure**

Every task MUST follow this structure:

```python
@celery_app.task(bind=True, base=ProgressTask)
def task_name(self, dataset_id: str, user_id: str, **kwargs):
    """Task description"""
    task_id = self.request.id
    
    try:
        # 1. NOTIFY START
        report_progress_to_frontend(
            user_id=user_id,
            task_id=task_id,
            status="started",
            progress=0,
            stage="initialization",
            message="Starting task..."
        )
        
        # 2. FETCH DATA
        dataset = get_dataset_by_id(dataset_id)
        if not dataset:
            raise ValueError(f"Dataset {dataset_id} not found")
        
        # 3. PROCESS DATA
        # ... do the actual work ...
        result = do_work(dataset)
        
        # 4. SAVE TO MONGODB (HEAVY DATA)
        update_dataset(dataset_id, {
            "result_field": result,
            "status_field": "completed",
            "generated_at": datetime.utcnow()
        })
        
        # 5. NOTIFY COMPLETION (LIGHTWEIGHT)
        report_progress_to_frontend(
            user_id=user_id,
            task_id=task_id,
            status="completed",
            progress=100,
            stage="completed",
            message="Task completed",
            result_ref=dataset_id  # ✅ REFERENCE ONLY, NOT DATA
        )
        
        return result
        
    except Exception as e:
        # 6. HANDLE ERRORS
        logger.error(f"Task {task_id} failed: {e}", exc_info=True)
        
        update_dataset(dataset_id, {
            "status_field": "failed",
            "error_message": str(e)
        })
        
        report_progress_to_frontend(
            user_id=user_id,
            task_id=task_id,
            status="failed",
            progress=0,
            stage="failed",
            message=f"Error: {str(e)}"
        )
        raise
```

---

## 🗄️ Database Schema

### Dataset Model Fields

Every task type has dedicated fields in the Dataset model:

```python
class Dataset(BaseDocument):
    # ... base fields ...
    
    # ✅ PROFILING RESULTS
    profile_data: Optional[Dict[str, Any]] = None
    profile_recommendations: Optional[List[Dict[str, Any]]] = None
    profile_status: Optional[str] = None  # not_started, processing, completed, failed
    profile_generated_at: Optional[datetime] = None
    
    # ✅ CLEANING RESULTS
    cleaning_results: Optional[Dict[str, Any]] = None  # Summary
    cleaning_history: List[Dict[str, Any]] = []  # All operations
    cleaned_file_path: Optional[str] = None  # Path to cleaned file
    cleaning_status: Optional[str] = None
    cleaning_generated_at: Optional[datetime] = None
    
    # ✅ ANALYSIS RESULTS
    analysis_results: Optional[Dict[str, Any]] = None
    analysis_status: Optional[str] = None
    analysis_generated_at: Optional[datetime] = None
    
    # ✅ METADATA
    processing_steps: List[Dict[str, Any]] = []
    active_tasks: Dict[str, str] = {}  # {task_type: task_id}
```

---

## 📨 Redis Pub/Sub Messages

### Lightweight Notification (Celery → Redis)

```json
{
  "user_id": "68e38fed5ddf9cd6d05e3cbf",
  "task_id": "a797a1f9-f031-4624-81ff-9c45ae81673d",
  "status": "completed",
  "stage": "completed",
  "progress": 100,
  "message": "Data profiling completed",
  "result_ref": "68f14f80f6d89d7f885fbd44",  // ✅ DATASET ID
  "timestamp": "2025-10-16T20:29:16.451618Z"
}
```

**Size**: ~250 bytes ✅

### Enriched Payload (FastAPI → Frontend)

```json
{
  "user_id": "68e38fed5ddf9cd6d05e3cbf",
  "task_id": "a797a1f9-f031-4624-81ff-9c45ae81673d",
  "status": "completed",
  "stage": "completed",
  "progress": 100,
  "message": "Data profiling completed",
  "result_ref": "68f14f80f6d89d7f885fbd44",
  "timestamp": "2025-10-16T20:29:16.451618Z",
  
  // ✅ ENRICHED BY FASTAPI (FROM MONGODB)
  "profile": {
    "basic_info": { ... },
    "schema_info": { ... },
    "data_types": { ... }
  },
  "recommendations": [ ... ],
  "generated_at": "2025-10-16T20:29:15.123456Z"
}
```

---

## 🔄 Complete Flow Example

### Data Profiling Task

#### Step 1: Task Execution (Celery)

```python
# backend/app/tasks/data_cleaning.py

@celery_app.task(bind=True, base=ProgressTask)
def data_profiling_task(self, dataset_id: str, user_id: str):
    task_id = self.request.id
    
    # Notify start
    report_progress_to_frontend(
        user_id=user_id,
        task_id=task_id,
        status="started",
        progress=0,
        message="Starting profiling"
    )
    
    # Fetch and process
    dataset = get_dataset_by_id(dataset_id)
    result = cleaning_service.load_and_inspect_data(dataset)
    
    # ✅ SAVE TO MONGODB
    update_dataset(dataset_id, {
        "profile_data": result["profile"],
        "profile_recommendations": result["recommendations"],
        "profile_status": "completed",
        "profile_generated_at": datetime.utcnow()
    })
    
    # ✅ NOTIFY WITH REFERENCE ONLY
    report_progress_to_frontend(
        user_id=user_id,
        task_id=task_id,
        status="completed",
        progress=100,
        message="Profiling completed",
        result_ref=dataset_id  # NOT THE DATA!
    )
```

#### Step 2: Redis Pub/Sub (Lightweight)

Message published to `task_updates` channel:

```json
{
  "user_id": "user_123",
  "task_id": "task_456",
  "status": "completed",
  "message": "Profiling completed",
  "result_ref": "dataset_789"
}
```

#### Step 3: FastAPI Enrichment

```python
# backend/app/services/redis_subscriber.py

async def _forward_to_socketio(self, user_id, task_id, status, payload):
    # ✅ FETCH HEAVY DATA FROM MONGODB
    if status == "completed" and payload.get("result_ref"):
        await self._enrich_with_db_data(payload)
    
    # Forward enriched payload
    await sio_manager.send_personal_message(user_id, event, payload)

async def _enrich_with_db_data(self, payload):
    dataset_id = payload["result_ref"]
    dataset = await Dataset.get(ObjectId(dataset_id))
    
    # Determine task type and enrich accordingly
    if "profil" in payload["message"].lower():
        payload["profile"] = dataset.profile_data
        payload["recommendations"] = dataset.profile_recommendations
```

#### Step 4: Frontend Updates

```typescript
// frontend/src/hooks/useDataCleaning.ts

useTaskSubscription(taskId, {
  onComplete: (result) => {
    // Data already enriched by FastAPI
    const profile = result.profile;
    const recommendations = result.recommendations;
    
    // Update cache instantly
    queryClient.setQueryData(keys.profile(datasetId), {
      status: 'completed',
      profile,
      recommendations
    });
  }
});
```

---

## 📝 Task Implementation Checklist

When creating a new task, ensure:

### ✅ Task File (`backend/app/tasks/*.py`)

- [ ] Imports `report_progress_to_frontend`
- [ ] Uses `@celery_app.task(bind=True, base=ProgressTask)`
- [ ] Sends `status="started"` notification
- [ ] Fetches data from MongoDB
- [ ] Processes data
- [ ] **Saves results to MongoDB** (NOT Redis)
- [ ] Sends `status="completed"` with `result_ref`
- [ ] Handles errors and sends `status="failed"`

### ✅ Dataset Model (`backend/app/models/dataset.py`)

- [ ] Add result field (e.g., `analysis_results`)
- [ ] Add status field (e.g., `analysis_status`)
- [ ] Add timestamp field (e.g., `analysis_generated_at`)

### ✅ Redis Subscriber (`backend/app/services/redis_subscriber.py`)

- [ ] `_enrich_with_db_data()` handles new result type
- [ ] Detection logic added (check `stage` or `message`)
- [ ] Fetches appropriate fields from Dataset model

### ✅ Frontend Hook (`frontend/src/hooks/*.ts`)

- [ ] Extracts results from payload
- [ ] Updates React Query cache
- [ ] Handles errors appropriately

---

## 🎯 Examples of Each Task Type

### 1. Data Profiling Task

**Stores**: `profile_data`, `profile_recommendations`

```python
update_dataset(dataset_id, {
    "profile_data": result["profile"],
    "profile_recommendations": result["recommendations"],
    "profile_status": "completed",
    "profile_generated_at": datetime.utcnow()
})

report_progress_to_frontend(..., result_ref=dataset_id)
```

### 2. Comprehensive Cleaning Task

**Stores**: `cleaning_results`, `cleaned_file_path`

```python
update_dataset(dataset_id, {
    "cleaning_results": final_results,
    "cleaned_file_path": output_path,
    "cleaning_status": "completed",
    "cleaning_generated_at": datetime.utcnow()
})

report_progress_to_frontend(..., result_ref=dataset_id)
```

### 3. Single Cleaning Operation

**Stores**: Appends to `cleaning_history`

```python
operation_record = {
    "operation": operation,
    "result": result,
    "timestamp": datetime.utcnow()
}

cleaning_history = dataset.get("cleaning_history", [])
cleaning_history.append(operation_record)

update_dataset(dataset_id, {
    "cleaning_history": cleaning_history,
    "cleaning_status": "completed"
})

report_progress_to_frontend(..., result_ref=dataset_id)
```

### 4. Statistical Analysis Task (Future)

**Stores**: `analysis_results`

```python
update_dataset(dataset_id, {
    "analysis_results": {
        "correlations": correlations,
        "distributions": distributions,
        "statistics": statistics
    },
    "analysis_status": "completed",
    "analysis_generated_at": datetime.utcnow()
})

report_progress_to_frontend(..., result_ref=dataset_id)
```

---

## 🚫 Anti-Patterns (DON'T DO THIS)

### ❌ Sending Heavy Data via Redis

```python
# WRONG!
report_progress_to_frontend(
    ...,
    extra={
        "profile": large_profile_data  # ❌ 10MB+
    }
)
```

### ❌ Not Saving to MongoDB

```python
# WRONG!
result = do_processing()
report_progress_to_frontend(...)  # ❌ Data lost!
return result
```

### ❌ Fetching in Frontend Instead of Backend

```typescript
// WRONG!
onComplete: async (result) => {
  // ❌ Frontend shouldn't fetch
  const data = await api.getProfile(datasetId);
}

// CORRECT!
onComplete: (result) => {
  // ✅ Data already in result
  const data = result.profile;
}
```

---

## 📊 Benefits of This Pattern

1. **Consistency**: All tasks follow the same pattern
2. **Scalability**: Redis stays lightweight, MongoDB handles data
3. **Performance**: No memory bloat in Redis
4. **Reliability**: Data persisted before notification
5. **Flexibility**: Easy to add new task types
6. **Testability**: Each component can be tested independently

---

## 🔍 Debugging Guide

### Check Redis Message

```bash
docker exec -it dataiq_redis_dev redis-cli
> SUBSCRIBE task_updates
```

Should see lightweight messages with `result_ref`

### Check MongoDB Storage

```bash
docker exec -it dataiq_mongo_dev mongosh
> use dataiq_dev
> db.datasets.findOne(
    {},
    { profile_data: 1, cleaning_results: 1, analysis_results: 1 }
)
```

Should see stored results

### Check FastAPI Enrichment

```bash
docker logs dataiq_backend_dev | grep "Enriched payload"
```

Should see confirmation of data fetch

### Check Frontend Reception

Browser Console → Look for `task_completed` message with enriched data

---

## 🎓 Summary

**Golden Rule**: 

> "Heavy data goes in MongoDB. Light notifications go through Redis. FastAPI enriches before delivery."

Follow this pattern for ALL tasks, and the architecture will scale beautifully! 🚀
