"""
Monitoring and health check endpoints.
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from typing import Dict, Any, Optional
from datetime import datetime, timedelta

from ...core.logging import get_logger
from ...core.monitoring import performance_monitor, metrics, error_tracker
from ...core.auth import get_current_user
from ...models.user import User

router = APIRouter()
logger = get_logger("monitoring.endpoints")


@router.get("/health")
async def health_check() -> Dict[str, Any]:
    """
    Basic health check endpoint.
    Returns application health status and basic metrics.
    """
    try:
        health_status = performance_monitor.get_health_status()
        return health_status
    except Exception as e:
        logger.error("Health check failed", exc_info=True)
        raise HTTPException(status_code=503, detail="Service unavailable")


@router.get("/health/detailed")
async def detailed_health_check(
    current_user: User = Depends(get_current_user)
) -> Dict[str, Any]:
    """
    Detailed health check with comprehensive metrics.
    Requires authentication.
    """
    try:
        health_status = performance_monitor.get_health_status()
        
        # Add detailed metrics
        health_status["detailed_metrics"] = {
            "request_stats": {
                "total_requests": metrics.get_counter_value("http_requests_total"),
                "total_errors": metrics.get_counter_value("http_errors_total"),
                "request_duration_stats": metrics.get_histogram_stats("http_request_duration_seconds")
            },
            "websocket_stats": {
                "active_connections": metrics.get_gauge_value("websocket_active_connections") or 0,
                "total_connections": metrics.get_counter_value("websocket_connections_total"),
            },
            "file_upload_stats": {
                "total_uploads": metrics.get_counter_value("file_uploads_total"),
                "upload_size_stats": metrics.get_histogram_stats("file_upload_size_bytes")
            },
            "task_stats": {
                "total_tasks": metrics.get_counter_value("celery_tasks_total"),
                "task_duration_stats": metrics.get_histogram_stats("celery_task_duration_seconds")
            },
            "data_processing_stats": {
                "total_operations": metrics.get_counter_value("data_operations_total"),
                "processing_duration_stats": metrics.get_histogram_stats("data_processing_duration_seconds"),
                "rows_processed_stats": metrics.get_histogram_stats("data_rows_processed")
            }
        }
        
        return health_status
        
    except Exception as e:
        logger.error("Detailed health check failed", exc_info=True)
        raise HTTPException(status_code=503, detail="Service unavailable")


@router.get("/metrics")
async def get_metrics(
    since: Optional[datetime] = Query(None, description="Get metrics since this timestamp"),
    current_user: User = Depends(get_current_user)
) -> Dict[str, Any]:
    """
    Get application metrics.
    Requires authentication.
    """
    try:
        # Default to last hour if no since parameter
        if since is None:
            since = datetime.utcnow() - timedelta(hours=1)
        
        metrics_data = metrics.get_metrics(since)
        
        return {
            "metrics": metrics_data,
            "count": len(metrics_data),
            "since": since.isoformat(),
            "generated_at": datetime.utcnow().isoformat()
        }
        
    except Exception as e:
        logger.error("Failed to retrieve metrics", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to retrieve metrics")


@router.get("/metrics/summary")
async def get_metrics_summary(
    hours: int = Query(24, ge=1, le=168, description="Hours to look back (1-168)"),
    current_user: User = Depends(get_current_user)
) -> Dict[str, Any]:
    """
    Get summarized metrics for the specified time period.
    Requires authentication.
    """
    try:
        return {
            "period_hours": hours,
            "summary": {
                "requests": {
                    "total": metrics.get_counter_value("http_requests_total"),
                    "errors": metrics.get_counter_value("http_errors_total"),
                    "error_rate": (
                        metrics.get_counter_value("http_errors_total") / 
                        max(metrics.get_counter_value("http_requests_total"), 1)
                    ) * 100,
                    "duration_stats": metrics.get_histogram_stats("http_request_duration_seconds")
                },
                "websockets": {
                    "active_connections": metrics.get_gauge_value("websocket_active_connections") or 0,
                    "total_connections": metrics.get_counter_value("websocket_connections_total"),
                },
                "uploads": {
                    "total": metrics.get_counter_value("file_uploads_total"),
                    "size_stats": metrics.get_histogram_stats("file_upload_size_bytes")
                },
                "tasks": {
                    "total": metrics.get_counter_value("celery_tasks_total"),
                    "duration_stats": metrics.get_histogram_stats("celery_task_duration_seconds")
                },
                "errors": error_tracker.get_error_summary(hours)
            },
            "generated_at": datetime.utcnow().isoformat()
        }
        
    except Exception as e:
        logger.error("Failed to generate metrics summary", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to generate metrics summary")


@router.get("/errors")
async def get_error_summary(
    hours: int = Query(24, ge=1, le=168, description="Hours to look back (1-168)"),
    current_user: User = Depends(get_current_user)
) -> Dict[str, Any]:
    """
    Get error summary for the specified time period.
    Requires authentication.
    """
    try:
        error_summary = error_tracker.get_error_summary(hours)
        return {
            **error_summary,
            "generated_at": datetime.utcnow().isoformat()
        }
        
    except Exception as e:
        logger.error("Failed to retrieve error summary", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to retrieve error summary")


@router.get("/performance")
async def get_performance_metrics(
    current_user: User = Depends(get_current_user)
) -> Dict[str, Any]:
    """
    Get performance-specific metrics.
    Requires authentication.
    """
    try:
        request_stats = metrics.get_histogram_stats("http_request_duration_seconds")
        task_stats = metrics.get_histogram_stats("celery_task_duration_seconds")
        processing_stats = metrics.get_histogram_stats("data_processing_duration_seconds")
        
        return {
            "performance_metrics": {
                "http_requests": {
                    "avg_duration_ms": (request_stats.get("mean", 0) * 1000) if request_stats else 0,
                    "p95_duration_ms": (request_stats.get("p95", 0) * 1000) if request_stats else 0,
                    "p99_duration_ms": (request_stats.get("p99", 0) * 1000) if request_stats else 0,
                    "total_requests": request_stats.get("count", 0) if request_stats else 0
                },
                "celery_tasks": {
                    "avg_duration_s": task_stats.get("mean", 0) if task_stats else 0,
                    "p95_duration_s": task_stats.get("p95", 0) if task_stats else 0,
                    "p99_duration_s": task_stats.get("p99", 0) if task_stats else 0,
                    "total_tasks": task_stats.get("count", 0) if task_stats else 0
                },
                "data_processing": {
                    "avg_duration_s": processing_stats.get("mean", 0) if processing_stats else 0,
                    "p95_duration_s": processing_stats.get("p95", 0) if processing_stats else 0,
                    "p99_duration_s": processing_stats.get("p99", 0) if processing_stats else 0,
                    "total_operations": processing_stats.get("count", 0) if processing_stats else 0
                },
                "active_connections": metrics.get_gauge_value("websocket_active_connections") or 0
            },
            "generated_at": datetime.utcnow().isoformat()
        }
        
    except Exception as e:
        logger.error("Failed to retrieve performance metrics", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to retrieve performance metrics")


@router.post("/metrics/reset")
async def reset_metrics(
    current_user: User = Depends(get_current_user)
) -> Dict[str, str]:
    """
    Reset all metrics (admin only).
    This should be used carefully as it will clear all collected metrics.
    """
    # Note: In a real application, you might want to add admin role checking here
    try:
        # Create a new metrics collector to reset all data
        from ...core.monitoring import MetricsCollector
        global metrics
        metrics = MetricsCollector()
        
        logger.warning(
            "Metrics reset by user",
            extra={"user_id": str(current_user.id), "user_email": current_user.email}
        )
        
        return {
            "message": "Metrics reset successfully",
            "reset_at": datetime.utcnow().isoformat()
        }
        
    except Exception as e:
        logger.error("Failed to reset metrics", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to reset metrics")
