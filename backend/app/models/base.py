from __future__ import annotations

from beanie import Document
from pydantic import Field, ConfigDict
from typing import Optional
from datetime import datetime
from bson import ObjectId


class BaseDocument(Document):
    """Base document class with common fields"""
    
    id: Optional[ObjectId] = Field(default=None, alias="_id")
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    
    model_config = ConfigDict(
        arbitrary_types_allowed=True,
        populate_by_name=True,
        json_encoders={ObjectId: str}  # Automatically convert ObjectId to string in JSON
    )
    
    class Settings:
        # This will be overridden in child classes
        name = "base_documents"
        use_state_management = True  # Enable Beanie state management
        
    def __repr__(self) -> str:
        return f"<{self.__class__.__name__}(id={self.id})>"


__all__ = ["BaseDocument"]
