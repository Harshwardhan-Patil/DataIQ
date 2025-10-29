import os
import pandas as pd
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form, Query
from fastapi.responses import FileResponse
from typing import Optional, List, Dict, Any
from beanie import PydanticObjectId
from pathlib import Path

from ...core.auth import get_current_user
from ...core.config import settings
from ...models.user import User
from ...models.project import Project, ProjectStatus
from ...models.dataset import Dataset, DatasetStatus
from ...schemas.upload import FileUploadResponse, DatasetResponse, DatasetUpdate
from ...services.file_processing import FileProcessor
from ...core.celery_app import celery_app as celery
from ...utils.permissions import check_dataset_access
from celery.result import AsyncResult

router = APIRouter()


async def get_or_create_default_project(user: User) -> Project:
    """Get or create a default project for the user"""
    # Try to find existing default project
    project = await Project.find_one(
        Project.owner.id == user.id,
        Project.name == "My First Project"
    )
    
    if not project:
        # Create default project
        project = Project(
            name="My First Project",
            description="Default project for file uploads",
            status=ProjectStatus.ACTIVE,
            owner=user,
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow()
        )
        await project.create()    
    return project


async def check_project_access(project: Project, user: User) -> bool:
    """
    Check if user has access to the project (owner or collaborator).
    
    Note: This function handles both fetched and unfetched Link objects.
    """
    # Get owner ID - handle both fetched and unfetched Link
    if hasattr(project.owner, 'ref'):
        owner_id = project.owner.ref.id  # Unfetched Link
    else:
        owner_id = project.owner.id  # Fetched Link or direct User object
    
    # Check if the current user is the owner
    if str(owner_id) == str(user.id):
        return True
    
    # Check if the current user is a collaborator
    for collab in project.collaborators:
        # Handle both fetched and unfetched Link objects
        if hasattr(collab, 'ref'):
            collab_id = collab.ref.id  # Unfetched Link
        else:
            collab_id = collab.id  # Fetched Link or direct User object
        
        if str(collab_id) == str(user.id):
            return True
    
    return False


@router.post("/file", response_model=FileUploadResponse)
async def upload_file(
    file: UploadFile = File(...),
    project_id: str = Form(None),
    name: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    current_user: User = Depends(get_current_user)
):
    """Upload a file for processing"""
    
    # If no project_id or invalid, use/create default project
    if not project_id or project_id == 'temp-project-id':
        project = await get_or_create_default_project(current_user)
    else:
        # Verify project exists and user has access
        try:
            project_obj_id = PydanticObjectId(project_id)
        except Exception:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid project ID format"
            )
        
        project = await Project.get(project_obj_id)
        if not project:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Project not found"
            )
    
    # Check if user owns the project or is a collaborator
    if not await check_project_access(project, current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions to upload to this project"
        )
    
    # Validate file
    if not file.filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No file provided"
        )
    
    # Read file content
    file_content = await file.read()
    file_size = len(file_content)
    
    # Determine file type
    mime_type = file.content_type or "application/octet-stream"
    file_type = FileProcessor.get_file_type_from_mime(mime_type, file.filename)
    
    # Save file to disk
    upload_dir = os.path.join(settings.UPLOAD_DIR, str(current_user.id))
    file_path = await FileProcessor.save_uploaded_file(file_content, file.filename, upload_dir)
    
    # Create dataset record
    dataset_name = name or file.filename
    dataset = Dataset(
        name=dataset_name,
        description=description,
        file_name=file.filename,
        file_path=file_path,
        file_size=file_size,
        file_type=file_type,
        mime_type=mime_type,
        status=DatasetStatus.PROCESSING,
        project=project,
        uploaded_by=current_user
    )
    
    await dataset.create()
    
    # Process file in background (for now, we'll do it synchronously)
    try:
        processing_result = FileProcessor.process_file(file_path, file_type)
        
        # Update dataset with processing results
        dataset.status = processing_result["status"]
        dataset.row_count = processing_result["row_count"]
        dataset.column_count = processing_result["column_count"]
        dataset.columns = processing_result["columns"]
        dataset.data_quality = processing_result["data_quality"]
        dataset.error_message = processing_result["error_message"]
        dataset.processing_progress = 100.0 if processing_result["status"] == DatasetStatus.READY else 0.0
        dataset.updated_at = datetime.utcnow()
        
        await dataset.save()
        
        # Update project statistics
        project.datasets_count = (project.datasets_count or 0) + 1
        project.updated_at = datetime.utcnow()
        await project.save()
        
    except Exception as e:
        # Update dataset with error status
        dataset.status = DatasetStatus.ERROR
        dataset.error_message = str(e)
        dataset.processing_progress = 0.0
        await dataset.save()
    
    return FileUploadResponse(
        id=str(dataset.id),
        name=dataset.name,
        file_name=dataset.file_name,
        file_size=dataset.file_size,
        file_type=dataset.file_type,
        status=dataset.status,
        processing_progress=dataset.processing_progress,
        project_id=str(project.id),
        uploaded_at=dataset.created_at
    )


@router.post("/file/async")
async def upload_file_async(
    file: UploadFile = File(...),
    project_id: str = Form(None),
    name: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    current_user: User = Depends(get_current_user)
):
    """Upload a file and process it in the background via Celery"""
    
    # If no project_id or invalid, use/create default project
    if not project_id or project_id == 'temp-project-id':
        project = await get_or_create_default_project(current_user)
    else:
        # Verify project exists and user has access
        try:
            project_obj_id = PydanticObjectId(project_id)
        except Exception:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid project ID format"
            )
        
        project = await Project.get(project_obj_id)
        if not project:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Project not found"
            )
    
    if not await check_project_access(project, current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions to upload to this project"
        )

    if not file.filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No file provided"
        )

    file_content = await file.read()
    file_size = len(file_content)

    mime_type = file.content_type or "application/octet-stream"
    file_type = FileProcessor.get_file_type_from_mime(mime_type, file.filename)

    upload_dir = os.path.join(settings.UPLOAD_DIR, str(current_user.id))
    file_path = await FileProcessor.save_uploaded_file(file_content, file.filename, upload_dir)

    dataset_name = name or file.filename
    dataset = Dataset(
        name=dataset_name,
        description=description,
        file_name=file.filename,
        file_path=file_path,
        file_size=file_size,
        file_type=file_type,
        mime_type=mime_type,
        status=DatasetStatus.PROCESSING,
        project=project,
        uploaded_by=current_user
    )
    await dataset.create()

    # Enqueue Celery task
    task = celery.send_task(
        "app.tasks.file_processing.process_dataset",
        kwargs={
            "dataset_id": str(dataset.id),
            "file_path": file_path,
            "file_type": file_type.value,
        },
    )

    return {
        "task_id": task.id,
        "dataset_id": str(dataset.id),
        "status": "queued",
    }


@router.get("/jobs/{task_id}")
async def get_job_status(task_id: str):
    """Check Celery task status"""
    res = AsyncResult(task_id, app=celery)
    payload = {
        "task_id": task_id,
        "state": res.state,
        "ready": res.ready(),
        "successful": res.successful() if res.ready() else False,
    }
    if res.failed():
        payload["error"] = str(res.result)
    return payload


@router.get("/datasets", response_model=List[DatasetResponse])
async def list_datasets(
    project_id: Optional[str] = None,
    current_user: User = Depends(get_current_user)
):
    """
    List user's datasets, optionally filtered by project.
    
    Args:
        project_id: Optional project ID to filter datasets
        current_user: Authenticated user from dependency injection
        
    Returns:
        List of DatasetResponse objects
        
    Raises:
        HTTPException: 404 if project not found, 403 if access denied
    """
    
    if project_id:
        # Convert string ID to PydanticObjectId with validation
        try:
            project_obj_id = PydanticObjectId(project_id)
        except Exception:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid project ID format"
            )
        
        # Fetch project with proper error handling
        project = await Project.get(project_obj_id)
        if not project:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Project not found"
            )
        
        # Check user access permissions
        if not await check_project_access(project, current_user):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not enough permissions to view this project's datasets"
            )
        
        # Query datasets by project - use .id for Link field comparison
        datasets = await Dataset.find(
            Dataset.project.id == project.id
        ).to_list()
        
    else:
        # Query all datasets uploaded by current user
        datasets = await Dataset.find(
            Dataset.uploaded_by.id == current_user.id
        ).to_list()
    
    # Transform to response model
    # Use .ref.id when Link objects are NOT fetched
    return [
        DatasetResponse(
            id=str(dataset.id),
            name=dataset.name,
            description=dataset.description,
            file_name=dataset.file_name,
            file_path=dataset.file_path,
            file_size=dataset.file_size,
            file_type=dataset.file_type,
            mime_type=dataset.mime_type,
            status=dataset.status,
            processing_progress=dataset.processing_progress,
            error_message=dataset.error_message,
            project_id=str(dataset.project.ref.id),
            uploaded_by_id=str(dataset.uploaded_by.ref.id),
            row_count=dataset.row_count,
            column_count=dataset.column_count,
            columns=dataset.columns,
            data_quality=dataset.data_quality,
            created_at=dataset.created_at,
            updated_at=dataset.updated_at
        )
        for dataset in datasets
    ]


@router.get("/datasets/{dataset_id}", response_model=DatasetResponse)
async def get_dataset(
    dataset_id: str,
    current_user: User = Depends(get_current_user)
):
    """Get dataset details by ID"""
    
    # Validate and convert dataset_id
    try:
        dataset_obj_id = PydanticObjectId(dataset_id)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid dataset ID format"
        )
    
    dataset = await Dataset.get(dataset_obj_id)
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found"
        )
    
    # Check if user has access to this dataset
    if str(dataset.uploaded_by.ref.id) != str(current_user.id):
        # Check if user has access through project
        project = await dataset.project.fetch()
        if not await check_project_access(project, current_user):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not enough permissions to view this dataset"
            )
    print(dataset)
    return DatasetResponse(
        id=str(dataset.id),
        name=dataset.name,
        description=dataset.description,
        file_name=dataset.file_name,
        file_path=dataset.file_path,
        file_size=dataset.file_size,
        file_type=dataset.file_type,
        mime_type=dataset.mime_type,
        status=dataset.status,
        processing_progress=dataset.processing_progress,
        error_message=dataset.error_message,
        project_id=str(dataset.project.ref.id),
        uploaded_by_id=str(dataset.uploaded_by.ref.id),
        row_count=dataset.row_count,
        column_count=dataset.column_count,
        columns=dataset.columns,
        data_quality=dataset.data_quality,
        profile_status=dataset.profile_status,
        profile_recommendations=dataset.profile_recommendations,
        cleaning_status=dataset.cleaning_status,
        cleaning_results=dataset.cleaning_results,
        cleaning_history=dataset.cleaning_history,
        created_at=dataset.created_at,
        updated_at=dataset.updated_at

    )


@router.put("/datasets/{dataset_id}", response_model=DatasetResponse)
async def update_dataset(
    dataset_id: str,
    dataset_update: DatasetUpdate,
    current_user: User = Depends(get_current_user)
):
    """Update dataset metadata"""
    
    # Validate and convert dataset_id
    try:
        dataset_obj_id = PydanticObjectId(dataset_id)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid dataset ID format"
        )
    
    dataset = await Dataset.get(dataset_obj_id)
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found"
        )
    
    # Check if user owns this dataset
    if str(dataset.uploaded_by.ref.id) != str(current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions to update this dataset"
        )
    
    # Update dataset using Pydantic v2 syntax
    update_data = dataset_update.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(dataset, field, value)
    
    dataset.updated_at = datetime.utcnow()
    await dataset.save()
    
    return DatasetResponse(
        id=str(dataset.id),
        name=dataset.name,
        description=dataset.description,
        file_name=dataset.file_name,
        file_path=dataset.file_path,
        file_size=dataset.file_size,
        file_type=dataset.file_type,
        mime_type=dataset.mime_type,
        status=dataset.status,
        processing_progress=dataset.processing_progress,
        error_message=dataset.error_message,
        project_id=str(dataset.project.ref.id),
        uploaded_by_id=str(dataset.uploaded_by.ref.id),
        row_count=dataset.row_count,
        column_count=dataset.column_count,
        columns=dataset.columns,
        data_quality=dataset.data_quality,
        created_at=dataset.created_at,
        updated_at=dataset.updated_at
    )


@router.delete("/datasets/{dataset_id}")
async def delete_dataset(
    dataset_id: str,
    current_user: User = Depends(get_current_user)
):
    """Delete a dataset"""
    
    # Validate and convert dataset_id
    try:
        dataset_obj_id = PydanticObjectId(dataset_id)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid dataset ID format"
        )
    
    dataset = await Dataset.get(dataset_obj_id)
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found"
        )
    
    # Check if user owns this dataset
    if str(dataset.uploaded_by.ref.id) != str(current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions to delete this dataset"
        )
    
    # Delete file from disk
    try:
        if os.path.exists(dataset.file_path):
            os.remove(dataset.file_path)
    except Exception:
        pass  # Continue even if file deletion fails
    
    # Update project statistics
    project = await dataset.project.fetch()
    if project.datasets_count and project.datasets_count > 0:
        project.datasets_count -= 1
        project.updated_at = datetime.utcnow()
        await project.save()
    
    # Delete dataset record
    await dataset.delete()
    
    return {"message": "Dataset deleted successfully"}


@router.get("/datasets/{dataset_id}/profile")
async def get_dataset_profile(
    dataset_id: str,
    current_user: User = Depends(get_current_user)
) -> Dict[str, Any]:
    """Get data profile for a dataset"""
    
    # Validate and convert dataset_id
    try:
        dataset_obj_id = PydanticObjectId(dataset_id)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid dataset ID format"
        )
    
    dataset = await Dataset.get(dataset_obj_id)
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found"
        )
    
    # Check if user has access to this dataset
    if str(dataset.uploaded_by.ref.id) != str(current_user.id):
        # Check if user has access through project
        project = await dataset.project.fetch()
        if not await check_project_access(project, current_user):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not enough permissions to view this dataset"
            )
    
    # Convert backend data structure to frontend format
    columns = []
    if dataset.columns:
        for col in dataset.columns:
            # Calculate missing percentage
            missing_percentage = 0.0
            if dataset.row_count and dataset.row_count > 0:
                missing_percentage = (col.get('null_count', 0) / dataset.row_count) * 100
            
            columns.append({
                "name": col.get('name', ''),
                "data_type": col.get('data_type', 'unknown'),
                "missing_count": col.get('null_count', 0),
                "missing_percentage": missing_percentage,
                "unique_count": col.get('unique_count', 0),
                "sample_values": col.get('sample_values', []),
                "statistics": None  # TODO: Add statistics calculation
            })
    
    # Calculate memory usage (rough estimate)
    memory_usage = dataset.file_size or 0
    
    # Get missing values count from data quality
    missing_values = 0
    duplicate_rows = 0
    if dataset.data_quality:
        missing_values = dataset.data_quality.get('missing_values_count', 0)
        duplicate_rows = dataset.data_quality.get('duplicate_rows_count', 0)
    
    return {
        "row_count": dataset.row_count or 0,
        "column_count": dataset.column_count or 0,
        "columns": columns,
        "missing_values": missing_values,
        "duplicate_rows": duplicate_rows,
        "memory_usage": memory_usage,
        "data_quality": dataset.data_quality
    }


@router.get("/datasets/{dataset_id}/preview")
async def get_dataset_preview(
    dataset_id: str,
    limit: int = Query(100, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    current_user: User = Depends(get_current_user)
) -> Dict[str, Any]:
    """Get preview data for a dataset"""
    
    # Validate and convert dataset_id
    try:
        dataset_obj_id = PydanticObjectId(dataset_id)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid dataset ID format"
        )
    
    dataset = await Dataset.get(dataset_obj_id)
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found"
        )
    
    # Check if user has access to this dataset
    if str(dataset.uploaded_by.ref.id) != str(current_user.id):
        # Check if user has access through project
        project = await dataset.project.fetch()
        if not await check_project_access(project, current_user):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not enough permissions to view this dataset"
            )
    
    # Check if dataset is ready
    if dataset.status != DatasetStatus.READY:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Dataset is not ready for preview"
        )
    
    # Read data from file
    try:
        if dataset.file_type.value == 'csv':
            df = pd.read_csv(dataset.file_path)
        elif dataset.file_type.value == 'excel':
            df = pd.read_excel(dataset.file_path, sheet_name=0)
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Preview not supported for this file type"
            )
        
        # Apply pagination
        total_rows = len(df)
        df_subset = df.iloc[offset:offset + limit]
        
        # Convert to records (list of dictionaries)
        rows = df_subset.to_dict('records')
        
        # Handle NaN values (convert to None for JSON serialization)
        for row in rows:
            for key, value in row.items():
                if pd.isna(value):
                    row[key] = None
        
        return {
            "rows": rows,
            "total_rows": total_rows,
            "offset": offset,
            "limit": limit,
            "has_more": offset + limit < total_rows
        }
        
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to read dataset: {str(e)}"
        )


@router.post("/datasets/{dataset_id}/clean")
async def start_dataset_cleaning(
    dataset_id: str,
    current_user: User = Depends(get_current_user)
) -> Dict[str, Any]:
    """Start data cleaning process for a dataset"""
    
    # Validate and convert dataset_id
    try:
        dataset_obj_id = PydanticObjectId(dataset_id)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid dataset ID format"
        )
    
    dataset = await Dataset.get(dataset_obj_id)
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found"
        )
    
    # Check if user has access to this dataset
    if str(dataset.uploaded_by.ref.id) != str(current_user.id):
        # Check if user has access through project
        project = await dataset.project.fetch()
        if not await check_project_access(project, current_user):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not enough permissions to clean this dataset"
            )
    
    # Check if dataset is ready for cleaning
    if dataset.status != DatasetStatus.READY:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Dataset is not ready for cleaning"
        )
    
    # TODO: Start actual cleaning task with Celery
    # For now, return a mock response
    return {
        "message": "Data cleaning started",
        "dataset_id": dataset_id,
        "status": "queued"
    }

@router.get("/datasets/{dataset_id}/download/cleaned", response_class=FileResponse)
async def download_cleaned_dataset(
    dataset_id: str,
    current_user: User = Depends(get_current_user)
):
    """
    Downloads the cleaned data file for a specific dataset.
    
    Args:
        dataset_id: The ID of the dataset.
        current_user: The authenticated user.
        
    Returns:
        A FileResponse streaming the cleaned CSV data.
        
    Raises:
        HTTPException: For invalid ID, not found dataset/file, or access denied.
    """
    # 1. Validate and convert dataset_id
    try:
        dataset_obj_id = PydanticObjectId(dataset_id)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid dataset ID format"
        )
    
    # 2. Verify dataset exists
    dataset = await Dataset.get(dataset_obj_id)
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found"
        )
    
    # 3. Check user access
    if not await check_dataset_access(dataset, current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions to download this file"
        )

    # 4. Check if a cleaned file path exists in the database
    cleaned_path_str = dataset.cleaned_file_path
    if not cleaned_path_str:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Cleaned data file record does not exist for this dataset."
        )

    # 5. Verify the file exists on the server's file system
    file_path = Path(cleaned_path_str)
    if not file_path.is_file():
        logger.error(f"File not found on disk for dataset {dataset_id} at path: {cleaned_path_str}")
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Cleaned data file not found on the server."
        )

    # 6. Generate a user-friendly filename for the download
    original_filename = Path(dataset.file_name).stem
    download_filename = f"{original_filename}_cleaned.csv"

    # 7. Return the file as a streaming response
    return FileResponse(
        path=str(file_path),
        media_type='text/csv',
        filename=download_filename
    )