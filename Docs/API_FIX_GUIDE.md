# API Connection Fix Guide

## 🐛 Issues You're Experiencing

1. **404 "Not Found" error** when calling login endpoint
2. **Frontend can't connect to backend**

---

## ✅ Root Causes & Solutions

### Issue 1: Double Slash in URL ❌

**Your curl command:**
```bash
curl --location 'http://localhost:8000//api/v1/auth/login/json'
#                                    ^^ DOUBLE SLASH
```

**Correct URL:**
```bash
curl --location 'http://localhost:8000/api/v1/auth/login/json'
#                                    ^ SINGLE SLASH
```

---

### Issue 2: Missing Request Headers

**Your curl:**
```bash
curl --location 'http://localhost:8000/api/v1/auth/login/json' \
--data-raw '{
    "email":"davidbeckham10@gmail.com",
    "password":"David@123"
}'
```

**Missing:** `Content-Type: application/json` header

**Correct curl:**
```bash
curl -X POST http://localhost:8000/api/v1/auth/login/json \
  -H "Content-Type: application/json" \
  -d '{
    "email":"davidbeckham10@gmail.com",
    "password":"David@123"
  }'
```

---

## 🔧 Complete Fix Steps

### Step 1: Verify Backend is Running

```batch
docker ps | findstr backend
```

**Expected output:**
```
dataiq_backend_dev   Up XX minutes   0.0.0.0:8000->8000/tcp
```

If not running:
```batch
docker compose -f docker-compose.dev.yml up -d backend
```

---

### Step 2: Check Backend Logs

```batch
docker logs dataiq_backend_dev --tail 50
```

**Look for:**
```
✅ Application startup complete
📡 API available at: /api/v1
```

---

### Step 3: Test the Correct Endpoint

**Option A: Use the test script**
```batch
test-api.bat
```

**Option B: Manual curl test**

#### Test 1: Root endpoint
```bash
curl http://localhost:8000/
```
**Expected:**
```json
{
  "message": "Welcome to DataIQ API",
  "version": "0.1.0",
  "api_docs": "/api/v1/docs"
}
```

#### Test 2: Health check
```bash
curl http://localhost:8000/api/v1/health
```
**Expected:**
```json
{
  "status": "ok",
  "timestamp": "2025-10-16T..."
}
```

#### Test 3: Login (create user first if needed)
```bash
curl -X POST http://localhost:8000/api/v1/auth/login/json \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"admin@dataiq.com\",\"password\":\"changeme\"}"
```

**Expected:**
```json
{
  "access_token": "eyJ0eXAiOiJKV1QiLC...",
  "token_type": "bearer"
}
```

---

## 🌐 Frontend Connection Fix

### Issue: Frontend Can't Connect

**Check environment variables:**

1. **Verify `frontend/.env` exists:**
```env
# frontend/.env
VITE_API_BASE_URL=http://localhost:8000
VITE_WS_BASE_URL=ws://localhost:8000
VITE_ENV=development
```

2. **Verify `constants.ts` is using env var:**
```typescript
// frontend/src/utils/constants.ts
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
```

### Fix Frontend Connection

**Step 1: Restart frontend container**
```batch
restart-frontend.bat
```

**Step 2: Check frontend logs**
```batch
docker logs -f dataiq_frontend_dev
```

**Look for:**
```
VITE v7.x.x  ready in XXX ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: http://0.0.0.0:5173/
```

**Step 3: Check browser console**

Open http://localhost:5173 and check the browser console (F12):

**If you see CORS errors:**
```
Access to XMLHttpRequest at 'http://localhost:8000/api/v1/...' 
from origin 'http://localhost:5173' has been blocked by CORS policy
```

**Solution:** Backend should already allow all origins in development mode (see `backend/app/main.py` line 28-29)

**If you see connection errors:**
```
Failed to fetch
net::ERR_CONNECTION_REFUSED
```

**Solution:** Backend is not running. Start it:
```batch
docker compose -f docker-compose.dev.yml up -d backend
```

---

## 📊 Complete Test Procedure

### 1. Start all services
```batch
start-dev.bat
```

### 2. Wait 30 seconds for services to initialize

### 3. Test backend directly
```batch
test-api.bat
```

### 4. Test frontend
1. Open http://localhost:5173
2. Open browser console (F12)
3. Check for any errors
4. Try to login with:
   - Email: `admin@dataiq.com`
   - Password: `changeme`

### 5. Check service logs if issues persist
```batch
REM Backend logs
docker logs -f dataiq_backend_dev

REM Frontend logs
docker logs -f dataiq_frontend_dev

REM All services
docker compose -f docker-compose.dev.yml logs -f
```

---

## 🔍 Common Mistakes & Fixes

### Mistake 1: Double Slash in URL
```bash
❌ http://localhost:8000//api/v1/auth/login/json
✅ http://localhost:8000/api/v1/auth/login/json
```

### Mistake 2: Missing Content-Type Header
```bash
❌ curl -d '{"email":"test@test.com"}'
✅ curl -H "Content-Type: application/json" -d '{"email":"test@test.com"}'
```

### Mistake 3: Wrong Port
```bash
❌ http://localhost:3000/api/...  (Frontend port)
✅ http://localhost:8000/api/...  (Backend port)
```

### Mistake 4: User Doesn't Exist
If you get 401 Unauthorized, the user might not exist. Create one:
```bash
curl -X POST http://localhost:8000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email":"test@example.com",
    "username":"testuser",
    "full_name":"Test User",
    "password":"Test@123"
  }'
```

---

## 🛠️ Service Endpoints Reference

| Service | URL | Purpose |
|---------|-----|---------|
| **Backend API** | http://localhost:8000 | Main API server |
| **API Docs** | http://localhost:8000/docs | Interactive API documentation |
| **Frontend** | http://localhost:5173 | React application |
| **Nginx Proxy** | http://localhost | Reverse proxy (optional) |
| **Flower** | http://localhost:5555 | Celery task monitoring |

### API Routes

```
GET  /                          → Root endpoint
GET  /docs                      → Swagger UI
GET  /api/v1/health            → Health check

POST /api/v1/auth/login/json   → Login (JSON payload)
POST /api/v1/auth/login        → Login (OAuth2 form)
POST /api/v1/auth/register     → Register new user
POST /api/v1/auth/logout       → Logout
GET  /api/v1/auth/me           → Get current user

POST /api/v1/upload/file       → Upload file
GET  /api/v1/tasks             → List tasks
GET  /api/v1/tasks/:id         → Get task details
```

---

## 🐛 Still Having Issues?

### Debug Checklist:

- [ ] All containers running: `docker compose -f docker-compose.dev.yml ps`
- [ ] Backend logs show no errors: `docker logs dataiq_backend_dev`
- [ ] Frontend logs show Vite started: `docker logs dataiq_frontend_dev`
- [ ] Can access API docs: http://localhost:8000/docs
- [ ] Can access frontend: http://localhost:5173
- [ ] No double slashes in API URLs
- [ ] Content-Type header included in POST requests
- [ ] Using correct credentials for login

### Get Help:

1. **Check logs:**
   ```batch
   docker compose -f docker-compose.dev.yml logs
   ```

2. **Restart everything:**
   ```batch
   stop-dev.bat
   start-dev.bat
   ```

3. **Nuclear option (removes all data):**
   ```batch
   docker compose -f docker-compose.dev.yml down -v
   docker compose -f docker-compose.dev.yml up -d --build
   ```

---

## ✅ Success Indicators

When everything works correctly, you should see:

### Backend Logs:
```
🚀 Starting DataIQ API...
✅ MongoDB connected
✅ Redis connected successfully!
✅ Redis Pub/Sub subscriber started
✅ Application startup complete
📡 API available at: /api/v1
```

### Frontend Logs:
```
VITE v7.x.x  ready in 523 ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: http://0.0.0.0:5173/
```

### Successful Login Response:
```json
{
  "access_token": "eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9...",
  "token_type": "bearer"
}
```

---

**Last Updated:** October 16, 2025  
**Version:** 1.0.0
