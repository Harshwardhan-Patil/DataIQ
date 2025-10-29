import ssl
import json
from typing import Dict, Any, Optional
from datetime import datetime

from celery import Celery
from celery.signals import worker_process_init, worker_shutdown
import pymongo
import redis

from app.core.config import settings
from app.core.logging import logger

# =========================================================
# Global Worker-Level MongoDB Client
# =========================================================
_mongo_client: Optional[pymongo.MongoClient] = None
_redis_client: Optional[redis.Redis] = None


def get_mongo_client() -> pymongo.MongoClient:
    """
    Returns the global synchronous MongoDB client for this worker process.
    Raises an error if the client is not initialized.
    """
    global _mongo_client
    if _mongo_client is None:
        raise RuntimeError("MongoDB client not initialized. Ensure worker_process_init ran.")
    return _mongo_client


def get_db() -> pymongo.database.Database:
    """
    Returns the MongoDB database instance for this worker process.
    """
    client = get_mongo_client()
    return client[settings.MONGODB_DB_NAME]


def get_dataset_collection() -> pymongo.collection.Collection:
    """
    Returns the 'datasets' collection for this worker process.
    """
    db = get_db()
    return db["datasets"]


def get_redis_client() -> redis.Redis:
    """
    Returns the global Redis client for this worker process.
    Raises an error if the client is not initialized.
    """
    global _redis_client
    if _redis_client is None:
        raise RuntimeError("Redis client not initialized. Ensure worker_process_init ran.")
    return _redis_client


# =========================================================
# Worker Lifecycle Signal Handlers
# =========================================================
@worker_process_init.connect
def on_worker_process_init(**kwargs):
    """
    Called when a new worker process starts.
    Initializes a synchronous MongoDB client and Redis client for this process.
    """
    global _mongo_client, _redis_client
    logger.info("Initializing MongoDB and Redis clients for Celery worker process...")
    try:
        # Initialize synchronous pymongo client with longer timeouts for Atlas
        _mongo_client = pymongo.MongoClient(
            settings.MONGODB_URL,
            serverSelectionTimeoutMS=30000,  # ✅ 30 seconds for MongoDB Atlas
            connectTimeoutMS=30000,
            socketTimeoutMS=30000,
            maxPoolSize=10,
            minPoolSize=1,
            retryWrites=True,
            retryReads=True,
        )
        
        # Test connection (non-blocking, will connect on first use if this fails)
        try:
            _mongo_client.admin.command('ping')
            logger.info(f"✅ MongoDB client initialized successfully. Database: {settings.MONGODB_DB_NAME}")
        except Exception as ping_error:
            logger.warning(f"MongoDB ping failed, but client initialized: {ping_error}")
            logger.info("MongoDB will connect on first use (lazy connection)")
        
        # Initialize Redis client for Pub/Sub
        _redis_client = redis.from_url(
            settings.REDIS_URL,
            decode_responses=True,
            socket_connect_timeout=10,
            socket_timeout=10,
        )
        # Test connection
        _redis_client.ping()
        logger.info("✅ Redis client initialized successfully.")
        
    except Exception as e:
        logger.error(f"❌ Error initializing clients for Celery worker: {e}", exc_info=True)
        # Don't raise - allow worker to start and retry connections later
        logger.warning("Worker starting with failed initial connections. Will retry on task execution.")


@worker_shutdown.connect
def on_worker_shutdown(**kwargs):
    """
    Called when a worker process is shutting down.
    Closes the MongoDB and Redis connections cleanly.
    """
    global _mongo_client, _redis_client
    logger.info("Shutting down MongoDB and Redis clients for Celery worker process...")
    try:
        if _mongo_client is not None:
            _mongo_client.close()
            _mongo_client = None
            logger.info("MongoDB client closed successfully.")
        
        if _redis_client is not None:
            _redis_client.close()
            _redis_client = None
            logger.info("Redis client closed successfully.")
    except Exception as e:
        logger.error(f"Error during worker shutdown: {e}", exc_info=True)

# =========================================================
# Celery App and Configuration
# =========================================================
celery_app = Celery(
    "dataiq",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
    include=[
        "app.tasks.file_processing",
        "app.tasks.data_cleaning",
        "app.tasks.analysis",
        "app.tasks.web_scraping",
        "app.tasks.notifications",
    ],
)

# Conditionally enable SSL only if using rediss:// (SSL Redis)
use_ssl = settings.REDIS_URL and settings.REDIS_URL.startswith("rediss://")
ssl_config = {"ssl_cert_reqs": ssl.CERT_NONE} if use_ssl else None

celery_app.conf.update(
    # Serialization
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    
    # Broker transport options
    broker_transport_options={
        'visibility_timeout': 3600,
        'health_check_interval': 30,
    },
    broker_use_ssl=ssl_config,
    redis_backend_use_ssl=ssl_config,
    
    # Task routing
    task_routes={
        'app.tasks.file_processing.*': {'queue': 'file_processing'},
        'app.tasks.data_cleaning.*': {'queue': 'data_cleaning'},
        'app.tasks.analysis.*': {'queue': 'analysis'},
        'app.tasks.web_scraping.*': {'queue': 'web_scraping'},
        'app.tasks.notifications.*': {'queue': 'notifications'},
    },
    
    # Production-ready settings for reliability and performance
    worker_prefetch_multiplier=1,  # One task at a time per worker
    task_acks_late=True,  # Acknowledge task only after completion
    worker_max_tasks_per_child=100,  # Restart worker after 100 tasks (prevent memory leaks)
    task_time_limit=3600,  # Hard time limit: 1 hour
    task_soft_time_limit=3300,  # Soft time limit: 55 minutes (raises exception)
    task_track_started=True,  # Track when task starts
    task_reject_on_worker_lost=True,  # Requeue task if worker dies
    
    # Broker connection settings
    broker_connection_retry=True,
    broker_connection_retry_on_startup=True,
    broker_connection_max_retries=10,
    broker_pool_limit=10,
    
    # Redis connection settings
    redis_socket_keepalive=True,
    redis_socket_keepalive_options={
        'TCP_KEEPIDLE': 60,
        'TCP_KEEPINTVL': 60,
        'TCP_KEEPCNT': 3
    },
    redis_max_connections=20,
    result_backend_transport_options={
        'socket_keepalive': True,
        'socket_keepalive_options': {
            'TCP_KEEPIDLE': 60,
            'TCP_KEEPINTVL': 60,
            'TCP_KEEPCNT': 3
        }
    }
)

# =========================================================
# Redis Pub/Sub Helper for Frontend Updates
# =========================================================
def report_progress_to_frontend(
    user_id: str,
    task_id: str,
    status: str,
    progress: int = 0,
    stage: str = "",
    message: str = "",
    result_ref: Optional[str] = None,
    extra: Optional[Dict[str, Any]] = None,
    task_type: Optional[str] = None, # ✅ ADDED: Explicit task type
):
    """
    Publishes a lightweight progress update to Redis Pub/Sub.
    FastAPI will subscribe to this channel and forward to the frontend via WebSocket.
    
    Args:
        user_id: User identifier to notify
        task_id: Celery task ID
        status: Task status ("started", "in_progress", "completed", "failed")
        progress: Progress percentage (0-100)
        stage: Current processing stage
        message: Human-readable status message
        result_ref: Reference to stored result (Mongo ID, S3 URL, etc.)
        extra: Additional metadata
        task_type: The specific type of task (e.g., 'profiling', 'cleaning')
    """
    try:
        redis_client = get_redis_client()
        
        payload = {
            "user_id": user_id,
            "task_id": task_id,
            "status": status,
            "stage": stage,
            "progress": progress,
            "message": message,
            "timestamp": datetime.utcnow().isoformat() + "Z",
        }
        
        if result_ref:
            payload["result_ref"] = result_ref
        
        if extra:
            payload["extra"] = extra

        # ✅ ADDED: Include task_type in the payload if provided
        if task_type:
            payload["task_type"] = task_type
        
        # Publish to Redis channel that FastAPI will subscribe to
        redis_client.publish("task_updates", json.dumps(payload))
        logger.debug(f"Published progress update to Redis: {payload}")
        
    except Exception as e:
        logger.warning(f"Failed to publish progress update to Redis: {e}")




# =========================================================
# Custom Task Base Class for Progress Reporting
# =========================================================
class ProgressTask(celery_app.Task):
    """
    A custom Celery Task base class that provides simplified methods
    for updating progress state and notifying the frontend via Redis Pub/Sub.
    """
    def update_progress(
        self,
        progress: int,
        stage: str,
        message: str,
        user_id: Optional[str] = None,
    ):
        """
        Updates the task's state in the Celery backend and optionally
        notifies the frontend via Redis Pub/Sub.
        
        Args:
            progress: Progress percentage (0-100)
            stage: Current processing stage
            message: Human-readable status message
            user_id: Optional user ID to notify via WebSocket
        """
        meta = {
            "progress": progress,
            "stage": stage,
            "message": message,
        }
        # Update Celery's internal state
        self.update_state(state='PROGRESS', meta=meta)
        
        # Optionally notify frontend via Redis Pub/Sub
        if user_id:
            status = "completed" if progress >= 100 else "in_progress"
            report_progress_to_frontend(
                user_id=user_id,
                task_id=self.request.id,
                status=status,
                progress=progress,
                stage=stage,
                message=message,
            )

# Set the custom task class as the default for all tasks
celery_app.Task = ProgressTask