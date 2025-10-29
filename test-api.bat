@echo off
REM Test DataIQ API Endpoints

echo ========================================
echo   Testing DataIQ API
echo ========================================
echo.

echo 1. Testing Root Endpoint...
echo    GET http://localhost:8000/
curl -X GET http://localhost:8000/
echo.
echo.

echo 3. Testing API Docs (should return HTML)...
echo    GET http://localhost:8000/docs
curl -I http://localhost:8000/docs
echo.
echo.

echo 4. Testing Login Endpoint (with test credentials)...
echo    POST http://localhost:8000/api/v1/auth/login/json
curl -X POST http://localhost:8000/api/v1/auth/login/json ^
  -H "Content-Type: application/json" ^
  -d "{\"email\":\"admin@dataiq.com\",\"password\":\"changeme\"}"
echo.
echo.

echo ========================================
echo   Test Complete!
echo ========================================
echo.
echo If you see 404 errors, check:
echo   1. Backend container is running
echo   2. No typos in the URL (no double slashes)
echo   3. Correct API prefix: /api/v1/
echo.
echo To view backend logs:
echo   docker logs -f dataiq_backend_dev
echo.
pause
