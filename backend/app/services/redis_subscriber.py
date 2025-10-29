# app/services/redis_subscriber.py

import asyncio
import json
from typing import Optional
import redis.asyncio as aioredis

from ..core.config import settings
from ..core.logging import logger
from ..services.socketio_manager import sio_manager
from ..services.websocket_manager import manager as websocket_manager
from ..schemas.websocket import WebSocketMessage


class RedisSubscriber:
    """
    Subscribes to Redis Pub/Sub channels and forwards task updates to WebSocket/Socket.IO clients.
    This bridges the gap between Celery workers (which publish to Redis) and the frontend.
    """
    
    def __init__(self):
        self.redis_client: Optional[aioredis.Redis] = None
        self.pubsub: Optional[aioredis.client.PubSub] = None
        self.subscriber_task: Optional[asyncio.Task] = None
        self.running = False
    
    async def start(self):
        """Initialize Redis connection and start subscribing to the task_updates channel"""
        try:
            logger.info("Starting Redis subscriber for task updates...")
            
            # Create Redis client
            self.redis_client = await aioredis.from_url(
                settings.REDIS_URL,
                encoding="utf-8",
                decode_responses=True
            )
            
            # Test connection
            await self.redis_client.ping()
            logger.info("Redis subscriber connected successfully")
            
            # Create pubsub and subscribe to the channel
            self.pubsub = self.redis_client.pubsub()
            await self.pubsub.subscribe("task_updates")
            logger.info("Subscribed to Redis channel: task_updates")
            
            # Start the listener loop as a background task
            self.running = True
            self.subscriber_task = asyncio.create_task(self._listen_loop())
            
        except Exception as e:
            logger.error(f"Failed to start Redis subscriber: {e}", exc_info=True)
            raise
    
    async def stop(self):
        """Stop the subscriber and close Redis connection"""
        try:
            logger.info("Stopping Redis subscriber...")
            self.running = False
            
            if self.subscriber_task:
                self.subscriber_task.cancel()
                try:
                    await self.subscriber_task
                except asyncio.CancelledError:
                    pass
            
            if self.pubsub:
                await self.pubsub.unsubscribe("task_updates")
                await self.pubsub.close()
            
            if self.redis_client:
                await self.redis_client.close()
            
            logger.info("Redis subscriber stopped successfully")
            
        except Exception as e:
            logger.error(f"Error stopping Redis subscriber: {e}", exc_info=True)
    
    async def _listen_loop(self):
        """
        Main loop that listens for messages on the Redis Pub/Sub channel
        and forwards them to connected WebSocket/Socket.IO clients
        """
        logger.info("Redis subscriber listener loop started")
        
        try:
            while self.running:
                try:
                    # Listen for messages (with timeout to allow graceful shutdown)
                    message = await asyncio.wait_for(
                        self.pubsub.get_message(ignore_subscribe_messages=True),
                        timeout=1.0
                    )
                    
                    if message and message["type"] == "message":
                        await self._handle_message(message)
                        
                except asyncio.TimeoutError:
                    # Timeout is expected - just continue listening
                    continue
                    
                except Exception as e:
                    logger.error(f"Error in Redis subscriber loop: {e}", exc_info=True)
                    await asyncio.sleep(1)  # Brief pause before retrying
                    
        except asyncio.CancelledError:
            logger.info("Redis subscriber loop cancelled")
        except Exception as e:
            logger.error(f"Fatal error in Redis subscriber loop: {e}", exc_info=True)
    
    async def _handle_message(self, message: dict):
        """
        Process a message from Redis and forward it to the appropriate WebSocket clients
        
        Expected message format from Celery tasks:
        {
            "user_id": "user_123",
            "task_id": "a1b2c3d4",
            "status": "in_progress",
            "stage": "data_cleaning",
            "progress": 45,
            "message": "Handling missing values",
            "timestamp": "2025-10-15T12:35:00Z",
            "result_ref": "mongo:cleaned_results:64fd7..." (optional)
        }
        """
        try:
            # Parse the JSON payload
            data = message.get("data")
            if not data:
                return
            
            payload = json.loads(data) if isinstance(data, str) else data
            
            user_id = payload.get("user_id")
            task_id = payload.get("task_id")
            status = payload.get("status", "in_progress")
            
            if not user_id or not task_id:
                logger.warning(f"Received message without user_id or task_id: {payload}")
                return
            
            logger.debug(f"Processing task update: task_id={task_id}, status={status}, user_id={user_id}")
            
            # Forward to Socket.IO clients
            await self._forward_to_socketio(user_id, task_id, status, payload)
            
            # Forward to WebSocket clients
            await self._forward_to_websocket(user_id, task_id, status, payload)
            
        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse message JSON: {e}")
        except Exception as e:
            logger.error(f"Error handling Redis message: {e}", exc_info=True)
    
    async def _forward_to_socketio(self, user_id: str, task_id: str, status: str, payload: dict):
        """Forward the message to Socket.IO clients"""
        try:
            if not sio_manager.sio:
                return
            
            # ✅ If task completed, fetch heavy data from MongoDB
            if status == "completed" and payload.get("result_ref"):
                await self._enrich_with_db_data(payload)
            
            # Map status to event type
            event = self._get_event_type(status)
            
            # Send to all sessions of this user
            await sio_manager.send_personal_message(user_id, event, payload)
            
        except Exception as e:
            logger.error(f"Error forwarding to Socket.IO: {e}")
    
    async def _forward_to_websocket(self, user_id: str, task_id: str, status: str, payload: dict):
        """Forward the message to WebSocket clients"""
        try:
            # Map status to message type
            msg_type = self._get_event_type(status)
            
            # Create WebSocket message
            ws_message = WebSocketMessage(
                type=msg_type,
                data=payload,
                task_id=task_id,
                timestamp=payload.get("timestamp")
            )
            
            # Send to all WebSocket connections for this user
            await websocket_manager.send_personal_message(user_id, ws_message)
            
        except Exception as e:
            logger.error(f"Error forwarding to WebSocket: {e}")
    

    async def _enrich_with_db_data(self, payload: dict):
        """
        Fetch heavy data from MongoDB and enrich the payload.
        This is called ONLY when task completes, to avoid sending large data via Redis.
        
        Handles multiple result types based on an explicit 'task_type' field.
        """
        try:
            from ..models.dataset import Dataset
            from bson import ObjectId
            
            dataset_id = payload.get("result_ref")
            if not dataset_id:
                return
            
            # Fetch dataset from MongoDB
            dataset = await Dataset.get(ObjectId(dataset_id))
            if not dataset:
                logger.warning(f"Dataset {dataset_id} not found")
                return
            
            # ==================== MODIFIED SECTION START ====================
            # Determine task type from the explicit payload field
            task_type = payload.get("task_type")
            logger.info(f"Enriching payload for task_type: '{task_type}' on dataset {dataset_id}")
            
            if task_type == "profiling":
                if dataset.profile_data:
                    payload["profile"] = dataset.profile_data
                if dataset.profile_recommendations:
                    payload["recommendations"] = dataset.profile_recommendations
                if dataset.profile_generated_at:
                    payload["generated_at"] = dataset.profile_generated_at.isoformat()
                logger.debug(f"✅ Enriched payload with PROFILING data for dataset {dataset_id}")
            
            elif task_type == "cleaning":
                if dataset.cleaning_results:
                    payload["cleaning_results"] = dataset.cleaning_results
                    logger.debug(f"   -> Added cleaning_results with keys: {list(dataset.cleaning_results.keys())}")
                else:
                    logger.warning(f"   -> No cleaning_results found in dataset!")
                
                if dataset.cleaning_history:
                    payload["cleaning_history"] = dataset.cleaning_history[-10:]
                
                if dataset.cleaned_file_path:
                    payload["cleaned_file_path"] = dataset.cleaned_file_path
                
                if dataset.cleaning_generated_at:
                    payload["generated_at"] = dataset.cleaning_generated_at.isoformat()
                
                logger.info(f"✅ Enriched payload with CLEANING data. Final keys: {list(payload.keys())}")
            
            elif task_type == "analysis":
                if dataset.analysis_results:
                    payload["analysis_results"] = dataset.analysis_results
                if dataset.analysis_generated_at:
                    payload["generated_at"] = dataset.analysis_generated_at.isoformat()
                logger.debug(f"✅ Enriched payload with ANALYSIS data for dataset {dataset_id}")

            else:
                # Fallback for older messages or generic tasks
                logger.warning(f"No specific task_type ('{task_type}') found. Attempting generic enrichment.")
                if dataset.profile_data: payload["profile"] = dataset.profile_data
                if dataset.cleaning_results: payload["cleaning_results"] = dataset.cleaning_results
                if dataset.analysis_results: payload["analysis_results"] = dataset.analysis_results

            # ===================== MODIFIED SECTION END =====================
                
        except Exception as e:
            logger.error(f"Error enriching payload with DB data: {e}", exc_info=True)
    
    def _get_event_type(self, status: str) -> str:
        """Map task status to WebSocket/Socket.IO event type"""
        event_map = {
            "started": "task_started",
            "in_progress": "task_update",
            "completed": "task_completed",
            "failed": "task_failed",
        }
        return event_map.get(status, "task_update")


# Global Redis subscriber instance
redis_subscriber = RedisSubscriber()
