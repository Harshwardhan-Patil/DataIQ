from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import socketio

from .core.config import settings
from .api.api import api_router
from .database import database
from .middleware.logging import logging_middleware
from .middleware.error_handler import error_handler_middleware
from .core.logging import setup_logging
from prometheus_fastapi_instrumentator import Instrumentator

# Initialize structured logging
setup_logging()

# Create FastAPI app
fastapi_app = FastAPI(
    title="DataIQ API",
    description="Backend API for DataIQ - Data Cleaning and Analysis Platform",
    version="0.1.0",
    openapi_url=f"{settings.API_V1_STR}/openapi.json"
)

# Set up CORS
cors_origins = [str(origin) for origin in settings.BACKEND_CORS_ORIGINS] if settings.BACKEND_CORS_ORIGINS else ["*"]

# In development, allow all origins
if settings.ENVIRONMENT == "development":
    cors_origins = ["*"]
    print(f"🌐 CORS: Allowing all origins (development mode)")
else:
    print(f"🌐 CORS: Allowed origins: {cors_origins}")

fastapi_app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Request/response logging middleware
@fastapi_app.middleware("http")
async def _logging_mw(request, call_next):
    return await logging_middleware(request, call_next)

# Global error handler
@fastapi_app.middleware("http")
async def _error_handler_mw(request, call_next):
    return await error_handler_middleware(request, call_next)

# Database events
@fastapi_app.on_event("startup")
async def startup_event():
    print("🚀 Starting DataIQ API...")
    
    await database.connect_to_mongo()
    
    # Test Redis connection
    try:
        from .utils.redis_client import get_redis
        redis_client = await get_redis()
        await redis_client.ping()
        print("✅ Redis connected successfully!")
    except Exception as e:
        print(f"⚠️  Redis connection failed: {e}")
        print("   App will continue without Redis (rate limiting disabled)")
    
    # Start Redis Pub/Sub subscriber for Celery task updates
    try:
        from .services.redis_subscriber import redis_subscriber
        await redis_subscriber.start()
        print("✅ Redis Pub/Sub subscriber started for task updates")
    except Exception as e:
        print(f"⚠️  Redis subscriber failed to start: {e}")
        print("   Task progress updates from Celery may not reach frontend")
    
    # Expose Prometheus metrics at /metrics
    try:
        Instrumentator().instrument(fastapi_app).expose(fastapi_app)
    except Exception:
        pass
    
    print("✅ Application startup complete")
    print(f"📡 API available at: {settings.API_V1_STR}")

@fastapi_app.on_event("shutdown")
async def shutdown_event():
    print("👋 Shutting down DataIQ API...")
    
    # Stop Redis Pub/Sub subscriber
    try:
        from .services.redis_subscriber import redis_subscriber
        await redis_subscriber.stop()
        print("✅ Redis Pub/Sub subscriber stopped")
    except Exception as e:
        print(f"⚠️  Error stopping Redis subscriber: {e}")
    
    await database.close_mongo_connection()
    
    # Close Redis connection
    try:
        from .utils.redis_client import close_redis
        await close_redis()
        print("✅ Redis connection closed")
    except Exception:
        pass
    
    print("✅ Application shutdown complete")

# Include API router
fastapi_app.include_router(api_router, prefix=settings.API_V1_STR)

@fastapi_app.get("/")
async def root():
    return {
        "message": "Welcome to DataIQ API",
        "version": "0.1.0",
        "api_docs": f"{settings.API_V1_STR}/docs",
        "socketio": "/socket.io/"
    }

# Socket.IO Integration
from .api.endpoints.websocket import sio
from .services.socketio_manager import sio_manager

# Set the Socket.IO server reference in the manager
sio_manager.set_sio_server(sio)

print("🔌 Initializing Socket.IO server...")

# Create Socket.IO ASGI app that wraps FastAPI
# IMPORTANT: This creates a combined ASGI application
app = socketio.ASGIApp(
    socketio_server=sio,
    other_asgi_app=fastapi_app,
)

print("✅ Socket.IO server integrated with FastAPI")
print("   FastAPI endpoints: /api/v1/*")