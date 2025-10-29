import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { scrapingService } from '@/services/scraping';
import { useAuthStore } from '@/store/authStore';
import { useProcessingStore } from '@/store/processingStore';
import { QUERY_KEYS } from '@/utils/constants';

interface PromptInterpretationRequest {
  prompt: string;
  context?: Record<string, any>;
  user_preferences?: Record<string, any>;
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

export const useScrapingRequest = () => {
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const addTask = useProcessingStore(state => state.addTask);
  const updateTaskProgress = useProcessingStore(state => state.updateTaskProgress);

  // Interpret natural language prompt
  const interpretPromptMutation = useMutation({
    mutationFn: (request: PromptInterpretationRequest) =>
      scrapingService.interpretPrompt(request),
    onSuccess: (data) => {
      console.log('Prompt interpretation successful:', data);
    },
    onError: (error) => {
      console.error('Prompt interpretation failed:', error);
    }
  });

  // Suggest data sources
  const suggestSourcesMutation = useMutation({
    mutationFn: (request: DataSourceSuggestionRequest) =>
      scrapingService.suggestDataSources(request),
    onSuccess: (data) => {
      console.log('Data sources suggested:', data);
    },
    onError: (error) => {
      console.error('Data source suggestion failed:', error);
    }
  });

  // Generate scraping plan
  const generatePlanMutation = useMutation({
    mutationFn: (request: ScrapingPlanRequest) =>
      scrapingService.generateScrapingPlan(request),
    onSuccess: (data) => {
      console.log('Scraping plan generated:', data);
    },
    onError: (error) => {
      console.error('Scraping plan generation failed:', error);
    }
  });

  // Start scraping job
  const startJobMutation = useMutation({
    mutationFn: (request: ScrapingJobRequest) =>
      scrapingService.startScrapingJob(request),
    onSuccess: (data) => {
      console.log('Scraping job started:', data);

      // Add task to processing store for tracking
      if (data.job_id) {
        addTask({
          id: data.job_id,
          type: 'scraping',
          status: 'running',
          progress: 0,
          message: 'Scraping job started',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        });
      }

      // Invalidate jobs query to refresh the list
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.SCRAPING_JOBS] });
    },
    onError: (error) => {
      console.error('Failed to start scraping job:', error);
    }
  });

  // Cancel scraping job
  const cancelJobMutation = useMutation({
    mutationFn: (jobId: string) => scrapingService.cancelScrapingJob(jobId),
    onSuccess: (data, jobId) => {
      console.log('Scraping job cancelled:', data);

      // Update task status in processing store
      updateTaskProgress(jobId, {
        status: 'cancelled',
        message: 'Job cancelled by user'
      });

      // Invalidate jobs query
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.SCRAPING_JOBS] });
    },
    onError: (error) => {
      console.error('Failed to cancel scraping job:', error);
    }
  });

  // List scraping jobs
  const useScrapingJobs = (options?: { limit?: number; offset?: number }) => {
    return useQuery({
      queryKey: [QUERY_KEYS.SCRAPING_JOBS, options],
      queryFn: () => scrapingService.listScrapingJobs(options?.limit, options?.offset),
      enabled: !!user,
      refetchInterval: 30000, // Refetch every 30 seconds
      staleTime: 10000 // Consider data stale after 10 seconds
    });
  };

  // Get specific scraping job
  const useScrapingJob = (jobId: string) => {
    return useQuery({
      queryKey: [QUERY_KEYS.SCRAPING_JOB, jobId],
      queryFn: () => scrapingService.getScrapingJob(jobId),
      enabled: !!user && !!jobId,
      refetchInterval: 5000, // Refetch every 5 seconds for active jobs
      staleTime: 2000
    });
  };

  // Convenience methods
  const interpretPrompt = async (request: PromptInterpretationRequest) => {
    return interpretPromptMutation.mutateAsync(request);
  };

  const suggestDataSources = async (request: DataSourceSuggestionRequest) => {
    return suggestSourcesMutation.mutateAsync(request);
  };

  const generateScrapingPlan = async (request: ScrapingPlanRequest) => {
    return generatePlanMutation.mutateAsync(request);
  };

  const startScrapingJob = async (request: ScrapingJobRequest) => {
    return startJobMutation.mutateAsync(request);
  };

  const cancelScrapingJob = async (jobId: string) => {
    return cancelJobMutation.mutateAsync(jobId);
  };

  return {
    // Mutation functions
    interpretPrompt,
    suggestDataSources,
    generateScrapingPlan,
    startScrapingJob,
    cancelScrapingJob,

    // Query hooks
    useScrapingJobs,
    useScrapingJob,

    // Loading states
    isLoading:
      interpretPromptMutation.isPending ||
      suggestSourcesMutation.isPending ||
      generatePlanMutation.isPending ||
      startJobMutation.isPending ||
      cancelJobMutation.isPending,

    isInterpretingPrompt: interpretPromptMutation.isPending,
    isSuggestingSources: suggestSourcesMutation.isPending,
    isGeneratingPlan: generatePlanMutation.isPending,
    isStartingJob: startJobMutation.isPending,
    isCancellingJob: cancelJobMutation.isPending,

    // Error states
    interpretError: interpretPromptMutation.error,
    suggestError: suggestSourcesMutation.error,
    planError: generatePlanMutation.error,
    startJobError: startJobMutation.error,
    cancelJobError: cancelJobMutation.error,

    // Success states
    interpretSuccess: interpretPromptMutation.isSuccess,
    suggestSuccess: suggestSourcesMutation.isSuccess,
    planSuccess: generatePlanMutation.isSuccess,
    startJobSuccess: startJobMutation.isSuccess,
    cancelJobSuccess: cancelJobMutation.isSuccess,

    // Reset functions
    resetInterpret: interpretPromptMutation.reset,
    resetSuggest: suggestSourcesMutation.reset,
    resetPlan: generatePlanMutation.reset,
    resetStartJob: startJobMutation.reset,
    resetCancelJob: cancelJobMutation.reset
  };
};
