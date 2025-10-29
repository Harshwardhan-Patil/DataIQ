from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, List, Dict, Any
from datetime import datetime
from bson import ObjectId

from ..models.dataset import DatasetType, DatasetStatus


class FileUploadResponse(BaseModel):
    id: str
    name: str
    file_name: str
    file_size: int
    file_type: DatasetType
    status: DatasetStatus
    processing_progress: float
    project_id: str
    uploaded_at: datetime
    
    model_config = ConfigDict(
        arbitrary_types_allowed=True,
        json_encoders={ObjectId: str}
    )


class DatasetResponse(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    file_name: str
    file_path: str
    file_size: int
    file_type: DatasetType
    mime_type: str
    status: DatasetStatus
    processing_progress: float
    error_message: Optional[str] = None
    project_id: str
    uploaded_by_id: str
    row_count: Optional[int] = None
    column_count: Optional[int] = None
    columns: List[Dict[str, Any]] = Field(default_factory=list)
    data_quality: Dict[str, Any] = Field(default_factory=dict)
    profile_generated_at: Optional[datetime] = None
    has_profile: bool = False
    profile_status: Optional[str] = None
    profile_recommendations: Optional[List[Dict[str, Any]]] = None
    cleaning_status: Optional[str] = None
    cleaning_results: Optional[Dict[str, Any]] = None
    cleaning_history: Optional[List[Dict[str, Any]]] = None
    created_at: datetime
    updated_at: datetime
    
    model_config = ConfigDict(
        arbitrary_types_allowed=True,
        json_encoders={ObjectId: str}
    )


class DatasetUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None


class ColumnInfo(BaseModel):
    name: str
    data_type: str
    null_count: int
    unique_count: int
    sample_values: List[str] = Field(default_factory=list)


class DataQuality(BaseModel):
    total_rows: int
    total_columns: int
    missing_values_count: int
    duplicate_rows_count: int
    columns_with_nulls: List[str] = Field(default_factory=list)
    data_types: Dict[str, str] = Field(default_factory=dict)