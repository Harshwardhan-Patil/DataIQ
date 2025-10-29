import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  Clock,
  CheckCircle,
  AlertCircle,
  XCircle,
  Pause,
  Square,
  MoreHorizontal,
  FileText,
  Globe,
  BarChart3,
  Upload,
  Loader2,
  Eye,
  Zap
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useProcessingStore } from '@/store/processingStore';
import { useWebSocketStore } from '@/store/websocketStore';
import DataPreviewDrawer from '@/components/data/DataPreviewDrawer';
import { formatDistanceToNow } from 'date-fns';
import { apiClient } from '@/services/api';
import { showToast } from '@/utils/toast';
import type { DataProfile, DataQualityIssue } from '@/types/data';

// Updated to match backend Redis Pub/Sub payload structure
interface TaskProgress {
  user_id: string;         // User to notify
  task_id: string;         // Celery task ID (note: underscore, not camelCase)
  status: string;          // "started" | "in_progress" | "completed" | "failed"
  progress: number;        // 0-100
  stage: string;           // Current processing stage
  message: string;         // Human-readable status message
  timestamp: string;       // ISO 8601 timestamp
  result_ref?: string;     // Reference to stored result
  extra?: Record<string, any>; // Additional metadata
  
  // Backward compatibility (optional)
  eta?: number;
  qualityMetrics?: any;
}

export const ProcessingDashboard = () => {
  const navigate = useNavigate();
  const activeTasks = useProcessingStore((state) => state.activeTasks);
  const uploadedFiles = useProcessingStore((state) => state.uploadedFiles);
  const lastMessage = useWebSocketStore((state) => state.lastMessage);
  const isConnected = useWebSocketStore((state) => state.isConnected);

  const [realtimeUpdates, setRealtimeUpdates] = useState<Map<string, TaskProgress>>(new Map());
  const [previewModal, setPreviewModal] = useState<{
    isOpen: boolean;
    fileId: string;
    fileName: string;
    dataProfile?: DataProfile;
    previewData?: any[];
    qualityIssues?: DataQualityIssue[];
  }>({ isOpen: false, fileId: '', fileName: '' });

  // Debug: Log the data to understand what's happening
  useEffect(() => {
    console.log('ProcessingDashboard - activeTasks:', activeTasks);
    console.log('ProcessingDashboard - uploadedFiles:', uploadedFiles);

    // Check for undefined values
    const invalidTasks = activeTasks.filter(task => !task || !task.id);
    if (invalidTasks.length > 0) {
      console.warn('Found invalid tasks:', invalidTasks);
    }

    const invalidFiles = uploadedFiles.filter(file => !file || !file.id);
    if (invalidFiles.length > 0) {
      console.warn('Found invalid files:', invalidFiles);
    }
  }, [activeTasks, uploadedFiles]);

  // Handle WebSocket messages for real-time updates (Updated for new workflow)
  useEffect(() => {
    if (!lastMessage) return;
    
    const data = lastMessage.data as TaskProgress;
    
    // Handle all task events with the new payload structure
    if (lastMessage.type === 'task_started' || 
        lastMessage.type === 'task_update' || 
        lastMessage.type === 'progress_update') { // Keep progress_update for backward compat
      
      if (data.task_id) {
        setRealtimeUpdates(prev => new Map(prev.set(data.task_id, data)));
      }
    }
    
    // Handle task completion
    else if (lastMessage.type === 'task_completed' && data.task_id) {
      setRealtimeUpdates(prev => {
        const newMap = new Map(prev);
        newMap.set(data.task_id, { ...data, progress: 100, status: 'completed' });
        return newMap;
      });
    }
    
    // Handle task failure
    else if (lastMessage.type === 'task_failed' && data.task_id) {
      setRealtimeUpdates(prev => {
        const newMap = new Map(prev);
        newMap.set(data.task_id, { ...data, status: 'failed' });
        return newMap;
      });
    }
  }, [lastMessage]);

  const getTaskIcon = (type: string) => {
    if (!type) return Activity;
    switch (type) {
      case 'upload': return Upload;
      case 'scraping': return Globe;
      case 'analysis': return BarChart3;
      case 'cleaning': return FileText;
      default: return Activity;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'text-green-600 bg-green-100';
      case 'failed': return 'text-red-600 bg-red-100';
      case 'running': return 'text-blue-600 bg-blue-100';
      case 'pending': return 'text-yellow-600 bg-yellow-100';
      case 'cancelled': return 'text-gray-600 bg-gray-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  const getStatusIcon = (status: string) => {
    if (!status) return AlertCircle;
    switch (status) {
      case 'completed': return CheckCircle;
      case 'failed': return XCircle;
      case 'running': return Loader2;
      case 'pending': return Clock;
      case 'cancelled': return Square;
      default: return AlertCircle;
    }
  };

  const formatETA = (seconds: number) => {
    if (seconds < 60) return `${Math.round(seconds)}s`;
    if (seconds < 3600) return `${Math.round(seconds / 60)}m`;
    return `${Math.round(seconds / 3600)}h`;
  };

  const getProgressPercentage = (taskId: string, defaultProgress: number) => {
    if (!taskId) return defaultProgress || 0;
    const realtimeUpdate = realtimeUpdates.get(taskId);
    // Backend sends progress as 0-100, not 0-1
    return realtimeUpdate ? realtimeUpdate.progress : (defaultProgress || 0);
  };

  const getCurrentMessage = (taskId: string, defaultMessage?: string) => {
    if (!taskId) return defaultMessage || 'Processing...';
    const realtimeUpdate = realtimeUpdates.get(taskId);
    return realtimeUpdate?.message || defaultMessage || 'Processing...';
  };

  const fetchDataProfile = async (fileId: string): Promise<{ dataProfile?: DataProfile; previewData?: any[]; qualityIssues?: DataQualityIssue[] }> => {
    try {
      const [profileResponse, previewResponse] = await Promise.all([
        apiClient.get(`/api/v1/datasets/${fileId}/profile`),
        apiClient.get(`/api/v1/datasets/${fileId}/preview?limit=100`)
      ]);

      const dataProfile = profileResponse.data;
      const previewData = previewResponse.data.rows || [];

      // Generate quality issues from data profile
      const qualityIssues: DataQualityIssue[] = [];

      if (dataProfile.data_quality?.missing_values_count > 0) {
        qualityIssues.push({
          type: 'missing_values',
          severity: dataProfile.data_quality.missing_values_count > dataProfile.row_count * 0.1 ? 'high' : 'medium',
          count: dataProfile.data_quality.missing_values_count,
          description: `Found ${dataProfile.data_quality.missing_values_count} missing values across the dataset`
        });
      }

      if (dataProfile.data_quality?.duplicate_rows_count > 0) {
        qualityIssues.push({
          type: 'duplicates',
          severity: dataProfile.data_quality.duplicate_rows_count > 10 ? 'medium' : 'low',
          count: dataProfile.data_quality.duplicate_rows_count,
          description: `Found ${dataProfile.data_quality.duplicate_rows_count} duplicate rows`
        });
      }

      return { dataProfile, previewData, qualityIssues };
    } catch (error) {
      console.error('Failed to fetch data profile:', error);
      return {};
    }
  };

  const handlePreviewData = async (taskId: string, fileName: string) => {
    showToast.loading('Loading data preview...');

    try {
      const { dataProfile, previewData, qualityIssues } = await fetchDataProfile(taskId);

      setPreviewModal({
        isOpen: true,
        fileId: taskId,
        fileName: fileName,
        dataProfile,
        previewData,
        qualityIssues
      });

      showToast.success('Data preview loaded successfully!');
    } catch (error) {
      showToast.error('Failed to load data preview');
    }
  };

  const handleStartCleaning = async () => {
    if (!previewModal.fileId) return;

    try {
      await apiClient.post(`/api/v1/datasets/${previewModal.fileId}/clean`);
      showToast.success('Data cleaning started!');
      setPreviewModal(prev => ({ ...prev, isOpen: false }));
    } catch (error) {
      showToast.error('Failed to start data cleaning');
    }
  };

  // Navigate to data cleaning page
  const handleNavigateToCleaningPage = (datasetId: string) => {
    navigate(`/data-cleaning/${datasetId}`);
  };

  // Navigate to upload page
  const handleNavigateToUpload = () => {
    navigate('/upload');
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Activity className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Processing Dashboard</h1>
              <p className="text-gray-600">Monitor your data processing tasks in real-time</p>
            </div>
          </div>

          {/* Quick Actions & Connection Status */}
          <div className="flex items-center gap-4">
            <button
              onClick={handleNavigateToUpload}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
            >
              <Upload className="h-4 w-4" />
              Upload Data
            </button>
            
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
              <span className="text-sm text-gray-600">
                {isConnected ? 'Live Updates Active' : 'Disconnected'}
              </span>
            </div>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-lg p-4 border shadow-sm">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Activity className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Active Tasks</p>
                <p className="text-2xl font-bold text-gray-900">
                  {activeTasks.filter(t => t && t.status && (t.status === 'running' || t.status === 'pending')).length}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg p-4 border shadow-sm">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg">
                <CheckCircle className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Completed</p>
                <p className="text-2xl font-bold text-gray-900">
                  {activeTasks.filter(t => t && t.status === 'completed').length}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg p-4 border shadow-sm">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-red-100 rounded-lg">
                <XCircle className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Failed</p>
                <p className="text-2xl font-bold text-gray-900">
                  {activeTasks.filter(t => t && t.status === 'failed').length}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg p-4 border shadow-sm">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-yellow-100 rounded-lg">
                <Clock className="h-5 w-5 text-yellow-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Queued</p>
                <p className="text-2xl font-bold text-gray-900">
                  {activeTasks.filter(t => t && t.status === 'pending').length}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Active Tasks */}
      <div className="space-y-6">
        {activeTasks.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-12"
          >
            <div className="p-4 bg-gray-100 rounded-full w-16 h-16 mx-auto mb-4">
              <Activity className="h-8 w-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No Active Tasks</h3>
            <p className="text-gray-600">
              Start by uploading a file or creating a scraping request to see tasks here.
            </p>
          </motion.div>
        ) : (
          <AnimatePresence>
            {activeTasks
              .filter((task) => task && task.id && task.type && task.status) // Filter out invalid tasks
              .map((task, index) => {
                const TaskIcon = getTaskIcon(task.type);
                const StatusIcon = getStatusIcon(task.status);
                const progress = getProgressPercentage(task.id, task.progress || 0);
                const currentMessage = getCurrentMessage(task.id, task.message);
                const realtimeUpdate = realtimeUpdates.get(task.id);

                return (
                  <motion.div
                    key={task.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    transition={{ duration: 0.3, delay: index * 0.1 }}
                    className="bg-white rounded-lg border shadow-sm overflow-hidden"
                  >
                    <div className="p-6">
                      {/* Task Header */}
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex items-start gap-4">
                          <div className="p-3 bg-gray-100 rounded-lg">
                            <TaskIcon className="h-6 w-6 text-gray-600" />
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <h3 className="text-lg font-semibold text-gray-900">
                                {task.type.charAt(0).toUpperCase() + task.type.slice(1)} Task
                              </h3>
                              <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(task.status)}`}>
                                <StatusIcon className={`h-3 w-3 ${task.status === 'running' ? 'animate-spin' : ''}`} />
                                {task.status.charAt(0).toUpperCase() + task.status.slice(1)}
                              </span>
                            </div>
                            <p className="text-sm text-gray-600">
                              Started {formatDistanceToNow(new Date(task.created_at))} ago
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {task.status === 'running' && (
                            <>
                              <button className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100">
                                <Pause className="h-4 w-4" />
                              </button>
                              <button className="p-2 text-gray-400 hover:text-red-600 rounded-lg hover:bg-gray-100">
                                <Square className="h-4 w-4" />
                              </button>
                            </>
                          )}
                          <button className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100">
                            <MoreHorizontal className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {/* Progress Bar */}
                      {(task.status === 'running' || task.status === 'pending') && (
                        <div className="mb-4">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-sm font-medium text-gray-700">
                              {currentMessage}
                            </span>
                            <div className="flex items-center gap-2 text-sm text-gray-500">
                              <span>{Math.round(progress)}%</span>
                              {realtimeUpdate?.eta && (
                                <span>• ETA {formatETA(realtimeUpdate.eta)}</span>
                              )}
                            </div>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <motion.div
                              className="bg-blue-600 h-2 rounded-full"
                              initial={{ width: 0 }}
                              animate={{ width: `${progress}%` }}
                              transition={{ duration: 0.5 }}
                            />
                          </div>
                        </div>
                      )}

                      {/* Stage Information */}
                      {realtimeUpdate?.stage && (
                        <div className="mb-4">
                          <div className="flex items-center gap-2 text-sm">
                            <span className="font-medium text-gray-700">Current Stage:</span>
                            <span className="text-blue-600">{realtimeUpdate.stage}</span>
                          </div>
                        </div>
                      )}

                      {/* Quality Metrics */}
                      {realtimeUpdate?.qualityMetrics && (
                        <div className="grid grid-cols-3 gap-4 p-4 bg-gray-50 rounded-lg">
                          <div className="text-center">
                            <p className="text-lg font-semibold text-gray-900">
                              {realtimeUpdate.qualityMetrics.rowsProcessed.toLocaleString()}
                            </p>
                            <p className="text-xs text-gray-600">Rows Processed</p>
                          </div>
                          <div className="text-center">
                            <p className="text-lg font-semibold text-yellow-600">
                              {realtimeUpdate.qualityMetrics.issuesFound.toLocaleString()}
                            </p>
                            <p className="text-xs text-gray-600">Issues Found</p>
                          </div>
                          <div className="text-center">
                            <p className="text-lg font-semibold text-green-600">
                              {realtimeUpdate.qualityMetrics.issuesResolved.toLocaleString()}
                            </p>
                            <p className="text-xs text-gray-600">Issues Resolved</p>
                          </div>
                        </div>
                      )}

                      {/* Error Message */}
                      {task.status === 'failed' && task.error && (
                        <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                          <div className="flex items-start gap-2">
                            <AlertCircle className="h-5 w-5 text-red-600 mt-0.5" />
                            <div>
                              <p className="font-medium text-red-900">Task Failed</p>
                              <p className="text-sm text-red-700 mt-1">{task.error}</p>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Success Message */}
                      {task.status === 'completed' && (
                        <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                          <div className="flex items-center justify-between">
                            <div className="flex items-start gap-2">
                              <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
                              <div>
                                <p className="font-medium text-green-900">Task Completed Successfully</p>
                                <p className="text-sm text-green-700 mt-1">
                                  Finished {formatDistanceToNow(new Date(task.updated_at))} ago
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {task.type === 'upload' && (
                                <>
                                  <button
                                    onClick={() => handlePreviewData(task.id, `${task.type} task`)}
                                    className="flex items-center gap-2 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
                                  >
                                    <Eye className="h-4 w-4" />
                                    Preview Data
                                  </button>
                                  <button
                                    onClick={() => handleNavigateToCleaningPage(task.id)}
                                    className="flex items-center gap-2 px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm font-medium"
                                  >
                                    <Zap className="h-4 w-4" />
                                    Clean Data
                                  </button>
                                </>
                              )}
                              <button className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors text-sm font-medium">
                                View Results
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}
          </AnimatePresence>
        )}
      </div>

      {/* Data Preview Drawer */}
      <DataPreviewDrawer
        isOpen={previewModal.isOpen}
        onClose={() => setPreviewModal(prev => ({ ...prev, isOpen: false }))}
        fileId={previewModal.fileId}
        fileName={previewModal.fileName}
        dataProfile={previewModal.dataProfile}
        previewData={previewModal.previewData}
        qualityIssues={previewModal.qualityIssues}
        onStartCleaning={handleStartCleaning}
      />
    </div>
  );
};

export default ProcessingDashboard;
