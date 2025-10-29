"""
Pydantic schemas for data cleaning service input validation
"""
from pydantic import BaseModel, Field, field_validator, model_validator
from typing import List, Optional, Dict, Any, Union
from enum import Enum


class CleaningMethodEnum(str, Enum):
    """Cleaning methods for missing values"""
    DROP = "drop"
    FILL_MEAN = "fill_mean"
    FILL_MEDIAN = "fill_median"
    FILL_MODE = "fill_mode"
    FILL_FORWARD = "fill_forward"
    FILL_BACKWARD = "fill_backward"
    FILL_INTERPOLATE = "fill_interpolate"
    FILL_KNN = "fill_knn"
    FILL_MICE = "fill_mice"
    FILL_CUSTOM = "fill_custom"


class OutlierMethodEnum(str, Enum):
    """Outlier detection methods"""
    IQR = "iqr"
    Z_SCORE = "z_score"
    MODIFIED_Z_SCORE = "modified_z_score"
    ISOLATION_FOREST = "isolation_forest"
    LOCAL_OUTLIER_FACTOR = "lof"
    DBSCAN = "dbscan"
    ENSEMBLE = "ensemble"


class ScalingMethodEnum(str, Enum):
    """Scaling methods"""
    STANDARD = "standard"
    MINMAX = "minmax"
    ROBUST = "robust"


class OutlierActionEnum(str, Enum):
    """Actions for outlier treatment"""
    FLAG = "flag"
    REMOVE = "remove"
    CAP = "cap"
    TRANSFORM = "transform"


class LoadDataRequest(BaseModel):
    """Request schema for loading data"""
    dataset_id: str = Field(..., description="Dataset ID or path")
    use_chunks: Optional[bool] = Field(None, description="Force chunking (None=auto)")
    chunk_size: Optional[int] = Field(None, gt=0, description="Custom chunk size")

    # ✅ UPDATED: from @validator to @field_validator
    @field_validator('chunk_size')
    @classmethod
    def validate_chunk_size(cls, v: Optional[int]) -> Optional[int]:
        if v is not None and v < 100:
            raise ValueError("Chunk size must be at least 100 rows")
        return v


class MissingValueRequest(BaseModel):
    """Request schema for handling missing values"""
    columns: Optional[List[str]] = Field(None, description="Columns to process (None=all)")
    method: CleaningMethodEnum = Field(CleaningMethodEnum.FILL_MEAN, description="Cleaning method")
    custom_value: Optional[Any] = Field(None, description="Custom fill value")
    create_backup: bool = Field(True, description="Create backup before operation")

    # ✅ UPDATED: Correct Pydantic V2 signature for model validator
    @model_validator(mode='after')
    def validate_custom_value(self):
        if self.method == CleaningMethodEnum.FILL_CUSTOM and self.custom_value is None:
            raise ValueError("custom_value is required when method is FILL_CUSTOM")
        return self


class DuplicateRequest(BaseModel):
    """Request schema for handling duplicates"""
    subset_columns: Optional[List[str]] = Field(None, description="Columns to check")
    # ✅ UPDATED: More precise type hint
    keep: Union[str, bool] = Field("first", description="Which duplicate to keep: 'first', 'last', or False to drop all")
    use_fuzzy: bool = Field(True, description="Use fuzzy matching")
    similarity_threshold: Optional[float] = Field(None, ge=0.0, le=1.0, description="Similarity threshold")

    # ✅ UPDATED: from @validator to @field_validator
    @field_validator('keep')
    @classmethod
    def validate_keep(cls, v: Union[str, bool]) -> Union[str, bool]:
        # ✅ Accept 'none' and convert to False
        if v == 'none':
            return False
        if v not in ['first', 'last', False]:
            raise ValueError("keep must be 'first', 'last', 'none', or False")
        return v


class TypeCorrectionRequest(BaseModel):
    """Request schema for type correction"""
    type_corrections: Optional[Dict[str, str]] = Field(None, description="Manual type corrections")
    auto_convert: bool = Field(True, description="Auto-detect optimal types")
    test_conversion: bool = Field(True, description="Test on sample first")
    create_backup: bool = Field(True, description="Create backup columns")

    # ✅ UPDATED: from @validator to @field_validator
    @field_validator('type_corrections')
    @classmethod
    def validate_type_corrections(cls, v: Optional[Dict[str, str]]) -> Optional[Dict[str, str]]:
        if v is not None:
            valid_types = [
                'integer', 'float', 'datetime', 'boolean', 'categorical', 'text',
                'text_mixed', 'text_id', 'email', 'phone', 'url'
            ]
            for col, target_type in v.items():
                if target_type not in valid_types:
                    raise ValueError(f"Invalid target type '{target_type}' for column '{col}'")
        return v


class TextStandardizationRequest(BaseModel):
    """Request schema for text standardization"""
    columns: Optional[List[str]] = Field(None, description="Columns to process")
    operations: Optional[List[str]] = Field(None, description="Operations to perform")
    preserve_original: bool = Field(True, description="Keep original column")

    # ✅ UPDATED: from @validator to @field_validator
    @field_validator('operations')
    @classmethod
    def validate_operations(cls, v: Optional[List[str]]) -> Optional[List[str]]:
        if v is not None:
            valid_ops = [
                'normalize_case', 'trim_whitespace', 'remove_extra_spaces',
                'consolidate_categories', 'standardize_encoding'
            ]
            for op in v:
                if op not in valid_ops:
                    raise ValueError(f"Invalid operation '{op}'")
        return v


class OutlierRequest(BaseModel):
    """Request schema for outlier detection"""
    columns: Optional[List[str]] = Field(None, description="Columns to check")
    method: OutlierMethodEnum = Field(OutlierMethodEnum.IQR, description="Detection method")
    action: OutlierActionEnum = Field(OutlierActionEnum.FLAG, description="Treatment action")
    create_backup: bool = Field(True, description="Create backup before treatment")


class ScalingRequest(BaseModel):
    """Request schema for scaling"""
    columns: Optional[List[str]] = Field(None, description="Columns to scale")
    method: ScalingMethodEnum = Field(ScalingMethodEnum.STANDARD, description="Scaling method")
    create_backup: bool = Field(True, description="Create backup")


class FeatureEngineeringRequest(BaseModel):
    """Request schema for feature engineering"""
    operations: Optional[List[str]] = Field(None, description="Operations to perform")
    preserve_originals: bool = Field(True, description="Keep original columns")

    # ✅ UPDATED: from @validator to @field_validator
    @field_validator('operations')
    @classmethod
    def validate_operations(cls, v: Optional[List[str]]) -> Optional[List[str]]:
        if v is not None:
            valid_ops = [
                'create_bins', 'polynomial_features', 'interaction_features',
                'date_features', 'text_features'
            ]
            for op in v:
                if op not in valid_ops:
                    raise ValueError(f"Invalid operation '{op}'")
        return v


class ExportRequest(BaseModel):
    """Request schema for exporting data"""
    output_path: str = Field(..., description="Path to save cleaned data")
    include_backups: bool = Field(False, description="Include backup columns")
    export_metadata: bool = Field(True, description="Export metadata JSON")

    # ✅ UPDATED: from @validator to @field_validator
    @field_validator('output_path')
    @classmethod
    def validate_output_path(cls, v: str) -> str:
        if not (v.endswith('.csv') or v.endswith('.xlsx') or v.endswith('.xls')):
            raise ValueError("output_path must end with .csv, .xlsx, or .xls")
        return v


class RollbackRequest(BaseModel):
    """Request schema for rollback"""
    step_number: int = Field(..., ge=0, description="Step number to rollback to")


class RestoreColumnRequest(BaseModel):
    """Request schema for restoring column"""
    column: str = Field(..., description="Column name to restore")


class CleaningPipeline(BaseModel):
    """Complete cleaning pipeline configuration"""
    dataset_id: str = Field(..., description="Dataset ID")
    handle_missing: Optional[MissingValueRequest] = None
    handle_duplicates: Optional[DuplicateRequest] = None
    correct_types: Optional[TypeCorrectionRequest] = None
    standardize_text: Optional[TextStandardizationRequest] = None
    detect_outliers: Optional[OutlierRequest] = None
    scale_data: Optional[ScalingRequest] = None
    engineer_features: Optional[FeatureEngineeringRequest] = None
    export_settings: Optional[ExportRequest] = None
    skip_on_error: bool = Field(False, description="Skip step on error instead of failing")
    validate_after_each_step: bool = Field(False, description="Run validation after each step")


class CleaningResponse(BaseModel):
    """Standard response schema"""
    status: str = Field(..., description="Status: success, error, warning")
    message: Optional[str] = Field(None, description="Human-readable message")
    data: Optional[Dict[str, Any]] = Field(None, description="Response data")
    errors: Optional[List[str]] = Field(None, description="List of errors if any")
    warnings: Optional[List[str]] = Field(None, description="List of warnings if any")


class ValidationResult(BaseModel):
    """Validation result schema"""
    overall_score: float = Field(..., ge=0.0, le=1.0, description="Overall quality score")
    validation_passed: bool = Field(..., description="Whether validation passed")
    data_shape: tuple = Field(..., description="Final data shape (rows, cols)")
    total_cleaning_steps: int = Field(..., description="Number of cleaning steps performed")
    critical_issues: List[Dict[str, Any]] = Field(default_factory=list)
    warnings: List[Dict[str, Any]] = Field(default_factory=list)
    data_loss_events: int = Field(0, description="Number of data loss events")


class DataProfile(BaseModel):
    """Data profiling result schema"""
    rows: int = Field(..., description="Number of rows")
    columns: int = Field(..., description="Number of columns")
    memory_usage: int = Field(..., description="Memory usage in bytes")
    null_count: int = Field(..., description="Total null values")
    duplicate_count: int = Field(..., description="Total duplicate rows")
    loading_method: str = Field(..., description="Loading method used")
    file_size_mb: float = Field(..., description="File size in MB")


class CleaningConfig(BaseModel):
    """Configuration validation schema"""
    chunk_threshold_mb: int = Field(100, ge=1, le=10000)
    default_chunk_size: int = Field(10000, ge=100, le=1000000)
    conversion_success_threshold: float = Field(0.90, ge=0.5, le=1.0)
    backup_enabled: bool = Field(True)
    max_unique_for_categorical: float = Field(0.10, ge=0.0, le=1.0)
    text_similarity_threshold: float = Field(0.80, ge=0.0, le=1.0)
    fuzzy_match_threshold: float = Field(0.85, ge=0.0, le=1.0)
    knn_neighbors: int = Field(5, ge=1, le=50)
    outlier_contamination: float = Field(0.10, ge=0.0, le=0.5)
    iqr_multiplier: float = Field(1.5, ge=0.5, le=5.0)
    z_score_threshold: float = Field(3.0, ge=1.0, le=10.0)
    modified_z_threshold: float = Field(3.5, ge=1.0, le=10.0)

    # ✅ UPDATED: from class Config to model_config dictionary
    model_config = {
        "extra": "allow"  # Allow additional fields from YAML
    }