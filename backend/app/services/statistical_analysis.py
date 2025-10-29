"""
Statistical Analysis Service

Provides comprehensive statistical analysis capabilities including:
- Descriptive analytics
- Correlation analysis
- Distribution analysis
- Regression analysis
- Time series analysis
- Clustering analysis
"""

import pandas as pd
import numpy as np
from typing import Dict, List, Any, Optional, Tuple
from datetime import datetime
import logging
from scipy import stats
from sklearn.preprocessing import StandardScaler
from sklearn.cluster import KMeans
from sklearn.linear_model import LinearRegression
from sklearn.metrics import r2_score, mean_squared_error

logger = logging.getLogger(__name__)


class StatisticalAnalysisService:
    """Service for performing statistical analysis on datasets"""

    def __init__(self):
        self.logger = logging.getLogger(__name__)

    # ==================== DESCRIPTIVE ANALYTICS ====================

    def calculate_descriptive_statistics(
        self, 
        df: pd.DataFrame,
        columns: Optional[List[str]] = None
    ) -> Dict[str, Any]:
        """
        Calculate comprehensive descriptive statistics for numeric columns
        
        Args:
            df: DataFrame to analyze
            columns: Specific columns to analyze (defaults to all numeric)
            
        Returns:
            Dictionary containing descriptive statistics
        """
        try:
            self.logger.info("Calculating descriptive statistics")
            
            # Select numeric columns
            if columns:
                numeric_df = df[columns].select_dtypes(include=[np.number])
            else:
                numeric_df = df.select_dtypes(include=[np.number])
            
            if numeric_df.empty:
                return {
                    "error": "No numeric columns found for analysis",
                    "statistics": {}
                }
            
            results = {}
            
            for col in numeric_df.columns:
                col_data = numeric_df[col].dropna()
                
                if len(col_data) == 0:
                    continue
                
                # Basic statistics
                stats_dict = {
                    "count": int(len(col_data)),
                    "mean": float(col_data.mean()),
                    "median": float(col_data.median()),
                    "mode": float(col_data.mode()[0]) if not col_data.mode().empty else None,
                    "std": float(col_data.std()),
                    "variance": float(col_data.var()),
                    "min": float(col_data.min()),
                    "max": float(col_data.max()),
                    "range": float(col_data.max() - col_data.min()),
                    
                    # Quartiles and percentiles
                    "q1": float(col_data.quantile(0.25)),
                    "q2": float(col_data.quantile(0.50)),  # median
                    "q3": float(col_data.quantile(0.75)),
                    "iqr": float(col_data.quantile(0.75) - col_data.quantile(0.25)),
                    
                    # Additional percentiles
                    "p10": float(col_data.quantile(0.10)),
                    "p90": float(col_data.quantile(0.90)),
                    "p95": float(col_data.quantile(0.95)),
                    "p99": float(col_data.quantile(0.99)),
                    
                    # Shape metrics
                    "skewness": float(col_data.skew()),
                    "kurtosis": float(col_data.kurtosis()),
                    
                    # Additional metrics
                    "sum": float(col_data.sum()),
                    "missing_count": int(numeric_df[col].isna().sum()),
                    "missing_percentage": float(numeric_df[col].isna().sum() / len(df) * 100)
                }
                
                results[col] = stats_dict
            
            summary = {
                "total_columns_analyzed": len(results),
                "total_rows": len(df),
                "statistics": results,
                "timestamp": datetime.utcnow().isoformat()
            }
            
            self.logger.info(f"Descriptive statistics calculated for {len(results)} columns")
            return summary
            
        except Exception as e:
            self.logger.error(f"Error calculating descriptive statistics: {str(e)}")
            raise

    # ==================== CORRELATION ANALYSIS ====================

    def calculate_correlation_matrix(
        self,
        df: pd.DataFrame,
        method: str = "pearson",
        columns: Optional[List[str]] = None
    ) -> Dict[str, Any]:
        """
        Calculate correlation matrix for numeric columns
        
        Args:
            df: DataFrame to analyze
            method: Correlation method ('pearson', 'spearman', 'kendall')
            columns: Specific columns to analyze
            
        Returns:
            Dictionary containing correlation matrix and interpretation
        """
        try:
            self.logger.info(f"Calculating {method} correlation matrix")
            
            # Select numeric columns
            if columns:
                numeric_df = df[columns].select_dtypes(include=[np.number])
            else:
                numeric_df = df.select_dtypes(include=[np.number])
            
            if numeric_df.shape[1] < 2:
                return {
                    "error": "Need at least 2 numeric columns for correlation analysis",
                    "matrix": None
                }
            
            # Calculate correlation matrix
            corr_matrix = numeric_df.corr(method=method)
            
            # Find significant correlations
            strong_correlations = []
            moderate_correlations = []
            
            for i in range(len(corr_matrix.columns)):
                for j in range(i + 1, len(corr_matrix.columns)):
                    col1 = corr_matrix.columns[i]
                    col2 = corr_matrix.columns[j]
                    corr_value = corr_matrix.iloc[i, j]
                    
                    if pd.notna(corr_value):
                        abs_corr = abs(corr_value)
                        
                        if abs_corr >= 0.4:  # Consider moderate and stronger
                            corr_info = {
                                "variable1": col1,
                                "variable2": col2,
                                "correlation": float(corr_value),
                                "strength": self._interpret_correlation_strength(abs_corr),
                                "direction": "positive" if corr_value > 0 else "negative"
                            }
                            
                            if abs_corr >= 0.7:
                                strong_correlations.append(corr_info)
                            else:
                                moderate_correlations.append(corr_info)
            
            # Convert matrix to dict for JSON serialization
            matrix_dict = {}
            for col in corr_matrix.columns:
                matrix_dict[col] = corr_matrix[col].to_dict()
            
            result = {
                "method": method,
                "columns": list(corr_matrix.columns),
                "matrix": matrix_dict,
                "strong_correlations": sorted(
                    strong_correlations, 
                    key=lambda x: abs(x["correlation"]), 
                    reverse=True
                ),
                "moderate_correlations": sorted(
                    moderate_correlations,
                    key=lambda x: abs(x["correlation"]),
                    reverse=True
                ),
                "timestamp": datetime.utcnow().isoformat()
            }
            
            self.logger.info(
                f"Correlation matrix calculated: {len(strong_correlations)} strong, "
                f"{len(moderate_correlations)} moderate correlations found"
            )
            
            return result
            
        except Exception as e:
            self.logger.error(f"Error calculating correlation matrix: {str(e)}")
            raise

    def _interpret_correlation_strength(self, abs_corr: float) -> str:
        """Interpret correlation coefficient strength"""
        if abs_corr >= 0.9:
            return "very strong"
        elif abs_corr >= 0.7:
            return "strong"
        elif abs_corr >= 0.4:
            return "moderate"
        elif abs_corr >= 0.2:
            return "weak"
        else:
            return "very weak"

    # ==================== DISTRIBUTION ANALYSIS ====================

    def analyze_distribution(
        self,
        df: pd.DataFrame,
        column: str,
        bins: int = 30
    ) -> Dict[str, Any]:
        """
        Analyze distribution of a numeric column
        
        Args:
            df: DataFrame to analyze
            column: Column name to analyze
            bins: Number of bins for histogram
            
        Returns:
            Dictionary containing distribution analysis
        """
        try:
            self.logger.info(f"Analyzing distribution for column: {column}")
            
            if column not in df.columns:
                return {"error": f"Column '{column}' not found in dataset"}
            
            col_data = df[column].dropna()
            
            if not pd.api.types.is_numeric_dtype(col_data):
                return {"error": f"Column '{column}' is not numeric"}
            
            # Calculate histogram
            hist, bin_edges = np.histogram(col_data, bins=bins)
            
            # Calculate bin centers for histogram display
            bin_centers = [(bin_edges[i] + bin_edges[i+1]) / 2 for i in range(len(bin_edges) - 1)]
            
            # Normality tests
            shapiro_stat, shapiro_p = stats.shapiro(col_data) if len(col_data) <= 5000 else (None, None)
            
            # Anderson-Darling test
            try:
                anderson_result = stats.anderson(col_data)
                anderson_stat = float(anderson_result.statistic)
                # Anderson-Darling test: is_normal if statistic < critical value at 5% significance
                # Critical value at 5% is typically anderson_result.critical_values[2]
                anderson_is_normal = anderson_stat < anderson_result.critical_values[2] if len(anderson_result.critical_values) > 2 else None
            except:
                anderson_stat = None
                anderson_is_normal = None
            
            # Distribution characteristics
            result = {
                "column": column,
                "n_samples": int(len(col_data)),
                "bins": int(bins),
                
                # Histogram data
                "histogram": {
                    "bins": [float(x) for x in bin_centers],  # Bin centers for plotting
                    "counts": [int(x) for x in hist],
                    "bin_edges": [float(x) for x in bin_edges]
                },
                
                # Central tendency
                "mean": float(col_data.mean()),
                "median": float(col_data.median()),
                "mode": float(col_data.mode()[0]) if not col_data.mode().empty else None,
                
                # Spread
                "std": float(col_data.std()),
                "variance": float(col_data.var()),
                "range": float(col_data.max() - col_data.min()),
                "iqr": float(col_data.quantile(0.75) - col_data.quantile(0.25)),
                
                # Shape
                "skewness": float(col_data.skew()),
                "kurtosis": float(col_data.kurtosis()),
                
                # Normality assessment
                "normality_tests": {
                    "shapiro_wilk": {
                        "statistic": float(shapiro_stat) if shapiro_stat else None,
                        "p_value": float(shapiro_p) if shapiro_p else None,
                        "is_normal": bool(shapiro_p > 0.05) if shapiro_p else None
                    } if shapiro_stat else None,
                    "anderson_darling": {
                        "statistic": anderson_stat,
                        "is_normal": anderson_is_normal
                    } if anderson_stat else None
                },
                
                # Distribution interpretation
                "interpretation": self._interpret_distribution(
                    col_data.skew(),
                    col_data.kurtosis(),
                    shapiro_p if shapiro_p else None
                ),
                
                "timestamp": datetime.utcnow().isoformat()
            }
            
            self.logger.info(f"Distribution analysis completed for {column}")
            return result
            
        except Exception as e:
            self.logger.error(f"Error analyzing distribution: {str(e)}")
            raise

    def _interpret_distribution(
        self,
        skewness: float,
        kurtosis: float,
        normality_p: Optional[float]
    ) -> Dict[str, str]:
        """Interpret distribution characteristics"""
        interpretation = {}
        
        # Skewness interpretation
        if abs(skewness) < 0.5:
            interpretation["skewness"] = "approximately symmetric"
        elif skewness > 0.5:
            interpretation["skewness"] = "right-skewed (positively skewed)"
        else:
            interpretation["skewness"] = "left-skewed (negatively skewed)"
        
        # Kurtosis interpretation
        if abs(kurtosis) < 0.5:
            interpretation["kurtosis"] = "mesokurtic (normal-like tails)"
        elif kurtosis > 0.5:
            interpretation["kurtosis"] = "leptokurtic (heavy tails, peaked)"
        else:
            interpretation["kurtosis"] = "platykurtic (light tails, flat)"
        
        # Normality interpretation
        if normality_p is not None:
            if normality_p > 0.05:
                interpretation["normality"] = "appears normally distributed (p > 0.05)"
            else:
                interpretation["normality"] = "not normally distributed (p <= 0.05)"
        
        return interpretation

    # ==================== REGRESSION ANALYSIS ====================

    def simple_linear_regression(
        self,
        df: pd.DataFrame,
        x_column: str,
        y_column: str
    ) -> Dict[str, Any]:
        """
        Perform simple linear regression
        
        Args:
            df: DataFrame containing data
            x_column: Independent variable column name
            y_column: Dependent variable column name
            
        Returns:
            Dictionary containing regression results
        """
        try:
            self.logger.info(f"Performing linear regression: {y_column} ~ {x_column}")
            
            # Validate columns
            if x_column not in df.columns or y_column not in df.columns:
                return {"error": "One or both columns not found in dataset"}
            
            # Prepare data
            data = df[[x_column, y_column]].dropna()
            
            if len(data) < 3:
                return {"error": "Insufficient data points for regression (need at least 3)"}
            
            X = data[x_column].values.reshape(-1, 1)
            y = data[y_column].values
            
            # Fit model
            model = LinearRegression()
            model.fit(X, y)
            
            # Predictions
            y_pred = model.predict(X)
            
            # Calculate metrics
            r2 = r2_score(y, y_pred)
            mse = mean_squared_error(y, y_pred)
            rmse = np.sqrt(mse)
            
            # Correlation coefficient
            correlation = np.corrcoef(X.flatten(), y)[0, 1]
            
            # Residuals
            residuals = y - y_pred
            
            result = {
                "x_column": x_column,
                "y_column": y_column,
                "n_samples": int(len(data)),
                
                # Model parameters
                "coefficients": {
                    "intercept": float(model.intercept_),
                    "slope": float(model.coef_[0])
                },
                
                # Equation
                "equation": f"y = {model.coef_[0]:.4f}x + {model.intercept_:.4f}",
                
                # Metrics
                "metrics": {
                    "r_squared": float(r2),
                    "correlation_coefficient": float(correlation),
                    "mse": float(mse),
                    "rmse": float(rmse)
                },
                
                # Predictions for plotting
                "predictions": {
                    "x_values": [float(x) for x in X.flatten()],
                    "y_actual": [float(y) for y in y],
                    "y_predicted": [float(y) for y in y_pred],
                    "residuals": [float(r) for r in residuals]
                },
                
                # Interpretation
                "interpretation": {
                    "r_squared": self._interpret_r_squared(r2),
                    "correlation": self._interpret_correlation_strength(abs(correlation)),
                    "relationship": "positive" if model.coef_[0] > 0 else "negative"
                },
                
                "timestamp": datetime.utcnow().isoformat()
            }
            
            self.logger.info(f"Linear regression completed: R² = {r2:.4f}")
            return result
            
        except Exception as e:
            self.logger.error(f"Error performing linear regression: {str(e)}")
            raise

    def _interpret_r_squared(self, r2: float) -> str:
        """Interpret R-squared value"""
        if r2 >= 0.9:
            return "excellent fit"
        elif r2 >= 0.7:
            return "good fit"
        elif r2 >= 0.5:
            return "moderate fit"
        elif r2 >= 0.3:
            return "weak fit"
        else:
            return "poor fit"

    # ==================== TIME SERIES ANALYSIS ====================

    def analyze_time_series(
        self,
        df: pd.DataFrame,
        date_column: str,
        value_column: str,
        window_size: int = 7
    ) -> Dict[str, Any]:
        """
        Perform basic time series analysis
        
        Args:
            df: DataFrame containing time series data
            date_column: Column containing dates
            value_column: Column containing values
            window_size: Window size for moving average
            
        Returns:
            Dictionary containing time series analysis
        """
        try:
            self.logger.info(f"Analyzing time series: {value_column} over {date_column}")
            
            # Validate columns
            if date_column not in df.columns or value_column not in df.columns:
                return {"error": "One or both columns not found in dataset"}
            
            # Prepare data
            ts_data = df[[date_column, value_column]].copy()
            ts_data = ts_data.dropna()
            
            # Convert to datetime if needed
            if not pd.api.types.is_datetime64_any_dtype(ts_data[date_column]):
                ts_data[date_column] = pd.to_datetime(ts_data[date_column], errors='coerce')
                ts_data = ts_data.dropna()
            
            # Sort by date
            ts_data = ts_data.sort_values(date_column)
            
            if len(ts_data) < window_size:
                return {"error": f"Insufficient data points (need at least {window_size})"}
            
            # Calculate moving averages
            ts_data['moving_avg'] = ts_data[value_column].rolling(window=window_size).mean()
            ts_data['moving_std'] = ts_data[value_column].rolling(window=window_size).std()
            
            # Trend detection (simple linear regression on time)
            ts_data['time_index'] = range(len(ts_data))
            X = ts_data['time_index'].values.reshape(-1, 1)
            y = ts_data[value_column].values
            
            trend_model = LinearRegression()
            trend_model.fit(X, y)
            ts_data['trend'] = trend_model.predict(X)
            
            # Basic statistics
            result = {
                "date_column": date_column,
                "value_column": value_column,
                "n_samples": int(len(ts_data)),
                "date_range": {
                    "start": ts_data[date_column].min().isoformat(),
                    "end": ts_data[date_column].max().isoformat()
                },
                
                # Time series data
                "data": {
                    "dates": [d.isoformat() for d in ts_data[date_column]],
                    "values": [float(v) for v in ts_data[value_column]],
                    "moving_average": [float(v) if not pd.isna(v) else None 
                                      for v in ts_data['moving_avg']],
                    "trend": [float(v) for v in ts_data['trend']]
                },
                
                # Statistics
                "statistics": {
                    "mean": float(ts_data[value_column].mean()),
                    "median": float(ts_data[value_column].median()),
                    "std": float(ts_data[value_column].std()),
                    "min": float(ts_data[value_column].min()),
                    "max": float(ts_data[value_column].max())
                },
                
                # Trend analysis
                "trend_analysis": {
                    "slope": float(trend_model.coef_[0]),
                    "direction": "increasing" if trend_model.coef_[0] > 0 else "decreasing",
                    "strength": "strong" if abs(trend_model.coef_[0]) > ts_data[value_column].std() * 0.1 
                               else "weak"
                },
                
                # Moving average parameters
                "moving_average": {
                    "window_size": window_size,
                    "type": "simple"
                },
                
                "timestamp": datetime.utcnow().isoformat()
            }
            
            self.logger.info(f"Time series analysis completed: {len(ts_data)} data points")
            return result
            
        except Exception as e:
            self.logger.error(f"Error analyzing time series: {str(e)}")
            raise

    # ==================== CLUSTERING ANALYSIS ====================

    def perform_kmeans_clustering(
        self,
        df: pd.DataFrame,
        columns: List[str],
        n_clusters: int = 3,
        random_state: int = 42
    ) -> Dict[str, Any]:
        """
        Perform K-means clustering analysis
        
        Args:
            df: DataFrame containing data
            columns: List of column names to use for clustering
            n_clusters: Number of clusters
            random_state: Random seed for reproducibility
            
        Returns:
            Dictionary containing clustering results
        """
        try:
            self.logger.info(f"Performing K-means clustering with k={n_clusters}")
            
            # Validate columns
            missing_cols = [col for col in columns if col not in df.columns]
            if missing_cols:
                return {"error": f"Columns not found: {missing_cols}"}
            
            # Prepare data
            cluster_data = df[columns].dropna()
            
            if len(cluster_data) < n_clusters:
                return {"error": f"Insufficient data points (need at least {n_clusters})"}
            
            # Standardize features
            scaler = StandardScaler()
            X_scaled = scaler.fit_transform(cluster_data)
            
            # Perform clustering
            kmeans = KMeans(n_clusters=n_clusters, random_state=random_state, n_init=10)
            cluster_labels = kmeans.fit_predict(X_scaled)
            
            # Add cluster labels to original data
            cluster_data['cluster'] = cluster_labels
            
            # Calculate cluster statistics
            cluster_stats = []
            for i in range(n_clusters):
                cluster_mask = cluster_labels == i
                cluster_points = cluster_data[cluster_mask]
                
                stats = {
                    "cluster_id": int(i),
                    "size": int(cluster_mask.sum()),
                    "percentage": float(cluster_mask.sum() / len(cluster_data) * 100),
                    "centroid": [float(x) for x in kmeans.cluster_centers_[i]],
                    "statistics": {}
                }
                
                # Calculate statistics for each feature
                for col in columns:
                    stats["statistics"][col] = {
                        "mean": float(cluster_points[col].mean()),
                        "std": float(cluster_points[col].std()),
                        "min": float(cluster_points[col].min()),
                        "max": float(cluster_points[col].max())
                    }
                
                cluster_stats.append(stats)
            
            # Prepare data for 2D visualization (use first 2 columns or PCA)
            if len(columns) >= 2:
                viz_data = {
                    "x_column": columns[0],
                    "y_column": columns[1],
                    "points": [
                        {
                            "x": float(row[columns[0]]),
                            "y": float(row[columns[1]]),
                            "cluster": int(row['cluster'])
                        }
                        for _, row in cluster_data.iterrows()
                    ]
                }
            else:
                viz_data = None
            
            result = {
                "n_clusters": n_clusters,
                "n_samples": int(len(cluster_data)),
                "features": columns,
                "inertia": float(kmeans.inertia_),
                
                # Cluster statistics
                "clusters": cluster_stats,
                
                # Visualization data
                "visualization": viz_data,
                
                # Cluster assignments
                "cluster_assignments": [int(label) for label in cluster_labels],
                
                "timestamp": datetime.utcnow().isoformat()
            }
            
            self.logger.info(
                f"K-means clustering completed: {n_clusters} clusters, "
                f"inertia={kmeans.inertia_:.2f}"
            )
            
            return result
            
        except Exception as e:
            self.logger.error(f"Error performing clustering: {str(e)}")
            raise

    # ==================== COMPREHENSIVE ANALYSIS ====================

    def run_comprehensive_analysis(
        self,
        df: pd.DataFrame,
        options: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """
        Run comprehensive statistical analysis on dataset
        
        Args:
            df: DataFrame to analyze
            options: Analysis options (which analyses to run)
            
        Returns:
            Dictionary containing all analysis results
        """
        try:
            self.logger.info("Running comprehensive statistical analysis")
            
            options = options or {}
            results = {}
            
            # Descriptive statistics (always run)
            results['descriptive'] = self.calculate_descriptive_statistics(df)
            
            # Correlation analysis
            if options.get('correlation', True):
                results['correlation'] = self.calculate_correlation_matrix(df)
            
            # Distribution analysis for numeric columns
            if options.get('distribution', True):
                numeric_cols = df.select_dtypes(include=[np.number]).columns
                if len(numeric_cols) > 0:
                    # Analyze first numeric column as example
                    results['distribution'] = self.analyze_distribution(
                        df, 
                        numeric_cols[0]
                    )
            
            self.logger.info("Comprehensive analysis completed")
            return {
                "results": results,
                "timestamp": datetime.utcnow().isoformat()
            }
            
        except Exception as e:
            self.logger.error(f"Error in comprehensive analysis: {str(e)}")
            raise


# Global service instance
statistical_analysis_service = StatisticalAnalysisService()
