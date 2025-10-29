@echo off
REM Stop DataIQ Development Environment

echo ========================================
echo   Stopping DataIQ Services...
echo ========================================
echo.

docker compose -f docker-compose.dev.yml down

if %errorlevel% neq 0 (
    echo.
    echo ERROR: Failed to stop services
    pause
    exit /b 1
)

echo.
echo Services stopped successfully!
echo.
echo To remove volumes (WARNING: deletes data):
echo   docker compose -f docker-compose.dev.yml down -v
echo.
pause
