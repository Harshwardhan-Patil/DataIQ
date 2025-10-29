import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Project } from '../types/data';
import { projectsService } from '../services/projects';

interface ProjectState {
  currentProject: Project | null;
  projects: Project[];
  isLoading: boolean;
  error: string | null;
  
  // Actions
  setCurrentProject: (project: Project) => void;
  setProjects: (projects: Project[]) => void;
  fetchCurrentProject: () => Promise<void>;
  fetchProjects: () => Promise<void>;
  createProject: (data: { name: string; description?: string }) => Promise<Project>;
  clearError: () => void;
}

export const useProjectStore = create<ProjectState>()(
  persist(
    (set, get) => ({
      currentProject: null,
      projects: [],
      isLoading: false,
      error: null,

      setCurrentProject: (project: Project) => {
        set({ currentProject: project });
      },

      setProjects: (projects: Project[]) => {
        set({ projects });
      },

      fetchCurrentProject: async () => {
        set({ isLoading: true, error: null });
        try {
          const project = await projectsService.getCurrentProject();
          set({ currentProject: project, isLoading: false });
        } catch (error: any) {
          set({ 
            error: error?.message || 'Failed to fetch current project', 
            isLoading: false 
          });
        }
      },

      fetchProjects: async () => {
        set({ isLoading: true, error: null });
        try {
          const projects = await projectsService.getProjects();
          set({ projects, isLoading: false });
        } catch (error: any) {
          set({ 
            error: error?.message || 'Failed to fetch projects', 
            isLoading: false 
          });
        }
      },

      createProject: async (data: { name: string; description?: string }) => {
        set({ isLoading: true, error: null });
        try {
          const project = await projectsService.createProject(data);
          const { projects } = get();
          set({ 
            projects: [...projects, project],
            currentProject: project,
            isLoading: false 
          });
          return project;
        } catch (error: any) {
          set({ 
            error: error?.message || 'Failed to create project', 
            isLoading: false 
          });
          throw error;
        }
      },

      clearError: () => {
        set({ error: null });
      },
    }),
    {
      name: 'project-store',
      partialize: (state) => ({ 
        currentProject: state.currentProject,
        projects: state.projects 
      }),
    }
  )
);
