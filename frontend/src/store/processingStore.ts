import { create } from 'zustand';
import type { ProcessingTask, UploadedFile, DataProfile } from '../types/data';

interface ProcessingStore {
  activeTasks: ProcessingTask[];
  uploadedFiles: UploadedFile[];
  currentDataProfile: DataProfile | null;
  isProcessing: boolean;

  // Actions
  addTask: (task: ProcessingTask) => void;
  updateTask: (taskId: string, updates: Partial<ProcessingTask>) => void;
  updateTaskProgress: (taskId: string, updates: Partial<ProcessingTask>) => void;
  removeTask: (taskId: string) => void;
  clearTasks: () => void;
  addUploadedFile: (file: UploadedFile) => void;
  updateUploadedFile: (fileId: string, updates: Partial<UploadedFile>) => void;
  removeUploadedFile: (fileId: string) => void;
  clearUploadedFiles: () => void;
  setDataProfile: (profile: DataProfile | null) => void;
  setProcessing: (isProcessing: boolean) => void;
  reset: () => void;
}

export const useProcessingStore = create<ProcessingStore>((set) => ({
  activeTasks: [],
  uploadedFiles: [],
  currentDataProfile: null,
  isProcessing: false,

  addTask: (task) => set((state) => ({
    activeTasks: [...state.activeTasks, task],
    isProcessing: true
  })),

  updateTask: (taskId, updates) => set((state) => {
    const updatedTasks = state.activeTasks.map((task) =>
      task.id === taskId ? { ...task, ...updates } : task
    );
    const stillProcessing = updatedTasks.some(
      (task) => task.status === 'running' || task.status === 'pending'
    );
    return {
      activeTasks: updatedTasks,
      isProcessing: stillProcessing,
    };
  }),

  updateTaskProgress: (taskId, updates) => set((state) => ({
    activeTasks: state.activeTasks.map((task) =>
      task.id === taskId ? { ...task, ...updates } : task
    )
  })),

  removeTask: (taskId) => set((state) => ({
    activeTasks: state.activeTasks.filter((task) => task.id !== taskId)
  })),

  clearTasks: () => set({ activeTasks: [], isProcessing: false }),

  addUploadedFile: (file) => set((state) => ({
    uploadedFiles: [...state.uploadedFiles, file]
  })),

  updateUploadedFile: (fileId, updates) => set((state) => ({
    uploadedFiles: state.uploadedFiles.map((file) =>
      file.id === fileId ? { ...file, ...updates } : file
    )
  })),

  removeUploadedFile: (fileId) => set((state) => ({
    uploadedFiles: state.uploadedFiles.filter((file) => file.id !== fileId)
  })),

  clearUploadedFiles: () => set({ uploadedFiles: [] }),

  setDataProfile: (profile) => set({ currentDataProfile: profile }),

  setProcessing: (isProcessing) => set({ isProcessing }),

  // Reset all state
  reset: () => set({
    activeTasks: [],
    uploadedFiles: [],
    currentDataProfile: null,
    isProcessing: false
  })
}));
