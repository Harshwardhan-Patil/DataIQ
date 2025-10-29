# DataIQ - Quick Start Guide 🚀

Get DataIQ running in under 5 minutes with Docker!

---

## ⚡ Super Quick Start (Development)

```bash
# 1. Navigate to project directory
cd DataIQ

# 2. Start everything (Windows)
start-dev.bat

# OR manually:
docker compose -f docker-compose.dev.yml up -d
```

**That's it!** 🎉

Access your app:
- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:8000/docs
- **Flower (Tasks)**: http://localhost:5555

---

## 📋 Prerequisites

✅ Docker Desktop installed and running  
✅ Backend `.env` file configured (or copied from `.env.example`)

---

## 🏃 Step-by-Step (First Time Setup)

### 1. Install Docker

Download and install Docker Desktop:
- **Windows**: https://www.docker.com/products/docker-desktop/
- **Mac**: https://www.docker.com/products/docker-desktop/
- **Linux**: https://docs.docker.com/engine/install/

### 2. Clone & Configure

```bash
# Clone repository (if needed)
git clone <repository-url>
cd DataIQ

# Copy environment file
copy backend\.env.example backend\.env   # Windows
# OR
cp backend/.env.example backend/.env     # Mac/Linux

# Edit backend/.env with your settings (optional for local dev)
```

### 3. Start Services

**Option A: Use the script (Windows)**
```bash
start-dev.bat
```

**Option B: Manual command (All OS)**
```bash
docker compose -f docker-compose.dev.yml up -d
```

### 4. Verify Everything is Running

```bash
# Check all services are up
docker compose -f docker-compose.dev.yml ps

# Should show:
# - backend (running)
# - celery_worker (running)
# - celery_beat (running)
# - frontend (running)
# - mongo (running)
# - redis (running)
# - nginx (running)
# - flower (running)
```

### 5. Access the Application

Open your browser:
- **Main App**: http://localhost:5173
- **API Docs**: http://localhost:8000/docs
- **Task Monitor**: http://localhost:5555

---

## 🛑 Stopping Services

**Option A: Use the script (Windows)**
```bash
stop-dev.bat
```

**Option B: Manual command (All OS)**
```bash
docker compose -f docker-compose.dev.yml down
```

To also remove data (⚠️ WARNING: Deletes database):
```bash
docker compose -f docker-compose.dev.yml down -v
```

---

## 📊 Common Commands

### View Logs
```bash
# All services
docker compose -f docker-compose.dev.yml logs -f

# Specific service
docker compose -f docker-compose.dev.yml logs -f backend
docker compose -f docker-compose.dev.yml logs -f celery_worker
```

### Restart a Service
```bash
docker compose -f docker-compose.dev.yml restart backend
docker compose -f docker-compose.dev.yml restart celery_worker
```

### Access Container Shell
```bash
# Backend
docker compose -f docker-compose.dev.yml exec backend bash

# Frontend
docker compose -f docker-compose.dev.yml exec frontend sh

# MongoDB
docker compose -f docker-compose.dev.yml exec mongo mongosh
```

### Rebuild After Code Changes
```bash
docker compose -f docker-compose.dev.yml up -d --build
```

---

## 🏭 Production Deployment

### Quick Production Start
```bash
# Build and start production services
docker compose -f docker-compose.prod.yml up -d --build

# Access via nginx
# http://your-server-ip
```

⚠️ **Before production deployment:**
1. Update `SECRET_KEY` in `.env`
2. Set `DEBUG=False`
3. Configure proper `ALLOWED_ORIGINS`
4. Set strong passwords
5. Set up SSL certificates

See [DOCKER_GUIDE.md](./DOCKER_GUIDE.md) for complete production setup.

---

## 🐛 Troubleshooting

### Services Won't Start
```bash
# Check Docker is running
docker info

# View detailed logs
docker compose -f docker-compose.dev.yml logs

# Restart Docker Desktop and try again
```

### Port Already in Use
```bash
# Find and kill process using port 8000 (example)
# Windows:
netstat -ano | findstr :8000
taskkill /PID <process-id> /F

# Mac/Linux:
lsof -ti:8000 | xargs kill -9
```

### Frontend Can't Connect to Backend
- Check backend is running: http://localhost:8000/docs
- Verify CORS settings in `backend/.env`
- Check browser console for errors

### Database Connection Failed
```bash
# Check MongoDB is running
docker compose -f docker-compose.dev.yml exec mongo mongosh --eval "db.adminCommand('ping')"

# Restart MongoDB
docker compose -f docker-compose.dev.yml restart mongo
```

### Celery Worker Not Processing Tasks
```bash
# Check worker logs
docker compose -f docker-compose.dev.yml logs -f celery_worker

# Check Flower dashboard
# http://localhost:5555

# Restart worker
docker compose -f docker-compose.dev.yml restart celery_worker
```

---

## 📁 What's Running?

| Service | Container Name | Port | Purpose |
|---------|---------------|------|---------|
| Frontend | dataiq_frontend_dev | 5173 | React app (Vite dev server) |
| Backend | dataiq_backend_dev | 8000 | FastAPI application |
| Celery Worker | dataiq_celery_worker_dev | - | Background task processor |
| Celery Beat | dataiq_celery_beat_dev | - | Task scheduler |
| MongoDB | dataiq_mongo_dev | 27017 | Database |
| Redis | dataiq_redis_dev | 6379 | Cache & message broker |
| Nginx | dataiq_nginx_dev | 80 | Reverse proxy |
| Flower | dataiq_flower_dev | 5555 | Celery monitoring |

---

## 🔍 Service Architecture

```
User Browser
    ↓
Frontend (React + Vite) :5173
    ↓ API Calls
Backend (FastAPI) :8000
    ↓
Celery Workers (Background tasks)
    ↓
MongoDB (Data) + Redis (Queue/Cache)
```

---

## 📚 Next Steps

- **Full Documentation**: See [DOCKER_GUIDE.md](./DOCKER_GUIDE.md)
- **API Documentation**: http://localhost:8000/docs
- **WebSocket Guide**: See [Docs/FRONTEND_WEBSOCKET_GUIDE.md](./Docs/FRONTEND_WEBSOCKET_GUIDE.md)
- **Celery Updates**: See [Docs/CELERY_UPDATE_SUMMARY.md](./Docs/CELERY_UPDATE_SUMMARY.md)

---

## 💡 Pro Tips

1. **Use Flower to monitor tasks**: http://localhost:5555
2. **API is auto-documented**: http://localhost:8000/docs
3. **Hot reload enabled**: Code changes auto-reload in dev mode
4. **Check logs often**: `docker compose logs -f`
5. **Keep Docker Desktop updated**: For best performance

---

## ✅ Health Check

Run this to verify everything is working:

```bash
# Check all services
docker compose -f docker-compose.dev.yml ps

# Test backend API
curl http://localhost:8000/api/v1/health

# Test Redis
docker compose -f docker-compose.dev.yml exec redis redis-cli ping

# Test MongoDB
docker compose -f docker-compose.dev.yml exec mongo mongosh --eval "db.adminCommand('ping')"
```

All should return "OK" or "pong" or successful ping!

---

**Need Help?** See [DOCKER_GUIDE.md](./DOCKER_GUIDE.md) for detailed troubleshooting.

**Last Updated**: October 16, 2025
