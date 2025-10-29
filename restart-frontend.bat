@echo off
REM Restart frontend container to apply configuration changes

echo ========================================
echo   Restarting Frontend Container
echo ========================================
echo.

echo Stopping frontend...
docker compose -f docker-compose.dev.yml stop frontend

echo Removing frontend container...
docker compose -f docker-compose.dev.yml rm -f frontend

echo Rebuilding and starting frontend...
docker compose -f docker-compose.dev.yml up -d --build frontend

echo.
echo ========================================
echo   Frontend Restarted Successfully!
echo ========================================
echo.
echo Waiting for Vite dev server to start...
timeout /t 5 /nobreak >nul

echo.
echo Checking frontend logs...
docker logs dataiq_frontend_dev --tail 20

echo.
echo Frontend should now be available at:
echo http://localhost:5173
echo.
echo To view live logs:
echo   docker logs -f dataiq_frontend_dev
echo.
pause
