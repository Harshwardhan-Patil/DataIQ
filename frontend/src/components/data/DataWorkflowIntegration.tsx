import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Progress } from '../ui/progress';
import { 
  Upload, 
  Eye, 
  Settings, 
  Download, 
  BarChart3, 
  CheckCircle, 
  AlertTriangle,
  Clock,
  ArrowRight,
  Zap
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useCleaningState } from '../../hooks/useDataCleaning';
import { useProcessingStore } from '../../store/processingStore';
import { toast } from '../../store/toastStore';
import type { Dataset } from '../../types/dataCleaning';

interface DataWorkflowIntegrationProps {
  datasets: Dataset[];
  onDatasetSelect?: (datasetId: string) => void;
  showUploadPrompt?: boolean;
}

export const DataWorkflowIntegration: React.FC<DataWorkflowIntegrationProps> = ({
  datasets,
  onDatasetSelect,
  showUploadPrompt = true
}) => {
  const navigate = useNavigate();
  const [selectedDataset, setSelectedDataset] = useState<string | null>(null);
  
  // Get processing status from store
  const activeTasks = useProcessingStore((state) => state.activeTasks);
  const uploadedFiles = useProcessingStore((state) => state.uploadedFiles);

  const getDatasetStatus = (dataset: Dataset) => {
    // Check if dataset is being processed
    const activeTask = activeTasks.find(task => 
      task.metadata?.datasetId === dataset.id
    );
    
    if (activeTask) {
      return {
        status: 'processing',
        progress: activeTask.progress,
        message: activeTask.message
      };
    }

    // Check dataset status
    switch (dataset.status.toLowerCase()) {
      case 'ready':
        return { status: 'ready', message: 'Ready for cleaning' };
      case 'processing':
        return { status: 'processing', message: 'Processing...' };
      case 'error':
        return { status: 'error', message: 'Error occurred' };
      default:
        return { status: 'unknown', message: 'Unknown status' };
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'ready':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'processing':
        return <Clock className="h-4 w-4 text-yellow-500 animate-spin" />;
      case 'error':
        return <AlertTriangle className="h-4 w-4 text-red-500" />;
      default:
        return <Clock className="h-4 w-4 text-gray-500" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ready': return 'default';
      case 'processing': return 'secondary';
      case 'error': return 'destructive';
      default: return 'outline';
    }
  };

  const handleDatasetAction = (dataset: Dataset, action: string) => {
    switch (action) {
      case 'clean':
        navigate(`/data-cleaning/${dataset.id}`);
        break;
      case 'preview':
        // Open preview modal or navigate to preview
        if (onDatasetSelect) {
          onDatasetSelect(dataset.id);
        }
        break;
      case 'analyze':
        navigate(`/dashboard?dataset=${dataset.id}`);
        break;
      case 'download':
        // Handle download
        toast.info("Download", "Download functionality will be implemented");
        break;
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="space-y-6">
      {/* Workflow Header */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            Data Processing Workflow
          </CardTitle>
          <CardDescription>
            Upload, clean, and analyze your data in a streamlined workflow
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-medium">
                  1
                </div>
                <span className="font-medium">Upload</span>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-medium">
                  2
                </div>
                <span className="font-medium">Clean</span>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-medium">
                  3
                </div>
                <span className="font-medium">Analyze</span>
              </div>
            </div>
            <Button onClick={() => navigate('/upload')}>
              <Upload className="h-4 w-4 mr-2" />
              Upload Data
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Datasets Grid */}
      {datasets.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <AnimatePresence>
            {datasets.map((dataset, index) => {
              const datasetStatus = getDatasetStatus(dataset);
              
              return (
                <motion.div
                  key={dataset.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ delay: index * 0.1 }}
                >
                  <Card className="hover:shadow-md transition-shadow">
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <CardTitle className="text-lg truncate">
                            {dataset.name}
                          </CardTitle>
                          <CardDescription className="truncate">
                            {dataset.file_name}
                          </CardDescription>
                        </div>
                        <Badge variant={getStatusColor(datasetStatus.status) as any}>
                          {getStatusIcon(datasetStatus.status)}
                          <span className="ml-1">{datasetStatus.status}</span>
                        </Badge>
                      </div>
                    </CardHeader>
                    
                    <CardContent className="space-y-4">
                      {/* Dataset Info */}
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div>
                          <span className="text-muted-foreground">Size:</span>
                          <span className="ml-1">{formatFileSize(dataset.file_size)}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Type:</span>
                          <span className="ml-1">{dataset.file_type.toUpperCase()}</span>
                        </div>
                        {dataset.row_count && (
                          <div>
                            <span className="text-muted-foreground">Rows:</span>
                            <span className="ml-1">{dataset.row_count.toLocaleString()}</span>
                          </div>
                        )}
                        {dataset.column_count && (
                          <div>
                            <span className="text-muted-foreground">Columns:</span>
                            <span className="ml-1">{dataset.column_count}</span>
                          </div>
                        )}
                      </div>

                      {/* Progress Bar for Processing */}
                      {datasetStatus.status === 'processing' && datasetStatus.progress !== undefined && (
                        <div className="space-y-2">
                          <div className="flex justify-between text-sm">
                            <span>Processing...</span>
                            <span>{Math.round(datasetStatus.progress)}%</span>
                          </div>
                          <Progress value={datasetStatus.progress} className="h-2" />
                          <p className="text-xs text-muted-foreground">{datasetStatus.message}</p>
                        </div>
                      )}

                      {/* Action Buttons */}
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDatasetAction(dataset, 'preview')}
                        >
                          <Eye className="h-3 w-3 mr-1" />
                          Preview
                        </Button>
                        
                        {datasetStatus.status === 'ready' && (
                          <Button
                            size="sm"
                            onClick={() => handleDatasetAction(dataset, 'clean')}
                          >
                            <Zap className="h-3 w-3 mr-1" />
                            Clean
                          </Button>
                        )}
                        
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDatasetAction(dataset, 'analyze')}
                        >
                          <BarChart3 className="h-3 w-3 mr-1" />
                          Analyze
                        </Button>
                      </div>

                      {/* Quick Stats */}
                      <div className="pt-2 border-t">
                        <div className="text-xs text-muted-foreground">
                          Created {new Date(dataset.created_at).toLocaleDateString()}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      ) : (
        /* Empty State */
        showUploadPrompt && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Upload className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium mb-2">No Datasets Found</h3>
                <p className="text-muted-foreground text-center mb-6 max-w-md">
                  Get started by uploading your first dataset. We support CSV, Excel, and JSON files.
                </p>
                <div className="flex gap-2">
                  <Button onClick={() => navigate('/upload')}>
                    <Upload className="h-4 w-4 mr-2" />
                    Upload Dataset
                  </Button>
                  <Button variant="outline" onClick={() => navigate('/dashboard')}>
                    <BarChart3 className="h-4 w-4 mr-2" />
                    View Dashboard
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )
      )}

      {/* Active Tasks Summary */}
      {activeTasks.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5 animate-spin" />
              Active Tasks ({activeTasks.length})
            </CardTitle>
            <CardDescription>
              Currently running data processing tasks
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {activeTasks.slice(0, 3).map((task) => (
                <div key={task.id} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                  <div className="flex-1">
                    <div className="font-medium">{task.name}</div>
                    <div className="text-sm text-muted-foreground">{task.message}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-sm font-medium">{Math.round(task.progress)}%</div>
                    <Progress value={task.progress} className="w-20" />
                  </div>
                </div>
              ))}
              {activeTasks.length > 3 && (
                <div className="text-center">
                  <Button variant="ghost" size="sm" onClick={() => navigate('/dashboard')}>
                    View all {activeTasks.length} tasks
                  </Button>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
