import logging
from typing import Dict, Any
from fastapi import Request, HTTPException
from fastapi.responses import JSONResponse
from starlette.middleware.base import RequestResponseEndpoint
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.core.logging import get_logger, request_id_ctx
from app.core.monitoring import error_tracker

logger = get_logger("app.error_handler")


class APIError(Exception):
    """Base class for API errors."""
    
    def __init__(self, message: str, status_code: int = 500, error_code: str = None):
        self.message = message
        self.status_code = status_code
        self.error_code = error_code or self.__class__.__name__
        super().__init__(message)


class ValidationError(APIError):
    """Validation error."""
    
    def __init__(self, message: str, field: str = None):
        super().__init__(message, status_code=400, error_code="VALIDATION_ERROR")
        self.field = field


class NotFoundError(APIError):
    """Resource not found error."""
    
    def __init__(self, resource: str, identifier: str = None):
        message = f"{resource} not found"
        if identifier:
            message += f": {identifier}"
        super().__init__(message, status_code=404, error_code="NOT_FOUND")


class AuthenticationError(APIError):
    """Authentication error."""
    
    def __init__(self, message: str = "Authentication required"):
        super().__init__(message, status_code=401, error_code="AUTHENTICATION_ERROR")


class AuthorizationError(APIError):
    """Authorization error."""
    
    def __init__(self, message: str = "Insufficient permissions"):
        super().__init__(message, status_code=403, error_code="AUTHORIZATION_ERROR")


class RateLimitError(APIError):
    """Rate limit exceeded error."""
    
    def __init__(self, message: str = "Rate limit exceeded"):
        super().__init__(message, status_code=429, error_code="RATE_LIMIT_ERROR")


def create_error_response(
    status_code: int,
    message: str,
    error_code: str = None,
    details: Dict[str, Any] = None,
    request_id: str = None
) -> JSONResponse:
    """Create a standardized error response."""
    content = {
        "error": {
            "message": message,
            "code": error_code or "INTERNAL_ERROR",
            "status_code": status_code,
        }
    }
    
    if details:
        content["error"]["details"] = details
    
    if request_id:
        content["error"]["request_id"] = request_id
    
    return JSONResponse(
        status_code=status_code,
        content=content
    )


async def error_handler_middleware(request: Request, call_next: RequestResponseEndpoint):
    request_id = request_id_ctx.get()
    
    try:
        return await call_next(request)
        
    except APIError as exc:
        # Custom API errors
        logger.warning(
            f"API error: {exc.message}",
            extra={
                "error_code": exc.error_code,
                "status_code": exc.status_code,
                "path": str(request.url.path),
                "method": request.method
            }
        )
        
        return create_error_response(
            status_code=exc.status_code,
            message=exc.message,
            error_code=exc.error_code,
            request_id=request_id
        )
        
    except HTTPException as exc:
        # FastAPI HTTP exceptions
        logger.warning(
            f"HTTP exception: {exc.detail}",
            extra={
                "status_code": exc.status_code,
                "path": str(request.url.path),
                "method": request.method
            }
        )
        
        return create_error_response(
            status_code=exc.status_code,
            message=exc.detail,
            error_code="HTTP_ERROR",
            request_id=request_id
        )
        
    except StarletteHTTPException as exc:
        # Starlette HTTP exceptions
        logger.warning(
            f"Starlette HTTP exception: {exc.detail}",
            extra={
                "status_code": exc.status_code,
                "path": str(request.url.path),
                "method": request.method
            }
        )
        
        return create_error_response(
            status_code=exc.status_code,
            message=exc.detail,
            error_code="HTTP_ERROR",
            request_id=request_id
        )
        
    except ValueError as exc:
        # Value errors (usually validation)
        logger.warning(
            f"Value error: {str(exc)}",
            extra={
                "path": str(request.url.path),
                "method": request.method
            }
        )
        
        return create_error_response(
            status_code=400,
            message=str(exc),
            error_code="VALIDATION_ERROR",
            request_id=request_id
        )
        
    except Exception as exc:
        # Unhandled exceptions
        error_context = {
            "path": str(request.url.path),
            "method": request.method,
            "request_id": request_id,
            "user_agent": request.headers.get("user-agent"),
            "client_ip": request.client.host if request.client else None
        }
        
        # Record error for tracking
        error_tracker.record_error(exc, error_context)
        
        logger.exception(
            "Unhandled exception",
            extra=error_context
        )
        
        return create_error_response(
            status_code=500,
            message="Internal server error occurred",
            error_code="INTERNAL_ERROR",
            request_id=request_id
        )

