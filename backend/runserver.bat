@echo off
echo Starting FastAPI Server and Celery Worker...

:: Start the Celery Worker in a new window
start "Celery Worker" cmd /c run_celery.bat

:: Start the Uvicorn Server in the current window
call venv\Scripts\activate
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
