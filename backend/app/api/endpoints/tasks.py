from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from typing import Optional, Any

from app.core.celery_app import celery_app
from app.core.auth import get_current_user
from app.core.logging import logger
from app.models.user import User

router = APIRouter()

# =========================================================
# Pydantic Models for API Responses
# =========================================================

class TaskStatusResponse(BaseModel):
    """Defines the structure for a task status response."""
    task_id: str
    status: str
    progress: int = 0
    stage: str = "pending"
    message: str = "The task is waiting to be processed."
    result: Optional[Any] = None

# =========================================================
# API Endpoints
# =========================================================

@router.get("/status/{task_id}", response_model=TaskStatusResponse)
async def get_task_status(
    task_id: str,
    # Note: We keep the user dependency to ensure the endpoint is secure,
    # but we can't verify task ownership without storing task IDs in our main DB.
    current_user: User = Depends(get_current_user)
):
    """
    Get the status of a specific Celery task by querying the result backend.
    """
    try:
        # Fetch the task result from Celery's backend (Redis)
        celery_result = celery_app.AsyncResult(task_id)

        response_data = {
            "task_id": task_id,
            "status": celery_result.state,
        }

        if celery_result.state == "PENDING":
            # The task has not been picked up by a worker yet.
            response_data["message"] = "Task is queued and waiting for a worker."
        
        elif celery_result.state == "PROGRESS":
            # The task is running and has reported progress.
            # The 'meta' field is where our custom progress data is stored.
            info = celery_result.info or {}
            response_data.update({
                "progress": info.get("progress", 0),
                "stage": info.get("stage", "processing"),
                "message": info.get("message", "Task is in progress..."),
            })

        elif celery_result.state == "SUCCESS":
            # The task has completed successfully.
            response_data.update({
                "progress": 100,
                "stage": "completed",
                "message": "Task completed successfully.",
                "result": celery_result.result,
            })

        elif celery_result.state == "FAILURE":
            # The task failed.
            response_data.update({
                "message": "Task failed to execute.",
                "result": str(celery_result.info),  # The exception message
            })
        
        else:
            # Handle other potential Celery states
            response_data["message"] = f"Task is in an unknown state: {celery_result.state}"

        return TaskStatusResponse(**response_data)

    except Exception as e:
        logger.error(f"Error getting task status for {task_id}: {e}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve task status.",
        )

@router.post("/action/cancel/{task_id}")
async def cancel_task(
    task_id: str,
    current_user: User = Depends(get_current_user)
):
    """
    Cancel (revoke) a running or pending task.
    
    Note: For this to work reliably, you should store task IDs in your
    main database and verify that `current_user` is the owner of the task.
    """
    try:
        # Revoke the task to prevent it from running if it's queued.
        # If it's already running, the `terminate=True` signal will attempt to stop it.
        celery_app.control.revoke(task_id, terminate=True, signal='SIGTERM')
        
        logger.info(f"Cancellation request sent for task {task_id} by user {current_user.id}")
        
        return {"message": "Task cancellation request sent. It may take a moment to stop if the task is already running."}

    except Exception as e:
        logger.error(f"Error cancelling task {task_id}: {e}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to send task cancellation request."
        )

# NOTE ON LISTING TASKS:
#
# Listing tasks for a *specific user* is not a built-in feature of Celery.
# The previous implementation relied on an in-memory `task_tracker`, which is
# not scalable or reliable.
#
# The CORRECT way to implement this is to:
# 1. When you start a task (e.g., `data_profiling_task.delay(...)`), save the
#    returned task_id to a list in your main database (e.g., in your Project
#    or User MongoDB document).
# 2. This endpoint would then fetch the list of task IDs from your database for
#    the current user and query the status for each one.
#
# The complex endpoints for `list`, `stats`, and `cleanup` have been removed
# to prevent errors and encourage implementing this more robust pattern.
