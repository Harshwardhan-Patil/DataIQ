from __future__ import annotations

from beanie import Link
from pydantic import Field
from typing import Optional, List, Dict, Any
from datetime import datetime
from enum import Enum

from .base import BaseDocument
from .user import User
from .project import Project


class DatasetType(str, Enum):
    CSV = "csv"
    EXCEL = "excel"
    JSON = "json"
    PDF = "pdf"
    SCRAPED = "scraped"


class DatasetStatus(str, Enum):
    UPLOADING = "uploading"
    PROCESSING = "processing"
    READY = "ready"
    ERROR = "error"


class Dataset(BaseDocument):
    """Dataset document model"""
    
    name: str = Field(..., min_length=1, max_length=200)
    description: Optional[str] = None
    
    # File information
    file_name: str
    file_path: str
    file_size: int  # in bytes
    file_type: DatasetType
    mime_type: str
    
    # Processing status
    status: DatasetStatus = DatasetStatus.UPLOADING
    processing_progress: float = 0.0  # 0-100
    error_message: Optional[str] = None
    
    # Relationships
    project: Link[Project]
    uploaded_by: Link[User]
    
    # Data profiling results
    row_count: Optional[int] = None
    column_count: Optional[int] = None
    columns: List[Dict[str, Any]] = Field(default_factory=list)  # Column metadata
    data_quality: Dict[str, Any] = Field(default_factory=dict)  # Quality metrics
    profile_data: Optional[Dict[str, Any]] = None
    profile_recommendations: Optional[List[Dict[str, Any]]] = None
    profile_generated_at: Optional[datetime] = None
    profile_status: Optional[str] = None 
    
    # Data cleaning results
    cleaning_results: Optional[Dict[str, Any]] = None  # Summary of cleaning operations
    cleaning_history: List[Dict[str, Any]] = Field(default_factory=list)  # History of all cleaning ops
    cleaned_file_path: Optional[str] = None  # Path to cleaned data file
    cleaning_status: Optional[str] = None  # not_started, processing, completed, failed
    cleaning_generated_at: Optional[datetime] = None
    
    # Data analysis results
    analysis_results: Optional[Dict[str, Any]] = None  # Statistical analysis, correlations, etc.
    analysis_status: Optional[str] = None  # not_started, processing, completed, failed
    analysis_generated_at: Optional[datetime] = None
    
    # Processing metadata
    processing_steps: List[Dict[str, Any]] = Field(default_factory=list)
    active_tasks: Dict[str, str] = Field(default_factory=dict)  # {task_type: task_id}

    
    class Settings:
        name = "datasets"
        
    def __repr__(self) -> str:
        return f"<Dataset(name={self.name}, type={self.file_type}, status={self.status})>"