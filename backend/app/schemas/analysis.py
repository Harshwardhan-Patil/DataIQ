"""
Pydantic schemas for statistical analysis
"""

from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime


# ==================== REQUEST SCHEMAS ====================

class DescriptiveAnalysisRequest(BaseModel):
    """Request schema for descriptive statistics analysis"""
    columns: Optional[List[str]] = Field(None, description="Specific columns to analyze (defaults to all numeric)")


class CorrelationAnalysisRequest(BaseModel):
    """Request schema for correlation analysis"""
    method: str = Field("pearson", description="Correlation method: pearson, spearman, or kendall")
    columns: Optional[List[str]] = Field(None, description="Specific columns to analyze")


class DistributionAnalysisRequest(BaseModel):
    """Request schema for distribution analysis"""
    column: str = Field(..., description="Column name to analyze")
    bins: int = Field(30, ge=5, le=100, description="Number of bins for histogram")


class RegressionAnalysisRequest(BaseModel):
    """Request schema for regression analysis"""
    x_column: str = Field(..., description="Independent variable column")
    y_column: str = Field(..., description="Dependent variable column")


class TimeSeriesAnalysisRequest(BaseModel):
    """Request schema for time series analysis"""
    date_column: str = Field(..., description="Column containing dates")
    value_column: str = Field(..., description="Column containing values")
    window_size: int = Field(7, ge=2, le=365, description="Window size for moving average")


class ClusteringAnalysisRequest(BaseModel):
    """Request schema for clustering analysis"""
    columns: List[str] = Field(..., description="Columns to use for clustering")
    n_clusters: int = Field(3, ge=2, le=10, description="Number of clusters")
    random_state: int = Field(42, description="Random seed for reproducibility")


class ComprehensiveAnalysisRequest(BaseModel):
    """Request schema for comprehensive analysis"""
    include_correlation: bool = Field(True, description="Include correlation analysis")
    include_distribution: bool = Field(True, description="Include distribution analysis")


# ==================== RESPONSE SCHEMAS ====================

class StatisticValue(BaseModel):
    """Individual statistic value"""
    count: int
    mean: float
    median: float
    mode: Optional[float]
    std: float
    variance: float
    min: float
    max: float
    range: float
    q1: float
    q2: float
    q3: float
    iqr: float
    p10: float
    p90: float
    p95: float
    p99: float
    skewness: float
    kurtosis: float
    sum: float
    missing_count: int
    missing_percentage: float


class DescriptiveAnalysisResponse(BaseModel):
    """Response schema for descriptive statistics"""
    total_columns_analyzed: int
    total_rows: int
    statistics: Dict[str, StatisticValue]
    timestamp: str


class CorrelationPair(BaseModel):
    """Correlation between two columns"""
    column1: str
    column2: str
    correlation: float
    strength: str
    direction: str


class CorrelationAnalysisResponse(BaseModel):
    """Response schema for correlation analysis"""
    method: str
    columns: List[str]
    matrix: Dict[str, Dict[str, float]]
    strong_correlations: List[CorrelationPair]
    moderate_correlations: List[CorrelationPair]
    timestamp: str


class HistogramData(BaseModel):
    """Histogram data"""
    counts: List[int]
    bin_edges: List[float]


class NormalityTest(BaseModel):
    """Normality test result"""
    statistic: Optional[float]
    p_value: Optional[float]
    is_normal: Optional[bool]


class DistributionInterpretation(BaseModel):
    """Distribution interpretation"""
    skewness: str
    kurtosis: str
    normality: Optional[str]


class DistributionAnalysisResponse(BaseModel):
    """Response schema for distribution analysis"""
    column: str
    n_samples: int
    bins: int
    histogram: HistogramData
    mean: float
    median: float
    mode: Optional[float]
    std: float
    variance: float
    range: float
    iqr: float
    skewness: float
    kurtosis: float
    normality_tests: Optional[Dict[str, Any]]
    interpretation: DistributionInterpretation
    timestamp: str


class RegressionCoefficients(BaseModel):
    """Regression coefficients"""
    intercept: float
    slope: float


class RegressionMetrics(BaseModel):
    """Regression metrics"""
    r_squared: float
    correlation_coefficient: float
    mse: float
    rmse: float


class RegressionPredictions(BaseModel):
    """Regression predictions"""
    x_values: List[float]
    y_actual: List[float]
    y_predicted: List[float]
    residuals: List[float]


class RegressionInterpretation(BaseModel):
    """Regression interpretation"""
    r_squared: str
    correlation: str
    relationship: str


class RegressionAnalysisResponse(BaseModel):
    """Response schema for regression analysis"""
    x_column: str
    y_column: str
    n_samples: int
    coefficients: RegressionCoefficients
    equation: str
    metrics: RegressionMetrics
    predictions: RegressionPredictions
    interpretation: RegressionInterpretation
    timestamp: str


class TimeSeriesData(BaseModel):
    """Time series data"""
    dates: List[str]
    values: List[float]
    moving_average: List[Optional[float]]
    trend: List[float]


class TimeSeriesStatistics(BaseModel):
    """Time series statistics"""
    mean: float
    median: float
    std: float
    min: float
    max: float


class TrendAnalysis(BaseModel):
    """Trend analysis"""
    slope: float
    direction: str
    strength: str


class MovingAverageInfo(BaseModel):
    """Moving average information"""
    window_size: int
    type: str


class TimeSeriesAnalysisResponse(BaseModel):
    """Response schema for time series analysis"""
    date_column: str
    value_column: str
    n_samples: int
    date_range: Dict[str, str]
    data: TimeSeriesData
    statistics: TimeSeriesStatistics
    trend_analysis: TrendAnalysis
    moving_average: MovingAverageInfo
    timestamp: str


class ClusterStatistics(BaseModel):
    """Statistics for a single cluster"""
    cluster_id: int
    size: int
    percentage: float
    centroid: List[float]
    statistics: Dict[str, Dict[str, float]]


class ClusterPoint(BaseModel):
    """Point in cluster visualization"""
    x: float
    y: float
    cluster: int


class ClusterVisualization(BaseModel):
    """Cluster visualization data"""
    x_column: str
    y_column: str
    points: List[ClusterPoint]


class ClusteringAnalysisResponse(BaseModel):
    """Response schema for clustering analysis"""
    n_clusters: int
    n_samples: int
    features: List[str]
    inertia: float
    clusters: List[ClusterStatistics]
    visualization: Optional[ClusterVisualization]
    cluster_assignments: List[int]
    timestamp: str


class ComprehensiveAnalysisResponse(BaseModel):
    """Response schema for comprehensive analysis"""
    results: Dict[str, Any]
    timestamp: str


# ==================== TASK STATUS SCHEMAS ====================

class AnalysisTaskStatus(BaseModel):
    """Analysis task status"""
    task_id: str
    status: str
    progress: float
    current_step: Optional[str]
    result: Optional[Any]
    error: Optional[str]
    timestamp: str


# ==================== GENERAL RESPONSE ====================

class AnalysisResponse(BaseModel):
    """General analysis response"""
    success: bool
    message: str
    data: Optional[Any] = None
    error: Optional[str] = None
