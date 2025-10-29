import json
import asyncio
from typing import Dict, Set, Optional
from fastapi import WebSocket, WebSocketDisconnect
from datetime import datetime

from ..schemas.websocket import WebSocketMessage, ProgressUpdate
from ..core.logging import logger
from ..core.monitoring import performance_monitor


class ConnectionManager:
    """Manages WebSocket connections and message broadcasting"""
    
    def __init__(self):
        # Store active connections by user_id
        self.active_connections: Dict[str, Set[WebSocket]] = {}
        # Store task subscriptions (task_id -> set of user_ids)
        self.task_subscriptions: Dict[str, Set[str]] = {}
        
    async def connect(self, websocket: WebSocket, user_id: str):
        """Accept and register a new WebSocket connection"""
        await websocket.accept()
        
        if user_id not in self.active_connections:
            self.active_connections[user_id] = set()
        
        self.active_connections[user_id].add(websocket)
        
        # Update metrics
        total_connections = sum(len(connections) for connections in self.active_connections.values())
        performance_monitor.update_active_connections(total_connections)
        performance_monitor.record_websocket_connection("connect", user_id)
        
        logger.info(
            "WebSocket connection established",
            extra={
                "user_id": user_id,
                "user_connections": len(self.active_connections[user_id]),
                "total_connections": total_connections
            }
        )
        
        # Send connection confirmation
        await self.send_personal_message(
            user_id,
            WebSocketMessage(
                type="connection",
                data={"status": "connected", "user_id": user_id},
                timestamp=datetime.utcnow().isoformat()
            )
        )
    
    def disconnect(self, websocket: WebSocket, user_id: str):
        """Remove a WebSocket connection"""
        if user_id in self.active_connections:
            self.active_connections[user_id].discard(websocket)
            
            # Clean up if no more connections for this user
            if not self.active_connections[user_id]:
                del self.active_connections[user_id]
                # Remove user from all task subscriptions
                for task_id in list(self.task_subscriptions.keys()):
                    self.task_subscriptions[task_id].discard(user_id)
                    if not self.task_subscriptions[task_id]:
                        del self.task_subscriptions[task_id]
            
            # Update metrics
            total_connections = sum(len(connections) for connections in self.active_connections.values())
            performance_monitor.update_active_connections(total_connections)
            performance_monitor.record_websocket_connection("disconnect", user_id)
            
            logger.info(
                "WebSocket connection closed",
                extra={
                    "user_id": user_id,
                    "total_connections": total_connections
                }
            )
    
    async def send_personal_message(self, user_id: str, message: WebSocketMessage):
        """Send a message to all connections of a specific user"""
        if user_id not in self.active_connections:
            logger.warning(f"No active connections for user_id={user_id}")
            return
        
        message_json = message.model_dump_json()
        
        # Send to all connections for this user
        dead_connections = set()
        for connection in self.active_connections[user_id]:
            try:
                await connection.send_text(message_json)
            except Exception as e:
                logger.error(f"Error sending message to user {user_id}: {e}")
                dead_connections.add(connection)
        
        # Clean up dead connections
        for connection in dead_connections:
            self.disconnect(connection, user_id)
    
    async def broadcast_to_task(self, task_id: str, message: WebSocketMessage):
        """Broadcast a message to all users subscribed to a task"""
        if task_id not in self.task_subscriptions:
            logger.debug(f"No subscriptions for task_id={task_id}")
            return
        
        # Send to all subscribed users
        for user_id in list(self.task_subscriptions[task_id]):
            await self.send_personal_message(user_id, message)
    
    def subscribe_to_task(self, user_id: str, task_id: str):
        """Subscribe a user to task updates"""
        if task_id not in self.task_subscriptions:
            self.task_subscriptions[task_id] = set()
        
        self.task_subscriptions[task_id].add(user_id)
        logger.info(f"User {user_id} subscribed to task {task_id}")
    
    def unsubscribe_from_task(self, user_id: str, task_id: str):
        """Unsubscribe a user from task updates"""
        if task_id in self.task_subscriptions:
            self.task_subscriptions[task_id].discard(user_id)
            
            if not self.task_subscriptions[task_id]:
                del self.task_subscriptions[task_id]
            
            logger.info(f"User {user_id} unsubscribed from task {task_id}")
    
    async def send_progress_update(self, task_id: str, progress: float, message: str, stage: str = None):
        """Send a progress update for a task"""
        progress_data = ProgressUpdate(
            task_id=task_id,
            progress=progress,
            message=message,
            stage=stage
        )
        
        ws_message = WebSocketMessage(
            type="progress_update",
            data=progress_data.model_dump(),
            task_id=task_id
        )
        
        await self.broadcast_to_task(task_id, ws_message)
    
    async def send_task_completed(self, task_id: str, result: dict, message: str):
        """Notify task completion"""
        ws_message = WebSocketMessage(
            type="task_completed",
            data={"task_id": task_id, "result": result, "message": message},
            task_id=task_id
        )
        
        await self.broadcast_to_task(task_id, ws_message)
    
    async def send_task_failed(self, task_id: str, error: str, message: str):
        """Notify task failure"""
        ws_message = WebSocketMessage(
            type="task_failed",
            data={"task_id": task_id, "error": error, "message": message},
            task_id=task_id
        )
        
        await self.broadcast_to_task(task_id, ws_message)
    
    async def send_task_update(self, user_id: str, task_type: str, data: dict):
        """Send a custom task update message to a specific user"""
        ws_message = WebSocketMessage(
            type=task_type,
            data=data,
            timestamp=datetime.utcnow().isoformat()
        )
        
        await self.send_personal_message(user_id, ws_message)
    
    async def handle_message(self, websocket: WebSocket, user_id: str, message_data: dict):
        """Handle incoming WebSocket messages from client"""
        message_type = message_data.get("type")
        data = message_data.get("data", {})
        
        if message_type == "ping":
            # Respond with pong
            await websocket.send_json({
                "type": "pong",
                "data": None,
                "timestamp": datetime.utcnow().isoformat()
            })
        
        elif message_type == "subscribe_task":
            # Subscribe to task updates
            task_id = data.get("task_id")
            if task_id:
                self.subscribe_to_task(user_id, task_id)
        
        elif message_type == "unsubscribe_task":
            # Unsubscribe from task updates
            task_id = data.get("task_id")
            if task_id:
                self.unsubscribe_from_task(user_id, task_id)
        
        else:
            logger.warning(f"Unknown message type: {message_type}")


# Global connection manager instance
manager = ConnectionManager()
