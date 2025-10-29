from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks, status
from typing import Dict, Any, List, Optional
from pydantic import BaseModel
from beanie import PydanticObjectId
import logging


from ...models.user import User
from ...models.dataset import Dataset, DatasetStatus
from ...services.data_cleaning import DataCleaningService, CleaningMethod, OutlierMethod, ScalingMethod
from ...core.auth import get_current_user
from ...core.config import settings
from ...core.celery_app import celery_app as celery
from celery.result import AsyncResult
from ...utils.permissions import check_dataset_access

logger = logging.getLogger(__name__)

router = APIRouter()


# Request/Response Models
class DataCleaningConfigRequest(BaseModel):
    """Configuration for comprehensive data cleaning"""
    handle_missing_values: bool = True
    missing_value_method: str = "fill_mean"
    missing_value_columns: Optional[List[str]] = None
    custom_fill_value: Optional[Any] = None
    
    handle_duplicates: bool = True
    duplicate_columns: Optional[List[str]] = None
    duplicate_keep: str = "first"
    similarity_threshold: float = 0.8
    
    correct_data_types: bool = True
    type_corrections: Optional[Dict[str, str]] = None
    auto_convert_types: bool = True
    
    standardize_text: bool = True
    text_columns: Optional[List[str]] = None
    text_operations: List[str] = ["normalize_case", "trim_whitespace"]
    
    handle_outliers: bool = True
    outlier_method: str = "iqr"
    outlier_columns: Optional[List[str]] = None
    outlier_action: str = "flag"
    
    normalize_data: bool = False
    scaling_method: str = "standard"
    scaling_columns: Optional[List[str]] = None
    
    engineer_features: bool = False
    feature_operations: List[str] = ["create_bins"]


class SingleOperationRequest(BaseModel):
    """Configuration for single cleaning operation"""
    operation: str
    columns: Optional[List[str]] = None
    method: Optional[str] = None
    action: Optional[str] = None
    custom_value: Optional[Any] = None
    corrections: Optional[Dict[str, str]] = None
    operations: Optional[List[str]] = None
    auto_convert: bool = True
    keep: str = "first"
    similarity_threshold: float = 0.8


class DataCleaningResponse(BaseModel):
    """Response for data cleaning operations"""
    task_id: str
    status: str
    message: str


class DataProfilingResponse(BaseModel):
    """Response for data profiling"""
    profile: Dict[str, Any]
    recommendations: List[Dict[str, Any]]
    status: str



# Test endpoint to verify router is working
@router.get("/test")
async def test_data_cleaning_router():
    """Test endpoint to verify data cleaning router is accessible"""
    return {"message": "Data cleaning router is working", "status": "ok"}

# Debug endpoint to check dataset details
@router.get("/debug/datasets/{dataset_id}")
async def debug_dataset(
    dataset_id: str,
    current_user: User = Depends(get_current_user)
):
    """Debug endpoint to check dataset details"""
    try:
        dataset_obj_id = PydanticObjectId(dataset_id)
        dataset = await Dataset.get(dataset_obj_id)
        
        if not dataset:
            return {"error": "Dataset not found", "dataset_id": dataset_id}
        
        return {
            "dataset_id": str(dataset.id),
            "status": dataset.status,
            "name": dataset.name,
            "uploaded_by": str(dataset.uploaded_by.ref.id) if hasattr(dataset.uploaded_by, 'ref') else str(dataset.uploaded_by.id),
            "current_user": str(current_user.id),
            "access_check": await check_dataset_access(dataset, current_user),
            "status_ready": dataset.status == DatasetStatus.READY,
            "status_comparison": f"'{dataset.status}' == '{DatasetStatus.READY}'"
        }
    except Exception as e:
        return {"error": str(e), "dataset_id": dataset_id}

# Endpoints
@router.post("/datasets/{dataset_id}/clean/comprehensive", response_model=DataCleaningResponse)
async def start_comprehensive_cleaning(
    dataset_id: str,
    config: DataCleaningConfigRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user)
):
    """
    Start comprehensive data cleaning process with all modules.
    
    Args:
        dataset_id: ID of the dataset to clean
        config: Cleaning configuration
        background_tasks: FastAPI background tasks
        current_user: Authenticated user
        
    Returns:
        DataCleaningResponse with task information
        
    Raises:
        HTTPException: 400 for invalid ID, 404 if not found, 403 if access denied
    """
    # Validate and convert dataset_id
    try:
        dataset_obj_id = PydanticObjectId(dataset_id)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid dataset ID format"
        )
    
    # Verify dataset exists
    dataset = await Dataset.get(dataset_obj_id)
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found"
        )
    
    # Check user access
    if not await check_dataset_access(dataset, current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions to clean this dataset"
        )
    
    # Check dataset status
    if dataset.status != DatasetStatus.READY:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Dataset is not ready for cleaning"
        )
    
    try:
        # Start background task using Celery
        task = celery.send_task(
            "app.tasks.data_cleaning.comprehensive_data_cleaning_task",
            kwargs={
                "dataset_id": str(dataset.id),
                "cleaning_config": config.model_dump(),
                "user_id": str(current_user.id)
            }
        )
        
        return DataCleaningResponse(
            task_id=task.id,
            status="queued",
            message="Comprehensive data cleaning started"
        )
        
    except Exception as e:
        logger.error(f"Error starting comprehensive cleaning: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to start cleaning: {str(e)}"
        )


@router.post("/datasets/{dataset_id}/clean/operation", response_model=DataCleaningResponse)
async def start_single_operation(
    dataset_id: str,
    operation_config: SingleOperationRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user)
):
    """
    Start a single data cleaning operation.
    
    Args:
        dataset_id: ID of the dataset to clean
        operation_config: Operation configuration
        background_tasks: FastAPI background tasks
        current_user: Authenticated user
        
    Returns:
        DataCleaningResponse with task information
        
    Raises:
        HTTPException: 400 for invalid ID/operation, 404 if not found, 403 if access denied
    """
    # Validate and convert dataset_id
    try:
        dataset_obj_id = PydanticObjectId(dataset_id)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid dataset ID format"
        )
    
    # Verify dataset exists
    dataset = await Dataset.get(dataset_obj_id)
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found"
        )
    
    # Check user access
    if not await check_dataset_access(dataset, current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions to clean this dataset"
        )
    
    # Check dataset status
    if dataset.status != DatasetStatus.READY:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Dataset is not ready for cleaning"
        )
    
    # Validate operation
    valid_operations = [
        "missing_values", "duplicates", "data_types", "text_standardization",
        "outliers", "normalization", "feature_engineering", "validation"
    ]
    
    if operation_config.operation not in valid_operations:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid operation. Must be one of: {', '.join(valid_operations)}"
        )
    
    try:
        # Start background task using Celery
        task = celery.send_task(
            "app.tasks.data_cleaning.single_cleaning_operation_task",
            kwargs={
                "dataset_id": str(dataset.id),
                "operation": operation_config.operation,
                "config": operation_config.model_dump(),
                "user_id": str(current_user.id)
            }
        )
        
        return DataCleaningResponse(
            task_id=task.id,
            status="queued",
            message=f"{operation_config.operation} operation started"
        )
        
    except Exception as e:
        logger.error(f"Error starting single operation: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to start operation: {str(e)}"
        )


@router.post("/datasets/{dataset_id}/profile", response_model=DataCleaningResponse)
async def start_data_profiling(
    dataset_id: str,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user)
):
    """
    Start comprehensive data profiling.
    
    Args:
        dataset_id: ID of the dataset to profile
        background_tasks: FastAPI background tasks
        current_user: Authenticated user
        
    Returns:
        DataCleaningResponse with task information
        
    Raises:
        HTTPException: 400 for invalid ID, 404 if not found, 403 if access denied
    """
    # Validate and convert dataset_id
    try:
        dataset_obj_id = PydanticObjectId(dataset_id)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid dataset ID format"
        )
    
    # Verify dataset exists
    dataset = await Dataset.get(dataset_obj_id)
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found"
        )
    
    # Check user access
    if not await check_dataset_access(dataset, current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions to profile this dataset"
        )
    
    # Check dataset status
    if dataset.status != DatasetStatus.READY:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Dataset is not ready for profiling"
        )
    print("Starting profiling for dataset(endpoints/data_cleaning.py)", dataset.id)
    try:
        # Start background task using Celery
        task = celery.send_task(
            "app.tasks.data_cleaning.data_profiling_task",
            kwargs={
                "dataset_id": str(dataset.id),
                "user_id": str(current_user.id)
            }
        )
        
        return DataCleaningResponse(
            task_id=task.id,
            status="queued",
            message="Data profiling started"
        )
        
    except Exception as e:
        logger.error(f"Error starting data profiling: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to start profiling: {str(e)}"
        )

@router.get("/datasets/{dataset_id}/profile/cached")
async def get_cached_profile(
    dataset_id: str,
    current_user: User = Depends(get_current_user)
) -> Dict[str, Any]:
    """
    Get cached data profile if available.
    Returns immediately with cached data or indicates profiling is needed.
    
    Args:
        dataset_id: ID of the dataset
        current_user: Authenticated user
        
    Returns:
        Dictionary with profile status and data (if available)
        
    Raises:
        HTTPException: 400 for invalid ID, 404 if not found, 403 if access denied
    """
    # Validate and convert dataset_id
    try:
        dataset_obj_id = PydanticObjectId(dataset_id)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid dataset ID format"
        )
    
    # Verify dataset exists
    dataset = await Dataset.get(dataset_obj_id)
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found"
        )
    
    # Check user access
    if not await check_dataset_access(dataset, current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions to view this dataset"
        )
    
    # Return cached profile if available
    if dataset.profile_status == "completed" and dataset.profile_data:
        return {
            "status": "completed",
            "profile": dataset.profile_data,
            "recommendations": dataset.profile_recommendations or [],
            "generated_at": dataset.profile_generated_at.isoformat() if dataset.profile_generated_at else None,
            "needs_refresh": False
        }
    elif dataset.profile_status == "processing":
        return {
            "status": "processing",
            "profile": None,
            "recommendations": [],
            "generated_at": None,
            "needs_refresh": False,
            "message": "Profiling is currently in progress"
        }
    elif dataset.profile_status == "failed":
        return {
            "status": "failed",
            "profile": None,
            "recommendations": [],
            "generated_at": None,
            "needs_refresh": True,
            "error": dataset.error_message or "Profiling failed"
        }
    else:
        # No profile generated yet
        return {
            "status": "not_started",
            "profile": None,
            "recommendations": [],
            "generated_at": None,
            "needs_refresh": True,
            "message": "Profile has not been generated yet"
        }

        
@router.get("/datasets/{dataset_id}/profile/sync")
async def get_data_profile_sync(
    dataset_id: str,
    current_user: User = Depends(get_current_user)
) -> Dict[str, Any]:
    """
    Get data profile synchronously (for smaller datasets).
    
    Args:
        dataset_id: ID of the dataset to profile
        current_user: Authenticated user
        
    Returns:
        Dictionary with profile, recommendations, and status
        
    Raises:
        HTTPException: 400 for invalid ID, 404 if not found, 403 if access denied, 500 on error
    """
    # Validate and convert dataset_id
    try:
        dataset_obj_id = PydanticObjectId(dataset_id)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid dataset ID format"
        )
    
    # Verify dataset exists
    dataset = await Dataset.get(dataset_obj_id)
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found"
        )
    
    # Check user access
    if not await check_dataset_access(dataset, current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions to profile this dataset"
        )
    
    # Check dataset status
    if dataset.status != DatasetStatus.READY:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Dataset is not ready for profiling"
        )
    
    try:
        # Create cleaning service and get profile
        cleaning_service = DataCleaningService()
        result = await cleaning_service.load_and_inspect_data(dataset)
        
        if result["status"] != "success":
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=result.get("error", "Profiling failed")
            )
        
        return {
            "profile": result["profile"],
            "recommendations": result["recommendations"],
            "status": "success"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting data profile: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get profile: {str(e)}"
        )


@router.get("/datasets/{dataset_id}/cleaning/methods")
async def get_cleaning_methods(
    dataset_id: str,
    current_user: User = Depends(get_current_user)
) -> Dict[str, Dict[str, str]]:
    """
    Get available cleaning methods and their descriptions.
    
    Args:
        dataset_id: ID of the dataset
        current_user: Authenticated user
        
    Returns:
        Dictionary of available cleaning methods
        
    Raises:
        HTTPException: 400 for invalid ID, 404 if not found, 403 if access denied
    """
    # Validate and convert dataset_id
    try:
        dataset_obj_id = PydanticObjectId(dataset_id)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid dataset ID format"
        )
    
    # Verify dataset exists
    dataset = await Dataset.get(dataset_obj_id)
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found"
        )
    
    # Check user access
    if not await check_dataset_access(dataset, current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions to view this dataset"
        )
    
    methods = {
        "missing_value_methods": {
            "drop": "Remove rows with missing values",
            "fill_mean": "Fill with column mean (numeric only)",
            "fill_median": "Fill with column median (numeric only)",
            "fill_mode": "Fill with most frequent value",
            "fill_forward": "Forward fill (use previous value)",
            "fill_backward": "Backward fill (use next value)",
            "fill_interpolate": "Interpolate values (numeric only)",
            "fill_knn": "KNN imputation (numeric only)",
            "fill_mice": "MICE imputation (multiple imputation)",
            "fill_custom": "Fill with custom value"
        },
        "duplicate_methods": {
            "first": "Keep first occurrence",
            "last": "Keep last occurrence",
            "none": "Remove all duplicates"
        },
        "outlier_methods": {
            "iqr": "Interquartile Range method",
            "z_score": "Z-score method (3 standard deviations)",
            "modified_z_score": "Modified Z-score (robust, uses median)",
            "isolation_forest": "Isolation Forest algorithm",
            "dbscan": "DBSCAN clustering-based method",
            "local_outlier_factor": "Local Outlier Factor algorithm"
        },
        "outlier_actions": {
            "flag": "Flag outliers without removing",
            "remove": "Remove outlier rows",
            "cap": "Cap outliers to percentile bounds",
            "transform": "Log transform (positive values only)"
        },
        "scaling_methods": {
            "standard": "Standard scaling (mean=0, std=1)",
            "minmax": "Min-Max scaling (0-1 range)",
            "robust": "Robust scaling (median and IQR)"
        },
        "text_operations": {
            "normalize_case": "Convert to lowercase",
            "trim_whitespace": "Remove leading/trailing spaces",
            "remove_extra_spaces": "Remove multiple consecutive spaces",
            "consolidate_categories": "Merge similar categories",
            "standardize_encoding": "Fix encoding issues"
        },
        "feature_operations": {
            "create_bins": "Create binned categorical features",
            "polynomial_features": "Create polynomial features (e.g., squared, sqrt)",
            "interaction_features": "Create interaction features (e.g., multiply, divide)",
            "date_features": "Extract date components (year, month, day)",
            "text_features": "Extract text features (e.g., length, word count)"
        }
    }

    
    return methods


@router.get("/datasets/{dataset_id}/cleaning/recommendations")
async def get_cleaning_recommendations(
    dataset_id: str,
    current_user: User = Depends(get_current_user)
) -> Dict[str, Any]:
    """
    Get AI-powered cleaning recommendations for the dataset.
    
    Args:
        dataset_id: ID of the dataset
        current_user: Authenticated user
        
    Returns:
        Dictionary with recommendations, suggested config, and analysis summary
        
    Raises:
        HTTPException: 400 for invalid ID, 404 if not found, 403 if access denied, 500 on error
    """
    # Validate and convert dataset_id
    try:
        dataset_obj_id = PydanticObjectId(dataset_id)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid dataset ID format"
        )
    
    # Verify dataset exists
    dataset = await Dataset.get(dataset_obj_id)
    print("DataCleaning dataset",dataset)
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found"
        )
    
    # Check user access
    if not await check_dataset_access(dataset, current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions to view this dataset"
        )
    
    # Check dataset status
    if dataset.status != DatasetStatus.READY:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Dataset is not ready for analysis"
        )
    
    try:
        # Create cleaning service and get recommendations
        cleaning_service = DataCleaningService()
        result = await cleaning_service.load_and_inspect_data(dataset)
        
        if result["status"] != "success":
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=result.get("error", "Analysis failed")
            )
        
        # Generate recommended cleaning configuration
        recommendations = result["recommendations"]
        profile = result["profile"]
        
        # Create suggested configuration based on analysis
        suggested_config = {
            "handle_missing_values": len(profile.get("missing_patterns", {}).get("column_missing", {})) > 0,
            "missing_value_method": "fill_mean",  # Default, can be improved with AI
            "handle_duplicates": profile.get("duplicate_analysis", {}).get("duplicate_percentage", 0) > 1,
            "correct_data_types": any(
                info.get("needs_conversion", False) 
                for info in profile.get("data_types", {}).values()
            ),
            "standardize_text": len([
                col for col, info in profile.get("schema_info", {}).items() 
                if info.get("inferred_type") in ["text", "categorical"]
            ]) > 0,
            "handle_outliers": True,  # Always recommend outlier detection
            "outlier_action": "flag"  # Conservative default
        }
        
        return {
            "recommendations": recommendations,
            "suggested_config": suggested_config,
            "analysis_summary": {
                "total_columns": profile.get("basic_info", {}).get("columns", 0),
                "missing_columns": len(profile.get("missing_patterns", {}).get("column_missing", {})),
                "duplicate_percentage": profile.get("duplicate_analysis", {}).get("duplicate_percentage", 0),
                "text_columns": len([
                    col for col, info in profile.get("schema_info", {}).items() 
                    if info.get("inferred_type") in ["text", "categorical"]
                ]),
                "numeric_columns": len([
                    col for col, info in profile.get("schema_info", {}).items() 
                    if info.get("inferred_type") in ["integer", "float"]
                ])
            }
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting cleaning recommendations: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get recommendations: {str(e)}"
        )


@router.get("/tasks/{task_id}/status")
async def get_task_status(
    task_id: str,
    current_user: User = Depends(get_current_user)
) -> Dict[str, Any]:
    """
    Get status of a data cleaning task.
    
    Args:
        task_id: Celery task ID
        current_user: Authenticated user
        
    Returns:
        Dictionary with task status information
        
    Raises:
        HTTPException: 500 on error
    """
    try:
        # Get task result using AsyncResult
        result = AsyncResult(task_id, app=celery)
        
        if result.state == 'PENDING':
            response = {
                'task_id': task_id,
                'state': result.state,
                'current': 0,
                'total': 100,
                'status': 'Task is waiting to be processed...'
            }
        elif result.state == 'PROGRESS':
            response = {
                'task_id': task_id,
                'state': result.state,
                'current': result.info.get('current', 0),
                'total': result.info.get('total', 100),
                'status': result.info.get('status', '')
            }
        elif result.state == 'SUCCESS':
            response = {
                'task_id': task_id,
                'state': result.state,
                'current': 100,
                'total': 100,
                'status': 'Task completed successfully',
                'result': result.result
            }
        else:  # FAILURE or other error states
            response = {
                'task_id': task_id,
                'state': result.state,
                'current': 0,
                'total': 100,
                'status': str(result.info),
                'error': str(result.info)
            }
        
        return response
        
    except Exception as e:
        logger.error(f"Error getting task status: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get task status: {str(e)}"
        )
    

