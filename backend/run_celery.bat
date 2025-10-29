@echo off
echo Starting Celery Worker...
call venv\Scripts\activate

REM The -Q flag tells the worker which queues to consume from.
REM We list all queues defined in your celery_app.py task_routes plus the default 'celery' queue.
celery -A app.core.celery_app worker -l info --pool=prefork -c 4 -Q data_cleaning,file_processing,analysis,web_scraping,notifications,celery
