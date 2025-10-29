import { apiClient, replaceUrlParams } from './api';
import { API_ENDPOINTS } from '../utils/constants';
import type { ScrapingRequest, ProcessingTask, ScrapingSource } from '../types/data';

interface PromptInterpretationRequest {
  prompt: string;
  context?: Record<string, any>;
  user_preferences?: Record<string, any>;
}

interface PromptInterpretationResponse {
  request_type: string;
  intent: string;
  confidence: number;
  parameters: Record<string, any>;
  scraping_targets?: Array<{
    url: string;
    description: string;
    data_points: string[];
    confidence: number;
    estimated_records?: number;
  }>;
  suggested_sources?: string[];
  data_requirements?: Record<string, any>;
  estimated_complexity: string;
  recommendations: string[];
}

interface DataSourceSuggestionRequest {
  intent: string;
  domain?: string;
  requirements?: Record<string, any>;
}

interface ScrapingPlanRequest {
  target_url: string;
  data_requirements: Record<string, any>;
  constraints?: Record<string, any>;
}

interface ScrapingJobRequest {
  prompt?: string;
  targets?: Array<{
    url: string;
    description: string;
    data_points: string[];
    confidence: number;
  }>;
  parameters?: Record<string, any>;
  project_name?: string;
}

interface ScrapingJob {
  job_id: string;
  status: string;
  project_name: string;
  targets: any[];
  created_at: string;
  updated_at?: string;
  progress?: number;
  message?: string;
  result?: any;
  error?: string;
}

export const scrapingService = {
  // Interpret natural language prompt
  interpretPrompt: async (request: PromptInterpretationRequest): Promise<PromptInterpretationResponse> => {
    const response = await apiClient.post('/api/v1/scraping/interpret-prompt', request);
    return response.data;
  },

  // Suggest data sources
  suggestDataSources: async (request: DataSourceSuggestionRequest): Promise<any> => {
    const response = await apiClient.post('/api/v1/scraping/suggest-sources', request);
    return response.data;
  },

  // Generate scraping plan
  generateScrapingPlan: async (request: ScrapingPlanRequest): Promise<any> => {
    const response = await apiClient.post('/api/v1/scraping/generate-plan', request);
    return response.data;
  },

  // Start scraping job
  startScrapingJob: async (request: ScrapingJobRequest): Promise<any> => {
    const response = await apiClient.post('/api/v1/scraping/start-job', request);
    return response.data;
  },

  // List scraping jobs
  listScrapingJobs: async (limit = 20, offset = 0): Promise<{ jobs: ScrapingJob[]; total: number }> => {
    const response = await apiClient.get('/api/v1/scraping/jobs', {
      params: { limit, offset }
    });
    return response.data;
  },

  // Get specific scraping job
  getScrapingJob: async (jobId: string): Promise<ScrapingJob> => {
    const response = await apiClient.get(`/api/v1/scraping/jobs/${jobId}`);
    return response.data;
  },

  // Cancel scraping job
  cancelScrapingJob: async (jobId: string): Promise<{ message: string; job_id: string }> => {
    const response = await apiClient.delete(`/api/v1/scraping/jobs/${jobId}`);
    return response.data;
  },

  // Legacy methods for backward compatibility
  // Create scraping request
  createScrapingRequest: async (
    request: ScrapingRequest
  ): Promise<{ task: ProcessingTask; sources: ScrapingSource[] }> => {
    const response = await apiClient.post(API_ENDPOINTS.SCRAPING_REQUEST, request);
    return response.data;
  },

  // Get scraping status
  getScrapingStatus: async (taskId: string): Promise<ProcessingTask> => {
    const url = replaceUrlParams(API_ENDPOINTS.GET_SCRAPING_STATUS, { id: taskId });
    const response = await apiClient.get(url);
    return response.data;
  },

  // Cancel scraping task
  cancelScraping: async (taskId: string): Promise<void> => {
    const url = replaceUrlParams(API_ENDPOINTS.CANCEL_TASK, { id: taskId });
    await apiClient.post(url);
  },
};
