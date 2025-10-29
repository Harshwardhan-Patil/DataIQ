# How to Run the Backend
@REM celery -A app.core.celery_app worker -l info --pool=gevent -c 8 -Q data_cleaning,file_processing,analysis,web_scraping,notifications,celery

- main command 
    ```bash
    source venv/Scripts/activate && uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
    ```

## Prerequisites
- Python 3.11+
- MongoDB running (locally or via Docker)
- Redis running (locally or via Docker)

## Option 1: Run with Docker (Recommended)

### Start all services (MongoDB, Redis, MinIO, Backend, Worker)
```bash
# From the project root directory
docker-compose up -d

# View logs
docker-compose logs -f backend

# Stop all services
docker-compose down
```

The backend will be available at: http://localhost:8000
API documentation: http://localhost:8000/docs

## Option 2: Run Locally (Development)

### Step 1: Start Required Services

#### Using Docker for services only:
```bash
# Start MongoDB
docker run -d --name mongodb -p 27017:27017 \
  -e MONGO_INITDB_ROOT_USERNAME=admin \
  -e MONGO_INITDB_ROOT_PASSWORD=password123 \
  mongo:7.0

# Start Redis
docker run -d --name redis -p 6379:6379 redis:7.2-alpine
```

### Step 2: Set up Python Environment

```bash
# Navigate to backend directory
cd backend

# Create virtual environment (if not already created)
python -m venv venv

# Activate virtual environment
# On Windows (Git Bash):
source venv/Scripts/activate

# On Windows (CMD):
venv\Scripts\activate.bat

# On Windows (PowerShell):
venv\Scripts\Activate.ps1

# On Linux/Mac:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

### Step 3: Configure Environment Variables

Create a `.env` file in the backend directory:

```bash
# Copy example file
cp .env.example .env
```

Edit `.env` with your settings:
```env
# MongoDB
MONGODB_URL=mongodb://admin:password123@localhost:27017/dataiq?authSource=admin
MONGODB_DB_NAME=dataiq

# Redis
REDIS_URL=redis://localhost:6379/0

# Security
SECRET_KEY=your-super-secret-key-change-in-production
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30

# CORS
BACKEND_CORS_ORIGINS=http://localhost:3000,http://localhost:5173

# Upload
UPLOAD_DIR=./uploads

# First superuser
FIRST_SUPERUSER=admin@dataiq.com
FIRST_SUPERUSER_PASSWORD=admin123
```

### Step 4: Run the Backend

```bash
# Make sure you're in the backend directory with venv activated
cd backend
source venv/Scripts/activate  # or appropriate command for your OS

# Run with uvicorn
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

The backend will be available at:
- API: http://localhost:8000
- Interactive API docs: http://localhost:8000/docs
- Alternative API docs: http://localhost:8000/redoc

### Step 5: Run Celery Worker (Optional, for background tasks)

In a separate terminal:

```bash
cd backend
source venv/Scripts/activate

# Run Celery worker
celery -A app.tasks.celery_app.celery worker --loglevel=INFO
```

## Quick Start Commands

### Windows (Git Bash)
```bash
cd backend
source venv/Scripts/activate
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

### Windows (CMD)
```cmd
cd backend
venv\Scripts\activate.bat
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

### Windows (PowerShell)
```powershell
cd backend
venv\Scripts\Activate.ps1
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

### Linux/Mac
```bash
cd backend
source venv/bin/activate
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

## Verify Backend is Running

1. Open browser and go to: http://localhost:8000/docs
2. You should see the FastAPI interactive documentation
3. Try the `/health` endpoint to verify the backend is working

## Troubleshooting

### "uvicorn: command not found"
- Make sure virtual environment is activated
- Reinstall dependencies: `pip install -r requirements.txt`

### "Connection refused" for MongoDB/Redis
- Make sure MongoDB and Redis are running
- Check connection strings in `.env` file
- Verify ports are not blocked by firewall

### Import errors
- Make sure you're running from the backend directory
- Virtual environment should be activated
- All dependencies should be installed

## Development Tips

### Auto-reload on code changes
The `--reload` flag enables auto-reload when you save files

### View logs
```bash
# With Docker
docker-compose logs -f backend

# Local development - logs appear in terminal
```

### Access MongoDB
```bash
# Using Docker
docker exec -it dataiq_mongodb mongosh -u admin -p password123

# Using local MongoDB
mongosh mongodb://admin:password123@localhost:27017/dataiq?authSource=admin
```

### Access Redis
```bash
# Using Docker
docker exec -it dataiq_redis redis-cli

# Using local Redis
redis-cli
```
