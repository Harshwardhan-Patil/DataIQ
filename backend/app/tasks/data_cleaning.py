# app/tasks/data_cleaning.py

import logging
from typing import Dict, Any
from datetime import datetime
from pathlib import Path

import numpy as np
import pandas as pd
from bson import ObjectId

from app.core.celery_app import (
    celery_app,
    ProgressTask,
    get_dataset_collection,
    report_progress_to_frontend,
)
from app.services.data_cleaning import (
    DataCleaningService,
    CleaningMethod,
    OutlierMethod,
    ScalingMethod,
)
# ✅ Import the Pydantic schemas used by the service layer
from app.schemas.cleaning import MissingValueRequest, DuplicateRequest

logger = logging.getLogger(__name__)

# =========================================================
# Helper Functions for Database Operations (Unchanged)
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
    """Retrieves a dataset document from MongoDB by ID."""
    try:
        datasets_collection = get_dataset_collection()
        dataset = datasets_collection.find_one({"_id": ObjectId(dataset_id)})
        return dataset
    except Exception as e:
        logger.error(f"Error fetching dataset {dataset_id}: {e}")
        raise


def update_dataset(dataset_id: str, updates: Dict[str, Any]):
    """Updates a dataset document in MongoDB."""
    try:
        clean_updates = convert_to_json_serializable(updates)
        datasets_collection = get_dataset_collection()
        datasets_collection.update_one(
            {"_id": ObjectId(dataset_id)},
            {"$set": clean_updates}
        )
    except Exception as e:
        logger.error(f"Error updating dataset {dataset_id}: {e}")
        raise

# =========================================================
# Data Profiling Task (Unchanged)
# =========================================================

@celery_app.task(bind=True, base=ProgressTask)
def data_profiling_task(self, dataset_id: str, user_id: str):
    """Performs data profiling on a dataset."""
    task_id = self.request.id
    try:
        self.update_progress(0, stage="starting", message="Starting data profiling", user_id=user_id)
        dataset = get_dataset_by_id(dataset_id)
        if not dataset:
            raise ValueError(f"Dataset {dataset_id} not found")

        cleaning_service = DataCleaningService()
        self.update_progress(50, stage="analyzing", message="Generating data profile...", user_id=user_id)
        
        profiling_result = cleaning_service.load_and_inspect_data(dataset)
        if profiling_result["status"] != "success":
            raise Exception(f"Data profiling failed: {profiling_result.get('error')}")

        update_dataset(dataset_id, {
            "profile_data": profiling_result.get("profile"),
            "profile_recommendations": profiling_result.get("recommendations"),
            "status": "ready", "profile_status": "completed"
        })
        
        self.update_progress(100, stage="completed", message="Data profiling completed", user_id=user_id)
        report_progress_to_frontend(user_id=user_id, task_id=task_id, status="completed", progress=100,
                                    stage="completed", message="Data profiling completed", result_ref=dataset_id,
                                    task_type="profiling")
        return convert_to_json_serializable(profiling_result)
    except Exception as e:
        logger.error(f"Data profiling task {task_id} failed: {e}", exc_info=True)
        update_dataset(dataset_id, {"profile_status": "failed", "error_message": str(e)})
        report_progress_to_frontend(user_id=user_id, task_id=task_id, status="failed", progress=0,
                                    stage="failed", message=f"Error: {str(e)}")
        raise

# =========================================================
# Comprehensive Data Cleaning Task (UPDATED)
# =========================================================

@celery_app.task(bind=True, base=ProgressTask)
def comprehensive_data_cleaning_task(self, dataset_id: str, cleaning_config: Dict[str, Any], user_id: str):
    """Performs comprehensive data cleaning on a dataset."""
    task_id = self.request.id
    
    def update_and_notify(progress, stage, message):
        """Helper to update progress and notify frontend."""
        self.update_progress(progress, stage=stage, message=message, user_id=user_id)
    
    try:
        update_and_notify(0, "starting", "Initializing data cleaning process")
        
        dataset = get_dataset_by_id(dataset_id)
        if not dataset:
            raise ValueError(f"Dataset {dataset_id} not found")
        
        update_dataset(dataset_id, {"cleaning_status": "processing"})
        cleaning_service = DataCleaningService()
        
        # FIXED: Load data from the original file path, not the profile metadata.
        update_and_notify(10, "loading_data", "Loading and inspecting dataset from source file...")
        load_result = cleaning_service.load_and_inspect_data(dataset)
        if load_result["status"] != "success" or cleaning_service.current_data is None:
            raise Exception(f"Failed to load data from source: {load_result.get('error', 'Unknown error')}")
        
        logger.info(f"Successfully loaded {len(cleaning_service.current_data)} rows from {dataset.get('file_path')}.")
        
        # ✅ Handle missing values by creating a Pydantic request object
        if cleaning_config.get("handle_missing_values", True):
            update_and_notify(20, "missing_values", "Processing missing values")
            missing_req = MissingValueRequest(
                columns=cleaning_config.get("missing_value_columns"),
                method=cleaning_config.get("missing_value_method", "fill_mean"),
                custom_value=cleaning_config.get("custom_fill_value"),
                create_backup=False
            )
            cleaning_service.handle_missing_values(request=missing_req)
        
        # ✅ Handle duplicates by creating a Pydantic request object
        if cleaning_config.get("handle_duplicates", True):
            update_and_notify(30, "duplicates", "Detecting and removing duplicates")
            dup_req = DuplicateRequest(
                subset_columns=cleaning_config.get("duplicate_columns"),
                keep=cleaning_config.get("duplicate_keep", "first"),
                use_fuzzy=cleaning_config.get("use_fuzzy", True),
                similarity_threshold=cleaning_config.get("similarity_threshold")
            )
            cleaning_service.handle_duplicates(request=dup_req)
        
        # ✅ Call other methods with direct arguments as per service definition
        if cleaning_config.get("correct_data_types", True):
            update_and_notify(40, "data_types", "Optimizing data types")
            cleaning_service.correct_data_types(
                type_corrections=cleaning_config.get("type_corrections"),
                auto_convert=cleaning_config.get("auto_convert_types", True),
                create_backup=False
            )
        
        if cleaning_config.get("standardize_text", True):
            update_and_notify(50, "text_standardization", "Standardizing text and categories")
            cleaning_service.standardize_text_categorical(
                columns=cleaning_config.get("text_columns"),
                operations=cleaning_config.get("text_operations", ['normalize_case', 'trim_whitespace']),
                preserve_original=False
            )
        
        if cleaning_config.get("handle_outliers", True):
            update_and_notify(60, "outliers", "Detecting and treating outliers")
            cleaning_service.detect_and_treat_outliers(
                columns=cleaning_config.get("outlier_columns"),
                method=OutlierMethod(cleaning_config.get("outlier_method", "iqr")),
                action=cleaning_config.get("outlier_action", "flag"),
                create_backup=False
            )
        if cleaning_config.get("normalize_and_scale", False): # Default to False
            update_and_notify(70, "scaling", "Normalizing and scaling numeric data")
            cleaning_service.normalize_and_scale_data(
                columns=cleaning_config.get("scaling_columns"),
                method=ScalingMethod(cleaning_config.get("scaling_method", "standard"))
            )

        # ✅ ADD THIS BLOCK FOR FEATURE ENGINEERING
        if cleaning_config.get("engineer_features", False): # Default to False
            update_and_notify(80, "feature_engineering", "Engineering new features")
            cleaning_service.engineer_features(
                operations=cleaning_config.get("feature_operations", ['create_bins', 'date_features'])
            )
        
        update_and_notify(90, "validation", "Performing final validation")
        validation_result = cleaning_service.final_validation()
        cleaning_summary = cleaning_service.get_cleaning_summary()
        
        # Save cleaned file (logic remains the same)
        cleaned_file_path = None
        if cleaning_service.current_data is not None and not cleaning_service.current_data.empty:
            try:
                cleaned_dir = Path(f"datasets/{dataset_id}/cleaned")
                cleaned_dir.mkdir(parents=True, exist_ok=True)
                timestamp = datetime.utcnow().strftime("%Y%m%d_%H%M%S")
                file_path_obj = cleaned_dir / f"cleaned_{timestamp}.csv"
                cleaning_service.current_data.to_csv(file_path_obj, index=False)
                cleaned_file_path = str(file_path_obj)
                logger.info(f"✅ Successfully saved cleaned data to: {cleaned_file_path}")
            except (IOError, OSError) as save_error:
                logger.error(f"❌ FAILED to save cleaned data for {dataset_id}: {save_error}", exc_info=True)
        else:
            logger.warning(f"⚠️ No cleaned data to save for dataset {dataset_id}.")

        final_results = {
            "validation_results": validation_result,
            "cleaning_summary": cleaning_summary,
            "final_data_shape": cleaning_service.current_data.shape if cleaning_service.current_data is not None else None,
            "cleaned_file_path": cleaned_file_path,
            "cleaned_row_count": len(cleaning_service.current_data) if cleaning_service.current_data is not None else 0,
            "cleaning_timestamp": datetime.utcnow().isoformat()
        }
        
        update_dataset(dataset_id, {
            "cleaning_results": final_results,
            "cleaning_status": "completed",
            "cleaning_generated_at": datetime.utcnow(),
            "cleaned_file_path": cleaned_file_path,
            "status": "ready"
        })
        
        update_and_notify(100, "completed", "Data cleaning completed successfully")
        report_progress_to_frontend(user_id=user_id, task_id=task_id, status="completed", progress=100, stage="completed", 
                                    message="Data cleaning completed successfully", result_ref=dataset_id, task_type="cleaning")
        
        return convert_to_json_serializable(final_results)
        
    except Exception as e:
        logger.error(f"Data cleaning task {task_id} failed: {e}", exc_info=True)
        update_dataset(dataset_id, {"cleaning_status": "failed", "error_message": str(e)})
        report_progress_to_frontend(user_id=user_id, task_id=task_id, status="failed", progress=0,
                                    stage="failed", message=f"Error: {str(e)}")
        raise

# =========================================================
# Single Cleaning Operation Task (UPDATED)
# =========================================================

@celery_app.task(bind=True, base=ProgressTask)
def single_cleaning_operation_task(self, dataset_id: str, operation: str, config: Dict[str, Any], user_id: str):
    """Performs a single cleaning operation on a dataset, using schemas where applicable."""
    task_id = self.request.id
    
    try:
        self.update_progress(0, stage="starting", message=f"Starting operation: {operation}", user_id=user_id)
        
        dataset = get_dataset_by_id(dataset_id)
        if not dataset:
            raise ValueError(f"Dataset with id {dataset_id} not found")
        
        cleaning_service = DataCleaningService()
        
        # Load existing data directly into the service
        if 'profile_data' not in dataset or not dataset['profile_data']:
             raise ValueError("Dataset contains no data to process.")
        df = pd.DataFrame(dataset['profile_data'])
        cleaning_service.original_data = df.copy()
        cleaning_service.current_data = df.copy()

        self.update_progress(50, stage="processing", message=f"Executing operation: {operation}...", user_id=user_id)
        
        # ✅ Execute the requested operation, matching the service's method signatures
        result = None
        if operation == "missing_values":
            request = MissingValueRequest(**config)
            result = cleaning_service.handle_missing_values(request=request)
        elif operation == "duplicates":
            request = DuplicateRequest(**config)
            result = cleaning_service.handle_duplicates(request=request)
        elif operation == "data_types":
            result = cleaning_service.correct_data_types(
                type_corrections=config.get("type_corrections"),
                auto_convert=config.get("auto_convert", True)
            )
        elif operation == "text_standardization":
            result = cleaning_service.standardize_text_categorical(
                columns=config.get("columns"),
                operations=config.get("operations", ['normalize_case', 'trim_whitespace'])
            )
        elif operation == "outliers":
            result = cleaning_service.detect_and_treat_outliers(
                columns=config.get("columns"),
                method=OutlierMethod(config.get("method", "iqr")),
                action=config.get("action", "flag")
            )
        else:
            raise ValueError(f"Unknown cleaning operation: {operation}")
        
        # Save operation to cleaning history
        operation_record = {
            "operation": operation, "config": config, "result": result,
            "timestamp": datetime.utcnow(), "task_id": task_id
        }
        
        current_history = dataset.get("cleaning_history", [])
        current_history.append(operation_record)
        
        update_dataset(dataset_id, {
            "cleaning_history": current_history,
            "cleaning_status": "in_progress" 
        })
        
        self.update_progress(100, stage="completed", message=f"Operation '{operation}' completed successfully", user_id=user_id)
        report_progress_to_frontend(user_id=user_id, task_id=task_id, status="completed", progress=100, stage="completed",
                                    message=f"Operation '{operation}' completed successfully", result_ref=dataset_id)
        
        return convert_to_json_serializable(result)
        
    except Exception as e:
        logger.error(f"Single cleaning op '{operation}' for task {task_id} failed: {e}", exc_info=True)
        report_progress_to_frontend(user_id=user_id, task_id=task_id, status="failed", progress=0,
                                    stage="failed", message=f"Error: {str(e)}")
        raise

# # app/tasks/data_cleaning.py

# from typing import Dict, Any
# import logging
# import numpy as np
# import pandas as pd
# from bson import ObjectId

# from app.core.celery_app import (
#     celery_app,
#     ProgressTask,
#     get_dataset_collection,
#     report_progress_to_frontend,
# )
# from app.services.data_cleaning import (
#     DataCleaningService,
#     CleaningMethod,
#     OutlierMethod,
# )

# logger = logging.getLogger(__name__)

# # =========================================================
# # Helper Functions for Database Operations
# # =========================================================

# def convert_to_json_serializable(obj: Any) -> Any:
#     """
#     Recursively convert NumPy/Pandas types to Python native types for BSON/JSON encoding.
#     This is required because MongoDB's BSON encoder cannot handle NumPy types.
#     """
#     if isinstance(obj, dict):
#         return {key: convert_to_json_serializable(value) for key, value in obj.items()}
#     elif isinstance(obj, list):
#         return [convert_to_json_serializable(item) for item in obj]
#     elif isinstance(obj, tuple):
#         return tuple(convert_to_json_serializable(item) for item in obj)
#     elif isinstance(obj, np.bool_):
#         return bool(obj)
#     elif isinstance(obj, (np.int8, np.int16, np.int32, np.int64)):
#         return int(obj)
#     elif isinstance(obj, (np.float16, np.float32, np.float64)):
#         return float(obj)
#     elif isinstance(obj, np.ndarray):
#         return convert_to_json_serializable(obj.tolist())
#     elif isinstance(obj, (pd.Timestamp, pd.DatetimeTZDtype)):
#         return str(obj)
#     elif pd.isna(obj):
#         return None
#     else:
#         return obj


# def get_dataset_by_id(dataset_id: str) -> Dict[str, Any]:
#     """
#     Retrieves a dataset document from MongoDB by ID.
#     Returns None if not found.
#     """
#     try:
#         datasets_collection = get_dataset_collection()
#         dataset = datasets_collection.find_one({"_id": ObjectId(dataset_id)})
#         return dataset
#     except Exception as e:
#         logger.error(f"Error fetching dataset {dataset_id}: {e}")
#         raise


# def update_dataset(dataset_id: str, updates: Dict[str, Any]):
#     """
#     Updates a dataset document in MongoDB.
#     Automatically converts NumPy/Pandas types to native Python types.
#     """
#     try:
#         # ✅ Convert all NumPy/Pandas types to Python native types
#         clean_updates = convert_to_json_serializable(updates)
        
#         datasets_collection = get_dataset_collection()
#         datasets_collection.update_one(
#             {"_id": ObjectId(dataset_id)},
#             {"$set": clean_updates}
#         )
#     except Exception as e:
#         logger.error(f"Error updating dataset {dataset_id}: {e}")
#         raise

# # =========================================================
# # Data Profiling Task
# # =========================================================

# @celery_app.task(bind=True, base=ProgressTask)
# def data_profiling_task(self, dataset_id: str, user_id: str):
#     """
#     Performs data profiling on a dataset.
#     Fully synchronous - uses pymongo instead of motor/beanie.
#     """
#     task_id = self.request.id
    
#     try:
#         # Send initial progress update
#         self.update_progress(0, stage="starting", message="Starting data profiling", user_id=user_id)
#         report_progress_to_frontend(
#             user_id=user_id,
#             task_id=task_id,
#             status="started",
#             progress=0,
#             stage="starting",
#             message="Starting data profiling"
#         )
        
#         # Fetch dataset from MongoDB
#         dataset = get_dataset_by_id(dataset_id)
#         if not dataset:
#             raise ValueError(f"Dataset {dataset_id} not found")
        
#         # Initialize cleaning service
#         cleaning_service = DataCleaningService()
        
#         self.update_progress(50, stage="analyzing", message="Generating data profile...", user_id=user_id)
        
#         # Perform profiling (assumes service can work with dict representation)
#         profiling_result = cleaning_service.load_and_inspect_data(dataset)
#         if profiling_result["status"] != "success":
#             raise Exception(f"Data profiling failed: {profiling_result.get('error')}")
        
#         # Update dataset with profiling results
#         update_dataset(dataset_id, {
#             "profile_data": profiling_result.get("profile"),
#             "profile_recommendations": profiling_result.get("recommendations"),
#             "status": "ready",
#             "profile_status": "completed"
#         })
        
#         self.update_progress(100, stage="completed", message="Data profiling completed", user_id=user_id)
#         report_progress_to_frontend(
#             user_id=user_id,
#             task_id=task_id,
#             status="completed",
#             progress=100,
#             stage="completed",
#             message="Data profiling completed",
#             result_ref=dataset_id,  # Reference to fetch data from MongoDB
#             task_type="profiling"
#         )
        
#         # ✅ Convert to JSON-serializable format for Celery
#         return convert_to_json_serializable(profiling_result)
        
#     except Exception as e:
#         logger.error(f"Data profiling task {task_id} failed: {e}", exc_info=True)
        
#         # Update dataset status to failed
#         try:
#             update_dataset(dataset_id, {
#                 "profile_status": "failed",
#                 "error_message": str(e)
#             })
#         except Exception as db_error:
#             logger.error(f"Could not update dataset status for task {task_id}: {db_error}")
        
#         report_progress_to_frontend(
#             user_id=user_id,
#             task_id=task_id,
#             status="failed",
#             progress=0,
#             stage="failed",
#             message=f"Error: {str(e)}"
#         )
#         raise


# # =========================================================
# # Comprehensive Data Cleaning Task
# # =========================================================

# # app/tasks/data_cleaning.py

# # ... (imports and other functions remain the same) ...

# @celery_app.task(bind=True, base=ProgressTask)
# def comprehensive_data_cleaning_task(self, dataset_id: str, cleaning_config: Dict[str, Any], user_id: str):
#     """
#     Performs comprehensive data cleaning on a dataset.
#     Fully synchronous - uses pymongo instead of motor/beanie.
#     """
#     task_id = self.request.id
    
#     def update_and_notify(progress, stage, message):
#         """Helper to update progress and notify frontend."""
#         self.update_progress(progress, stage=stage, message=message, user_id=user_id)
    
#     try:
#         update_and_notify(0, "starting", "Initializing data cleaning process")
        
#         # Fetch dataset from MongoDB
#         dataset = get_dataset_by_id(dataset_id)
#         if not dataset:
#             raise ValueError(f"Dataset {dataset_id} not found")
        
#         # ✅ Update CLEANING status to processing (not profile_status!)
#         update_dataset(dataset_id, {"cleaning_status": "processing"})
        
#         # Initialize cleaning service
#         cleaning_service = DataCleaningService()
        
#         update_and_notify(10, "inspecting", "Analyzing data structure and quality")
#         # Todo: instead of  generating inspection_result again use the existing one in database
#         inspection_result = cleaning_service.load_and_inspect_data(dataset)
#         if inspection_result["status"] != "success":
#             raise Exception(f"Data inspection failed: {inspection_result.get('error')}")
        
#         # Handle missing values
#         if cleaning_config.get("handle_missing_values", True):
#             update_and_notify(20, "missing_values", "Processing missing values")
#             cleaning_service.handle_missing_values(
#                 columns=cleaning_config.get("missing_value_columns"),
#                 method=CleaningMethod(cleaning_config.get("missing_value_method", "fill_mean")),
#                 custom_value=cleaning_config.get("custom_fill_value")
#             )
        
#         # Handle duplicates
#         if cleaning_config.get("handle_duplicates", True):
#             update_and_notify(30, "duplicates", "Detecting and removing duplicates")
#             cleaning_service.handle_duplicates(
#                 subset_columns=cleaning_config.get("duplicate_columns"),
#                 keep=cleaning_config.get("duplicate_keep", "first"),
#                 similarity_threshold=cleaning_config.get("similarity_threshold", 0.8)
#             )
        
#         # Correct data types
#         if cleaning_config.get("correct_data_types", True):
#             update_and_notify(40, "data_types", "Optimizing data types")
#             cleaning_service.correct_data_types(
#                 type_corrections=cleaning_config.get("type_corrections"),
#                 auto_convert=cleaning_config.get("auto_convert_types", True)
#             )
        
#         # Standardize text
#         if cleaning_config.get("standardize_text", True):
#             update_and_notify(50, "text_standardization", "Standardizing text and categories")
#             cleaning_service.standardize_text_categorical(
#                 columns=cleaning_config.get("text_columns"),
#                 operations=cleaning_config.get("text_operations", ['normalize_case', 'trim_whitespace'])
#             )
        
#         # Handle outliers
#         if cleaning_config.get("handle_outliers", True):
#             update_and_notify(60, "outliers", "Detecting and treating outliers")
#             cleaning_service.detect_and_treat_outliers(
#                 columns=cleaning_config.get("outlier_columns"),
#                 method=OutlierMethod(cleaning_config.get("outlier_method", "iqr")),
#                 action=cleaning_config.get("outlier_action", "flag")
#             )
        
#         # Final validation
#         update_and_notify(90, "validation", "Performing final validation")
#         validation_result = cleaning_service.final_validation()
#         cleaning_summary = cleaning_service.get_cleaning_summary()
        
#         # ==================== MODIFIED SECTION START ====================
#         from datetime import datetime
#         from pathlib import Path
        
#         cleaned_file_path = None # Initialize path as None
        
#         # Check if there is data to save
#         if cleaning_service.current_data is not None and not cleaning_service.current_data.empty:
#             try:
#                 # Create cleaned data directory
#                 cleaned_dir = Path(f"datasets/{dataset_id}/cleaned")
#                 cleaned_dir.mkdir(parents=True, exist_ok=True)
                
#                 # Create a unique filename with a timestamp
#                 timestamp = datetime.utcnow().strftime("%Y%m%d_%H%M%S")
#                 # Construct the full file path
#                 file_path_obj = cleaned_dir / f"cleaned_{timestamp}.csv"
                
#                 logger.info(f"Attempting to save cleaned data for dataset {dataset_id} to: {file_path_obj}")
                
#                 # Save the cleaned DataFrame to the specified path
#                 cleaning_service.current_data.to_csv(file_path_obj, index=False)
                
#                 # Only assign the path string if saving was successful
#                 cleaned_file_path = str(file_path_obj)
#                 logger.info(f"✅ Successfully saved cleaned data to: {cleaned_file_path}")
                
#             except (IOError, OSError) as save_error:
#                 # Log the error but don't crash the task
#                 logger.error(f"❌ FAILED to save cleaned data for dataset {dataset_id}: {save_error}", exc_info=True)
#                 cleaned_file_path = None # Ensure path is None on failure
#         else:
#             logger.warning(f"⚠️ No cleaned data to save for dataset {dataset_id}. The DataFrame is either None or empty.")
#         # ===================== MODIFIED SECTION END =====================

#         final_results = {
#             "validation_results": validation_result,
#             "cleaning_summary": cleaning_summary,
#             "final_data_shape": (
#                 cleaning_service.current_data.shape
#                 if cleaning_service.current_data is not None else None
#             ),
#             "cleaned_file_path": cleaned_file_path, # This will be the path string or None
#             "cleaned_row_count": len(cleaning_service.current_data) if cleaning_service.current_data is not None else 0,
#             "cleaning_timestamp": datetime.utcnow().isoformat()
#         }
        
#         # ✅ Save cleaning results to MongoDB
#         update_dataset(dataset_id, {
#             "cleaning_results": final_results,
#             "cleaning_status": "completed",
#             "cleaning_generated_at": datetime.utcnow(),
#             "cleaned_file_path": cleaned_file_path,  # ✅ Save the correct file path or None
#             "status": "ready"
#         })
        
#         update_and_notify(100, "completed", "Data cleaning completed successfully")
#         report_progress_to_frontend(
#             user_id=user_id,
#             task_id=task_id,
#             status="completed",
#             progress=100,
#             stage="completed",
#             message="Data cleaning completed successfully",
#             result_ref=dataset_id,  # ✅ Reference to fetch results from MongoDB
#             task_type="cleaning"
#         )
        
#         # ✅ Convert to JSON-serializable format for Celery
#         return convert_to_json_serializable(final_results)
        
#     except Exception as e:
#         logger.error(f"Data cleaning task {task_id} failed: {e}", exc_info=True)
        
#         # Update dataset status to failed
#         try:
#             update_dataset(dataset_id, {
#                 "cleaning_status": "failed",
#                 "error_message": str(e)
#             })
#         except Exception as db_error:
#             logger.error(f"Could not update dataset status: {db_error}")
        
#         report_progress_to_frontend(
#             user_id=user_id,
#             task_id=task_id,
#             status="failed",
#             progress=0,
#             stage="failed",
#             message=f"Error: {str(e)}"
#         )
#         raise


# # =========================================================
# # Single Cleaning Operation Task
# # =========================================================

# @celery_app.task(bind=True, base=ProgressTask)
# def single_cleaning_operation_task(self, dataset_id: str, operation: str, config: Dict[str, Any], user_id: str):
#     """
#     Performs a single cleaning operation on a dataset.
#     Fully synchronous - uses pymongo instead of motor/beanie.
#     """
#     task_id = self.request.id
    
#     try:
#         self.update_progress(0, stage="starting", message=f"Starting operation: {operation}", user_id=user_id)
        
#         # Fetch dataset from MongoDB
#         dataset = get_dataset_by_id(dataset_id)
#         if not dataset:
#             raise ValueError(f"Dataset with id {dataset_id} not found")
        
#         # Initialize cleaning service
#         cleaning_service = DataCleaningService()
        
#         inspection_result = cleaning_service.load_and_inspect_data(dataset)
#         if inspection_result["status"] != "success":
#             raise Exception(f"Data loading failed: {inspection_result.get('error')}")
        
#         self.update_progress(50, stage="processing", message=f"Executing operation: {operation}...", user_id=user_id)
        
#         # Execute the requested operation
#         result = None
#         if operation == "missing_values":
#             method = CleaningMethod(config.get("method", "fill_mean"))
#             result = cleaning_service.handle_missing_values(
#                 columns=config.get("columns"),
#                 method=method,
#                 custom_value=config.get("custom_value")
#             )
#         elif operation == "duplicates":
#             result = cleaning_service.handle_duplicates(
#                 subset_columns=config.get("columns"),
#                 keep=config.get("keep", "first"),
#                 similarity_threshold=config.get("similarity_threshold", 0.8)
#             )
#         elif operation == "data_types":
#             result = cleaning_service.correct_data_types(
#                 type_corrections=config.get("type_corrections"),
#                 auto_convert=config.get("auto_convert", True)
#             )
#         elif operation == "text_standardization":
#             result = cleaning_service.standardize_text_categorical(
#                 columns=config.get("columns"),
#                 operations=config.get("operations", ['normalize_case', 'trim_whitespace'])
#             )
#         elif operation == "outliers":
#             result = cleaning_service.detect_and_treat_outliers(
#                 columns=config.get("columns"),
#                 method=OutlierMethod(config.get("method", "iqr")),
#                 action=config.get("action", "flag")
#             )
#         else:
#             raise ValueError(f"Unknown cleaning operation: {operation}")
        
#         # ✅ Save operation to cleaning history
#         from datetime import datetime
#         operation_record = {
#             "operation": operation,
#             "config": config,
#             "result": result,
#             "timestamp": datetime.utcnow(),
#             "task_id": task_id
#         }
        
#         # Get current history and append
#         dataset = get_dataset_by_id(dataset_id)
#         cleaning_history = dataset.get("cleaning_history", [])
#         cleaning_history.append(operation_record)
        
#         update_dataset(dataset_id, {
#             "cleaning_history": cleaning_history,
#             "cleaning_status": "completed"
#         })
        
#         self.update_progress(100, stage="completed", message=f"Operation '{operation}' completed successfully", user_id=user_id)
#         report_progress_to_frontend(
#             user_id=user_id,
#             task_id=task_id,
#             status="completed",
#             progress=100,
#             stage="completed",
#             message=f"Operation '{operation}' completed successfully",
#             result_ref=dataset_id  # ✅ Reference to fetch results from MongoDB
#         )
        
#         # ✅ Convert to JSON-serializable format for Celery
#         return convert_to_json_serializable(result)
        
#     except Exception as e:
#         logger.error(f"Single cleaning op '{operation}' for task {task_id} failed: {e}", exc_info=True)
#         report_progress_to_frontend(
#             user_id=user_id,
#             task_id=task_id,
#             status="failed",
#             progress=0,
#             stage="failed",
#             message=f"Error: {str(e)}"
#         )
#         raise

