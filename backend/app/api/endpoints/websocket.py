from fastapi import APIRouter
import socketio
from typing import Optional
from bson import ObjectId

from ...core.security import decode_token
from ...core.logging import logger
from ...core.monitoring import performance_monitor, error_tracker
from ...models.user import User
from ...services.socketio_manager import sio_manager
from ...utils.session import is_blacklisted

router = APIRouter()

# Create Socket.IO server with proper configuration
sio = socketio.AsyncServer(
    cors_allowed_origins="*",  # In production, specify actual origins
    async_mode="asgi",
    logger=True,
    engineio_logger=True,
    ping_timeout=60,
    ping_interval=25,
    max_http_buffer_size=1000000
)


async def get_user_from_token(token: str) -> Optional[User]:
    """Authenticate user from Socket.IO token"""
    try:
        payload = decode_token(token)
        if not payload:
            logger.warning("Failed to decode token")
            return None
        
        # Check if token is blacklisted
        jti = payload.get("jti")
        if jti and await is_blacklisted(jti):
            logger.warning(f"Token is blacklisted: {jti}")
            return None
        
        user_id = payload.get("sub")
        if not user_id:
            logger.warning("No user_id in token payload")
            return None
        
        # Convert string ID to ObjectId
        if isinstance(user_id, str):
            user_id = ObjectId(user_id)
        
        user = await User.get(user_id)
        if not user:
            logger.warning(f"User not found: {user_id}")
            return None
            
        if not user.is_active:
            logger.warning(f"User is not active: {user_id}")
            return None
            
        return user
        
    except Exception as e:
        logger.error(
            "Socket.IO authentication error",
            extra={"error": str(e)},
            exc_info=True
        )
        error_tracker.record_error(e, {"context": "socketio_auth"})
        return None


@sio.event
async def connect(sid, environ, auth):
    """Handle Socket.IO connection"""
    try:
        logger.info(f"Socket.IO connection attempt from {sid}")
        
        # Get token from auth data
        if not auth:
            logger.warning(f"Socket.IO connection rejected: No auth data provided for {sid}")
            return False
            
        token = auth.get('token')
        if not token:
            logger.warning(f"Socket.IO connection rejected: No token in auth data for {sid}")
            return False
        
        logger.info(f"Authenticating token for {sid}")
        
        # Authenticate user
        user = await get_user_from_token(token)
        if not user:
            logger.warning(f"Socket.IO connection rejected: Invalid token for {sid}")
            return False
        
        user_id = str(user.id)
        
        # Store user info in session
        await sio.save_session(sid, {
            'user_id': user_id,
            'user_email': user.email
        })
        
        # Register connection with manager
        await sio_manager.connect(sid, user_id)
        
        logger.info(
            "Socket.IO connection established",
            extra={
                "sid": sid,
                "user_id": user_id,
                "user_email": user.email
            }
        )
        
        # Send connection confirmation
        await sio.emit('connection', {
            'status': 'connected',
            'user_id': user_id,
            'timestamp': performance_monitor.get_current_timestamp()
        }, room=sid)
        
        return True
        
    except Exception as e:
        logger.error(
            "Socket.IO connection error",
            extra={"sid": sid, "error": str(e)},
            exc_info=True
        )
        error_tracker.record_error(e, {"context": "socketio_connect"})
        return False


@sio.event
async def disconnect(sid):
    """Handle Socket.IO disconnection"""
    try:
        session = await sio.get_session(sid)
        user_id = session.get('user_id') if session else None
        
        if user_id:
            await sio_manager.disconnect(sid, user_id)
            
            logger.info(
                "Socket.IO disconnection",
                extra={
                    "sid": sid,
                    "user_id": user_id
                }
            )
        else:
            logger.info(f"Socket.IO disconnection for {sid} (no session found)")
        
    except Exception as e:
        logger.error(
            "Socket.IO disconnection error",
            extra={"sid": sid, "error": str(e)},
            exc_info=True
        )


@sio.event
async def subscribe_task(sid, data):
    """Subscribe to task updates"""
    try:
        session = await sio.get_session(sid)
        user_id = session.get('user_id')
        task_id = data.get('task_id')
        
        if user_id and task_id:
            await sio_manager.subscribe_to_task(user_id, task_id)
            await sio.emit('task_subscribed', {'task_id': task_id}, room=sid)
            
            logger.debug(
                "Task subscription",
                extra={"user_id": user_id, "task_id": task_id}
            )
        else:
            logger.warning(f"Invalid task subscription request: user_id={user_id}, task_id={task_id}")
        
    except Exception as e:
        logger.error(
            "Task subscription error",
            extra={"sid": sid, "data": data, "error": str(e)},
            exc_info=True
        )


@sio.event
async def unsubscribe_task(sid, data):
    """Unsubscribe from task updates"""
    try:
        session = await sio.get_session(sid)
        user_id = session.get('user_id')
        task_id = data.get('task_id')
        
        if user_id and task_id:
            await sio_manager.unsubscribe_from_task(user_id, task_id)
            await sio.emit('task_unsubscribed', {'task_id': task_id}, room=sid)
            
            logger.debug(
                "Task unsubscription",
                extra={"user_id": user_id, "task_id": task_id}
            )
        
    except Exception as e:
        logger.error(
            "Task unsubscription error",
            extra={"sid": sid, "data": data, "error": str(e)},
            exc_info=True
        )


# @sio.event
# async def ping(sid, data):
#     """Handle ping from client"""
#     try:
#         await sio.emit('pong', {
#             'timestamp': performance_monitor.get_current_timestamp()
#         }, room=sid)
#     except Exception as e:
#         logger.error(f"Ping error for {sid}: {e}")