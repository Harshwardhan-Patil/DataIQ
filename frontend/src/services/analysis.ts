/**
 * Statistical Analysis Service
 * 
 * apiClient service for performing statistical analysis on datasets including:
 * - Descriptive statistics
 * - Correlation analysis
 * - Distribution analysis
 * - Regression analysis
 * - Time series analysis
 * - Clustering analysis
 */

import { apiClient } from './api';

export interface DescriptiveAnalysisRequest {
  columns?: string[];
}

export interface CorrelationAnalysisRequest {
  method?: 'pearson' | 'spearman' | 'kendall';
  columns?: string[];
}

export interface DistributionAnalysisRequest {
  column: string;
  bins?: number;
}

export interface RegressionAnalysisRequest {
  x_column: string;
  y_column: string;
}

export interface TimeSeriesAnalysisRequest {
  date_column: string;
  value_column: string;
  window_size?: number;
}

export interface ClusteringAnalysisRequest {
  columns: string[];
  n_clusters?: number;
  random_state?: number;
}

export interface ComprehensiveAnalysisRequest {
  include_correlation?: boolean;
  include_distribution?: boolean;
}

export interface AnalysisResponse<T = any> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
}

export interface ColumnInfo {
  name: string;
  dtype: string;
  is_numeric: boolean;
  is_datetime: boolean;
  non_null_count: number;
  null_count: number;
}

class AnalysisService {
  /**
   * Get descriptive statistics for dataset
   */
  async getDescriptiveStatistics(
    datasetId: string,
    request: DescriptiveAnalysisRequest = {}
  ): Promise<AnalysisResponse> {
    const response = await apiClient.post(
      `/api/v1/analysis/datasets/${datasetId}/descriptive`,
      request
    );
    return response.data;
  }

  /**
   * Get correlation analysis
   */
  async getCorrelationAnalysis(
    datasetId: string,
    request: CorrelationAnalysisRequest = {}
  ): Promise<AnalysisResponse> {
    const response = await apiClient.post(
      `/api/v1/analysis/datasets/${datasetId}/correlation`,
      request
    );
    return response.data;
  }

  /**
   * Get distribution analysis for a column
   */
  async getDistributionAnalysis(
    datasetId: string,
    request: DistributionAnalysisRequest
  ): Promise<AnalysisResponse> {
    const response = await apiClient.post(
      `/api/v1/analysis/datasets/${datasetId}/distribution`,
      request
    );
    return response.data;
  }

  /**
   * Get regression analysis
   */
  async getRegressionAnalysis(
    datasetId: string,
    request: RegressionAnalysisRequest
  ): Promise<AnalysisResponse> {
    const response = await apiClient.post(
      `/api/v1/analysis/datasets/${datasetId}/regression`,
      request
    );
    return response.data;
  }

  /**
   * Get time series analysis
   */
  async getTimeSeriesAnalysis(
    datasetId: string,
    request: TimeSeriesAnalysisRequest
  ): Promise<AnalysisResponse> {
    const response = await apiClient.post(
      `/api/v1/analysis/datasets/${datasetId}/timeseries`,
      request
    );
    return response.data;
  }

  /**
   * Get clustering analysis
   */
  async getClusteringAnalysis(
    datasetId: string,
    request: ClusteringAnalysisRequest
  ): Promise<AnalysisResponse> {
    const response = await apiClient.post(
      `/api/v1/analysis/datasets/${datasetId}/clustering`,
      request
    );
    return response.data;
  }

  /**
   * Run comprehensive analysis
   */
  async getComprehensiveAnalysis(
    datasetId: string,
    request: ComprehensiveAnalysisRequest = {}
  ): Promise<AnalysisResponse> {
    const response = await apiClient.post(
      `/api/v1/analysis/datasets/${datasetId}/comprehensive`,
      request
    );
    return response.data;
  }

  /**
   * Get dataset columns information
   */
  async getDatasetColumns(datasetId: string): Promise<AnalysisResponse<{
    total_rows: number;
    total_columns: number;
    columns: ColumnInfo[];
  }>> {
    const response = await apiClient.get(
      `/api/v1/analysis/datasets/${datasetId}/columns`
    );
    return response.data;
  }

  /**
   * Get numeric columns only
   */
  async getNumericColumns(datasetId: string): Promise<AnalysisResponse<{
    numeric_columns: string[];
    count: number;
  }>> {
    const response = await apiClient.get(
      `/api/v1/analysis/datasets/${datasetId}/numeric-columns`
    );
    return response.data;
  }
}

export const analysisService = new AnalysisService();
export default analysisService;
