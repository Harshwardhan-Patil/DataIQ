"""
Statistical Analysis API Endpoints

Provides REST API endpoints for statistical analysis operations including:
- Descriptive statistics
- Correlation analysis
- Distribution analysis
- Regression analysis
- Time series analysis
- Clustering analysis
"""

from fastapi import APIRouter, HTTPException, Depends, status
from typing import List, Dict, Any
from beanie import PydanticObjectId
import pandas as pd
import logging

from ...models.dataset import Dataset, DatasetStatus
from ...schemas.analysis import (
    DescriptiveAnalysisRequest,
    CorrelationAnalysisRequest,
    DistributionAnalysisRequest,
    RegressionAnalysisRequest,
    TimeSeriesAnalysisRequest,
    ClusteringAnalysisRequest,
    ComprehensiveAnalysisRequest,
    AnalysisResponse
)
from ...services.statistical_analysis import statistical_analysis_service
from ...core.auth import get_current_user
from ...models.user import User
from ...utils.permissions import check_dataset_access

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/analysis", tags=["Statistical Analysis"])


async def get_dataset_dataframe(dataset_id: str, current_user: User) -> pd.DataFrame:
    """
    Helper function to load dataset as DataFrame
    
    Args:
        dataset_id: Dataset ID (string)
        current_user: Current authenticated user
        
    Returns:
        DataFrame with dataset
        
    Raises:
        HTTPException: If dataset not found or unauthorized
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
            detail="Not enough permissions to access this dataset"
        )
    
    # Check dataset status
    if dataset.status != DatasetStatus.READY:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Dataset is not ready for analysis"
        )
    
    # Load cleaned data if available, otherwise original
    try:
        if dataset.cleaned_file_path:
            df = pd.read_csv(dataset.cleaned_file_path)
        elif dataset.file_path:
            df = pd.read_csv(dataset.file_path)
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No data file found for this dataset"
            )
    except Exception as e:
        logger.error(f"Error loading dataset file: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to load dataset: {str(e)}"
        )
    
    return df


# ==================== TEST ENDPOINT ====================

@router.get("/test")
async def test_analysis_router():
    """Test endpoint to verify analysis router is accessible"""
    return {"message": "Statistical analysis router is working", "status": "ok"}


# ==================== DESCRIPTIVE ANALYTICS ====================

@router.post("/datasets/{dataset_id}/descriptive")
async def analyze_descriptive_statistics(
    dataset_id: str,
    request: DescriptiveAnalysisRequest,
    current_user: User = Depends(get_current_user)
):
    """
    Calculate descriptive statistics for numeric columns
    
    Args:
        dataset_id: ID of the dataset to analyze
        request: Analysis configuration
        current_user: Authenticated user
    
    Returns:
        AnalysisResponse with descriptive statistics including:
        - Mean, median, mode, std dev
        - Quartiles and percentiles
        - Skewness and kurtosis
        - Missing value statistics
        
    Raises:
        HTTPException: 400 for invalid ID, 404 if not found, 403 if access denied, 500 on error
    """
    try:
        logger.info(f"Descriptive analysis requested for dataset: {dataset_id}")
        
        df = await get_dataset_dataframe(dataset_id, current_user)
        
        result = statistical_analysis_service.calculate_descriptive_statistics(
            df=df,
            columns=request.columns
        )
        
        return AnalysisResponse(
            success=True,
            message="Descriptive statistics calculated successfully",
            data=result
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in descriptive analysis: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Analysis failed: {str(e)}"
        )


# ==================== CORRELATION ANALYSIS ====================

@router.post("/datasets/{dataset_id}/correlation")
async def analyze_correlation(
    dataset_id: str,
    request: CorrelationAnalysisRequest,
    current_user: User = Depends(get_current_user)
):
    """
    Calculate correlation matrix for numeric columns
    
    Args:
        dataset_id: ID of the dataset to analyze
        request: Analysis configuration including method
        current_user: Authenticated user
    
    Returns:
        AnalysisResponse with correlation analysis including:
        - Correlation matrix
        - Strong correlations (|r| >= 0.7)
        - Moderate correlations (0.4 <= |r| < 0.7)
        - Correlation strength interpretation
        
    Raises:
        HTTPException: 400 for invalid ID, 404 if not found, 403 if access denied, 500 on error
    """
    try:
        logger.info(
            f"Correlation analysis requested for dataset: {dataset_id}, method: {request.method}"
        )
        
        df = await get_dataset_dataframe(dataset_id, current_user)
        
        result = statistical_analysis_service.calculate_correlation_matrix(
            df=df,
            method=request.method,
            columns=request.columns
        )
        
        return AnalysisResponse(
            success=True,
            message="Correlation analysis completed successfully",
            data=result
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in correlation analysis: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Analysis failed: {str(e)}"
        )


# ==================== DISTRIBUTION ANALYSIS ====================

@router.post("/datasets/{dataset_id}/distribution")
async def analyze_distribution(
    dataset_id: str,
    request: DistributionAnalysisRequest,
    current_user: User = Depends(get_current_user)
):
    """
    Analyze distribution of a numeric column
    
    Args:
        dataset_id: ID of the dataset to analyze
        request: Analysis configuration including column and bins
        current_user: Authenticated user
    
    Returns:
        AnalysisResponse with distribution analysis including:
        - Histogram data
        - Distribution shape metrics (skewness, kurtosis)
        - Normality tests (Shapiro-Wilk, Anderson-Darling)
        - Interpretation of distribution characteristics
        
    Raises:
        HTTPException: 400 for invalid ID, 404 if not found, 403 if access denied, 500 on error
    """
    try:
        logger.info(
            f"Distribution analysis requested for dataset: {dataset_id}, column: {request.column}"
        )
        
        df = await get_dataset_dataframe(dataset_id, current_user)
        
        result = statistical_analysis_service.analyze_distribution(
            df=df,
            column=request.column,
            bins=request.bins
        )
        
        return AnalysisResponse(
            success=True,
            message="Distribution analysis completed successfully",
            data=result
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in distribution analysis: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Analysis failed: {str(e)}"
        )


# ==================== REGRESSION ANALYSIS ====================

@router.post("/datasets/{dataset_id}/regression")
async def analyze_regression(
    dataset_id: str,
    request: RegressionAnalysisRequest,
    current_user: User = Depends(get_current_user)
):
    """
    Perform simple linear regression analysis
    
    Args:
        dataset_id: ID of the dataset to analyze
        request: Analysis configuration with x and y columns
        current_user: Authenticated user
    
    Returns:
        AnalysisResponse with regression analysis including:
        - Regression equation (y = mx + b)
        - R-squared and correlation coefficient
        - Model predictions and residuals
        - Scatter plot data with trend line
        
    Raises:
        HTTPException: 400 for invalid ID, 404 if not found, 403 if access denied, 500 on error
    """
    try:
        logger.info(
            f"Regression analysis requested for dataset: {dataset_id}, "
            f"{request.y_column} ~ {request.x_column}"
        )
        
        df = await get_dataset_dataframe(dataset_id, current_user)
        
        result = statistical_analysis_service.simple_linear_regression(
            df=df,
            x_column=request.x_column,
            y_column=request.y_column
        )
        
        return AnalysisResponse(
            success=True,
            message="Regression analysis completed successfully",
            data=result
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in regression analysis: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Analysis failed: {str(e)}"
        )


# ==================== TIME SERIES ANALYSIS ====================

@router.post("/datasets/{dataset_id}/timeseries")
async def analyze_time_series(
    dataset_id: str,
    request: TimeSeriesAnalysisRequest,
    current_user: User = Depends(get_current_user)
):
    """
    Perform basic time series analysis
    
    Args:
        dataset_id: ID of the dataset to analyze
        request: Analysis configuration with date and value columns
        current_user: Authenticated user
    
    Returns:
        AnalysisResponse with time series analysis including:
        - Time series data with moving average
        - Trend analysis (direction and strength)
        - Basic statistics over time
        - Line plot data for visualization
        
    Raises:
        HTTPException: 400 for invalid ID, 404 if not found, 403 if access denied, 500 on error
    """
    try:
        logger.info(
            f"Time series analysis requested for dataset: {dataset_id}, "
            f"{request.value_column} over {request.date_column}"
        )
        
        df = await get_dataset_dataframe(dataset_id, current_user)
        
        result = statistical_analysis_service.analyze_time_series(
            df=df,
            date_column=request.date_column,
            value_column=request.value_column,
            window_size=request.window_size
        )
        
        return AnalysisResponse(
            success=True,
            message="Time series analysis completed successfully",
            data=result
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in time series analysis: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Analysis failed: {str(e)}"
        )


# ==================== CLUSTERING ANALYSIS ====================

@router.post("/datasets/{dataset_id}/clustering")
async def analyze_clustering(
    dataset_id: str,
    request: ClusteringAnalysisRequest,
    current_user: User = Depends(get_current_user)
):
    """
    Perform K-means clustering analysis
    
    Args:
        dataset_id: ID of the dataset to analyze
        request: Analysis configuration with columns and cluster count
        current_user: Authenticated user
    
    Returns:
        AnalysisResponse with clustering analysis including:
        - Cluster assignments
        - Cluster statistics and centroids
        - 2D scatter plot data for visualization
        - Inertia (within-cluster sum of squares)
        
    Raises:
        HTTPException: 400 for invalid ID, 404 if not found, 403 if access denied, 500 on error
    """
    try:
        logger.info(
            f"Clustering analysis requested for dataset: {dataset_id}, "
            f"k={request.n_clusters}, columns={request.columns}"
        )
        
        df = await get_dataset_dataframe(dataset_id, current_user)
        
        result = statistical_analysis_service.perform_kmeans_clustering(
            df=df,
            columns=request.columns,
            n_clusters=request.n_clusters,
            random_state=request.random_state
        )
        
        return AnalysisResponse(
            success=True,
            message="Clustering analysis completed successfully",
            data=result
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in clustering analysis: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Analysis failed: {str(e)}"
        )


# ==================== COMPREHENSIVE ANALYSIS ====================

@router.post("/datasets/{dataset_id}/comprehensive")
async def analyze_comprehensive(
    dataset_id: str,
    request: ComprehensiveAnalysisRequest,
    current_user: User = Depends(get_current_user)
):
    """
    Run comprehensive statistical analysis
    
    Args:
        dataset_id: ID of the dataset to analyze
        request: Configuration for which analyses to include
        current_user: Authenticated user
    
    Returns:
        AnalysisResponse with comprehensive analysis including:
        - Descriptive statistics (always)
        - Correlation analysis (optional)
        - Distribution analysis (optional)
        
    Raises:
        HTTPException: 400 for invalid ID, 404 if not found, 403 if access denied, 500 on error
    """
    try:
        logger.info(f"Comprehensive analysis requested for dataset: {dataset_id}")
        
        df = await get_dataset_dataframe(dataset_id, current_user)
        
        options = {
            'correlation': request.include_correlation,
            'distribution': request.include_distribution
        }
        
        result = statistical_analysis_service.run_comprehensive_analysis(
            df=df,
            options=options
        )
        
        return AnalysisResponse(
            success=True,
            message="Comprehensive analysis completed successfully",
            data=result
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in comprehensive analysis: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Analysis failed: {str(e)}"
        )


# ==================== UTILITY ENDPOINTS ====================

@router.get("/datasets/{dataset_id}/columns")
async def get_dataset_columns(
    dataset_id: str,
    current_user: User = Depends(get_current_user)
):
    """
    Get list of columns and their data types
    
    Args:
        dataset_id: ID of the dataset
        current_user: Authenticated user
        
    Returns:
        AnalysisResponse with column information including:
        - Column names and data types
        - Numeric/datetime indicators
        - Null value counts
        
    Raises:
        HTTPException: 400 for invalid ID, 404 if not found, 403 if access denied, 500 on error
    """
    try:
        df = await get_dataset_dataframe(dataset_id, current_user)
        
        columns_info = []
        for col in df.columns:
            col_info = {
                "name": col,
                "dtype": str(df[col].dtype),
                "is_numeric": pd.api.types.is_numeric_dtype(df[col]),
                "is_datetime": pd.api.types.is_datetime64_any_dtype(df[col]),
                "non_null_count": int(df[col].count()),
                "null_count": int(df[col].isna().sum())
            }
            columns_info.append(col_info)
        
        return AnalysisResponse(
            success=True,
            message="Column information retrieved successfully",
            data={
                "total_rows": len(df),
                "total_columns": len(df.columns),
                "columns": columns_info
            }
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting column information: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get column information: {str(e)}"
        )


@router.get("/datasets/{dataset_id}/numeric-columns")
async def get_numeric_columns(
    dataset_id: str,
    current_user: User = Depends(get_current_user)
):
    """
    Get list of numeric columns only
    
    Args:
        dataset_id: ID of the dataset
        current_user: Authenticated user
        
    Returns:
        AnalysisResponse with list of numeric column names
        
    Raises:
        HTTPException: 400 for invalid ID, 404 if not found, 403 if access denied, 500 on error
    """
    try:
        df = await get_dataset_dataframe(dataset_id, current_user)
        
        numeric_cols = df.select_dtypes(include=['number']).columns.tolist()
        
        return AnalysisResponse(
            success=True,
            message="Numeric columns retrieved successfully",
            data={
                "numeric_columns": numeric_cols,
                "count": len(numeric_cols)
            }
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting numeric columns: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get numeric columns: {str(e)}"
        )


@router.get("/datasets/{dataset_id}/datetime-columns")
async def get_datetime_columns(
    dataset_id: str,
    current_user: User = Depends(get_current_user)
):
    """
    Get list of datetime columns only
    
    Args:
        dataset_id: ID of the dataset
        current_user: Authenticated user
        
    Returns:
        AnalysisResponse with list of datetime column names
        
    Raises:
        HTTPException: 400 for invalid ID, 404 if not found, 403 if access denied, 500 on error
    """
    try:
        df = await get_dataset_dataframe(dataset_id, current_user)
        
        datetime_cols = df.select_dtypes(include=['datetime64']).columns.tolist()
        
        return AnalysisResponse(
            success=True,
            message="Datetime columns retrieved successfully",
            data={
                "datetime_columns": datetime_cols,
                "count": len(datetime_cols)
            }
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting datetime columns: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get datetime columns: {str(e)}"
        )