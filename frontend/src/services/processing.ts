import { apiClient, replaceUrlParams } from './api';
import { API_ENDPOINTS } from '../utils/constants';
import type { ProcessingTask, DataProfile } from '../types/data';

export const processingService = {
  // Get all tasks
  getTasks: async (): Promise<ProcessingTask[]> => {
    const response = await apiClient.get(API_ENDPOINTS.GET_TASKS);
    return response.data;
  },

  // Get single task
  getTask: async (taskId: string): Promise<ProcessingTask> => {
    const url = replaceUrlParams(API_ENDPOINTS.GET_TASK, { id: taskId });
    const response = await apiClient.get(url);
    return response.data;
  },

  // Cancel task
  cancelTask: async (taskId: string): Promise<void> => {
    const url = replaceUrlParams(API_ENDPOINTS.CANCEL_TASK, { id: taskId });
    await apiClient.post(url);
  },

  // Get data profile
  getDataProfile: async (dataId: string): Promise<DataProfile> => {
    const url = replaceUrlParams(API_ENDPOINTS.GET_DATA_PROFILE, { id: dataId });
    const response = await apiClient.get(url);
    return response.data;
  },

  // Get data preview
  getDataPreview: async (dataId: string, limit: number = 100): Promise<any> => {
    const url = replaceUrlParams(API_ENDPOINTS.GET_DATA_PREVIEW, { id: dataId });
    const response = await apiClient.get(url, { params: { limit } });
    return response.data;
  },
};
