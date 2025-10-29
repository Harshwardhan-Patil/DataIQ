from fastapi import APIRouter

from .endpoints import health, auth, upload, tasks, source_preview, projects, data_cleaning, analysis

api_router = APIRouter()

# Health and readiness endpoints
api_router.include_router(health.router, prefix="/health", tags=["health"])

# Authentication endpoints
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])

# Upload endpoints
api_router.include_router(upload.router, prefix="/upload", tags=["upload"])

# Task management endpoints
api_router.include_router(tasks.router, prefix="/tasks", tags=["tasks"])

# Source preview endpoints
api_router.include_router(source_preview.router, prefix="/source-preview", tags=["source-preview"])

# Project management endpoints
api_router.include_router(projects.router, prefix="/projects", tags=["projects"])

# Data cleaning endpoints
api_router.include_router(data_cleaning.router, prefix="/data-cleaning", tags=["data-cleaning"])

# Statistical analysis endpoints
api_router.include_router(analysis.router, tags=["analysis"])
