import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { DataCleaningService, dataCleaningKeys } from '../services/dataCleaning';
import { toast } from '../store/toastStore';
import type { CleaningConfig } from '../types/dataCleaning';
import { useTaskSubscription } from './useWebSocket';

// --- Unchanged Hooks (Correct as is) ---
export const useDataset = (datasetId: string, enabled: boolean = true) => {
  return useQuery({
    queryKey: dataCleaningKeys.dataset(datasetId),
    queryFn: () => DataCleaningService.getDataset(datasetId),
    enabled: enabled && !!datasetId,
    staleTime: 10 * 60 * 1000,
    retry: 2,
  });
};

export const useCleaningMethods = (datasetId: string, enabled: boolean = true) => {
  return useQuery({
    queryKey: dataCleaningKeys.methods(datasetId),
    queryFn: () => DataCleaningService.getCleaningMethods(datasetId),
    enabled: enabled && !!datasetId,
    staleTime: 30 * 60 * 1000,
    retry: 2,
  });
};

export const useCleaningRecommendations = (datasetId: string, enabled: boolean = true) => {
  return useQuery({
    queryKey: dataCleaningKeys.recommendations(datasetId),
    queryFn: () => DataCleaningService.getCleaningRecommendations(datasetId),
    enabled: enabled && !!datasetId,
    staleTime: 5 * 60 * 1000,
    retry: 2,
  });
};

export const useDataPreview = (
  datasetId: string,
  options?: { limit?: number; offset?: number; columns?: string[] },
  enabled: boolean = true
) => {
  return useQuery({
    queryKey: dataCleaningKeys.preview(datasetId, options),
    queryFn: () => DataCleaningService.getDataPreview(datasetId, options),
    enabled: enabled && !!datasetId,
    staleTime: 10 * 60 * 1000,
    retry: 2,
  });
};

export const useStartComprehensiveCleaning = () => {
  // ... (This hook is correct, no changes needed)
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ datasetId, config }: { datasetId: string; config: CleaningConfig }) =>
      DataCleaningService.startComprehensiveCleaning(datasetId, config),
    onSuccess: (data) => {
      toast.success("Cleaning Started", "Data cleaning process has been initiated");
      queryClient.invalidateQueries({ queryKey: dataCleaningKeys.all });
    },
    onError: (error: any) => {
      console.error('Error starting comprehensive cleaning:', error);
      toast.error("Error", error.response?.data?.detail || "Failed to start data cleaning");
    },
  });
};

export const useStartSingleOperation = () => {
  // ... (This hook is correct, no changes needed)
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ datasetId, operation, config }: { datasetId: string; operation: string; config: any; }) =>
      DataCleaningService.startSingleOperation(datasetId, operation, config),
    onSuccess: (data, variables) => {
      toast.success("Operation Started", `${variables.operation} operation has been initiated`);
      queryClient.invalidateQueries({ queryKey: dataCleaningKeys.all });
    },
    onError: (error: any) => {
      console.error('Error starting single operation:', error);
      toast.error("Error", error.response?.data?.detail || "Failed to start operation");
    },
  });
};

export const useDownloadCleanedData = () => {
  return useMutation({
    mutationFn: (datasetId: string) => DataCleaningService.downloadCleanedData(datasetId),
    onSuccess: (blob, datasetId) => {
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = `dataset_${datasetId}_cleaned.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success("Download Started", "Your cleaned data is being downloaded");
    },
    onError: (error: any) => {
      console.error('Error downloading cleaned data:', error);
      toast.error("Download Failed", error.response?.data?.detail || "Failed to download cleaned data");
    },
  });
};


export const useStartDataProfiling = () => {
  return useMutation({
    mutationFn: (datasetId: string) =>
      DataCleaningService.startDataProfiling(datasetId),
    onSuccess: () => {
      toast.info("Analysis Started", "Your dataset is being analyzed...");
    },
    onError: (error: any) => {
      console.error('Error starting data profiling:', error);
      toast.error("Analysis Failed", error.response?.data?.detail || "Failed to start profiling");
    },
  });
};

export const useDatasetInfo = (datasetId: string, enabled: boolean = true) => {
  return useQuery({
    queryKey: dataCleaningKeys.dataset(datasetId),
    queryFn: () => DataCleaningService.getDataset(datasetId),
    enabled: enabled && !!datasetId,
    staleTime: 10 * 60 * 1000,
    retry: 2,
  });
};

export const useCachedProfile = (datasetId: string, enabled: boolean = true) => {
  return useQuery({
    queryKey: dataCleaningKeys.profile(datasetId),
    queryFn: () => DataCleaningService.getCachedProfile(datasetId),
    enabled: enabled && !!datasetId,
    staleTime: 30 * 1000,
    retry: 2,
  });
};


/**
 *  The single source of truth for the data cleaning page.
 * Manages the profiling task lifecycle from start to finish using WebSockets.
 */
export const useCleaningState = (datasetId: string) => {
  const queryClient = useQueryClient();

  // Track which task (if any) is currently active so we know which WebSocket events to listen for
  const [activeProfilingTaskId, setActiveProfilingTaskId] = useState<string | null>(null);
  const [activeCleaningTaskId, setActiveCleaningTaskId] = useState<string | null>(null);

  const datasetQuery = useDatasetInfo(datasetId);
  const cachedProfileQuery = useCachedProfile(datasetId);
  const methodsQuery = useCleaningMethods(datasetId);

  const startProfilingMutation = useStartDataProfiling();
  const startCleaningMutation = useStartComprehensiveCleaning();
  const startOperationMutation = useStartSingleOperation();
  const downloadMutation = useDownloadCleanedData();
  // ... (other mutations can be added here as needed)

  // WebSocket listener for the final task result.
  useTaskSubscription(activeProfilingTaskId, {
    onComplete: (result) => {
      toast.success("Analysis Complete", "Dataset profile is ready.");

      // ✅ FastAPI enriched the payload with data from MongoDB
      // Data comes in main payload after FastAPI fetched from DB
      const profile = result.profile;
      const recommendations = result.recommendations || [];

      if (!profile) {
        // Fallback: refetch from API if data missing
        queryClient.invalidateQueries({ queryKey: dataCleaningKeys.profile(datasetId) });
        setActiveProfilingTaskId(null);
        return;
      }

      // Manually update the React Query cache with data from the WebSocket.
      // This is instant and avoids an unnecessary network request.
      queryClient.setQueryData(dataCleaningKeys.profile(datasetId), {
        status: 'completed',
        profile: profile,
        recommendations: recommendations,
        generated_at: new Date().toISOString(),
        needs_refresh: false,
      });
      setActiveProfilingTaskId(null); // Stop listening for this task
    },
    onError: (error) => {
      toast.error("Analysis Failed", error);
      // Refetch from the server to get the official "failed" status
      queryClient.invalidateQueries({ queryKey: dataCleaningKeys.profile(datasetId) });
      setActiveProfilingTaskId(null); // Stop listening for this task
    }
  });

  // ✅ WebSocket listener for CLEANING task results
  useTaskSubscription(activeCleaningTaskId, {
    onComplete: (result) => {
      console.log('✅ Cleaning task completed, updating cache:', result);

      // ✅ Extract cleaning results from enriched payload (FastAPI fetched from MongoDB)
      const cleaningResults = result.cleaning_results;
      const cleaningHistory = result.cleaning_history;

      if (cleaningResults) {
        // Update React Query cache with cleaning results
        queryClient.setQueryData(dataCleaningKeys.dataset(datasetId), (oldData: any) => ({
          ...oldData,
          cleaning_results: cleaningResults,
          cleaning_history: cleaningHistory || [],
          cleaning_status: 'completed',
        }));

        toast.success("Cleaning Complete", "Your data has been cleaned successfully!");
      } else {
        // Fallback: refetch from API if data missing
        queryClient.invalidateQueries({ queryKey: dataCleaningKeys.dataset(datasetId) });
      }

      setActiveCleaningTaskId(null); // Stop listening
    },
    onError: (error) => {
      toast.error("Cleaning Failed", error);
      queryClient.invalidateQueries({ queryKey: dataCleaningKeys.dataset(datasetId) });
      setActiveCleaningTaskId(null);
    }
  });

  const startProfiling = async () => {
    if (!datasetId) return;

    try {
      // 1. Call the mutation to start the task and get the task_id
      const result = await startProfilingMutation.mutateAsync(datasetId);

      if (result.task_id) {
        // 2. Set the active task ID to start listening for WebSocket updates
        setActiveProfilingTaskId(result.task_id);

        // 3. Manually update the cache to "processing" for instant UI feedback
        queryClient.setQueryData(dataCleaningKeys.profile(datasetId), (oldData: any) => ({
          ...oldData,
          status: 'processing',
        }));
      }
    } catch (error) {
      // Error is already handled by the mutation's onError callback.
      console.error("Failed to start profiling task:", error);
    }
  };

  // ✅ Start cleaning function (similar to startProfiling)
  const startCleaning = async (config: CleaningConfig): Promise<string | null> => {
    if (!datasetId) return null;

    try {
      const result = await startCleaningMutation.mutateAsync({ datasetId, config });

      if (result.task_id) {
        setActiveCleaningTaskId(result.task_id);

        // Update cache to show "processing" status
        queryClient.setQueryData(dataCleaningKeys.dataset(datasetId), (oldData: any) => ({
          ...oldData,
          cleaning_status: 'processing',
        }));

        // ✅ Return task_id so component can track progress
        return result.task_id;
      }
      return null;
    } catch (error) {
      console.error("Failed to start cleaning task:", error);
      return null;
    }
  };

  // --- Derived State (Calculated from query results) ---
  const profileStatus = cachedProfileQuery.data?.status;
  console.log("Cachedprofile", cachedProfileQuery.data);
  const needsProfiling = profileStatus === 'not_started' || profileStatus === 'failed';
  const isProfileReady = profileStatus === 'completed';

  // A task is in progress if the API says so, OR if we have an active WebSocket listener
  const isProfilingInProgress = profileStatus === 'processing' || !!activeProfilingTaskId;
  console.log(profileStatus === 'processing')
  console.log("ActiveProcessId", !!activeProfilingTaskId);
  // ✅ Cleaning status tracking
  const cleaningStatus = datasetQuery.data?.cleaning_status;
  const isCleaningInProgress = cleaningStatus === 'processing' || !!activeCleaningTaskId;
  const cleaningResults = datasetQuery.data?.cleaning_results;
  console.log("DatasetQuery ", datasetQuery.data);
  const hasCleaningResults = !!cleaningResults;

  const isLoading = datasetQuery.isLoading || cachedProfileQuery.isLoading;
  const hasError = datasetQuery.isError || cachedProfileQuery.isError;

  return {
    // Data
    dataset: datasetQuery.data,
    profile: cachedProfileQuery.data?.profile,
    recommendations: cachedProfileQuery.data?.recommendations || [],
    cleaningMethods: methodsQuery.data,

    // Profile status & derived booleans
    profileStatus,
    needsProfiling,
    isProfileReady,
    isProfilingInProgress,
    profileGeneratedAt: cachedProfileQuery.data?.generated_at,

    // ✅ Cleaning status & results
    cleaningStatus,
    isCleaningInProgress,
    cleaningResults,
    hasCleaningResults,

    // Loading & Error states
    isLoading,
    isLoadingDataset: datasetQuery.isLoading,
    isLoadingProfile: cachedProfileQuery.isLoading,
    hasError,
    datasetError: datasetQuery.error,
    profileError: cachedProfileQuery.error,

    // ✅ Wrapped functions with WebSocket tracking
    startProfiling,
    startCleaning,
    isStartingProfiling: startProfilingMutation.isPending,
    isStartingCleaning: startCleaningMutation.isPending,

    // Other mutations
    startOperation: startOperationMutation.mutate,
    downloadCleanedData: downloadMutation.mutate,
    isStartingOperation: startOperationMutation.isPending,
    isDownloading: downloadMutation.isPending,

    // Status of other mutations (errors can be handled similarly)
    cleaningError: startCleaningMutation.error,
    operationError: startOperationMutation.error,
    downloadError: downloadMutation.error,

    // Utilities
    refetchProfile: cachedProfileQuery.refetch,
    refetchDataset: datasetQuery.refetch,
  };
};
