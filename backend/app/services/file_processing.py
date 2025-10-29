import os
import pandas as pd
import numpy as np
from typing import Dict, Any, List, Tuple, Optional
from pathlib import Path
import mimetypes

from ..models.dataset import DatasetType, DatasetStatus
from ..core.config import settings


class FileProcessor:
    """Service for processing uploaded files"""
    
    @staticmethod
    def get_file_type_from_mime(mime_type: str, filename: str) -> DatasetType:
        """Determine file type from MIME type and filename"""
        if mime_type == "text/csv" or filename.lower().endswith('.csv'):
            return DatasetType.CSV
        elif mime_type in ["application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"] or filename.lower().endswith(('.xls', '.xlsx')):
            return DatasetType.EXCEL
        elif mime_type == "application/json" or filename.lower().endswith('.json'):
            return DatasetType.JSON
        elif mime_type == "application/pdf" or filename.lower().endswith('.pdf'):
            return DatasetType.PDF
        else:
            # Default to CSV for unknown types
            return DatasetType.CSV
    
    @staticmethod
    async def save_uploaded_file(file_content: bytes, filename: str, upload_dir: str) -> str:
        """Save uploaded file to disk"""
        # Create upload directory if it doesn't exist
        Path(upload_dir).mkdir(parents=True, exist_ok=True)
        
        # Generate unique filename to avoid conflicts
        base_name = Path(filename).stem
        extension = Path(filename).suffix
        counter = 1
        file_path = os.path.join(upload_dir, filename)
        
        while os.path.exists(file_path):
            new_filename = f"{base_name}_{counter}{extension}"
            file_path = os.path.join(upload_dir, new_filename)
            counter += 1
        
        # Write file to disk
        with open(file_path, "wb") as f:
            f.write(file_content)
        
        return file_path
    
    @staticmethod
    def analyze_csv_file(file_path: str) -> Dict[str, Any]:
        """Analyze CSV file and return metadata"""
        try:
            # Read the CSV file
            df = pd.read_csv(file_path)
            
            # Basic info
            row_count, column_count = df.shape
            
            # Column analysis
            columns = []
            for col in df.columns:
                col_info = {
                    "name": col,
                    "data_type": str(df[col].dtype),
                    "null_count": int(df[col].isnull().sum()),
                    "unique_count": int(df[col].nunique()),
                    "sample_values": df[col].dropna().head(5).astype(str).tolist()
                }
                columns.append(col_info)
            
            # Data quality metrics
            missing_values_count = int(df.isnull().sum().sum())
            duplicate_rows_count = int(df.duplicated().sum())
            columns_with_nulls = [col for col in df.columns if df[col].isnull().any()]
            
            data_quality = {
                "total_rows": row_count,
                "total_columns": column_count,
                "missing_values_count": missing_values_count,
                "duplicate_rows_count": duplicate_rows_count,
                "columns_with_nulls": columns_with_nulls,
                "data_types": {col: str(dtype) for col, dtype in df.dtypes.items()}
            }
            
            return {
                "row_count": row_count,
                "column_count": column_count,
                "columns": columns,
                "data_quality": data_quality,
                "status": DatasetStatus.READY,
                "error_message": None
            }
            
        except Exception as e:
            return {
                "row_count": None,
                "column_count": None,
                "columns": [],
                "data_quality": {},
                "status": DatasetStatus.ERROR,
                "error_message": str(e)
            }
    
    @staticmethod
    def analyze_excel_file(file_path: str) -> Dict[str, Any]:
        """Analyze Excel file and return metadata"""
        try:
            # Read the Excel file (first sheet)
            df = pd.read_excel(file_path, sheet_name=0)
            
            # Basic info
            row_count, column_count = df.shape
            
            # Column analysis
            columns = []
            for col in df.columns:
                col_info = {
                    "name": col,
                    "data_type": str(df[col].dtype),
                    "null_count": int(df[col].isnull().sum()),
                    "unique_count": int(df[col].nunique()),
                    "sample_values": df[col].dropna().head(5).astype(str).tolist()
                }
                columns.append(col_info)
            
            # Data quality metrics
            missing_values_count = int(df.isnull().sum().sum())
            duplicate_rows_count = int(df.duplicated().sum())
            columns_with_nulls = [col for col in df.columns if df[col].isnull().any()]
            
            data_quality = {
                "total_rows": row_count,
                "total_columns": column_count,
                "missing_values_count": missing_values_count,
                "duplicate_rows_count": duplicate_rows_count,
                "columns_with_nulls": columns_with_nulls,
                "data_types": {col: str(dtype) for col, dtype in df.dtypes.items()}
            }
            
            return {
                "row_count": row_count,
                "column_count": column_count,
                "columns": columns,
                "data_quality": data_quality,
                "status": DatasetStatus.READY,
                "error_message": None
            }
            
        except Exception as e:
            return {
                "row_count": None,
                "column_count": None,
                "columns": [],
                "data_quality": {},
                "status": DatasetStatus.ERROR,
                "error_message": str(e)
            }
    
    @classmethod
    def process_file(cls, file_path: str, file_type: DatasetType) -> Dict[str, Any]:
        """Process file based on its type"""
        if file_type == DatasetType.CSV:
            return cls.analyze_csv_file(file_path)
        elif file_type == DatasetType.EXCEL:
            return cls.analyze_excel_file(file_path)
        else:
            # For unsupported types, return basic info
            return {
                "row_count": None,
                "column_count": None,
                "columns": [],
                "data_quality": {},
                "status": DatasetStatus.READY,
                "error_message": None
            }