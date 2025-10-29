import time
import logging
import uuid
from typing import Callable
from fastapi import Request

from app.core.logging import request_id_ctx, user_id_ctx, get_logger
from app.core.monitoring import performance_monitor

logger = get_logger("app.middleware")


async def logging_middleware(request: Request, call_next: Callable):
    # Generate unique request ID
    request_id = str(uuid.uuid4())
    request_id_ctx.set(request_id)
    
    # Extract user ID from request if available
    user_id = None
    if hasattr(request.state, 'user') and request.state.user:
        user_id = str(request.state.user.id)
        user_id_ctx.set(user_id)
    
    start_time = time.time()
    
    # Log request start
    logger.info(
        "Request started",
        extra={
            "request_id": request_id,
            "method": request.method,
            "path": request.url.path,
            "query_params": str(request.query_params),
            "user_agent": request.headers.get("user-agent"),
            "client_ip": request.client.host if request.client else None,
            "user_id": user_id
        }
    )
    
    try:
        response = await call_next(request)
        duration = time.time() - start_time
        
        # Record performance metrics
        performance_monitor.record_request(
            method=request.method,
            path=request.url.path,
            status_code=response.status_code,
            duration=duration
        )
        
        # Log successful request
        logger.info(
            "Request completed",
            extra={
                "request_id": request_id,
                "method": request.method,
                "path": request.url.path,
                "status_code": response.status_code,
                "duration_ms": duration * 1000,
                "user_id": user_id
            }
        )
        
        # Add request ID to response headers
        response.headers["X-Request-ID"] = request_id
        
        return response
        
    except Exception as exc:
        duration = time.time() - start_time
        
        # Record error metrics
        performance_monitor.record_request(
            method=request.method,
            path=request.url.path,
            status_code=500,
            duration=duration
        )
        
        # Log error
        logger.error(
            "Request failed",
            extra={
                "request_id": request_id,
                "method": request.method,
                "path": request.url.path,
                "duration_ms": duration * 1000,
                "error": str(exc),
                "user_id": user_id
            },
            exc_info=True
        )
        
        raise
    finally:
        # Clear context
        request_id_ctx.set(None)
        user_id_ctx.set(None)

