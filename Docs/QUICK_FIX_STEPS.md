# 🚀 Quick Fix Steps - MongoDB Connection Error

## What I Fixed

✅ **Increased MongoDB timeout** from 5s to 30s in `celery_app.py`
✅ **Added resilient error handling** - worker won't crash if MongoDB is slow
✅ **Added MONGODB_DB_NAME** to docker-compose environment variables
✅ **Made connection lazy** - will retry on first task execution

## 🔧 What You Need to Do

### Step 1: Check Your MongoDB Connection String

Open `backend/.env` and verify:

```env
# ✅ For MongoDB Atlas (Cloud) - Use this format:
MONGODB_URL=mongodb+srv://username:password@cluster.mongodb.net/dataiq?retryWrites=true&w=majority

# Example:
MONGODB_URL=mongodb+srv://admin:MyPass123@cluster0.abc123.mongodb.net/dataiq?retryWrites=true&w=majority

# Database name
MONGODB_DB_NAME=dataiq
```

**Important:**
- Must use `mongodb+srv://` for Atlas (NOT `mongodb://`)
- Replace `username`, `password`, `cluster` with your actual values
- URL encode special characters in password (e.g., `@` becomes `%40`)

### Step 2: Whitelist IP in MongoDB Atlas

1. Go to https://cloud.mongodb.com/
2. Click **Network Access** (left sidebar)
3. Click **Add IP Address**
4. Add `0.0.0.0/0` (allow all) for development
5. Click **Confirm**

### Step 3: Restart Services

```batch
# Stop all containers
docker compose -f docker-compose.dev.yml down

# Start again
docker compose -f docker-compose.dev.yml up -d

# Watch Celery worker logs
docker logs -f dataiq_celery_worker_dev
```

### Step 4: Verify Connection

Look for this in the logs:

```
✅ MongoDB client initialized successfully. Database: dataiq
✅ Redis client initialized successfully.
```

If you see errors, continue to Step 5.

---

## 🔍 Step 5: Troubleshooting

### Test Connection from Docker Container

```batch
docker exec -it dataiq_celery_worker_dev python -c "from pymongo import MongoClient; import os; client = MongoClient(os.getenv('MONGODB_URL')); print('✅ Connected:', client.server_info()['version'])"
```

### Check Environment Variables

```batch
docker exec -it dataiq_celery_worker_dev env | findstr MONGODB
```

Should show:
```
MONGODB_URL=mongodb+srv://...
MONGODB_DB_NAME=dataiq
```

### Common Issues

| Issue | Solution |
|-------|----------|
| `No replica set members found` | Whitelist IP in Atlas Network Access |
| `Authentication failed` | Check username/password in connection string |
| `SSL handshake failed` | Use `mongodb+srv://` (NOT `mongodb://`) |
| `Timeout` | Already fixed! But check your internet connection |

---

## ✅ Success Indicators

After the fix, you should see:

1. **Celery Worker Logs:**
   ```
   ✅ MongoDB client initialized successfully
   ✅ Redis client initialized successfully
   [2025-10-16 20:30:00,000: INFO/MainProcess] Connected to redis://redis:6379/0
   [2025-10-16 20:30:01,000: INFO/MainProcess] celery@worker ready.
   ```

2. **Backend Logs:**
   ```
   INFO:     Started server process [1]
   INFO:     Waiting for application startup.
   INFO:     Application startup complete.
   ```

3. **No More Errors** about MongoDB connection timeouts!

---

## 📚 Need More Help?

See **MONGODB_FIX_GUIDE.md** for detailed explanations.

If still having issues, share:
1. Your `MONGODB_URL` format (hide password: `mongodb+srv://user:***@...`)
2. Error messages from `docker logs dataiq_celery_worker_dev`
