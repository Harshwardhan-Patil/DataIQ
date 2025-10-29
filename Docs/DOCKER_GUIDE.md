# DataIQ Docker Deployment Guide

Complete guide to running DataIQ using Docker for development and production environments.

---

## 📋 Table of Contents

1. [Prerequisites](#prerequisites)
2. [Project Structure](#project-structure)
3. [Environment Setup](#environment-setup)
4. [Development Mode](#development-mode)
5. [Production Mode](#production-mode)
6. [Common Commands](#common-commands)
7. [Troubleshooting](#troubleshooting)
8. [Monitoring](#monitoring)

---

## 🔧 Prerequisites

### Required Software

- **Docker**: Version 20.10 or higher
  ```bash
  docker --version
  ```

- **Docker Compose**: Version 2.0 or higher
  ```bash
  docker compose version
  ```

### System Requirements

- **RAM**: Minimum 4GB, recommended 8GB+
- **Disk Space**: Minimum 10GB free
- **Ports**: 80, 5173, 5555, 6379, 8000, 27017 (or configure different ports)

---

## 📁 Project Structure

```
DataIQ/
├── backend/                    # FastAPI backend application
│   ├── app/                    # Application code
│   ├── requirements.txt        # Python dependencies
│   └── .env                    # Backend environment variables
├── frontend/                   # React frontend application
│   ├── src/                    # Frontend source code
│   └── package.json            # Node dependencies
├── infra/                      # Infrastructure configurations
│   └── docker/                 # Docker configurations
│       ├── backend/
│       │   ├── Dockerfile      # Production backend image
│       │   └── Dockerfile.dev  # Development backend image
│       ├── frontend/
│       │   ├── Dockerfile      # Production frontend image
│       │   └── Dockerfile.dev  # Development frontend image
│       └── nginx/
│           ├── nginx.conf      # Production nginx config
│           └── nginx.dev.conf  # Development nginx config
├── docker-compose.dev.yml      # Development compose file
├── docker-compose.prod.yml     # Production compose file
└── DOCKER_GUIDE.md            # This file
```

---

## 🔐 Environment Setup

### 1. Backend Environment Variables

Create `backend/.env` file:

```bash
# Database settings
MONGODB_URL=mongodb://mongo:27017/dataiq
MONGODB_DB_NAME=dataiq

# Redis settings
REDIS_URL=redis://redis:6379/0
CELERY_BROKER_URL=redis://redis:6379/0
CELERY_RESULT_BACKEND=redis://redis:6379/1

# Authentication
SECRET_KEY=your-secret-key-change-this-in-production
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30

# Application settings
ENVIRONMENT=development
DEBUG=True
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:8000,http://localhost:5173,http://localhost

# File storage
UPLOAD_DIR=./uploads

# First superuser
FIRST_SUPERUSER=admin@dataiq.com
FIRST_SUPERUSER_PASSWORD=changeme
```

### 2. Frontend Environment Variables (Optional)

Create `frontend/.env`:

```bash
VITE_API_URL=http://localhost/api
VITE_WS_URL=http://localhost
```

### 3. Production Environment Variables

For production, update `backend/.env`:

```bash
ENVIRONMENT=production
DEBUG=False
SECRET_KEY=<generate-strong-secret-key>
ALLOWED_ORIGINS=https://yourdomain.com
FIRST_SUPERUSER_PASSWORD=<strong-password>
```

---

## 🚀 Development Mode

### Quick Start

```bash
# 1. Clone the repository (if not already done)
cd DataIQ

# 2. Start all services
docker compose -f docker-compose.dev.yml up -d

# 3. Check status
docker compose -f docker-compose.dev.yml ps

# 4. View logs
docker compose -f docker-compose.dev.yml logs -f
```

### What's Running?

| Service | URL | Description |
|---------|-----|-------------|
| **Frontend** | http://localhost:5173 | React app (Vite dev server with HMR) |
| **Backend API** | http://localhost:8000 | FastAPI with auto-reload |
| **API Docs** | http://localhost:8000/docs | Swagger UI |
| **Nginx** | http://localhost | Reverse proxy (optional) |
| **Flower** | http://localhost:5555 | Celery task monitoring |
| **MongoDB** | localhost:27017 | Database |
| **Redis** | localhost:6379 | Cache & message broker |

### Development Workflow

#### Start Services
```bash
docker compose -f docker-compose.dev.yml up -d
```

#### Stop Services
```bash
docker compose -f docker-compose.dev.yml down
```

#### Restart Specific Service
```bash
# Restart backend
docker compose -f docker-compose.dev.yml restart backend

# Restart celery worker
docker compose -f docker-compose.dev.yml restart celery_worker
```

#### View Logs
```bash
# All services
docker compose -f docker-compose.dev.yml logs -f

# Specific service
docker compose -f docker-compose.dev.yml logs -f backend
docker compose -f docker-compose.dev.yml logs -f celery_worker
docker compose -f docker-compose.dev.yml logs -f frontend
```

#### Execute Commands in Container
```bash
# Backend shell
docker compose -f docker-compose.dev.yml exec backend bash

# Run database migrations
docker compose -f docker-compose.dev.yml exec backend alembic upgrade head

# Create superuser
docker compose -f docker-compose.dev.yml exec backend python -m app.scripts.create_superuser

# Frontend shell
docker compose -f docker-compose.dev.yml exec frontend sh

# Install new npm package
docker compose -f docker-compose.dev.yml exec frontend npm install <package-name>
```

#### Rebuild After Code Changes
```bash
# Rebuild specific service
docker compose -f docker-compose.dev.yml build backend

# Rebuild and restart
docker compose -f docker-compose.dev.yml up -d --build backend
```

#### Clean Up
```bash
# Stop and remove containers
docker compose -f docker-compose.dev.yml down

# Remove volumes (WARNING: deletes all data)
docker compose -f docker-compose.dev.yml down -v

# Remove everything including images
docker compose -f docker-compose.dev.yml down -v --rmi all
```

---

## 🏭 Production Mode

### Pre-deployment Checklist

- [ ] Update `SECRET_KEY` to a strong random value
- [ ] Set `DEBUG=False`
- [ ] Configure proper `ALLOWED_ORIGINS`
- [ ] Use strong database passwords
- [ ] Set up SSL certificates (if using HTTPS)
- [ ] Configure backup strategy
- [ ] Set up monitoring and logging

### Production Deployment

#### 1. Build and Start Services

```bash
# Build images
docker compose -f docker-compose.prod.yml build

# Start services
docker compose -f docker-compose.prod.yml up -d

# Check status
docker compose -f docker-compose.prod.yml ps
```

#### 2. Verify Deployment

```bash
# Check all services are healthy
docker compose -f docker-compose.prod.yml ps

# Check logs for errors
docker compose -f docker-compose.prod.yml logs

# Test API endpoint
curl http://localhost/api/v1/health

# Test frontend
curl http://localhost/
```

#### 3. Create Initial Superuser

```bash
docker compose -f docker-compose.prod.yml exec backend python -m app.scripts.create_superuser
```

### Production Architecture

```
Internet
   ↓
Nginx (Port 80/443)
   ├─→ Frontend (Static files served by nginx inside container)
   ├─→ Backend API (FastAPI)
   └─→ WebSocket (Socket.IO)
       ↓
   Backend Services
   ├─→ FastAPI (app)
   ├─→ Celery Worker
   └─→ Celery Beat
       ↓
   Data Layer
   ├─→ MongoDB (Database)
   └─→ Redis (Cache & Queue)
```

### Production Updates

#### Zero-Downtime Deployment

```bash
# 1. Build new images
docker compose -f docker-compose.prod.yml build

# 2. Pull latest code
git pull origin main

# 3. Update services one by one
docker compose -f docker-compose.prod.yml up -d --no-deps --build backend
docker compose -f docker-compose.prod.yml up -d --no-deps --build celery_worker
docker compose -f docker-compose.prod.yml up -d --no-deps --build frontend
```

#### Rollback

```bash
# Rollback to previous version
git checkout <previous-commit>
docker compose -f docker-compose.prod.yml up -d --build
```

---

## 🛠️ Common Commands

### Docker Compose Commands

```bash
# Start services
docker compose -f <compose-file> up -d

# Stop services
docker compose -f <compose-file> down

# View logs
docker compose -f <compose-file> logs -f [service-name]

# Restart service
docker compose -f <compose-file> restart [service-name]

# Rebuild service
docker compose -f <compose-file> build [service-name]

# Scale service
docker compose -f <compose-file> up -d --scale celery_worker=3

# Execute command in container
docker compose -f <compose-file> exec [service-name] [command]
```

### Service-Specific Commands

#### Backend

```bash
# Run database migrations
docker compose -f <compose-file> exec backend alembic upgrade head

# Create superuser
docker compose -f <compose-file> exec backend python -m app.scripts.create_superuser

# Python shell
docker compose -f <compose-file> exec backend python

# Run tests
docker compose -f <compose-file> exec backend pytest
```

#### Frontend

```bash
# Install dependencies
docker compose -f <compose-file> exec frontend npm install

# Build production bundle
docker compose -f <compose-file> exec frontend npm run build

# Run linter
docker compose -f <compose-file> exec frontend npm run lint
```

#### Database

```bash
# MongoDB shell
docker compose -f <compose-file> exec mongo mongosh

# Create database backup
docker compose -f <compose-file> exec mongo mongodump --out=/backup

# Restore database
docker compose -f <compose-file> exec mongo mongorestore /backup

# Redis CLI
docker compose -f <compose-file> exec redis redis-cli
```

---

## 🔍 Monitoring

### View Service Status

```bash
# Check all services
docker compose -f <compose-file> ps

# Check specific service health
docker compose -f <compose-file> exec backend curl http://localhost:8000/api/v1/health
```

### Monitor Celery Tasks

Open Flower dashboard: http://localhost:5555

```bash
# View Celery worker status
docker compose -f <compose-file> exec celery_worker celery -A app.core.celery_app inspect active

# View scheduled tasks
docker compose -f <compose-file> exec celery_beat celery -A app.core.celery_app inspect scheduled
```

### Resource Usage

```bash
# View resource usage
docker stats

# View specific container
docker stats dataiq_backend_dev
```

---

## 🐛 Troubleshooting

### Service Won't Start

```bash
# Check logs
docker compose -f <compose-file> logs [service-name]

# Check service details
docker compose -f <compose-file> ps -a

# Recreate service
docker compose -f <compose-file> up -d --force-recreate [service-name]
```

### Database Connection Issues

```bash
# Check MongoDB is running
docker compose -f <compose-file> exec mongo mongosh --eval "db.adminCommand('ping')"

# Check Redis is running
docker compose -f <compose-file> exec redis redis-cli ping
```

### Port Already in Use

```bash
# Find process using port
# Windows
netstat -ano | findstr :8000

# Linux/Mac
lsof -i :8000

# Change port in docker-compose.yml
ports:
  - "8001:8000"  # Map host port 8001 to container port 8000
```

### Out of Disk Space

```bash
# Remove unused images
docker image prune -a

# Remove unused volumes
docker volume prune

# Remove everything unused
docker system prune -a --volumes
```

### Container Keeps Restarting

```bash
# Check logs for errors
docker compose -f <compose-file> logs [service-name]

# Check health status
docker inspect dataiq_backend_dev | grep Health -A 10

# Disable restart to debug
docker compose -f <compose-file> up [service-name]
```

### Performance Issues

```bash
# Check resource limits
docker stats

# Increase resources in Docker Desktop
# Settings → Resources → Increase CPU/Memory

# Optimize images
docker images
docker image prune
```

---

## 📊 Performance Tuning

### Production Optimizations

#### 1. **Celery Worker Scaling**

```bash
# Scale workers based on load
docker compose -f docker-compose.prod.yml up -d --scale celery_worker=4
```

#### 2. **Database Optimization**

```yaml
# In docker-compose.prod.yml
mongo:
  command: mongod --wiredTigerCacheSizeGB 2
```

#### 3. **Redis Memory Limit**

```yaml
# In docker-compose.prod.yml
redis:
  command: redis-server --maxmemory 512mb --maxmemory-policy allkeys-lru
```

---

## 🔒 Security Best Practices

1. **Never commit `.env` files** to version control
2. **Use Docker secrets** for production credentials
3. **Run containers as non-root** (already configured)
4. **Keep images updated** regularly
5. **Scan images for vulnerabilities**:
   ```bash
   docker scan dataiq_backend_prod
   ```
6. **Use specific image tags** instead of `latest`
7. **Enable firewall rules** for production servers

---

## 🆘 Getting Help

### Check Service Logs
```bash
docker compose -f <compose-file> logs -f [service-name]
```

### Verify Environment Variables
```bash
docker compose -f <compose-file> exec backend env
```

### Access Container Shell
```bash
docker compose -f <compose-file> exec backend bash
```

---

## 📚 Additional Resources

- **Docker Documentation**: https://docs.docker.com/
- **Docker Compose Documentation**: https://docs.docker.com/compose/
- **FastAPI Documentation**: https://fastapi.tiangolo.com/
- **Celery Documentation**: https://docs.celeryq.dev/
- **MongoDB Documentation**: https://docs.mongodb.com/
- **Redis Documentation**: https://redis.io/documentation

---

## ✅ Quick Reference

### Development
```bash
# Start
docker compose -f docker-compose.dev.yml up -d

# Stop
docker compose -f docker-compose.dev.yml down

# Logs
docker compose -f docker-compose.dev.yml logs -f
```

### Production
```bash
# Start
docker compose -f docker-compose.prod.yml up -d

# Stop
docker compose -f docker-compose.prod.yml down

# Logs
docker compose -f docker-compose.prod.yml logs -f
```

### Access Services
- **Frontend**: http://localhost (via nginx) or http://localhost:5173 (dev direct)
- **Backend API**: http://localhost/api or http://localhost:8000 (dev direct)
- **API Docs**: http://localhost/api/docs or http://localhost:8000/docs
- **Flower (Celery)**: http://localhost:5555
- **MongoDB**: localhost:27017
- **Redis**: localhost:6379

---

**Last Updated**: October 16, 2025  
**Version**: 1.0.0
