import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { processingService } from '../services/processing';
import { useProcessingStore } from '../store';
import { QUERY_KEYS } from '../utils/constants';

export const useDataProcessing = () => {
  const queryClient = useQueryClient();

  const updateTask = useProcessingStore(state => state.updateTask);
  const setDataProfile = useProcessingStore(state => state.setDataProfile);

  // Get all tasks
  const { data: tasks, isLoading: isLoadingTasks } = useQuery({
    queryKey: [QUERY_KEYS.TASKS],
    queryFn: () => processingService.getTasks(),
    refetchInterval: 5000, // Refetch every 5 seconds
  });

  // Get single task
  const useTask = (taskId: string) => {
    return useQuery({
      queryKey: [QUERY_KEYS.TASK, taskId],
      queryFn: () => processingService.getTask(taskId),
      enabled: !!taskId,
      refetchInterval: (query) => {
        const task = query.state.data;
        // Stop refetching if task is completed or failed
        if (task?.status === 'completed' || task?.status === 'failed') {
          return false;
        }
        return 3000; // Refetch every 3 seconds for active tasks
      },
    });
  };

  // Cancel task mutation
  const cancelTaskMutation = useMutation({
    mutationFn: (taskId: string) => processingService.cancelTask(taskId),
    onSuccess: (_, taskId) => {
      updateTask(taskId, { status: 'failed', error: 'Cancelled by user' });
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.TASKS] });
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.TASK, taskId] });
    },
  });

  // Get data profile
  const useDataProfile = (dataId: string) => {
    return useQuery({
      queryKey: [QUERY_KEYS.DATA_PROFILE, dataId],
      queryFn: async () => {
        const profile = await processingService.getDataProfile(dataId);
        setDataProfile(profile);
        return profile;
      },
      enabled: !!dataId,
      staleTime: 10 * 60 * 1000, // 10 minutes
    });
  };

  // Get data preview
  const useDataPreview = (dataId: string, limit: number = 100) => {
    return useQuery({
      queryKey: [QUERY_KEYS.DATA_PREVIEW, dataId, limit],
      queryFn: () => processingService.getDataPreview(dataId, limit),
      enabled: !!dataId,
      staleTime: 10 * 60 * 1000, // 10 minutes
    });
  };

  return {
    tasks,
    isLoadingTasks,
    useTask,
    cancelTask: cancelTaskMutation.mutate,
    isCancellingTask: cancelTaskMutation.isPending,
    useDataProfile,
    useDataPreview,
  };
};
