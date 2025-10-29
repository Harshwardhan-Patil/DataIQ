import { apiClient } from '../utils/api';
import type {
  DataProfile,
  CleaningConfig,
  CleaningRecommendation,
  CleaningMethods,
  TaskStatus,
  CleaningResults,
  Dataset
} from '../types';

export class DataCleaningService {
  // Get data profile synchronously (for smaller datasets)
  // static async getDataProfile(datasetId: string): Promise<{
  //   profile: DataProfile;
  //   recommendations: CleaningRecommendation[];
  //   status: string;
  // }> {
  //   const response = await apiClient.get(`/api/v1/data-cleaning/datasets/${datasetId}/profile/sync`);
  //   return response.data;
  // }

  static async getCachedProfile(datasetId: string): Promise<{
    status: 'completed' | 'processing' | 'failed' | 'not_started';
    profile: DataProfile | null;
    recommendations: CleaningRecommendation[];
    generated_at: string | null;
    needs_refresh: boolean;
    message?: string;
    error?: string;
  }> {
    const response = await apiClient.get(
      `/api/v1/data-cleaning/datasets/${datasetId}/profile/cached`
    );
    return response.data;
  }

  static async getDataProfile(datasetId: string): Promise<{
    profile: DataProfile;
    recommendations: CleaningRecommendation[];
    status: string;
  }> {
    const response = await apiClient.get(
      `/api/v1/data-cleaning/datasets/${datasetId}/profile/sync`
    );
    return response.data;
  }


  // Start comprehensive data cleaning process
  static async startComprehensiveCleaning(
    datasetId: string,
    config: CleaningConfig
  ): Promise<{ task_id: string; status: string; message: string }> {
    const response = await apiClient.post(
      `/api/v1/data-cleaning/datasets/${datasetId}/clean/comprehensive`,
      config
    );
    return response.data;
  }

  // Start single cleaning operation
  static async startSingleOperation(
    datasetId: string,
    operation: string,
    config: any
  ): Promise<{ task_id: string; status: string; message: string }> {
    const response = await apiClient.post(
      `/api/v1/data-cleaning/datasets/${datasetId}/clean/operation`,
      { operation, ...config }
    );
    return response.data;
  }

  // Start data profiling task
  static async startDataProfiling(
    datasetId: string
  ): Promise<{ task_id: string; status: string; message: string }> {
    const response = await apiClient.post(
      `/api/v1/data-cleaning/datasets/${datasetId}/profile`
    );
    return response.data;
  }

  // Get available cleaning methods
  static async getCleaningMethods(datasetId: string): Promise<CleaningMethods> {
    const response = await apiClient.get(
      `/api/v1/data-cleaning/datasets/${datasetId}/cleaning/methods`
    );
    return response.data;
  }

  // Get AI-powered cleaning recommendations
  static async getCleaningRecommendations(datasetId: string): Promise<{
    recommendations: CleaningRecommendation[];
    suggested_config: CleaningConfig;
    analysis_summary: {
      total_columns: number;
      missing_columns: number;
      duplicate_percentage: number;
      text_columns: number;
      numeric_columns: number;
    };
  }> {
    const response = await apiClient.get(
      `/api/v1/data-cleaning/datasets/${datasetId}/cleaning/recommendations`
    );
    console.log(response.data);
    return response.data;
  }

  // Get task status
  static async getTaskStatus(taskId: string): Promise<TaskStatus> {
    const response = await apiClient.get(`/api/v1/data-cleaning/tasks/${taskId}/status`);
    return response.data;
  }

  // Download cleaned data
  static async downloadCleanedData(datasetId: string): Promise<Blob> {
    const response = await apiClient.get(
      `/api/v1/upload/datasets/${datasetId}/download/cleaned`,
      { responseType: 'blob' }
    );
    return response.data;
  }

  // Get dataset information
  static async getDataset(datasetId: string): Promise<Dataset> {
    const response = await apiClient.get(`/api/v1/upload/datasets/${datasetId}`);
    return response.data;
  }

  // Get data preview
  static async getDataPreview(
    datasetId: string,
    options?: {
      limit?: number;
      offset?: number;
      columns?: string[];
    }
  ): Promise<{
    rows: any[];
    total_rows: number;
    has_more: boolean;
    limit: number;
    offset: number;
  }> {
    const params = new URLSearchParams();
    if (options?.limit) params.append('limit', options.limit.toString());
    if (options?.offset) params.append('offset', options.offset.toString());
    if (options?.columns) {
      options.columns.forEach(col => params.append('columns', col));
    }

    const response = await apiClient.get(
      `/api/v1/upload/datasets/${datasetId}/preview?${params.toString()}`
    );
    return response.data;
  }
}

// React Query keys for data cleaning
export const dataCleaningKeys = {
  all: ['dataCleaning'] as const,
  profile: (datasetId: string) => [...dataCleaningKeys.all, 'profile', datasetId] as const,
  methods: (datasetId: string) => [...dataCleaningKeys.all, 'methods', datasetId] as const,
  recommendations: (datasetId: string) => [...dataCleaningKeys.all, 'recommendations', datasetId] as const,
  dataset: (datasetId: string) => [...dataCleaningKeys.all, 'dataset', datasetId] as const,
  preview: (datasetId: string, options?: any) => [...dataCleaningKeys.all, 'preview', datasetId, options] as const,
  taskStatus: (taskId: string) => [...dataCleaningKeys.all, 'taskStatus', taskId] as const,
};
