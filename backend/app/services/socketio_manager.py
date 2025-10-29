import asyncio
from typing import Dict, Set, Optional
from datetime import datetime

from ..schemas.websocket import WebSocketMessage, ProgressUpdate
from ..core.logging import logger
from ..core.monitoring import performance_monitor


class SocketIOManager:
    """Manages Socket.IO connections and message broadcasting"""
    
    def __init__(self):
        # Store active connections by user_id -> set of session IDs
        self.active_connections: Dict[str, Set[str]] = {}
        # Store task subscriptions (task_id -> set of user_ids)
        self.task_subscriptions: Dict[str, Set[str]] = {}
        # Store session to user mapping
        self.session_users: Dict[str, str] = {}
        # Reference to Socket.IO server (will be set by websocket endpoint)
        self.sio = None
        
    def set_sio_server(self, sio):
        """Set the Socket.IO server instance"""
        self.sio = sio
    
    async def connect(self, sid: str, user_id: str):
        """Register a new Socket.IO connection"""
        if user_id not in self.active_connections:
            self.active_connections[user_id] = set()
        
        self.active_connections[user_id].add(sid)
        self.session_users[sid] = user_id
        
        # Update metrics
        total_connections = sum(len(sessions) for sessions in self.active_connections.values())
        performance_monitor.update_active_connections(total_connections)
        performance_monitor.record_websocket_connection("connect", user_id)
        
        logger.info(
            "Socket.IO connection registered",
            extra={
                "sid": sid,
                "user_id": user_id,
                "user_connections": len(self.active_connections[user_id]),
                "total_connections": total_connections
            }
        )
    
    async def disconnect(self, sid: str, user_id: str):
        """Remove a Socket.IO connection"""
        if user_id in self.active_connections:
            self.active_connections[user_id].discard(sid)
            
            # Clean up if no more connections for this user
            if not self.active_connections[user_id]:
                del self.active_connections[user_id]
                # Remove user from all task subscriptions
                for task_id in list(self.task_subscriptions.keys()):
                    self.task_subscriptions[task_id].discard(user_id)
                    if not self.task_subscriptions[task_id]:
                        del self.task_subscriptions[task_id]
        
        # Remove session mapping
        self.session_users.pop(sid, None)
        
        # Update metrics
        total_connections = sum(len(sessions) for sessions in self.active_connections.values())
        performance_monitor.update_active_connections(total_connections)
        performance_monitor.record_websocket_connection("disconnect", user_id)
        
        logger.info(
            "Socket.IO connection removed",
            extra={
                "sid": sid,
                "user_id": user_id,
                "total_connections": total_connections
            }
        )
    
    async def send_personal_message(self, user_id: str, event: str, data: dict):
        """Send a message to all sessions of a specific user"""
        if user_id not in self.active_connections or not self.sio:
            logger.warning(f"No active connections for user_id={user_id}")
            return
        
        # Send to all sessions for this user
        dead_sessions = set()
        for sid in self.active_connections[user_id]:
            try:
                await self.sio.emit(event, data, room=sid)
            except Exception as e:
                logger.error(f"Error sending message to session {sid}: {e}")
                dead_sessions.add(sid)
        
        # Clean up dead sessions
        for sid in dead_sessions:
            await self.disconnect(sid, user_id)
    
    async def broadcast_to_task(self, task_id: str, event: str, data: dict):
        """Broadcast a message to all users subscribed to a task"""
        if task_id not in self.task_subscriptions:
            logger.debug(f"No subscriptions for task_id={task_id}")
            return
        
        # Send to all subscribed users
        for user_id in list(self.task_subscriptions[task_id]):
            await self.send_personal_message(user_id, event, data)
    
    async def subscribe_to_task(self, user_id: str, task_id: str):
        """Subscribe a user to task updates"""
        if task_id not in self.task_subscriptions:
            self.task_subscriptions[task_id] = set()
        
        self.task_subscriptions[task_id].add(user_id)
        logger.info(f"User {user_id} subscribed to task {task_id}")
    
    async def unsubscribe_from_task(self, user_id: str, task_id: str):
        """Unsubscribe a user from task updates"""
        if task_id in self.task_subscriptions:
            self.task_subscriptions[task_id].discard(user_id)
            
            if not self.task_subscriptions[task_id]:
                del self.task_subscriptions[task_id]
            
            logger.info(f"User {user_id} unsubscribed from task {task_id}")
    
    async def send_progress_update(self, task_id: str, progress: float, message: str, stage: str = None):
        """Send a progress update for a task"""
        progress_data = {
            'task_id': task_id,
            'progress': progress,
            'message': message,
            'stage': stage,
            'timestamp': datetime.utcnow().isoformat()
        }
        
        await self.broadcast_to_task(task_id, 'progress_update', progress_data)
    
    async def send_task_completed(self, task_id: str, result: dict, message: str):
        """Notify task completion"""
        data = {
            'task_id': task_id,
            'result': result,
            'message': message,
            'timestamp': datetime.utcnow().isoformat()
        }
        
        await self.broadcast_to_task(task_id, 'task_completed', data)
    
    async def send_task_failed(self, task_id: str, error: str, message: str):
        """Notify task failure"""
        data = {
            'task_id': task_id,
            'error': error,
            'message': message,
            'timestamp': datetime.utcnow().isoformat()
        }
        
        await self.broadcast_to_task(task_id, 'task_failed', data)
    
    async def send_data_preview(self, task_id: str, preview_data: dict):
        """Send data preview update"""
        data = {
            'task_id': task_id,
            'preview_data': preview_data,
            'timestamp': datetime.utcnow().isoformat()
        }
        
        await self.broadcast_to_task(task_id, 'data_preview', data)
    
    def get_connection_stats(self) -> dict:
        """Get connection statistics"""
        return {
            'total_users': len(self.active_connections),
            'total_sessions': sum(len(sessions) for sessions in self.active_connections.values()),
            'active_subscriptions': len(self.task_subscriptions),
            'subscribed_tasks': list(self.task_subscriptions.keys())
        }


# Global Socket.IO manager instance
sio_manager = SocketIOManager()
