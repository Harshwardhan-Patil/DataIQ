@echo off
REM Restart backend container to apply code changes

echo ========================================
echo   Restarting Backend Container
echo ========================================
echo.

echo Restarting backend service...
docker compose -f docker-compose.dev.yml restart backend

echo.
echo Waiting for backend to restart...
timeout /t 3 /nobreak >nul

echo.
echo Checking backend logs...
docker logs dataiq_backend_dev --tail 30

echo.
echo ========================================
echo   Backend Restarted Successfully!
echo ========================================
echo.
echo Backend should now be available at:
echo   API: http://localhost:8000
echo   Docs: http://localhost:8000/docs
echo.
echo To view live logs:
echo   docker logs -f dataiq_backend_dev
echo.
pause
