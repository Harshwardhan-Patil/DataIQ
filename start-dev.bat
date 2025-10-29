@echo off
REM Quick start script for DataIQ Development Environment

echo ========================================
echo   DataIQ Development Environment
echo ========================================
echo.

REM Check if Docker is running
docker info >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Docker is not running!
    echo Please start Docker Desktop and try again.
    pause
    exit /b 1
)

echo Docker is running...
echo.

REM Check if .env file exists
if not exist "backend\.env" (
    echo WARNING: backend\.env file not found!
    echo Creating from example...
    copy "backend\.env.example" "backend\.env" 2>nul || (
        echo ERROR: Could not create .env file
        echo Please create backend\.env manually
        pause
        exit /b 1
    )
)

echo Starting services...
echo.

REM Start all services
docker compose -f docker-compose.dev.yml up -d
@REM docker compose -f docker-compose.dev.yml up -d --build
@REM docker compose -f docker-compose.dev.yml build --no-cache

if %errorlevel% neq 0 (
    echo.
    echo ERROR: Failed to start services
    echo Check the logs with: docker compose -f docker-compose.dev.yml logs
    pause
    exit /b 1
)

echo.
echo ========================================
echo   Services Started Successfully!
echo ========================================
echo.
echo Frontend:      http://localhost:5173
echo Backend API:   http://localhost:8000
echo API Docs:      http://localhost:8000/docs
echo Flower:        http://localhost:5555
echo Nginx Proxy:   http://localhost
echo.
echo View logs:     docker compose -f docker-compose.dev.yml logs -f
echo Stop services: docker compose -f docker-compose.dev.yml down
echo.
echo services is  ready to use...
timeout /t 10 /nobreak >nul

@REM echo.
@REM echo Opening browser...
@REM start http://localhost:5173

echo.
echo Press any key to view logs (Ctrl+C to stop viewing)...
pause >nul

@REM docker compose -f docker-compose.dev.yml logs -f
