import pandas as pd
import numpy as np
from typing import Dict, Any, List, Optional, Tuple, Union
from sklearn.preprocessing import StandardScaler, MinMaxScaler, RobustScaler
from sklearn.ensemble import IsolationForest
from sklearn.neighbors import LocalOutlierFactor
from sklearn.impute import SimpleImputer, KNNImputer
from sklearn.experimental import enable_iterative_imputer
from sklearn.impute import IterativeImputer
from rapidfuzz import fuzz, process
import re
from datetime import datetime
import logging
from enum import Enum
import os
import yaml
from pathlib import Path
import warnings
warnings.filterwarnings('ignore')

from ..schemas.cleaning import MissingValueRequest,DuplicateRequest
from ..models.dataset import Dataset, DatasetStatus
from ..core.config import settings

logger = logging.getLogger(__name__)


class CleaningMethod(str, Enum):
    """Data cleaning methods"""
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


class OutlierMethod(str, Enum):
    """Outlier detection methods"""
    IQR = "iqr"
    Z_SCORE = "z_score"
    MODIFIED_Z_SCORE = "modified_z_score"
    ISOLATION_FOREST = "isolation_forest"
    LOCAL_OUTLIER_FACTOR = "lof"
    DBSCAN = "dbscan"
    ENSEMBLE = "ensemble"


class ScalingMethod(str, Enum):
    """Data scaling methods"""
    STANDARD = "standard"
    MINMAX = "minmax"
    ROBUST = "robust"


class DataCleaningService:
    """
    Upgraded comprehensive data cleaning service with:
    - Text data preservation
    - Performance optimizations
    - Automatic chunking for large files
    - Backup/rollback system
    - Advanced imputation methods
    """
    
    def __init__(self, config_path: Optional[str] = None):
        self.cleaning_history = []
        self.original_data = None
        self.current_data = None
        self.backup_data = None
        self.metadata = {
            'original_dtypes': {},
            'conversions': {},
            'data_loss_events': []
        }
        
        # Load configuration
        self.config = self._load_config(config_path)
        
        # Chunking settings
        self.chunk_threshold_mb = self.config.get('chunk_threshold_mb', 100)
        self.chunk_size = self.config.get('default_chunk_size', 10000)

    def _load_config(self, config_path: Optional[str]) -> Dict:
        """Load configuration from YAML file"""
        default_config = {
            'chunk_threshold_mb': 100,
            'default_chunk_size': 10000,
            'fuzzy_match_threshold': 0.85,
            'outlier_contamination': 0.1,
            'knn_neighbors': 5,
            'conversion_success_threshold': 0.9,
            'backup_enabled': True,
            'max_unique_for_categorical': 0.1,
            'text_similarity_threshold': 0.8,
            'iqr_multiplier': 1.5,
            'z_score_threshold': 3.0,
            'modified_z_threshold': 3.5
        }
        
        if config_path and os.path.exists(config_path):
            try:
                with open(config_path, 'r') as f:
                    user_config = yaml.safe_load(f)
                    default_config.update(user_config)
                logger.info(f"Loaded config from {config_path}")
            except Exception as e:
                logger.warning(f"Could not load config: {e}, using defaults")
        
        return default_config

    def _convert_to_serializable(self, obj: Any) -> Any:
        """Recursively convert NumPy/Pandas types to Python native types"""
        if obj is None:
            return None
        
        if isinstance(obj, np.dtype):
            return str(obj)
        
        if isinstance(obj, (np.integer, np.signedinteger)):
            return int(obj)
        if isinstance(obj, (np.floating, np.float64)):
            return float(obj)
        if isinstance(obj, np.bool_):
            return bool(obj)
        if isinstance(obj, np.ndarray):
            return obj.tolist()
        
        if isinstance(obj, pd.Series):
            return obj.tolist()
        if isinstance(obj, pd.Timestamp):
            return obj.isoformat()
        if isinstance(obj, pd.Timedelta):
            return str(obj)
        
        if isinstance(obj, dict):
            return {
                self._convert_to_serializable(key): self._convert_to_serializable(value) 
                for key, value in obj.items()
            }
        
        if isinstance(obj, (list, tuple)):
            return [self._convert_to_serializable(item) for item in obj]
        
        if isinstance(obj, set):
            return [self._convert_to_serializable(item) for item in obj]
        
        return obj

    def _get_file_size_mb(self, file_path: str) -> float:
        """Get file size in megabytes"""
        return os.path.getsize(file_path) / (1024 * 1024)

    def _should_use_chunking(self, file_path: str, force_chunk: Optional[bool] = None) -> bool:
        """Determine if chunking should be used"""
        if force_chunk is not None:
            return force_chunk
        
        file_size_mb = self._get_file_size_mb(file_path)
        return file_size_mb > self.chunk_threshold_mb

    # Module 1: Enhanced Data Load & Inspection
    def load_and_inspect_data(
        self, 
        dataset, 
        use_chunks: Optional[bool] = None,
        chunk_size: Optional[int] = None
    ) -> Dict[str, Any]:
        """
        Enhanced data loading with automatic chunking and comprehensive profiling
        
        Args:
            dataset: Dataset object or dict from MongoDB
            use_chunks: Force chunking (None=auto, True=force, False=disable)
            chunk_size: Custom chunk size (default from config)
        """
        try:
            logger.debug("Enhanced data loading starting...")
            
            # Handle both Dataset object and dict from MongoDB
            if isinstance(dataset, dict):
                file_type = dataset.get('file_type', '').lower()
                file_path = dataset.get('file_path', '')
            else:
                file_type = dataset.file_type.value if hasattr(dataset.file_type, 'value') else str(dataset.file_type)
                file_path = dataset.file_path
            
            # Determine chunking strategy
            use_chunking = self._should_use_chunking(file_path, use_chunks)
            chunk_size = chunk_size or self.chunk_size
            
            file_size_mb = self._get_file_size_mb(file_path)
            logger.info(f"File size: {file_size_mb:.2f}MB, Chunking: {use_chunking}")
            
            # Load data
            if use_chunking:
                df = self._load_data_chunked(file_path, file_type, chunk_size)
            else:
                df = self._load_data_normal(file_path, file_type)
            
            # Store original data and metadata
            self.original_data = df.copy()
            self.current_data = df.copy()
            self.metadata['original_dtypes'] = df.dtypes.to_dict()
            
            # Comprehensive profiling
            profile = {
                "basic_info": self._get_basic_info(df),
                "schema_info": self._detect_schema(df),
                "encoding_info": self._validate_encoding(file_path),
                "structure_analysis": self._analyze_structure(df),
                "data_types": self._analyze_data_types(df),
                "missing_patterns": self._analyze_missing_patterns(df),
                "duplicate_analysis": self._analyze_duplicates(df),
                "text_analysis": self._analyze_text_columns(df),
                "loading_method": "chunked" if use_chunking else "normal",
                "file_size_mb": file_size_mb
            }

            recommendations = self._generate_cleaning_recommendations(profile)
            
            result = {
                "status": "success",
                "profile": self._convert_to_serializable(profile),
                "recommendations": self._convert_to_serializable(recommendations)
            }
            return result
            
        except Exception as e:
            logger.error(f"Error in data inspection: {str(e)}")
            return {
                "status": "error",
                "error": str(e),
                "profile": None,
                "recommendations": []
            }

    def _load_data_normal(self, file_path: str, file_type: str) -> pd.DataFrame:
        """Load data normally (fast path for small files)"""
        if file_type == "csv":
            return pd.read_csv(file_path, low_memory=False)
        elif file_type in ["excel", "xlsx", "xls"]:
            return pd.read_excel(file_path)
        else:
            raise ValueError(f"Unsupported file type: {file_type}")

    def _load_data_chunked(self, file_path: str, file_type: str, chunk_size: int) -> pd.DataFrame:
        """Load data in chunks for large files"""
        logger.info(f"Loading file in chunks of {chunk_size} rows...")
        
        if file_type == "csv":
            chunks = []
            for i, chunk in enumerate(pd.read_csv(file_path, chunksize=chunk_size, low_memory=False)):
                chunks.append(chunk)
                if (i + 1) % 10 == 0:
                    logger.info(f"Loaded {(i + 1) * chunk_size} rows...")
            
            df = pd.concat(chunks, ignore_index=True)
            logger.info(f"Total rows loaded: {len(df)}")
            return df
        
        elif file_type in ["excel", "xlsx", "xls"]:
            # Excel doesn't support chunking, load normally but warn
            logger.warning("Excel files don't support chunking, loading entire file...")
            return pd.read_excel(file_path)
        
        else:
            raise ValueError(f"Unsupported file type: {file_type}")

    def _analyze_text_columns(self, df: pd.DataFrame) -> Dict[str, Any]:
        """Analyze text columns to prevent data loss"""
        text_cols = df.select_dtypes(include=['object']).columns
        text_analysis = {}
        
        for col in text_cols:
            sample_values = df[col].dropna().head(100).tolist()
            
            # Detect patterns
            has_mixed_alphanum = any(bool(re.search(r'[a-zA-Z]', str(v)) and re.search(r'\d', str(v))) for v in sample_values)
            has_special_chars = any(bool(re.search(r'[^a-zA-Z0-9\s]', str(v))) for v in sample_values)
            avg_length = df[col].astype(str).str.len().mean()
            
            # Check if looks like numeric but has text
            looks_numeric = sum(1 for v in sample_values if str(v).replace('.', '').replace('-', '').isdigit()) / len(sample_values) if sample_values else 0
            
            text_analysis[col] = {
                "has_mixed_alphanum": has_mixed_alphanum,
                "has_special_chars": has_special_chars,
                "avg_length": float(avg_length),
                "looks_numeric_percentage": float(looks_numeric * 100),
                "unique_ratio": df[col].nunique() / len(df),
                "recommended_preservation": has_mixed_alphanum or has_special_chars or looks_numeric < 0.95
            }
        
        return text_analysis

    def _get_basic_info(self, df: pd.DataFrame) -> Dict[str, Any]:
        """Get basic dataset information"""
        dtypes_count = df.dtypes.value_counts().to_dict()
        dtypes_count_serializable = {str(k): int(v) for k, v in dtypes_count.items()}
        
        return {
            "rows": int(len(df)),
            "columns": int(len(df.columns)),
            "memory_usage": int(df.memory_usage(deep=True).sum()),
            "dtypes_count": dtypes_count_serializable,
            "null_count": int(df.isnull().sum().sum()),
            "duplicate_count": int(df.duplicated().sum())
        }

    def _detect_schema(self, df: pd.DataFrame) -> Dict[str, Any]:
        """Enhanced schema detection with safer type inference"""
        schema = {}
        for col in df.columns:
            col_data = df[col].dropna()
            schema[col] = {
                "inferred_type": self._infer_column_type_safe(col_data, col),
                "current_dtype": str(df[col].dtype),
                "unique_count": int(df[col].nunique()),
                "null_percentage": float((df[col].isnull().sum() / len(df)) * 100),
                "sample_values": col_data.head(5).tolist()
            }
        return schema

    def _infer_column_type_safe(self, series: pd.Series, col_name: str) -> str:
        """
        SAFER type inference that preserves text data
        Checks patterns BEFORE attempting conversions
        """
        if series.empty:
            return "unknown"
        
        # Get sample for pattern analysis
        sample = series.head(min(1000, len(series)))
        sample_str = sample.astype(str)
        
        # Pattern-based detection FIRST (prevents data loss)
        
        # 1. Check for ID patterns (preserve as text)
        id_patterns = [
            r'^[A-Z]{2,5}-\d+$',  # EMP-001, CUST-123
            r'^\d{3}-\d{2}-\d{4}$',  # SSN format
            r'^[A-Z0-9]{8,}$',  # Long alphanumeric IDs
        ]

        datetime_keywords = ['date', 'time', 'datetime', 'timestamp', 'created', 'updated', 'modified', 'joined']
        col_lower = col_name.lower()
        likely_datetime = any(keyword in col_lower for keyword in datetime_keywords)
    
        if any(sample_str.str.match(pattern, na=False).sum() / len(sample) > 0.7 for pattern in id_patterns):
            return "text_id"
        
        # 2. Check for email
        if sample_str.str.contains(r'@.*\.', na=False, regex=True).sum() / len(sample) > 0.7:
            return "email"
        
        # 3. Check for phone
        if sample_str.str.match(r'^\+?[\d\s\-\(\)]{10,}$', na=False).sum() / len(sample) > 0.7:
            return "phone"
        
        # 4. Check for URLs
        if sample_str.str.contains(r'http[s]?://', na=False, regex=True).sum() / len(sample) > 0.5:
            return "url"
        
        # 5. Check for mixed alphanumeric (addresses, product codes)
        mixed_alphanum = sample_str.str.contains(r'[a-zA-Z]', na=False, regex=True) & \
                        sample_str.str.contains(r'\d', na=False, regex=True)
        if mixed_alphanum.sum() / len(sample) > 0.5:
            return "text_mixed"
        
        # 6. Try boolean BEFORE numeric
        unique_vals = sample.unique()
        if len(unique_vals) <= 2:
            bool_values = {'true', 'false', '1', '0', 'yes', 'no', 'y', 'n', 't', 'f'}
            if all(str(v).lower() in bool_values for v in unique_vals):
                return "boolean"
        
        # 7. Try numeric FIRST (BEFORE datetime) - FIXED ORDER
        has_letters = sample_str.str.contains(r'[a-zA-Z]', na=False, regex=True).any()
        if not has_letters:
            try:
                converted = pd.to_numeric(sample, errors='coerce')
                success_rate = converted.notna().sum() / len(sample)
                if success_rate > self.config['conversion_success_threshold']:
                    if (converted % 1 == 0).all():
                        return "integer"
                    else:
                        return "float"
            except:
                pass

        # 8. Try datetime AFTER numeric (with stricter validation)
        try:
            converted = pd.to_datetime(sample, errors='coerce', dayfirst=True)
            success_rate = converted.notna().sum() / len(sample)
            threshold = 0.6 if likely_datetime else 0.8
            
            if success_rate > threshold:
                # NEW: Validate date ranges are reasonable
                valid_dates = converted.dropna()
                if len(valid_dates) > 0:
                    min_year = valid_dates.min().year
                    max_year = valid_dates.max().year
                    
                    # Only accept if dates are in reasonable range (1900-2100)
                    if 1900 <= min_year and max_year <= 2100:
                        return "datetime"
        except:
            pass
        
        # 9. Check for categorical
        unique_ratio = series.nunique() / len(series)
        if unique_ratio < self.config['max_unique_for_categorical']:
            return "categorical"
        
        # Default: keep as text
        return "text"

    def _validate_encoding(self, file_path: str) -> Dict[str, Any]:
        """Validate file encoding"""
        try:
            import chardet
            with open(file_path, 'rb') as f:
                raw_data = f.read(10000)
                result = chardet.detect(raw_data)
            return {
                "detected_encoding": result.get('encoding', 'unknown'),
                "confidence": float(result.get('confidence', 0)),
                "is_valid": result.get('confidence', 0) > 0.8
            }
        except Exception as e:
            return {
                "detected_encoding": "unknown",
                "confidence": 0.0,
                "is_valid": False,
                "error": str(e)
            }

    def _analyze_structure(self, df: pd.DataFrame) -> Dict[str, Any]:
        """Analyze data structure patterns"""
        return {
            "has_header": self._detect_header(df),
            "has_index": self._detect_index_column(df),
            "column_naming_pattern": self._analyze_column_names(df),
            "data_consistency": self._check_data_consistency(df)
        }

    def _detect_header(self, df: pd.DataFrame) -> bool:
        """Detect if first row is likely a header"""
        if len(df) < 2:
            return True
        
        first_row_types = [type(val).__name__ for val in df.iloc[0]]
        second_row_types = [type(val).__name__ for val in df.iloc[1]]
        
        first_str_count = first_row_types.count('str')
        second_str_count = second_row_types.count('str')
        
        return first_str_count > second_str_count

    def _detect_index_column(self, df: pd.DataFrame) -> bool:
        """Detect if there's a potential index column"""
        for col in df.columns:
            if df[col].nunique() == len(df) and df[col].dtype in ['int64', 'object']:
                return True
        return False

    def _analyze_column_names(self, df: pd.DataFrame) -> Dict[str, Any]:
        """Analyze column naming patterns"""
        cols = df.columns.tolist()
        return {
            "has_spaces": any(' ' in str(col) for col in cols),
            "has_special_chars": any(not str(col).replace('_', '').replace(' ', '').isalnum() for col in cols),
            "naming_convention": self._detect_naming_convention(cols),
            "duplicate_names": len(cols) != len(set(cols))
        }

    def _detect_naming_convention(self, columns: List[str]) -> str:
        """Detect naming convention used"""
        cols_str = [str(col) for col in columns]
        snake_case = sum(1 for col in cols_str if '_' in col and col.islower())
        camel_case = sum(1 for col in cols_str if any(c.isupper() for c in col[1:]) and '_' not in col)
        pascal_case = sum(1 for col in cols_str if len(col) > 0 and col[0].isupper() and any(c.isupper() for c in col[1:]))
        
        total = len(columns)
        if total == 0:
            return "unknown"
        if snake_case / total > 0.7:
            return "snake_case"
        elif camel_case / total > 0.7:
            return "camelCase"
        elif pascal_case / total > 0.7:
            return "PascalCase"
        else:
            return "mixed"

    def _check_data_consistency(self, df: pd.DataFrame) -> Dict[str, Any]:
        """Check for data consistency issues"""
        issues = []
        
        for col in df.columns:
            if df[col].dtype == 'object':
                types = df[col].dropna().apply(type).unique()
                if len(types) > 1:
                    issues.append(f"Column '{col}' has mixed data types")
        
        return {
            "consistency_issues": issues,
            "is_consistent": len(issues) == 0
        }

    def _analyze_data_types(self, df: pd.DataFrame) -> Dict[str, Any]:
        """Analyze current vs optimal data types"""
        type_analysis = {}
        
        for col in df.columns:
            current_type = str(df[col].dtype)
            optimal_type = self._infer_column_type_safe(df[col].dropna(), col)
            
            type_analysis[col] = {
                "current": current_type,
                "optimal": optimal_type,
                "needs_conversion": current_type != optimal_type,
                "memory_impact": self._estimate_memory_impact(df[col], optimal_type)
            }
        
        return type_analysis

    def _estimate_memory_impact(self, series: pd.Series, target_type: str) -> Dict[str, Any]:
        """Estimate memory impact of type conversion"""
        current_memory = series.memory_usage(deep=True)
        
        type_memory_map = {
            "integer": 8,
            "float": 8,
            "boolean": 1,
            "categorical": 4,
            "datetime": 8,
            "text": current_memory / len(series) if len(series) > 0 else 8
        }
        
        estimated_memory = len(series) * type_memory_map.get(target_type, 8)
        
        return {
            "current_bytes": int(current_memory),
            "estimated_bytes": int(estimated_memory),
            "reduction_percentage": float(((current_memory - estimated_memory) / current_memory) * 100) if current_memory > 0 else 0
        }

    def _analyze_missing_patterns(self, df: pd.DataFrame) -> Dict[str, Any]:
        """Analyze missing value patterns"""
        missing_info = {}
        
        for col in df.columns:
            null_count = df[col].isnull().sum()
            if null_count > 0:
                missing_info[col] = {
                    "count": int(null_count),
                    "percentage": float((null_count / len(df)) * 100),
                    "pattern": self._detect_missing_pattern(df[col])
                }
        
        # Analyze missing value correlations
        if len(missing_info) > 1:
            missing_corr = df.isnull().corr()
            high_corr_pairs = []
            
            for i in range(len(missing_corr.columns)):
                for j in range(i+1, len(missing_corr.columns)):
                    corr_val = missing_corr.iloc[i, j]
                    if abs(corr_val) > 0.5:
                        high_corr_pairs.append({
                            "col1": missing_corr.columns[i],
                            "col2": missing_corr.columns[j],
                            "correlation": float(corr_val)
                        })
        else:
            high_corr_pairs = []
        
        total_cells = len(df) * len(df.columns)
        total_missing = df.isnull().sum().sum()
        
        return {
            "column_missing": missing_info,
            "missing_correlations": high_corr_pairs,
            "total_missing_percentage": float((total_missing / total_cells) * 100) if total_cells > 0 else 0
        }

    def _detect_missing_pattern(self, series: pd.Series) -> str:
        """Detect pattern in missing values"""
        null_positions = series.isnull()
        
        if null_positions.sum() == 0:
            return "none"
        elif null_positions.all():
            return "all_missing"
        elif null_positions[:len(null_positions)//2].sum() > null_positions[len(null_positions)//2:].sum() * 1.5:
            return "missing_at_start"
        elif null_positions[len(null_positions)//2:].sum() > null_positions[:len(null_positions)//2].sum() * 1.5:
            return "missing_at_end"
        else:
            return "random"

    def _analyze_duplicates(self, df: pd.DataFrame) -> Dict[str, Any]:
        """Analyze duplicate patterns"""
        total_duplicates = df.duplicated().sum()
        
        if total_duplicates == 0:
            return {
                "total_duplicates": 0,
                "duplicate_percentage": 0.0,
                "duplicate_patterns": []
            }
        
        duplicate_patterns = []
        
        # Check for duplicates in subsets of columns (limit for performance)
        from itertools import combinations
        for i in range(1, min(len(df.columns), 4)):
            for cols in list(combinations(df.columns, i))[:10]:  # Limit combinations
                subset_dups = df.duplicated(subset=list(cols)).sum()
                if subset_dups > 0:
                    duplicate_patterns.append({
                        "columns": list(cols),
                        "count": int(subset_dups),
                        "percentage": float((subset_dups / len(df)) * 100)
                    })
        
        return {
            "total_duplicates": int(total_duplicates),
            "duplicate_percentage": float((total_duplicates / len(df)) * 100),
            "duplicate_patterns": duplicate_patterns[:10]
        }

    def _generate_cleaning_recommendations(self, profile: Dict[str, Any]) -> List[Dict[str, Any]]:
        """
        Generate comprehensive, prioritized cleaning recommendations with actionable steps.
        
        Improvements:
        - Prioritized recommendations with execution order
        - Specific method suggestions based on data characteristics
        - Automated config generation for each recommendation
        - Context-aware suggestions considering data size and patterns
        - Comprehensive coverage of all cleaning aspects
        """
        recommendations = []
        
        # Safe profile data extraction with defaults
        basic_info = profile.get("basic_info", {})
        text_analysis = profile.get("text_analysis", {})
        missing_patterns = profile.get("missing_patterns", {})
        duplicate_analysis = profile.get("duplicate_analysis", {})
        data_types = profile.get("data_types", {})
        structure_analysis = profile.get("structure_analysis", {})
        encoding_info = profile.get("encoding_info", {})
        
        dataset_rows = basic_info.get("rows", 0)
        dataset_cols = basic_info.get("columns", 0)
        is_large_dataset = dataset_rows > 100000
        
        # ============================================================
        # 1. CRITICAL: Text Preservation Warnings (Priority 1)
        # ============================================================
        for col, info in text_analysis.items():
            if info.get("recommended_preservation"):
                recommendations.append({
                    "priority": 1,
                    "type": "text_preservation",
                    "severity": "critical",
                    "column": col,
                    "issue": f"Column contains mixed alphanumeric data (avg length: {info.get('avg_length', 0):.0f} chars)",
                    "suggestion": "Preserve original values before any type conversions to prevent data loss",
                    "auto_config": {
                        "operation": "data_types",
                        "preserve_originals": True,
                        "skip_columns": [col]
                    },
                    "impact": "High - Prevents irreversible data loss",
                    "estimated_time": "Instant"
                })
        
        # ============================================================
        # 2. CRITICAL: Encoding Issues (Priority 1)
        # ============================================================
        if not encoding_info.get("is_valid", True):
            recommendations.append({
                "priority": 1,
                "type": "encoding",
                "severity": "critical",
                "issue": f"File encoding detected as {encoding_info.get('detected_encoding', 'unknown')} with low confidence",
                "suggestion": "Standardize encoding to UTF-8 before processing",
                "auto_config": {
                    "operation": "text_standardization",
                    "operations": ["standardize_encoding"]
                },
                "impact": "High - Prevents character corruption",
                "estimated_time": "Fast (< 1 min)"
            })
        
        # ============================================================
        # 3. HIGH: Structure Issues (Priority 2)
        # ============================================================
        column_naming = structure_analysis.get("column_naming_pattern", {})
        
        if column_naming.get("has_spaces") or column_naming.get("has_special_chars"):
            recommendations.append({
                "priority": 2,
                "type": "structure",
                "severity": "high",
                "issue": "Column names contain spaces or special characters",
                "suggestion": "Standardize column names to snake_case for better compatibility",
                "auto_config": {
                    "operation": "standardize_column_names",
                    "naming_convention": "snake_case"
                },
                "impact": "Medium - Improves code readability and prevents parsing errors",
                "estimated_time": "Instant"
            })
        
        if column_naming.get("duplicate_names"):
            recommendations.append({
                "priority": 1,
                "type": "structure",
                "severity": "critical",
                "issue": "Dataset contains duplicate column names",
                "suggestion": "Rename duplicate columns with numeric suffixes",
                "auto_config": {
                    "operation": "fix_duplicate_columns"
                },
                "impact": "High - Required for data integrity",
                "estimated_time": "Instant"
            })
        
        # ============================================================
        # 4. MISSING VALUES - Context-Aware Recommendations (Priority 3)
        # ============================================================
        missing_info = missing_patterns.get("column_missing", {})
        total_missing_pct = missing_patterns.get("total_missing_percentage", 0)
        
        if total_missing_pct > 30:
            recommendations.append({
                "priority": 3,
                "type": "missing_values",
                "severity": "high",
                "issue": f"Dataset has {total_missing_pct:.1f}% missing values overall",
                "suggestion": "Review data collection process - high missingness may indicate systematic issues",
                "impact": "High - May require data re-collection",
                "estimated_time": "Manual review required"
            })
        
        for col, info in missing_info.items():
            pct = info["percentage"]
            pattern = info.get("pattern", "random")
            
            # Different strategies based on missingness percentage and pattern
            if pct > 70:
                recommendations.append({
                    "priority": 3,
                    "type": "missing_values",
                    "severity": "high",
                    "column": col,
                    "issue": f"Column has {pct:.1f}% missing values",
                    "suggestion": "Consider dropping this column - too sparse for reliable imputation",
                    "auto_config": {
                        "operation": "missing_values",
                        "method": "drop",
                        "columns": [col]
                    },
                    "impact": f"Low - Column provides minimal information ({100-pct:.1f}% coverage)",
                    "estimated_time": "Instant"
                })
            
            elif pct > 40:
                # Suggest MICE for moderate missingness
                recommendations.append({
                    "priority": 4,
                    "type": "missing_values",
                    "severity": "medium",
                    "column": col,
                    "issue": f"Column has {pct:.1f}% missing values with '{pattern}' pattern",
                    "suggestion": "Use MICE (Multiple Imputation) for robust handling of moderate missingness",
                    "auto_config": {
                        "operation": "missing_values",
                        "method": "fill_mice",
                        "columns": [col],
                        "create_backup": True
                    },
                    "impact": "Medium - Preserves data while handling uncertainty",
                    "estimated_time": "Moderate (2-5 min)" if is_large_dataset else "Fast (< 1 min)"
                })
            
            elif pct > 10:
                # Pattern-specific recommendations for low missingness
                dtype = data_types.get(col, {}).get("optimal", "unknown")
                
                if dtype in ["integer", "float"]:
                    if pattern == "missing_at_end":
                        method = "fill_forward"
                        explanation = "Forward fill appropriate for time-series pattern"
                    elif pattern == "missing_at_start":
                        method = "fill_backward"
                        explanation = "Backward fill appropriate for leading missingness"
                    else:
                        method = "fill_median"
                        explanation = "Median imputation robust to outliers"
                else:
                    method = "fill_mode"
                    explanation = "Mode imputation suitable for categorical data"
                
                recommendations.append({
                    "priority": 5,
                    "type": "missing_values",
                    "severity": "low",
                    "column": col,
                    "issue": f"Column has {pct:.1f}% missing values",
                    "suggestion": f"{explanation}",
                    "auto_config": {
                        "operation": "missing_values",
                        "method": method,
                        "columns": [col],
                        "create_backup": True
                    },
                    "impact": "Low - Minor data quality improvement",
                    "estimated_time": "Fast (< 1 min)"
                })
        
        # ============================================================
        # 5. DUPLICATES - Smart Recommendations (Priority 4)
        # ============================================================
        dup_pct = duplicate_analysis.get("duplicate_percentage", 0)
        dup_patterns = duplicate_analysis.get("duplicate_patterns", [])
        
        if dup_pct > 20:
            recommendations.append({
                "priority": 4,
                "type": "duplicates",
                "severity": "high",
                "issue": f"Dataset has {dup_pct:.1f}% duplicate rows - unusually high",
                "suggestion": "Investigate source of duplicates before removal - may indicate data collection issue",
                "impact": "High - May require process review",
                "estimated_time": "Manual review required"
            })
        
        elif dup_pct > 5:
            # Check if text columns exist for fuzzy matching
            has_text_cols = any(
                data_types.get(col, {}).get("optimal", "").startswith("text")
                for col in data_types.keys()
            )
            
            recommendations.append({
                "priority": 4,
                "type": "duplicates",
                "severity": "medium",
                "issue": f"Dataset has {dup_pct:.1f}% duplicate rows",
                "suggestion": "Remove duplicates with fuzzy matching for text columns" if has_text_cols else "Remove exact duplicates",
                "auto_config": {
                    "operation": "duplicates",
                    "keep": "first",
                    "use_fuzzy": has_text_cols,
                    "similarity_threshold": 0.85
                },
                "impact": f"Medium - Removes ~{int(dataset_rows * dup_pct / 100)} redundant rows",
                "estimated_time": "Moderate (1-3 min)" if is_large_dataset else "Fast (< 1 min)"
            })
        
        # Subset duplicate patterns
        if dup_patterns:
            top_pattern = max(dup_patterns, key=lambda x: x.get("percentage", 0))
            if top_pattern.get("percentage", 0) > 10:
                recommendations.append({
                    "priority": 5,
                    "type": "duplicates",
                    "severity": "low",
                    "columns": top_pattern.get("columns", []),
                    "issue": f"Columns {top_pattern['columns']} have {top_pattern['percentage']:.1f}% duplicates",
                    "suggestion": "Consider if these columns should have unique constraints",
                    "impact": "Low - Data model clarification",
                    "estimated_time": "Manual review"
                })
        
        # ============================================================
        # 6. DATA TYPE OPTIMIZATION (Priority 6)
        # ============================================================
        type_conversion_savings = 0
        convertible_cols = []
        
        for col, info in data_types.items():
            if info.get("needs_conversion", False) and not info['optimal'].startswith('text'):
                memory_impact = info.get("memory_impact", {})
                reduction_pct = memory_impact.get("reduction_percentage", 0)
                
                if reduction_pct > 10:  # Only recommend if significant savings
                    type_conversion_savings += memory_impact.get("current_bytes", 0) - memory_impact.get("estimated_bytes", 0)
                    convertible_cols.append(col)
        
        if convertible_cols:
            total_savings_mb = type_conversion_savings / (1024 * 1024)
            recommendations.append({
                "priority": 6,
                "type": "data_types",
                "severity": "low",
                "columns": convertible_cols[:5],  # Show first 5
                "issue": f"{len(convertible_cols)} columns can be optimized (save ~{total_savings_mb:.1f} MB)",
                "suggestion": "Convert data types to reduce memory usage and improve performance",
                "auto_config": {
                    "operation": "data_types",
                    "auto_convert": True,
                    "test_conversion": True,
                    "create_backup": True
                },
                "impact": f"Low - Memory reduction: {total_savings_mb:.1f} MB",
                "estimated_time": "Fast (< 1 min)"
            })
        
        # ============================================================
        # 7. OUTLIERS (Priority 7)
        # ============================================================
        # Check for numeric columns with high variance
        numeric_cols_count = sum(
            1 for info in data_types.values()
            if info.get("optimal") in ["integer", "float"]
        )
        
        if numeric_cols_count > 0:
            recommendations.append({
                "priority": 7,
                "type": "outliers",
                "severity": "low",
                "issue": f"Dataset has {numeric_cols_count} numeric columns - outlier detection recommended",
                "suggestion": "Use ensemble outlier detection for robust identification across multiple methods",
                "auto_config": {
                    "operation": "outliers",
                    "method": "ensemble",
                    "action": "flag",
                    "create_backup": True
                },
                "impact": "Low - Improved data quality insights",
                "estimated_time": "Moderate (2-5 min)" if is_large_dataset else "Fast (< 1 min)"
            })
        
        # ============================================================
        # 8. TEXT STANDARDIZATION (Priority 8)
        # ============================================================
        text_cols = [
            col for col, info in data_types.items()
            if info.get("optimal", "").startswith("text") or info.get("optimal") == "categorical"
        ]
        
        if text_cols:
            recommendations.append({
                "priority": 8,
                "type": "text_standardization",
                "severity": "low",
                "columns": text_cols[:3],  # Show first 3
                "issue": f"{len(text_cols)} text/categorical columns may benefit from standardization",
                "suggestion": "Standardize text formatting and consolidate similar categories",
                "auto_config": {
                    "operation": "text_standardization",
                    "columns": text_cols,
                    "operations": ["normalize_case", "trim_whitespace", "consolidate_categories"],
                    "preserve_original": True
                },
                "impact": "Low - Improved consistency and reduced unique values",
                "estimated_time": "Moderate (2-5 min)" if is_large_dataset else "Fast (< 1 min)"
            })
        
        # ============================================================
        # 9. FEATURE ENGINEERING OPPORTUNITIES (Priority 9)
        # ============================================================
        datetime_cols = [
            col for col, info in data_types.items()
            if info.get("optimal") == "datetime"
        ]
        
        if datetime_cols and dataset_rows > 100:
            recommendations.append({
                "priority": 9,
                "type": "feature_engineering",
                "severity": "info",
                "columns": datetime_cols,
                "issue": f"Dataset has {len(datetime_cols)} datetime columns",
                "suggestion": "Extract temporal features (year, month, day, weekday) for analysis",
                "auto_config": {
                    "operation": "feature_engineering",
                    "operations": ["date_features"],
                    "preserve_originals": True
                },
                "impact": "Optional - Enhanced analytical capabilities",
                "estimated_time": "Fast (< 1 min)"
            })
        
        # ============================================================
        # SORT BY PRIORITY AND ADD EXECUTION ORDER
        # ============================================================
        recommendations.sort(key=lambda x: x.get("priority", 99))
        
        for idx, rec in enumerate(recommendations, 1):
            rec["execution_order"] = idx
            rec["can_automate"] = "auto_config" in rec
        
        # Add summary recommendation at the start
        if recommendations:
            summary = {
                "priority": 0,
                "type": "summary",
                "severity": "info",
                "issue": f"Found {len(recommendations)} cleaning recommendations across {len(set(r['type'] for r in recommendations))} categories",
                "suggestion": "Review recommendations in priority order. Items marked as 'can_automate: true' can be executed automatically.",
                "automation_summary": {
                    "total_recommendations": len(recommendations),
                    "automatable": sum(1 for r in recommendations if r.get("can_automate")),
                    "critical_issues": sum(1 for r in recommendations if r.get("severity") == "critical"),
                    "estimated_total_time": self._estimate_total_time(recommendations, is_large_dataset)
                },
                "execution_order": 0
            }
            recommendations.insert(0, summary)
        
        return recommendations


    def _estimate_total_time(self, recommendations: List[Dict], is_large: bool) -> str:
        """Estimate total cleaning time based on recommendations."""
        time_map = {
            "Instant": 0,
            "Fast (< 1 min)": 1,
            "Moderate (1-3 min)": 2,
            "Moderate (2-5 min)": 3.5,
            "Manual review required": 0,
            "Manual review": 0
        }
        
        total_minutes = sum(
            time_map.get(r.get("estimated_time", ""), 0)
            for r in recommendations
            if r.get("can_automate")
        )
        
        if total_minutes < 2:
            return "< 2 minutes"
        elif total_minutes < 10:
            return f"~{int(total_minutes)} minutes"
        else:
            return f"~{int(total_minutes)} minutes (large dataset)"

    # Module 2: Enhanced Missing Value Management with MICE
    def handle_missing_values(
        self, 
        request: MissingValueRequest
    ) -> Dict[str, Any]:
        """
        Enhanced missing value handling with MICE and backup system
        
        Args:
            columns: List of columns to process (None = all columns)
            method: Cleaning method to use
            custom_value: Custom fill value
            create_backup: Whether to create backup before operation
        """
        columns = request.columns
        method = request.method
        custom_value = request.custom_value
        create_backup = request.create_backup

        if self.current_data is None:
            return {"status": "error", "error": "No data loaded"}
        
        try:
            df = self.current_data.copy()
            columns_to_process = columns or df.columns.tolist()
            results = {}
            
            # Create backup if enabled
            if create_backup and self.config['backup_enabled']:
                self.backup_data = df.copy()
            
            for col in columns_to_process:
                if col not in df.columns:
                    continue
                
                missing_count_before = df[col].isnull().sum()
                if missing_count_before == 0:
                    results[col] = {"status": "no_missing", "filled_count": 0}
                    continue
                
                # Backup original column
                backup_col = f"{col}_original_backup"
                if backup_col not in df.columns:
                    df[backup_col] = df[col].copy()
                
                # Apply selected method
                if method == CleaningMethod.DROP:
                    df = df.dropna(subset=[col])
                    results[col] = {
                        "status": "dropped",
                        "dropped_rows": int(missing_count_before),
                        "backup_column": backup_col
                    }
                
                elif method == CleaningMethod.FILL_MEAN:
                    if df[col].dtype in ['int64', 'float64']:
                        fill_value = df[col].mean()
                        df[col].fillna(fill_value, inplace=True)
                        results[col] = {
                            "status": "filled",
                            "method": "mean",
                            "fill_value": float(fill_value),
                            "filled_count": int(missing_count_before),
                            "backup_column": backup_col
                        }
                    else:
                        results[col] = {"status": "error", "error": "Mean not applicable for non-numeric data"}
                
                elif method == CleaningMethod.FILL_MEDIAN:
                    if df[col].dtype in ['int64', 'float64']:
                        fill_value = df[col].median()
                        df[col].fillna(fill_value, inplace=True)
                        results[col] = {
                            "status": "filled",
                            "method": "median",
                            "fill_value": float(fill_value),
                            "filled_count": int(missing_count_before),
                            "backup_column": backup_col
                        }
                    else:
                        results[col] = {"status": "error", "error": "Median not applicable for non-numeric data"}
                
                elif method == CleaningMethod.FILL_MODE:
                    fill_value = df[col].mode().iloc[0] if not df[col].mode().empty else None
                    if fill_value is not None:
                        df[col].fillna(fill_value, inplace=True)
                        results[col] = {
                            "status": "filled",
                            "method": "mode",
                            "fill_value": str(fill_value),
                            "filled_count": int(missing_count_before),
                            "backup_column": backup_col
                        }
                    else:
                        results[col] = {"status": "error", "error": "No mode found"}
                
                elif method == CleaningMethod.FILL_FORWARD:
                    df[col].fillna(method='ffill', inplace=True)
                    remaining_nulls = df[col].isnull().sum()
                    results[col] = {
                        "status": "filled",
                        "method": "forward_fill",
                        "filled_count": int(missing_count_before - remaining_nulls),
                        "backup_column": backup_col
                    }
                
                elif method == CleaningMethod.FILL_BACKWARD:
                    df[col].fillna(method='bfill', inplace=True)
                    remaining_nulls = df[col].isnull().sum()
                    results[col] = {
                        "status": "filled",
                        "method": "backward_fill",
                        "filled_count": int(missing_count_before - remaining_nulls),
                        "backup_column": backup_col
                    }
                
                elif method == CleaningMethod.FILL_INTERPOLATE:
                    if df[col].dtype in ['int64', 'float64']:
                        df[col].interpolate(inplace=True)
                        remaining_nulls = df[col].isnull().sum()
                        results[col] = {
                            "status": "filled",
                            "method": "interpolate",
                            "filled_count": int(missing_count_before - remaining_nulls),
                            "backup_column": backup_col
                        }
                    else:
                        results[col] = {"status": "error", "error": "Interpolation not applicable for non-numeric data"}
                
                elif method == CleaningMethod.FILL_KNN:
                    if df[col].dtype in ['int64', 'float64']:
                        numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
                        if len(numeric_cols) > 1:
                            imputer = KNNImputer(n_neighbors=self.config['knn_neighbors'])
                            df[numeric_cols] = imputer.fit_transform(df[numeric_cols])
                            results[col] = {
                                "status": "filled",
                                "method": "knn",
                                "filled_count": int(missing_count_before),
                                "neighbors": self.config['knn_neighbors'],
                                "backup_column": backup_col
                            }
                        else:
                            results[col] = {"status": "error", "error": "Not enough numeric columns for KNN"}
                    else:
                        results[col] = {"status": "error", "error": "KNN not applicable for non-numeric data"}
                
                elif method == CleaningMethod.FILL_MICE:
                    # Advanced MICE imputation
                    if df[col].dtype in ['int64', 'float64']:
                        numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
                        if len(numeric_cols) > 1:
                            imputer = IterativeImputer(
                                max_iter=10,
                                random_state=42,
                                estimator=None  # Uses BayesianRidge by default
                            )
                            df[numeric_cols] = imputer.fit_transform(df[numeric_cols])
                            results[col] = {
                                "status": "filled",
                                "method": "mice",
                                "filled_count": int(missing_count_before),
                                "backup_column": backup_col
                            }
                        else:
                            results[col] = {"status": "error", "error": "Not enough numeric columns for MICE"}
                    else:
                        results[col] = {"status": "error", "error": "MICE not applicable for non-numeric data"}
                
                elif method == CleaningMethod.FILL_CUSTOM:
                    if custom_value is not None:
                        df[col].fillna(custom_value, inplace=True)
                        results[col] = {
                            "status": "filled",
                            "method": "custom",
                            "fill_value": str(custom_value),
                            "filled_count": int(missing_count_before),
                            "backup_column": backup_col
                        }
                    else:
                        results[col] = {"status": "error", "error": "Custom value not provided"}
            
            self.current_data = df
            self.cleaning_history.append({
                "step": "missing_values",
                "method": method.value,
                "columns": columns_to_process,
                "timestamp": datetime.now(),
                "results": results,
                "backup_created": create_backup
            })
            
            return {
                "status": "success",
                "results": self._convert_to_serializable(results),
                "data_shape": df.shape,
                "remaining_nulls": int(df.isnull().sum().sum())
            }
            
        except Exception as e:
            logger.error(f"Error handling missing values: {str(e)}")
            return {"status": "error", "error": str(e)}

    # Module 3: Enhanced Duplicate Detection with Rapidfuzz
    def handle_duplicates(
        self, 
        request: DuplicateRequest
    ) -> Dict[str, Any]:
        """
        Enhanced duplicate handling with vectorized fuzzy matching
        
        Args:
            subset_columns: Columns to check for duplicates
            keep: Which duplicate to keep ('first', 'last', False)
            use_fuzzy: Whether to use fuzzy matching for text columns
            similarity_threshold: Custom similarity threshold (uses config default if None)
        """
        subset_columns = request.subset_columns
        keep = request.keep
        use_fuzzy = request.use_fuzzy
        similarity_threshold = request.similarity_threshold

        if self.current_data is None:
            return {"status": "error", "error": "No data loaded"}
        
        try:
            df = self.current_data.copy()
            initial_rows = len(df)
            similarity_threshold = similarity_threshold or self.config['fuzzy_match_threshold']
            
            # Exact duplicate removal
            duplicates_before = df.duplicated(subset=subset_columns).sum()
            df_deduplicated = df.drop_duplicates(subset=subset_columns, keep=keep)
            exact_removed = initial_rows - len(df_deduplicated)
            
            # Fuzzy duplicate detection (vectorized with rapidfuzz)
            fuzzy_results = {}
            if use_fuzzy:
                if subset_columns:
                    text_columns = [col for col in subset_columns if df[col].dtype == 'object']
                else:
                    text_columns = df.select_dtypes(include=['object']).columns.tolist()
                
                # Limit to first 3 text columns for performance
                for col in text_columns[:3]:
                    fuzzy_duplicates = self._find_fuzzy_duplicates_fast(
                        df_deduplicated[col],
                        similarity_threshold
                    )
                    if fuzzy_duplicates:
                        fuzzy_results[col] = fuzzy_duplicates
            
            self.current_data = df_deduplicated
            self.cleaning_history.append({
                "step": "duplicate_removal",
                "subset_columns": subset_columns,
                "keep": keep,
                "similarity_threshold": similarity_threshold,
                "timestamp": datetime.now(),
                "exact_removed": exact_removed,
                "fuzzy_found": len(fuzzy_results)
            })
            
            return {
                "status": "success",
                "initial_rows": initial_rows,
                "final_rows": len(df_deduplicated),
                "exact_duplicates_removed": exact_removed,
                "fuzzy_duplicates_found": self._convert_to_serializable(fuzzy_results),
                "data_shape": df_deduplicated.shape
            }
            
        except Exception as e:
            logger.error(f"Error handling duplicates: {str(e)}")
            return {"status": "error", "error": str(e)}

    def _find_fuzzy_duplicates_fast(
        self, 
        series: pd.Series, 
        threshold: float,
        max_groups: int = 20
    ) -> List[Dict[str, Any]]:
        """
        Optimized fuzzy duplicate detection using rapidfuzz
        Much faster than original O(n²) approach
        """
        fuzzy_groups = []
        processed = set()
        
        unique_values = series.dropna().unique()
        
        # Limit processing for very large datasets
        if len(unique_values) > 1000:
            logger.warning(f"Large unique count ({len(unique_values)}), sampling for fuzzy matching")
            # Sample most frequent values
            value_counts = series.value_counts()
            unique_values = value_counts.head(1000).index.tolist()
        
        for i, val1 in enumerate(unique_values):
            if val1 in processed or len(fuzzy_groups) >= max_groups:
                break
            
            # Use rapidfuzz's extractBests for vectorized comparison
            matches = process.extract(
                str(val1),
                [str(v) for v in unique_values[i+1:]],
                scorer=fuzz.ratio,
                score_cutoff=threshold * 100,
                limit=10
            )
            
            if matches:
                similar_group = [val1]
                processed.add(val1)
                
                for match_str, score, _ in matches:
                    # Find original value
                    for val2 in unique_values[i+1:]:
                        if str(val2) == match_str and val2 not in processed:
                            similar_group.append(val2)
                            processed.add(val2)
                            break
                
                if len(similar_group) > 1:
                    fuzzy_groups.append({
                        "group": similar_group,
                        "count": int(series.isin(similar_group).sum()),
                        "suggested_canonical": similar_group[0]
                    })
        
        return fuzzy_groups

    # Module 4: Safe Data Type Correction
    def correct_data_types(
        self, 
        type_corrections: Dict[str, str] = None, 
        auto_convert: bool = True,
        test_conversion: bool = True,
        create_backup: bool = True
    ) -> Dict[str, Any]:
        """
        SAFE data type correction with validation and backup
        
        Args:
            type_corrections: Manual type corrections {col: target_type}
            auto_convert: Auto-detect optimal types
            test_conversion: Test conversion on sample before applying
            create_backup: Create backup columns before conversion
        """
        if self.current_data is None:
            return {"status": "error", "error": "No data loaded"}
        
        try:
            df = self.current_data.copy()
            results = {}
            
            # Create full backup if enabled
            if create_backup and self.config['backup_enabled']:
                self.backup_data = df.copy()
            
            # Auto-detect optimal types if not provided
            if auto_convert and not type_corrections:
                type_corrections = {}
                for col in df.columns:
                    optimal_type = self._infer_column_type_safe(df[col].dropna(), col)
                    current_type = str(df[col].dtype)
                    
                    # Only suggest conversion if safe
                    if optimal_type not in ['text', 'text_mixed', 'text_id', 'email', 'phone', 'url']:
                        if optimal_type != current_type:
                            type_corrections[col] = optimal_type
            
            # Apply type corrections
            for col, target_type in (type_corrections or {}).items():
                if col not in df.columns:
                    results[col] = {"status": "error", "error": "Column not found"}
                    continue
                
                try:
                    original_type = str(df[col].dtype)
                    
                    # Create backup column
                    backup_col = f"{col}_original_backup"
                    if backup_col not in df.columns:
                        df[backup_col] = df[col].copy()
                    
                    # Test conversion on sample if enabled
                    if test_conversion:
                        sample = df[col].dropna().head(min(1000, len(df)))
                        test_result = self._test_type_conversion(sample, target_type)
                        
                        if not test_result['safe']:
                            results[col] = {
                                "status": "skipped",
                                "reason": "Conversion would cause data loss",
                                "test_result": test_result,
                                "original_type": original_type
                            }
                            continue
                    
                    # Perform conversion
                    conversion_result = self._convert_column_type(df, col, target_type)
                    
                    if conversion_result['success']:
                        results[col] = {
                            "status": "success",
                            "original_type": original_type,
                            "new_type": str(df[col].dtype),
                            "conversion_errors": conversion_result['errors'],
                            "success_rate": conversion_result['success_rate'],
                            "backup_column": backup_col
                        }
                        
                        # Log data loss events
                        if conversion_result['errors'] > 0:
                            self.metadata['data_loss_events'].append({
                                "column": col,
                                "operation": "type_conversion",
                                "target_type": target_type,
                                "values_lost": conversion_result['errors'],
                                "timestamp": datetime.now()
                            })
                    else:
                        results[col] = {
                            "status": "failed",
                            "error": conversion_result['error'],
                            "original_type": original_type
                        }
                    
                except Exception as e:
                    results[col] = {"status": "error", "error": str(e)}
            
            self.current_data = df
            self.cleaning_history.append({
                "step": "type_correction",
                "corrections": type_corrections,
                "timestamp": datetime.now(),
                "results": results,
                "backup_created": create_backup
            })
            
            return {
                "status": "success",
                "results": self._convert_to_serializable(results),
                "data_shape": df.shape,
                "dtypes": {k: str(v) for k, v in df.dtypes.to_dict().items()}
            }
            
        except Exception as e:
            logger.error(f"Error correcting data types: {str(e)}")
            return {"status": "error", "error": str(e)}

    def _test_type_conversion(self, sample: pd.Series, target_type: str) -> Dict[str, Any]:
        """Test type conversion on sample to estimate success rate"""
        try:
            original_count = len(sample)
            test_series = sample.copy()
            
            if target_type == "integer":
                converted = pd.to_numeric(test_series, errors='coerce')
                successful = converted.notna().sum()
            elif target_type == "float":
                converted = pd.to_numeric(test_series, errors='coerce')
                successful = converted.notna().sum()
            elif target_type == "datetime":
                converted = pd.to_datetime(test_series, errors='coerce', dayfirst=True)
                successful = converted.notna().sum()
            elif target_type == "boolean":
                converted = self._convert_to_boolean(test_series)
                successful = converted.notna().sum()
            else:
                successful = original_count
            
            success_rate = successful / original_count if original_count > 0 else 0
            safe = success_rate >= self.config['conversion_success_threshold']
            
            return {
                "safe": safe,
                "success_rate": float(success_rate),
                "sample_size": original_count,
                "successful_conversions": int(successful),
                "failed_conversions": int(original_count - successful)
            }
            
        except Exception as e:
            return {
                "safe": False,
                "error": str(e),
                "success_rate": 0.0
            }

    def _convert_column_type(self, df: pd.DataFrame, col: str, target_type: str) -> Dict[str, Any]:
        """Safely convert column to target type"""
        try:
            original_nulls = df[col].isnull().sum()
            
            if target_type == "integer":
                df[col] = pd.to_numeric(df[col], errors='coerce').astype('Int64')
            elif target_type == "float":
                df[col] = pd.to_numeric(df[col], errors='coerce')
            elif target_type == "datetime":
                df[col] = pd.to_datetime(df[col], errors='coerce', dayfirst=True)
            elif target_type == "boolean":
                df[col] = self._convert_to_boolean(df[col])
            elif target_type == "categorical":
                df[col] = df[col].astype('category')
            elif target_type in ["text", "text_mixed", "text_id"]:
                df[col] = df[col].astype('string')
            else:
                return {"success": False, "error": f"Unknown target type: {target_type}"}
            
            new_nulls = df[col].isnull().sum()
            conversion_errors = new_nulls - original_nulls
            success_rate = 1.0 - (conversion_errors / len(df)) if len(df) > 0 else 1.0
            
            return {
                "success": True,
                "errors": int(conversion_errors),
                "success_rate": float(success_rate)
            }
            
        except Exception as e:
            return {"success": False, "error": str(e)}

    def _convert_to_boolean(self, series: pd.Series) -> pd.Series:
        """Convert series to boolean with intelligent mapping"""
        bool_map = {
            'true': True, 'false': False,
            'yes': True, 'no': False,
            '1': True, '0': False,
            'y': True, 'n': False,
            't': True, 'f': False,
            'on': True, 'off': False
        }
        
        str_series = series.astype(str).str.lower().str.strip()
        return str_series.map(bool_map)

    # Module 5: Enhanced Text & Categorical Standardization
    def standardize_text_categorical(
        self, 
        columns: List[str] = None, 
        operations: List[str] = None,
        preserve_original: bool = True
    ) -> Dict[str, Any]:
        """
        Enhanced text standardization with preservation option
        
        Args:
            columns: Columns to process
            operations: List of operations to perform
            preserve_original: Keep original column before standardization
        """
        if self.current_data is None:
            return {"status": "error", "error": "No data loaded"}
        
        try:
            df = self.current_data.copy()
            columns_to_process = columns or df.select_dtypes(include=['object']).columns.tolist()
            operations = operations or ['normalize_case', 'trim_whitespace', 'consolidate_categories']
            results = {}
            
            for col in columns_to_process:
                if col not in df.columns:
                    continue
                
                col_results = {"operations": []}
                original_unique = df[col].nunique()
                
                # Preserve original if requested
                if preserve_original:
                    backup_col = f"{col}_original_backup"
                    if backup_col not in df.columns:
                        df[backup_col] = df[col].copy()
                    col_results["backup_column"] = backup_col
                
                # Normalize case (vectorized)
                if 'normalize_case' in operations:
                    mask = df[col].notna()  # ✅ Only process non-null values
                    df.loc[mask, col] = df.loc[mask, col].astype(str).str.lower()
                    col_results["operations"].append("case_normalized")
                
                # Trim whitespace (vectorized)
                if 'trim_whitespace' in operations:
                    mask = df[col].notna()  # ✅ Only process non-null values
                    df.loc[mask, col] = df.loc[mask, col].astype(str).str.strip()
                    col_results["operations"].append("whitespace_trimmed")
                
                # Remove extra spaces (vectorized)
                if 'remove_extra_spaces' in operations:
                        mask = df[col].notna()  # ✅ Only process non-null values
                        df.loc[mask, col] = df.loc[mask, col].astype(str).str.replace(r'\s+', ' ', regex=True)
                        col_results["operations"].append("extra_spaces_removed")
                
                # Consolidate similar categories (using rapidfuzz)
                if 'consolidate_categories' in operations:
                    consolidation_map = self._find_similar_categories_fast(
                        df[col],
                        self.config['text_similarity_threshold']
                    )
                    if consolidation_map:
                        df[col] = df[col].replace(consolidation_map)
                        col_results["operations"].append("categories_consolidated")
                        col_results["consolidation_map"] = consolidation_map
                
                # Standardize encoding
                if 'standardize_encoding' in operations:
                    df[col] = self._standardize_encoding(df[col])
                    col_results["operations"].append("encoding_standardized")
                
                final_unique = df[col].nunique()
                col_results.update({
                    "original_unique_count": int(original_unique),
                    "final_unique_count": int(final_unique),
                    "reduction": int(original_unique - final_unique)
                })
                
                results[col] = col_results
            
            self.current_data = df
            self.cleaning_history.append({
                "step": "text_standardization",
                "columns": columns_to_process,
                "operations": operations,
                "timestamp": datetime.now(),
                "results": results,
                "preserved_original": preserve_original
            })
            
            return {
                "status": "success",
                "results": self._convert_to_serializable(results),
                "data_shape": df.shape
            }
            
        except Exception as e:
            logger.error(f"Error standardizing text: {str(e)}")
            return {"status": "error", "error": str(e)}

    def _find_similar_categories_fast(
        self, 
        series: pd.Series, 
        threshold: float,
        max_mappings: int = 50
    ) -> Dict[str, str]:
        """Optimized similar category detection using rapidfuzz"""
        unique_values = series.dropna().unique()
        
        # Limit for performance
        if len(unique_values) > 500:
            value_counts = series.value_counts()
            unique_values = value_counts.head(500).index.tolist()
        
        consolidation_map = {}
        processed = set()
        
        for val1 in unique_values:
            if val1 in processed or len(consolidation_map) >= max_mappings:
                break
            
            # Use rapidfuzz for fast similarity matching
            matches = process.extract(
                str(val1),
                [str(v) for v in unique_values if v != val1 and v not in processed],
                scorer=fuzz.ratio,
                score_cutoff=threshold * 100,
                limit=5
            )
            
            if matches:
                val1_count = (series == val1).sum()
                
                for match_str, score, _ in matches:
                    # Find original value
                    for val2 in unique_values:
                        if str(val2) == match_str and val2 not in processed:
                            val2_count = (series == val2).sum()
                            
                            # Map less frequent to more frequent
                            if val1_count >= val2_count:
                                consolidation_map[val2] = val1
                                processed.add(val2)
                            else:
                                consolidation_map[val1] = val2
                                processed.add(val1)
                            break
        
        return consolidation_map

    def _standardize_encoding(self, series: pd.Series) -> pd.Series:
        """Standardize text encoding (vectorized)"""
        replacements = {
            'Ã¢â‚¬â„¢': "'",
            'Ã¢â‚¬Å"': '"',
            'Ã¢â‚¬': '"',
            'Ã¢â‚¬"': '-',
            'Ã¢â‚¬"': '--'
        }
        
        result = series.astype(str)
        for old, new in replacements.items():
            result = result.str.replace(old, new, regex=False)
        
        return result

    # Module 6: Enhanced Outlier Detection
    def detect_and_treat_outliers(
        self, 
        columns: List[str] = None, 
        method: OutlierMethod = OutlierMethod.IQR, 
        action: str = 'flag',
        create_backup: bool = True
    ) -> Dict[str, Any]:
        """
        Enhanced outlier detection with ensemble method
        
        Args:
            columns: Columns to check for outliers
            method: Detection method (including ensemble)
            action: What to do with outliers ('flag', 'remove', 'cap', 'transform')
            create_backup: Create backup before treatment
        """
        if self.current_data is None:
            return {"status": "error", "error": "No data loaded"}
        
        try:
            df = self.current_data.copy()
            numeric_columns = columns or df.select_dtypes(include=[np.number]).columns.tolist()
            results = {}
            
            # Create backup
            if create_backup and self.config['backup_enabled']:
                self.backup_data = df.copy()
            
            for col in numeric_columns:
                if col not in df.columns:
                    continue
                
                # Backup column
                backup_col = f"{col}_original_backup"
                if backup_col not in df.columns and action in ['remove', 'cap', 'transform']:
                    df[backup_col] = df[col].copy()
                
                outliers_mask = self._detect_outliers_enhanced(df[col], method)
                outlier_count = outliers_mask.sum()
                
                if outlier_count == 0:
                    results[col] = {"status": "no_outliers", "method": method.value}
                    continue
                
                # Apply treatment action
                if action == 'remove':
                    df = df[~outliers_mask]
                    results[col] = {
                        "status": "removed",
                        "method": method.value,
                        "outliers_removed": int(outlier_count),
                        "backup_column": backup_col
                    }
                elif action == 'cap':
                    lower_bound = df[col].quantile(0.01)
                    upper_bound = df[col].quantile(0.99)
                    df[col] = df[col].clip(lower=lower_bound, upper=upper_bound)
                    results[col] = {
                        "status": "capped",
                        "method": method.value,
                        "outliers_capped": int(outlier_count),
                        "bounds": {"lower": float(lower_bound), "upper": float(upper_bound)},
                        "backup_column": backup_col
                    }
                elif action == 'transform':
                    if (df[col] > 0).all():
                        df[col] = np.log1p(df[col])
                        results[col] = {
                            "status": "log_transformed",
                            "method": method.value,
                            "outliers_detected": int(outlier_count),
                            "backup_column": backup_col
                        }
                    else:
                        results[col] = {
                            "status": "transform_failed",
                            "method": method.value,
                            "error": "Cannot log transform non-positive values"
                        }
                else:  # flag only
                    df[f'{col}_outlier'] = outliers_mask
                    results[col] = {
                        "status": "flagged",
                        "method": method.value,
                        "outliers_flagged": int(outlier_count),
                        "outlier_percentage": float((outlier_count / len(df)) * 100)
                    }
            
            self.current_data = df
            self.cleaning_history.append({
                "step": "outlier_treatment",
                "method": method.value,
                "action": action,
                "columns": numeric_columns,
                "timestamp": datetime.now(),
                "results": results,
                "backup_created": create_backup
            })
            
            return {
                "status": "success",
                "results": self._convert_to_serializable(results),
                "data_shape": df.shape
            }
            
        except Exception as e:
            logger.error(f"Error treating outliers: {str(e)}")
            return {"status": "error", "error": str(e)}

    def _detect_outliers_enhanced(self, series: pd.Series, method: OutlierMethod) -> pd.Series:
        """Enhanced outlier detection with more methods"""
        if method == OutlierMethod.IQR:
            Q1 = series.quantile(0.25)
            Q3 = series.quantile(0.75)
            IQR = Q3 - Q1
            multiplier = self.config['iqr_multiplier']
            lower_bound = Q1 - multiplier * IQR
            upper_bound = Q3 + multiplier * IQR
            return (series < lower_bound) | (series > upper_bound)
        
        elif method == OutlierMethod.Z_SCORE:
            z_scores = np.abs((series - series.mean()) / series.std())
            threshold = self.config['z_score_threshold']
            return z_scores > threshold
        
        elif method == OutlierMethod.MODIFIED_Z_SCORE:
            # More robust than standard z-score
            median = series.median()
            mad = np.median(np.abs(series - median))
            modified_z_scores = 0.6745 * (series - median) / mad if mad > 0 else pd.Series(0, index=series.index)
            threshold = self.config['modified_z_threshold']
            return np.abs(modified_z_scores) > threshold
        
        elif method == OutlierMethod.ISOLATION_FOREST:
            iso_forest = IsolationForest(
                contamination=self.config['outlier_contamination'],
                random_state=42
            )
            outliers = iso_forest.fit_predict(series.values.reshape(-1, 1))
            return pd.Series(outliers == -1, index=series.index)
        
        elif method == OutlierMethod.LOCAL_OUTLIER_FACTOR:
            lof = LocalOutlierFactor(
                n_neighbors=20,
                contamination=self.config['outlier_contamination']
            )
            outliers = lof.fit_predict(series.values.reshape(-1, 1))
            return pd.Series(outliers == -1, index=series.index)
        
        elif method == OutlierMethod.ENSEMBLE:
            # Combine multiple methods with voting
            methods = [
                self._detect_outliers_enhanced(series, OutlierMethod.IQR),
                self._detect_outliers_enhanced(series, OutlierMethod.MODIFIED_Z_SCORE),
                self._detect_outliers_enhanced(series, OutlierMethod.ISOLATION_FOREST)
            ]
            # Mark as outlier if 2+ methods agree
            votes = sum(methods)
            return votes >= 2
        
        else:
            return pd.Series(False, index=series.index)

    # Module 7: Data Normalization & Scaling
    def normalize_and_scale_data(
        self, 
        columns: List[str] = None, 
        method: ScalingMethod = ScalingMethod.STANDARD,
        create_backup: bool = True
    ) -> Dict[str, Any]:
        """
        Normalize and scale data with backup
        """
        if self.current_data is None:
            return {"status": "error", "error": "No data loaded"}
        
        try:
            df = self.current_data.copy()
            numeric_columns = columns or df.select_dtypes(include=[np.number]).columns.tolist()
            results = {}
            
            # Create backup
            if create_backup and self.config['backup_enabled']:
                self.backup_data = df.copy()
            
            # Initialize scaler
            if method == ScalingMethod.STANDARD:
                scaler = StandardScaler()
            elif method == ScalingMethod.MINMAX:
                scaler = MinMaxScaler()
            elif method == ScalingMethod.ROBUST:
                scaler = RobustScaler()
            else:
                return {"status": "error", "error": f"Unknown scaling method: {method}"}
            
            for col in numeric_columns:
                if col not in df.columns:
                    continue
                
                try:
                    # Backup column
                    backup_col = f"{col}_original_backup"
                    if backup_col not in df.columns:
                        df[backup_col] = df[col].copy()
                    
                    original_stats = {
                        "mean": float(df[col].mean()),
                        "std": float(df[col].std()),
                        "min": float(df[col].min()),
                        "max": float(df[col].max())
                    }
                    
                    # Apply scaling
                    scaled_values = scaler.fit_transform(df[[col]])
                    df[col] = scaled_values.flatten()
                    
                    new_stats = {
                        "mean": float(df[col].mean()),
                        "std": float(df[col].std()),
                        "min": float(df[col].min()),
                        "max": float(df[col].max())
                    }
                    
                    results[col] = {
                        "status": "scaled",
                        "method": method.value,
                        "original_stats": original_stats,
                        "new_stats": new_stats,
                        "scaler_params": self._get_scaler_params(scaler),
                        "backup_column": backup_col
                    }
                    
                except Exception as e:
                    results[col] = {"status": "error", "error": str(e)}
            
            self.current_data = df
            self.cleaning_history.append({
                "step": "normalization_scaling",
                "method": method.value,
                "columns": numeric_columns,
                "timestamp": datetime.now(),
                "results": results,
                "backup_created": create_backup
            })
            
            return {
                "status": "success",
                "results": self._convert_to_serializable(results),
                "data_shape": df.shape
            }
            
        except Exception as e:
            logger.error(f"Error normalizing data: {str(e)}")
            return {"status": "error", "error": str(e)}

    def _get_scaler_params(self, scaler) -> Dict[str, Any]:
        """Get scaler parameters for inverse transformation"""
        if isinstance(scaler, StandardScaler):
            return {
                "mean": scaler.mean_.tolist() if hasattr(scaler, 'mean_') else None,
                "scale": scaler.scale_.tolist() if hasattr(scaler, 'scale_') else None
            }
        elif isinstance(scaler, MinMaxScaler):
            return {
                "min": scaler.min_.tolist() if hasattr(scaler, 'min_') else None,
                "scale": scaler.scale_.tolist() if hasattr(scaler, 'scale_') else None
            }
        elif isinstance(scaler, RobustScaler):
            return {
                "center": scaler.center_.tolist() if hasattr(scaler, 'center_') else None,
                "scale": scaler.scale_.tolist() if hasattr(scaler, 'scale_') else None
            }
        return {}

    # Module 8: Feature Engineering (Preserves Originals)
    def engineer_features(
        self, 
        operations: List[str] = None,
        preserve_originals: bool = True
    ) -> Dict[str, Any]:
        """
        Create new features WITHOUT overwriting originals
        """
        if self.current_data is None:
            return {"status": "error", "error": "No data loaded"}
        
        try:
            df = self.current_data.copy()
            operations = operations or ['create_bins', 'polynomial_features', 'interaction_features']
            results = {}
            original_columns = len(df.columns)
            
            # Create binned features
            if 'create_bins' in operations:
                numeric_cols = df.select_dtypes(include=[np.number]).columns[:5]
                for col in numeric_cols:
                    if col.endswith('_original_backup'):
                        continue
                    try:
                        df[f'{col}_binned'] = pd.cut(
                            df[col],
                            bins=5,
                            labels=['very_low', 'low', 'medium', 'high', 'very_high'],
                            duplicates='drop'
                        )
                        results[f'{col}_binned'] = {"status": "created", "type": "binned", "bins": 5}
                    except Exception as e:
                        results[f'{col}_binned'] = {"status": "error", "error": str(e)}
            
            # Create polynomial features (NEW columns only)
            if 'polynomial_features' in operations:
                numeric_cols = df.select_dtypes(include=[np.number]).columns[:3]
                for col in numeric_cols:
                    if col.endswith('_original_backup'):
                        continue
                    try:
                        df[f'{col}_squared'] = df[col] ** 2
                        df[f'{col}_sqrt'] = np.sqrt(np.abs(df[col]))
                        results[f'{col}_polynomial'] = {
                            "status": "created",
                            "type": "polynomial",
                            "features": ["squared", "sqrt"],
                            "original_preserved": True
                        }
                    except Exception as e:
                        results[f'{col}_polynomial'] = {"status": "error", "error": str(e)}
            
            # Create interaction features
            if 'interaction_features' in operations:
                numeric_cols = [c for c in df.select_dtypes(include=[np.number]).columns[:4] 
                               if not c.endswith('_original_backup')]
                from itertools import combinations
                for col1, col2 in list(combinations(numeric_cols, 2))[:5]:
                    try:
                        df[f'{col1}_x_{col2}'] = df[col1] * df[col2]
                        df[f'{col1}_div_{col2}'] = df[col1] / (df[col2] + 1e-8)
                        results[f'{col1}_{col2}_interaction'] = {
                            "status": "created",
                            "type": "interaction",
                            "features": ["multiply", "divide"],
                            "original_preserved": True
                        }
                    except Exception as e:
                        results[f'{col1}_{col2}_interaction'] = {"status": "error", "error": str(e)}
            
            # Create date features
            if 'date_features' in operations:
                date_cols = df.select_dtypes(include=['datetime64']).columns
                for col in date_cols:
                    if col.endswith('_original_backup'):
                        continue
                    try:
                        df[f'{col}_year'] = df[col].dt.year
                        df[f'{col}_month'] = df[col].dt.month
                        df[f'{col}_day'] = df[col].dt.day
                        df[f'{col}_weekday'] = df[col].dt.weekday
                        results[f'{col}_date_features'] = {
                            "status": "created",
                            "type": "date",
                            "features": ["year", "month", "day", "weekday"],
                            "original_preserved": True
                        }
                    except Exception as e:
                        results[f'{col}_date_features'] = {"status": "error", "error": str(e)}
            
            # Create text features
            if 'text_features' in operations:
                text_cols = [c for c in df.select_dtypes(include=['object']).columns[:3]
                            if not c.endswith('_original_backup')]
                for col in text_cols:
                    try:
                        df[f'{col}_length'] = df[col].astype(str).str.len()
                        df[f'{col}_word_count'] = df[col].astype(str).str.split().str.len()
                        results[f'{col}_text_features'] = {
                            "status": "created",
                            "type": "text",
                            "features": ["length", "word_count"],
                            "original_preserved": True
                        }
                    except Exception as e:
                        results[f'{col}_text_features'] = {"status": "error", "error": str(e)}
            
            new_columns = len(df.columns)
            features_created = new_columns - original_columns
            
            self.current_data = df
            self.cleaning_history.append({
                "step": "feature_engineering",
                "operations": operations,
                "timestamp": datetime.now(),
                "features_created": features_created,
                "results": results,
                "originals_preserved": preserve_originals
            })
            
            return {
                "status": "success",
                "results": self._convert_to_serializable(results),
                "original_columns": original_columns,
                "new_columns": new_columns,
                "features_created": features_created,
                "data_shape": df.shape
            }
            
        except Exception as e:
            logger.error(f"Error engineering features: {str(e)}")
            return {"status": "error", "error": str(e)}

    # Module 9: Final Validation
    def final_validation(self) -> Dict[str, Any]:
        """Enhanced final validation with data loss tracking"""
        if self.current_data is None:
            return {"status": "error", "error": "No data loaded"}
        
        try:
            df = self.current_data
            validation_results = {
                "data_quality": self._validate_data_quality(df),
                "data_integrity": self._validate_data_integrity(df),
                "business_rules": self._validate_business_rules(df),
                "statistical_validation": self._validate_statistical_properties(df),
                "completeness": self._validate_completeness(df),
                "data_loss_summary": self._summarize_data_loss()
            }
            
            # Calculate overall score
            scores = []
            for category, results in validation_results.items():
                if isinstance(results, dict) and 'score' in results:
                    scores.append(results['score'])
            
            overall_score = sum(scores) / len(scores) if scores else 0
            
            recommendations = self._generate_final_recommendations(validation_results)
            
            summary = {
                "overall_score": float(overall_score),
                "data_shape": df.shape,
                "total_cleaning_steps": len(self.cleaning_history),
                "validation_passed": overall_score >= 0.8,
                "critical_issues": [rec for rec in recommendations if rec.get('severity') == 'critical'],
                "warnings": [rec for rec in recommendations if rec.get('severity') == 'warning'],
                "data_loss_events": len(self.metadata['data_loss_events'])
            }
            
            self.cleaning_history.append({
                "step": "final_validation",
                "timestamp": datetime.now(),
                "overall_score": overall_score,
                "validation_results": validation_results
            })
            
            return {
                "status": "success",
                "summary": self._convert_to_serializable(summary),
                "validation_results": self._convert_to_serializable(validation_results),
                "recommendations": self._convert_to_serializable(recommendations),
                "cleaning_history": self._convert_to_serializable(self.cleaning_history)
            }
            
        except Exception as e:
            logger.error(f"Error in final validation: {str(e)}")
            return {"status": "error", "error": str(e)}

    def _summarize_data_loss(self) -> Dict[str, Any]:
        """Summarize any data loss during cleaning"""
        return {
            "total_events": len(self.metadata['data_loss_events']),
            "events": self.metadata['data_loss_events'][:10],  # Top 10
            "has_data_loss": len(self.metadata['data_loss_events']) > 0
        }

    def _validate_data_quality(self, df: pd.DataFrame) -> Dict[str, Any]:
        """Validate overall data quality"""
        total_cells = len(df) * len(df.columns)
        missing_cells = df.isnull().sum().sum()
        duplicate_rows = df.duplicated().sum()
        
        quality_score = 1.0 - (missing_cells / total_cells) - (duplicate_rows / len(df)) if len(df) > 0 else 0
        quality_score = max(0, min(1, quality_score))
        
        return {
            "score": float(quality_score),
            "missing_percentage": float((missing_cells / total_cells) * 100) if total_cells > 0 else 0,
            "duplicate_percentage": float((duplicate_rows / len(df)) * 100) if len(df) > 0 else 0,
            "issues": []
        }

    def _validate_data_integrity(self, df: pd.DataFrame) -> Dict[str, Any]:
        """Validate data integrity constraints"""
        issues = []
        
        for col in df.select_dtypes(include=[np.number]).columns:
            if 'id' in col.lower() or 'count' in col.lower() or 'amount' in col.lower():
                if (df[col] < 0).any():
                    issues.append(f"Column '{col}' contains negative values")
        
        for col in df.select_dtypes(include=['datetime64']).columns:
            if (df[col] > pd.Timestamp.now()).any():
                issues.append(f"Column '{col}' contains future dates")
        
        integrity_score = 1.0 - (len(issues) / len(df.columns)) if len(df.columns) > 0 else 1.0
        integrity_score = max(0, min(1, integrity_score))
        
        return {
            "score": float(integrity_score),
            "issues": issues,
            "constraints_checked": ["negative_values", "future_dates"]
        }

    def _validate_business_rules(self, df: pd.DataFrame) -> Dict[str, Any]:
        """Validate business-specific rules"""
        issues = []
        
        email_cols = [col for col in df.columns if 'email' in col.lower()]
        for col in email_cols:
            email_pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}s'
            invalid_emails = ~df[col].astype(str).str.match(email_pattern, na=False)
            if invalid_emails.sum() > 0:
                issues.append(f"Column '{col}' contains {invalid_emails.sum()} invalid email formats")
        
        phone_cols = [col for col in df.columns if 'phone' in col.lower()]
        for col in phone_cols:
            phone_pattern = r'^\+?[\d\s\-\(\)]{10,}'
            invalid_phones = ~df[col].astype(str).str.match(phone_pattern, na=False)
            if invalid_phones.sum() > 0:
                issues.append(f"Column '{col}' contains {invalid_phones.sum()} invalid phone formats")
        
        business_score = 1.0 - (len(issues) / max(1, len(email_cols) + len(phone_cols)))
        business_score = max(0, min(1, business_score))
        
        return {
            "score": float(business_score),
            "issues": issues,
            "rules_checked": ["email_format", "phone_format"]
        }

    def _validate_statistical_properties(self, df: pd.DataFrame) -> Dict[str, Any]:
        """Validate statistical properties"""
        issues = []
        
        for col in df.select_dtypes(include=[np.number]).columns:
            if col.endswith('_original_backup'):
                continue
            try:
                skewness = df[col].skew()
                if abs(skewness) > 3:
                    issues.append(f"Column '{col}' is highly skewed (skewness: {skewness:.2f})")
                
                kurtosis = df[col].kurtosis()
                if abs(kurtosis) > 10:
                    issues.append(f"Column '{col}' has extreme kurtosis ({kurtosis:.2f})")
            except:
                pass
        
        num_cols = len([c for c in df.select_dtypes(include=[np.number]).columns 
                       if not c.endswith('_original_backup')])
        statistical_score = 1.0 - (len(issues) / max(1, num_cols))
        statistical_score = max(0, min(1, statistical_score))
        
        return {
            "score": float(statistical_score),
            "issues": issues,
            "properties_checked": ["skewness", "kurtosis"]
        }

    def _validate_completeness(self, df: pd.DataFrame) -> Dict[str, Any]:
        """Validate data completeness"""
        completeness_by_column = {}
        
        for col in df.columns:
            if col.endswith('_original_backup'):
                continue
            non_null_count = df[col].count()
            completeness = (non_null_count / len(df)) * 100 if len(df) > 0 else 0
            completeness_by_column[col] = float(completeness)
        
        avg_completeness = sum(completeness_by_column.values()) / len(completeness_by_column) if completeness_by_column else 0
        completeness_score = avg_completeness / 100
        
        return {
            "score": float(completeness_score),
            "average_completeness": float(avg_completeness),
            "completeness_by_column": completeness_by_column,
            "columns_below_threshold": [col for col, comp in completeness_by_column.items() if comp < 90]
        }

    def _generate_final_recommendations(self, validation_results: Dict[str, Any]) -> List[Dict[str, Any]]:
        """Generate final recommendations"""
        recommendations = []
        
        quality = validation_results.get("data_quality", {})
        if quality.get("missing_percentage", 0) > 10:
            recommendations.append({
                "type": "data_quality",
                "severity": "warning",
                "issue": f"High missing data percentage: {quality['missing_percentage']:.1f}%",
                "suggestion": "Consider additional imputation or data collection"
            })
        
        integrity = validation_results.get("data_integrity", {})
        for issue in integrity.get("issues", []):
            recommendations.append({
                "type": "data_integrity",
                "severity": "critical",
                "issue": issue,
                "suggestion": "Review and correct integrity violations"
            })
        
        business = validation_results.get("business_rules", {})
        for issue in business.get("issues", []):
            recommendations.append({
                "type": "business_rules",
                "severity": "warning",
                "issue": issue,
                "suggestion": "Validate and correct business rule violations"
            })
        
        data_loss = validation_results.get("data_loss_summary", {})
        if data_loss.get("has_data_loss"):
            recommendations.append({
                "type": "data_loss",
                "severity": "critical",
                "issue": f"{data_loss['total_events']} data loss events detected",
                "suggestion": "Review backup columns and data loss events"
            })
        
        return recommendations

    # Utility Methods
    def rollback_to_step(self, step_number: int) -> Dict[str, Any]:
        """Rollback to a specific cleaning step"""
        if step_number < 0 or step_number >= len(self.cleaning_history):
            return {"status": "error", "error": "Invalid step number"}
        
        # This is a simplified rollback - in production you'd need to store snapshots
        if self.backup_data is not None:
            self.current_data = self.backup_data.copy()
            self.cleaning_history = self.cleaning_history[:step_number]
            return {
                "status": "success",
                "message": f"Rolled back to step {step_number}",
                "current_step": step_number
            }
        
        return {"status": "error", "error": "No backup available for rollback"}

    def restore_original_column(self, column: str) -> Dict[str, Any]:
        """Restore a specific column from backup"""
        if self.current_data is None:
            return {"status": "error", "error": "No data loaded"}
        
        backup_col = f"{column}_original_backup"
        if backup_col in self.current_data.columns:
            self.current_data[column] = self.current_data[backup_col].copy()
            return {
                "status": "success",
                "message": f"Column '{column}' restored from backup",
                "backup_column": backup_col
            }
        
        return {"status": "error", "error": f"No backup found for column '{column}'"}

    def remove_backup_columns(self) -> Dict[str, Any]:
        """Remove all backup columns to reduce memory"""
        if self.current_data is None:
            return {"status": "error", "error": "No data loaded"}
        
        backup_cols = [col for col in self.current_data.columns if col.endswith('_original_backup')]
        self.current_data = self.current_data.drop(columns=backup_cols)
        
        return {
            "status": "success",
            "removed_columns": len(backup_cols),
            "backup_columns": backup_cols
        }

    def export_cleaned_data(
        self, 
        output_path: str, 
        include_backups: bool = False,
        export_metadata: bool = True
    ) -> Dict[str, Any]:
        """
        Export cleaned data with options
        
        Args:
            output_path: Path to save cleaned data
            include_backups: Include backup columns in export
            export_metadata: Export metadata as separate JSON file
        """
        if self.current_data is None:
            return {"status": "error", "error": "No data loaded"}
        
        try:
            df_export = self.current_data.copy()
            
            # Remove backup columns if requested
            if not include_backups:
                backup_cols = [col for col in df_export.columns if col.endswith('_original_backup')]
                df_export = df_export.drop(columns=backup_cols)
            
            # Export data
            if output_path.endswith('.csv'):
                df_export.to_csv(output_path, index=False)
            elif output_path.endswith(('.xlsx', '.xls')):
                df_export.to_excel(output_path, index=False)
            else:
                return {"status": "error", "error": "Unsupported file format"}
            
            # Export metadata
            if export_metadata:
                import json
                metadata_path = output_path.rsplit('.', 1)[0] + '_metadata.json'
                with open(metadata_path, 'w') as f:
                    json.dump(self._convert_to_serializable({
                        'original_dtypes': self.metadata['original_dtypes'],
                        'conversions': self.metadata['conversions'],
                        'data_loss_events': self.metadata['data_loss_events'],
                        'cleaning_history': self.cleaning_history
                    }), f, indent=2, default=str)
            
            return {
                "status": "success",
                "output_path": output_path,
                "data_shape": df_export.shape,
                "included_backups": include_backups,
                "metadata_exported": export_metadata
            }
            
        except Exception as e:
            logger.error(f"Error exporting data: {str(e)}")
            return {"status": "error", "error": str(e)}

    def get_cleaning_summary(self) -> Dict[str, Any]:
        """Get comprehensive cleaning summary"""
        if not self.cleaning_history:
            return {"status": "no_operations", "history": []}
        
        summary = {
            "total_operations": len(self.cleaning_history),
            "operations_by_type": {},
            "timeline": [],
            "data_transformation": {
                "original_shape": self.original_data.shape if self.original_data is not None else None,
                "current_shape": self.current_data.shape if self.current_data is not None else None
            },
            "data_loss_summary": self._summarize_data_loss()
        }
        
        for operation in self.cleaning_history:
            step_type = operation.get("step", "unknown")
            summary["operations_by_type"][step_type] = summary["operations_by_type"].get(step_type, 0) + 1
            summary["timeline"].append({
                "step": step_type,
                "timestamp": str(operation.get("timestamp")),
                "details": self._convert_to_serializable(operation)
            })
        
        return self._convert_to_serializable(summary)

    def reset_to_original(self) -> Dict[str, Any]:
        """Reset data to original state"""
        if self.original_data is not None:
            self.current_data = self.original_data.copy()
            self.cleaning_history = []
            self.metadata = {
                'original_dtypes': {},
                'conversions': {},
                'data_loss_events': []
            }
            return {"status": "success", "message": "Data reset to original state"}
        return {"status": "error", "message": "No original data available"}