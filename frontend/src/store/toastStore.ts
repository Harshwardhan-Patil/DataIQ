import { create } from 'zustand';
import type { Toast } from '@/components/feedback/ToastNotification';

interface ToastStore {
  toasts: Toast[];
  addToast: (toast: Omit<Toast, 'id'>) => void;
  removeToast: (id: string) => void;
  clearAllToasts: () => void;
  updateToast: (id: string, updates: Partial<Toast>) => void;
}

export const useToastStore = create<ToastStore>((set, get) => ({
  toasts: [],

  addToast: (toastData) => {
    const id = Math.random().toString(36).substr(2, 9);
    const toast: Toast = {
      id,
      duration: 5000,
      ...toastData,
    };

    set((state) => ({
      toasts: [...state.toasts, toast],
    }));

    // Auto-remove non-persistent toasts
    if (!toast.persistent && toast.type !== 'loading') {
      setTimeout(() => {
        get().removeToast(id);
      }, toast.duration || 5000);
    }
  },

  removeToast: (id) => {
    set((state) => ({
      toasts: state.toasts.filter((toast) => toast.id !== id),
    }));
  },

  clearAllToasts: () => {
    set({ toasts: [] });
  },

  updateToast: (id, updates) => {
    set((state) => ({
      toasts: state.toasts.map((toast) =>
        toast.id === id ? { ...toast, ...updates } : toast
      ),
    }));
  },
}));

// Convenience functions for common toast types
export const toast = {
  success: (title: string, message?: string, options?: Partial<Toast>) => {
    useToastStore.getState().addToast({
      type: 'success',
      title,
      message,
      ...options,
    });
  },

  error: (title: string, message?: string, options?: Partial<Toast>) => {
    useToastStore.getState().addToast({
      type: 'error',
      title,
      message,
      duration: 8000, // Longer duration for errors
      ...options,
    });
  },

  warning: (title: string, message?: string, options?: Partial<Toast>) => {
    useToastStore.getState().addToast({
      type: 'warning',
      title,
      message,
      duration: 6000,
      ...options,
    });
  },

  info: (title: string, message?: string, options?: Partial<Toast>) => {
    useToastStore.getState().addToast({
      type: 'info',
      title,
      message,
      ...options,
    });
  },

  loading: (title: string, message?: string, options?: Partial<Toast>) => {
    const { addToast } = useToastStore.getState();
    const id = Math.random().toString(36).substr(2, 9);

    addToast({
      id,
      type: 'loading',
      title,
      message,
      persistent: true,
      ...options,
    });

    return id; // Return ID so it can be updated/removed later
  },

  updateProgress: (id: string, progress: number, message?: string) => {
    useToastStore.getState().updateToast(id, {
      progress,
      ...(message && { message }),
    });
  },

  dismiss: (id: string) => {
    useToastStore.getState().removeToast(id);
  },

  promise: async <T>(
    promise: Promise<T>,
    {
      loading,
      success,
      error,
    }: {
      loading: string;
      success: string | ((data: T) => string);
      error: string | ((error: any) => string);
    }
  ): Promise<T> => {
    const loadingId = toast.loading(loading);

    try {
      const result = await promise;
      toast.dismiss(loadingId);

      const successMessage = typeof success === 'function' ? success(result) : success;
      toast.success(successMessage);

      return result;
    } catch (err) {
      toast.dismiss(loadingId);

      const errorMessage = typeof error === 'function' ? error(err) : error;
      toast.error(errorMessage);

      throw err;
    }
  },
};
