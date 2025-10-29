from __future__ import annotations

from beanie import Link
from pydantic import Field
from typing import Optional, List, Dict, Any
from datetime import datetime
from enum import Enum

from .base import BaseDocument
from .user import User


class ProjectStatus(str, Enum):
    DRAFT = "draft"
    ACTIVE = "active"
    COMPLETED = "completed"
    ARCHIVED = "archived"


class Project(BaseDocument):
    """Project document model"""
    
    name: str = Field(..., min_length=1, max_length=200)
    description: Optional[str] = None
    status: ProjectStatus = ProjectStatus.DRAFT
    
    # Owner and collaborators
    owner: Link[User]
    collaborators: List[Link[User]] = Field(default_factory=list)
    
    # Project settings
    settings: Dict[str, Any] = Field(default_factory=dict)
    
    # Metadata
    tags: List[str] = Field(default_factory=list)
    
    # Statistics
    datasets_count: int = 0
    analyses_count: int = 0
    exports_count: int = 0
    
    class Settings:
        name = "projects"
        
    def __repr__(self) -> str:
        return f"<Project(name={self.name}, status={self.status})>"