from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime

from ..models.project import ProjectStatus


class ProjectBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    description: Optional[str] = None
    status: Optional[ProjectStatus] = None
    settings: Optional[Dict[str, Any]] = None
    tags: Optional[List[str]] = None


class ProjectCreate(ProjectBase):
    pass


class ProjectUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=200)
    description: Optional[str] = None
    status: Optional[ProjectStatus] = None
    settings: Optional[Dict[str, Any]] = None
    tags: Optional[List[str]] = None


class ProjectResponse(ProjectBase):
    id: str
    owner_id: str
    collaborators: List[str] = []
    datasets_count: int = 0
    analyses_count: int = 0
    exports_count: int = 0
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True
