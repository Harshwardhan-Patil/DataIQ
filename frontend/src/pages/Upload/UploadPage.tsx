import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { FileUploadZone } from '../../components/upload/FileUploadZone';
import { UploadProgress } from '../../components/upload/UploadProgress';
import DataPreviewDrawer from '../../components/data/DataPreviewDrawer';
import { useFileUpload } from '../../hooks/useFileUpload';
import { useProcessingStore, useProjectStore } from '../../store';
import { showToast } from '../../utils/toast';
import { apiClient } from '../../services/api';
import { Eye, Calendar, FileText, Database, Trash2, Zap, BarChart3 } from 'lucide-react';
import type { DataProfile, DataQualityIssue, UploadedFile } from '../../types/data';
import { queryClient } from '@/lib/queryClient';

export const UploadPage: React.FC = () => {
  const navigate = useNavigate();
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previewModal, setPreviewModal] = useState<{
    isOpen: boolean;
    fileId: string;
    fileName: string;
    dataProfile?: DataProfile;
    previewData?: any[];
    qualityIssues?: DataQualityIssue[];
  }>({ isOpen: false, fileId: '', fileName: '' });

  // Project management
  const currentProject = useProjectStore((state) => state.currentProject);
  const fetchCurrentProject = useProjectStore((state) => state.fetchCurrentProject);
  const projectLoading = useProjectStore((state) => state.isLoading);
  const projectId = currentProject?.id;

  const { uploadFiles, uploadProgress, isUploading } = useFileUpload(projectId);
  const uploadedFiles = useProcessingStore((state) => state.uploadedFiles);

  // Use ref to track if we've already fetched the project
  const hasFetchedProject = useRef(false);

  // React Query for user datasets
  const {
    data: userDatasets = [],
    isLoading: loadingDatasets,
    error: datasetsError,
  } = useQuery({
    // The key now includes projectId, so it refetches if the project changes.
    queryKey: ['userDatasets', projectId],
    queryFn: async () => {
      if (!projectId) return []; // Don't fetch if there's no project ID
      const response = await apiClient.get(`/api/v1/upload/datasets?project_id=${projectId}`);
      return response.data || [];
    },
    // This query is only enabled when a projectId is available.
    enabled: !!projectId,
    // Add staleTime to prevent excessive refetching
    staleTime: 30000, // 30 seconds
  });

  // Query for the data needed for the preview drawer
  // Only fetches when modal is open, with proper staleTime
  const {
    data: previewData,
    isLoading: isLoadingPreview,
    isError: isPreviewError,
  } = useQuery({
    queryKey: ['datasetPreview', previewModal.fileId],
    queryFn: async () => {
      const [profileResponse, previewResponse] = await Promise.all([
        apiClient.get(`/api/v1/upload/datasets/${previewModal.fileId}/profile`),
        apiClient.get(`/api/v1/upload/datasets/${previewModal.fileId}/preview?limit=100`),
      ]);
      return {
        dataProfile: profileResponse.data,
        previewData: previewResponse.data.rows || [],
      };
    },
    enabled: previewModal.isOpen && !!previewModal.fileId,
    // Don't refetch when the drawer is opened again
    staleTime: 5 * 60 * 1000, // 5 minutes
    // Don't refetch on window focus
    refetchOnWindowFocus: false,
  });

  // Handle errors from fetching
  useEffect(() => {
    if (datasetsError) {
      console.error('Failed to fetch user datasets:', datasetsError);
      showToast.error('Failed to load your datasets.');
    }
    if (isPreviewError) {
      showToast.error('Failed to load data preview.');
    }
  }, [datasetsError, isPreviewError]);

  // Fetch current project on component mount
  useEffect(() => {
    if (!currentProject && !hasFetchedProject.current) {
      hasFetchedProject.current = true;
      fetchCurrentProject();
    }
  }, [currentProject, fetchCurrentProject]);

  // Memoize quality issues to prevent re-calculation on every render
  const qualityIssues = useMemo((): DataQualityIssue[] => {
    const dataProfile = previewData?.dataProfile;
    if (!dataProfile?.data_quality) return [];

    const issues: DataQualityIssue[] = [];
    if (dataProfile.data_quality.missing_values_count > 0) {
      issues.push({
        type: 'missing_values',
        severity: dataProfile.data_quality.missing_values_count > dataProfile.row_count * 0.1 ? 'high' : 'medium',
        count: dataProfile.data_quality.missing_values_count,
        description: `Found ${dataProfile.data_quality.missing_values_count} missing values.`,
      });
    }
    if (dataProfile.data_quality.duplicate_rows_count > 0) {
      issues.push({
        type: 'duplicates',
        severity: dataProfile.data_quality.duplicate_rows_count > 10 ? 'medium' : 'low',
        count: dataProfile.data_quality.duplicate_rows_count,
        description: `Found ${dataProfile.data_quality.duplicate_rows_count} duplicate rows.`,
      });
    }
    return issues;
  }, [previewData]);

  const handleFilesSelected = useCallback((files: File[]) => {
    setSelectedFiles((prev) => [...prev, ...files]);
  }, []);

  const handleRemoveFile = useCallback((index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const handleUpload = useCallback(async () => {
    if (selectedFiles.length === 0) {
      showToast.error('Please select at least one file to upload.');
      return;
    }
    showToast.loading(`Uploading ${selectedFiles.length} file(s)...`);
    try {
      await uploadFiles(selectedFiles);
      showToast.success(`Successfully uploaded ${selectedFiles.length} file(s)!`);
      setSelectedFiles([]);
      // Invalidate the query to refetch the dataset list automatically.
      queryClient.invalidateQueries({ queryKey: ['userDatasets', projectId] });
    } catch (error: any) {
      console.error('Upload failed:', error);
      showToast.error(error?.message || 'Upload failed. Please try again.');
    }
  }, [selectedFiles, uploadFiles, projectId]);

  const handlePreviewFile = useCallback((file: Pick<UploadedFile, 'id' | 'name'>) => {
    if (!file.id) return;
    setPreviewModal({
      isOpen: true,
      fileId: file.id,
      fileName: file.name,
    });
  }, []);

  const handleStartCleaning = useCallback(async () => {
    if (!previewModal.fileId) return;

    try {
      await apiClient.post(`/api/v1/upload/datasets/${previewModal.fileId}/clean`);
      showToast.success('Data cleaning started! Check the dashboard for progress.');
      setPreviewModal(prev => ({ ...prev, isOpen: false }));
      navigate('/dashboard');
    } catch (error) {
      showToast.error('Failed to start data cleaning');
    }
  }, [previewModal.fileId, navigate]);

  const deleteDatasetMutation = useMutation({
    mutationFn: (datasetId: string) => apiClient.delete(`/api/v1/upload/datasets/${datasetId}`),
    onSuccess: () => {
      showToast.success('Dataset deleted successfully');
      // Invalidate query to refresh list automatically
      queryClient.invalidateQueries({ queryKey: ['userDatasets', projectId] });
    },
    onError: (error) => {
      console.error('Failed to delete dataset:', error);
      showToast.error('Failed to delete dataset');
    },
  });

  const handleDeleteDataset = useCallback((datasetId: string, datasetName: string) => {
    // Note: confirm() is blocking and not ideal. A custom modal would be better.
    if (window.confirm(`Are you sure you want to delete "${datasetName}"?`)) {
      deleteDatasetMutation.mutate(datasetId);
    }
  }, [deleteDatasetMutation]);

  const handleNavigateToCleaningPage = useCallback((datasetId: string) => {
    navigate(`/data-cleaning/${datasetId}`);
  }, [navigate]);

  // Navigate to analysis page with dataset
  const handleNavigateToAnalysis = useCallback((datasetId: string) => {
    navigate(`/analysis?datasetId=${datasetId}`);
  }, [navigate]);

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Upload Data</h1>
              <p className="mt-2 text-gray-600">
                Upload your CSV, Excel, or PDF files for processing and analysis
              </p>
            </div>
            {currentProject && (
              <div className="text-right">
                <p className="text-sm text-gray-500">Current Project</p>
                <p className="font-semibold text-gray-900">{currentProject.name}</p>
                <p className="text-xs text-gray-500">{currentProject.datasets_count} datasets</p>
              </div>
            )}
          </div>
        </div>

        {/* Upload Zone */}
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <FileUploadZone
            onFilesSelected={handleFilesSelected}
            selectedFiles={selectedFiles}
            onRemoveFile={handleRemoveFile}
            disabled={isUploading}
          />

          {/* Upload Button */}
          {selectedFiles.length > 0 && (
            <div className="mt-6 flex justify-end">
              <button
                onClick={handleUpload}
                disabled={isUploading || !currentProject || projectLoading}
                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 
                         disabled:opacity-50 disabled:cursor-not-allowed transition-colors
                         font-medium"
              >
                {projectLoading ? 'Loading project...' : isUploading ? 'Uploading...' : `Upload ${selectedFiles.length} file(s)`}
              </button>
            </div>
          )}
        </div>

        {/* Upload Progress */}
        {uploadedFiles.length > 0 && (
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">
              Upload Progress
            </h2>

            <div className="space-y-3">
              {uploadedFiles
                .filter((file) => file && file.id && file.name) // Filter out invalid entries
                .map((file) => {
                  return (
                    <div key={file.id} className="flex items-center gap-3">
                      <div className="flex-1">
                        <UploadProgress
                          fileName={file.name}
                          fileSize={file.size || 0}
                          progress={uploadProgress[file.id] || 0}
                          status={file.status || 'pending'}
                        />
                      </div>
                      {file.status === 'completed' && (
                        <button
                          onClick={() => handlePreviewFile(file)}
                          className="px-3 py-1 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 transition-colors"
                        >
                          Preview Data
                        </button>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        {/* User Datasets Section */}
        <div className="bg-white rounded-lg shadow p-6 mt-8">
          <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <Database className="h-5 w-5 text-blue-600" />
            Your Datasets
          </h2>
          {loadingDatasets ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
          ) : (userDatasets as any[]).length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <Database className="h-12 w-12 mx-auto mb-4 text-gray-300" />
              <p>No datasets uploaded yet</p>
              <p className="text-sm">Upload your first file to get started</p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {(userDatasets as any[]).map((dataset: any) => (
                <div
                  key={dataset.id}
                  className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-blue-600 flex-shrink-0" />
                      <h3 className="font-medium text-gray-900 truncate" title={dataset.name}>
                        {dataset.name}
                      </h3>
                    </div>
                    <button
                      onClick={() => handleDeleteDataset(dataset.id, dataset.name)}
                      className="text-gray-400 hover:text-red-600 transition-colors"
                      title="Delete dataset"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="space-y-2 text-sm text-gray-600">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">Size:</span>
                      <span>{formatFileSize(dataset.file_size || 0)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Calendar className="h-3 w-3" />
                      <span>{formatDate(dataset.created_at)}</span>
                    </div>
                    {dataset.row_count && (
                      <div className="flex items-center gap-2">
                        <span className="font-medium">Rows:</span>
                        <span>{dataset.row_count.toLocaleString()}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <span className="font-medium">Status:</span>
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${dataset.status === 'ready'
                        ? 'bg-green-100 text-green-800'
                        : dataset.status === 'processing'
                          ? 'bg-yellow-100 text-yellow-800'
                          : 'bg-gray-100 text-gray-800'
                        }`}>
                        {dataset.status}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-gray-100 space-y-2">
                    <button
                      onClick={() => handlePreviewFile(dataset)}
                      disabled={dataset.status !== 'ready'}
                      className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Eye className="h-4 w-4" />
                      Preview Data
                    </button>

                    {/* Data Cleaning and Analysis Buttons */}
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleNavigateToCleaningPage(dataset.id)}
                        disabled={dataset.status !== 'ready'}
                        className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 bg-green-600 text-white text-xs rounded hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Zap className="h-3 w-3" />
                        Clean Data
                      </button>
                      <button
                        onClick={() => handleNavigateToAnalysis(dataset.id)}
                        disabled={dataset.status !== 'ready'}
                        className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 bg-purple-600 text-white text-xs rounded hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <BarChart3 className="h-3 w-3" />
                        Analyze
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Alternative Input Method */}
        <div className="mt-8 text-center">
          <p className="text-gray-600 mb-4">
            Or describe the data you need
          </p>
          <button
            onClick={() => navigate('/scraping')}
            className="text-blue-600 hover:text-blue-700 font-medium"
          >
            Use Natural Language Request →
          </button>
        </div>

        {/* Data Preview Modal */}
        {previewModal && <DataPreviewDrawer
          isOpen={previewModal.isOpen}
          onClose={() => setPreviewModal(prev => ({ ...prev, isOpen: false }))}
          fileId={previewModal.fileId}
          fileName={previewModal.fileName}
          dataProfile={previewData?.dataProfile}
          previewData={previewData?.previewData}
          qualityIssues={qualityIssues}
          onStartCleaning={handleStartCleaning}
        />}
      </div>
    </div>
  );
};