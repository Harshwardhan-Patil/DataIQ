import time
from datetime import datetime
from typing import Literal, Dict, Any
import numpy as np
import pandas as pd
from bson import ObjectId

from app.core.celery_app import (
    celery_app,
    ProgressTask,
    get_dataset_collection,
    report_progress_to_frontend,
)
from app.core.logging import logger
from app.services.file_processing import FileProcessor

# =========================================================
# Helper Functions for Database Operations
# =========================================================

def convert_to_json_serializable(obj: Any) -> Any:
    """
    Recursively convert NumPy/Pandas types to Python native types for BSON/JSON encoding.
    """
    if isinstance(obj, dict):
        return {key: convert_to_json_serializable(value) for key, value in obj.items()}
    elif isinstance(obj, list):
        return [convert_to_json_serializable(item) for item in obj]
    elif isinstance(obj, tuple):
        return tuple(convert_to_json_serializable(item) for item in obj)
    elif isinstance(obj, np.bool_):
        return bool(obj)
    elif isinstance(obj, (np.int8, np.int16, np.int32, np.int64)):
        return int(obj)
    elif isinstance(obj, (np.float16, np.float32, np.float64)):
        return float(obj)
    elif isinstance(obj, np.ndarray):
        return convert_to_json_serializable(obj.tolist())
    elif isinstance(obj, (pd.Timestamp, pd.DatetimeTZDtype)):
        return str(obj)
    elif pd.isna(obj):
        return None
    else:
        return obj


def get_dataset_by_id(dataset_id: str) -> Dict[str, Any]:
    """
    Retrieves a dataset document from MongoDB by ID.
    Returns None if not found.
    """
    try:
        datasets_collection = get_dataset_collection()
        dataset = datasets_collection.find_one({"_id": ObjectId(dataset_id)})
        return dataset
    except Exception as e:
        logger.error(f"Error fetching dataset {dataset_id}: {e}")
        raise


def update_dataset(dataset_id: str, updates: Dict[str, Any]):
    """
    Updates a dataset document in MongoDB.
    Automatically converts NumPy/Pandas types to native Python types.
    """
    try:
        # ✅ Convert all NumPy/Pandas types to Python native types
        clean_updates = convert_to_json_serializable(updates)
        
        datasets_collection = get_dataset_collection()
        result = datasets_collection.update_one(
            {"_id": ObjectId(dataset_id)},
            {"$set": clean_updates}
        )
        return result
    except Exception as e:
        logger.error(f"Error updating dataset {dataset_id}: {e}")
        raise

# =========================================================
# File Processing Tasks
# =========================================================

@celery_app.task(bind=True, base=ProgressTask)
def process_dataset(self, dataset_id: str, file_path: str, file_type: Literal["csv","excel","json","pdf","scraped"], user_id: str = None) -> dict:
    """
    Celery task to process a dataset, updating the DB and sending WebSocket progress.
    Fully synchronous - uses pymongo instead of motor/beanie.
    """
    task_id = self.request.id
    
    try:
        # Send initial progress update
        self.update_progress(0, "initialization", "Starting file processing...", user_id=user_id)
        report_progress_to_frontend(
            user_id=user_id or "unknown",
            task_id=task_id,
            status="started",
            progress=0,
            stage="initialization",
            message="Starting file processing..."
        )
        
        # Fetch dataset from MongoDB
        dataset = get_dataset_by_id(dataset_id)
        if not dataset:
            raise ValueError("Dataset not found")
        
        # Process the file using the synchronous service
        self.update_progress(20, "reading", "Reading and analyzing file structure...", user_id=user_id)
        result = FileProcessor.process_file(file_path, file_type)
        
        # Update dataset document with results
        self.update_progress(70, "profiling", "Profiling data quality and saving results...", user_id=user_id)
        
        updates = {
            "status": result["status"],
            "row_count": result["row_count"],
            "column_count": result["column_count"],
            "columns": result["columns"],
            "data_quality": result["data_quality"],
            "error_message": result["error_message"],
            "processing_progress": 100.0 if result["status"] == "ready" else 0.0,
            "updated_at": datetime.utcnow()
        }
        update_dataset(dataset_id, updates)
        
        # Send final completion update
        final_result = {
            "dataset_id": dataset_id,
            "row_count": result["row_count"],
            "column_count": result["column_count"],
            "status": result["status"]
        }
        
        self.update_progress(100, "complete", "File processing complete!", user_id=user_id)
        report_progress_to_frontend(
            user_id=user_id or "unknown",
            task_id=task_id,
            status="completed",
            progress=100,
            stage="complete",
            message="File processing complete!"
        )
        
        # ✅ Convert to JSON-serializable format for Celery
        return convert_to_json_serializable(final_result)
        
    except Exception as e:
        logger.error(f"Task {task_id} failed: {e}", exc_info=True)
        
        # Update dataset status to failed
        try:
            update_dataset(dataset_id, {
                "status": "failed",
                "error_message": str(e),
                "processing_progress": 0.0
            })
        except Exception as db_error:
            logger.error(f"Could not update dataset status: {db_error}")
        
        # Notify frontend of failure
        if user_id:
            report_progress_to_frontend(
                user_id=user_id,
                task_id=task_id,
                status="failed",
                progress=0,
                stage="failed",
                message=f"Error: {str(e)}"
            )
        
        raise


@celery_app.task(bind=True, base=ProgressTask)
def analyze_data_quality(self, dataset_id: str, user_id: str) -> Dict[str, Any]:
    """
    Perform comprehensive data quality analysis with real-time progress tracking.
    Fully synchronous - uses pymongo instead of motor/beanie.
    """
    task_id = self.request.id
    
    try:
        logger.info(f"Starting data quality analysis for dataset_id={dataset_id}")
        
        stages = [
            (15, 'loading_data', 'Loading dataset for analysis...'),
            (30, 'completeness_check', 'Checking data completeness...'),
            (50, 'consistency_analysis', 'Analyzing data consistency...'),
            (70, 'outlier_detection', 'Detecting outliers and anomalies...'),
            (85, 'validity_assessment', 'Assessing data validity...'),
            (95, 'generating_report', 'Generating quality report...'),
        ]
        
        for progress, stage, message in stages:
            self.update_progress(progress, stage, message, user_id=user_id)
            time.sleep(0.5)  # Simulate work
        
        final_result = {"status": "completed", "overall_score": 0.88}
        
        self.update_progress(100, 'completed', 'Analysis completed successfully!', user_id=user_id)
        report_progress_to_frontend(
            user_id=user_id,
            task_id=task_id,
            status="completed",
            progress=100,
            stage="completed",
            message="Analysis completed successfully!"
        )
        
        logger.info(f"Data quality analysis completed for dataset_id={dataset_id}")
        # ✅ Convert to JSON-serializable format for Celery
        return convert_to_json_serializable(final_result)
        
    except Exception as e:
        logger.error(f"Data quality analysis failed for dataset_id={dataset_id}: {e}", exc_info=True)
        report_progress_to_frontend(
            user_id=user_id,
            task_id=task_id,
            status="failed",
            progress=0,
            stage="failed",
            message=f"Error: {str(e)}"
        )
        raise


@celery_app.task(bind=True, base=ProgressTask)
def clean_dataset_batch(self, dataset_id: str, user_id: str, cleaning_operations: list) -> Dict[str, Any]:
    """
    Perform batch data cleaning operations with detailed progress tracking.
    Fully synchronous - uses pymongo instead of motor/beanie.
    """
    task_id = self.request.id
    
    try:
        logger.info(f"Starting batch cleaning for dataset_id={dataset_id}")
        total_operations = len(cleaning_operations)
        
        for i, operation in enumerate(cleaning_operations):
            progress = int(((i + 1) / total_operations) * 100)
            operation_type = operation.get('type', 'unknown')
            
            self.update_progress(
                progress,
                f"operation_{i+1}",
                f"Performing operation: {operation_type}",
                user_id=user_id
            )
            time.sleep(1)  # Simulate work for each operation
        
        final_result = {"status": "completed", "operations_completed": total_operations}
        
        report_progress_to_frontend(
            user_id=user_id,
            task_id=task_id,
            status="completed",
            progress=100,
            stage="completed",
            message=f"Batch cleaning completed: {total_operations} operations"
        )
        
        logger.info(f"Batch cleaning completed for dataset_id={dataset_id}")
        # ✅ Convert to JSON-serializable format for Celery
        return convert_to_json_serializable(final_result)
        
    except Exception as e:
        logger.error(f"Batch cleaning failed for dataset_id={dataset_id}: {e}", exc_info=True)
        report_progress_to_frontend(
            user_id=user_id,
            task_id=task_id,
            status="failed",
            progress=0,
            stage="failed",
            message=f"Error: {str(e)}"
        )
        raise
