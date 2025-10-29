import { apiClient, uploadFileWithProgress, replaceUrlParams } from './api';
import { API_ENDPOINTS } from '../utils/constants';
import type { UploadedFile, ProcessingTask } from '../types/data';

export const uploadService = {
  // Upload file with progress tracking
  uploadFile: async (
    file: File,
    projectId: string,
    onProgress?: (progress: number) => void
  ): Promise<any> => {
    // Backend returns FileUploadResponse directly, not { file, task }
    const result = await uploadFileWithProgress(file, projectId, onProgress);
    return result;
  },

  // Get upload status
  getUploadStatus: async (uploadId: string): Promise<ProcessingTask> => {
    const url = replaceUrlParams(API_ENDPOINTS.GET_UPLOAD_STATUS, { id: uploadId });
    const response = await apiClient.get(url);
    return response.data;
  },

  // Cancel upload
  cancelUpload: async (uploadId: string): Promise<void> => {
    const url = replaceUrlParams(API_ENDPOINTS.CANCEL_TASK, { id: uploadId });
    await apiClient.post(url);
  },
};
