@echo off
REM Force restart backend container (when regular restart doesn't work)

echo ========================================
echo   Force Restarting Backend
echo ========================================
echo.

echo Step 1: Stopping backend container...
docker compose -f docker-compose.dev.yml stop backend
timeout /t 2 /nobreak >nul

echo.
echo Step 2: Killing container if still running...
docker kill dataiq_backend_dev 2>nul

echo.
echo Step 3: Removing container...
docker compose -f docker-compose.dev.yml rm -f backend

echo.
echo Step 4: Starting fresh backend...
docker compose -f docker-compose.dev.yml up -d backend

echo.
echo Step 5: Waiting for backend to start...
timeout /t 5 /nobreak >nul

echo.
echo ========================================
echo   Backend Restarted!
echo ========================================
echo.
echo Checking logs for startup confirmation...
docker logs dataiq_backend_dev --tail 20

echo.
echo Backend should be ready at:
echo   http://localhost:8000
echo   http://localhost:8000/docs
echo.
echo To monitor logs:
echo   docker logs -f dataiq_backend_dev
echo.
pause
