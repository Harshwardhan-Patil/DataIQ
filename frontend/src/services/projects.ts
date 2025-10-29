import { apiClient } from './api';
import type { Project, ProjectCreate, ProjectUpdate } from '../types/data';


export const projectsService = {
  // Get all projects
  getProjects: async (): Promise<Project[]> => {
    const response = await apiClient.get('/api/v1/projects/');
    return response.data;
  },

  // Get current/default project
  getCurrentProject: async (): Promise<Project> => {
    const response = await apiClient.get('/api/v1/projects/current');
    return response.data;
  },

  // Get single project
  getProject: async (projectId: string): Promise<Project> => {
    const response = await apiClient.get(`/api/v1/projects/${projectId}`);
    return response.data;
  },

  // Create project
  createProject: async (data: ProjectCreate): Promise<Project> => {
    const response = await apiClient.post('/api/v1/projects/', data);
    return response.data;
  },

  // Update project
  updateProject: async (
    projectId: string,
    data: ProjectUpdate
  ): Promise<Project> => {
    const response = await apiClient.put(`/api/v1/projects/${projectId}`, data);
    return response.data;
  },

  // Delete project
  deleteProject: async (projectId: string): Promise<void> => {
    await apiClient.delete(`/api/v1/projects/${projectId}`);
  },
};
