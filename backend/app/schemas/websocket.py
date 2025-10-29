from pydantic import BaseModel, Field
from typing import Any, Optional, Literal
from datetime import datetime


# WebSocket message types
WebSocketMessageType = Literal[
    "connection",
    "progress_update",
    "task_completed",
    "task_failed",
    "task_update",
    "data_preview",
    "error",
    "ping",
    "pong"
]


class WebSocketMessage(BaseModel):
    """Base WebSocket message schema"""
    type: WebSocketMessageType
    data: Any
    timestamp: str = Field(default_factory=lambda: datetime.utcnow().isoformat())
    task_id: Optional[str] = None


class ProgressUpdate(BaseModel):
    """Progress update message data"""
    task_id: str
    progress: float = Field(ge=0.0, le=1.0)
    message: str
    stage: Optional[str] = None


class TaskCompletedMessage(BaseModel):
    """Task completion message data"""
    task_id: str
    result: Any
    message: str


class TaskFailedMessage(BaseModel):
    """Task failure message data"""
    task_id: str
    error: str
    message: str


class TaskUpdateMessage(BaseModel):
    """Task update message data"""
    task_id: str
    status: str
    progress: Optional[float] = Field(ge=0.0, le=1.0, default=None)
    message: Optional[str] = None
    stage: Optional[str] = None
    eta: Optional[str] = None
    quality_metrics: Optional[dict] = None


class DataPreviewMessage(BaseModel):
    """Data preview message for real-time file analysis"""
    task_id: str
    preview_data: dict
    row_count: int
    column_count: int
