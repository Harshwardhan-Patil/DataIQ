import React, { useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { ArrowLeft, BarChart3, Play, Eye } from 'lucide-react';
import { DataCleaningInterface } from '../../components/data/DataCleaningInterface';
import DataPreviewDrawer from '../../components/data/DataPreviewDrawer';
import { useCleaningState, useCleaningMethods, useDataPreview } from '../../hooks/useDataCleaning';
import { motion } from 'framer-motion';
import type { CleaningRecommendation } from '../../types/dataCleaning';
import type { DataQualityIssue } from '@/types';


export const DataCleaningPage: React.FC = () => {
  const { datasetId } = useParams<{ datasetId: string }>();
  const navigate = useNavigate();

  const [showPreview, setShowPreview] = useState(false);

  // The useCleaningState hook is now the single source of truth for all data and statuses.
  const {
    dataset,
    profile,
    recommendations,
    isLoading,
    hasError,
    datasetError,
    needsProfiling,
    isProfileReady,
    isProfilingInProgress,
    isStartingProfiling,
    startProfiling,
    refetchDataset,
    cleaningStatus,
    isCleaningInProgress,
    cleaningResults: hookCleaningResults, // Data comes directly from the hook
    hasCleaningResults, // Boolean flag from the hook
    startCleaning,
    isStartingCleaning,
    downloadCleanedData,
    isDownloading,
  } = useCleaningState(datasetId!);

  // Fetches cleaning methods and preview data
  const { data: cleaningMethods } = useCleaningMethods(datasetId!, !!datasetId);
  const { data: previewData } = useDataPreview(
    datasetId!,
    { limit: 500 },
    showPreview
  );

  // Memoized data transformations for the preview drawer
  const memoizedDataProfileForDrawer = useMemo(() => {
    if (!profile) return undefined;
    return {
      row_count: profile.basic_info.rows,
      column_count: profile.basic_info.columns,
      missing_values: profile.basic_info.null_count,
      memory_usage: profile.basic_info.memory_usage || 0,
      columns: Object.entries(profile.schema_info).map(([name, info]) => {
        const columnInfo = info as any;
        return {
          name,
          data_type: columnInfo.inferred_type || 'unknown',
          unique_count: columnInfo.unique_count || 0,
          missing_percentage: columnInfo.null_percentage || 0,
          statistics: columnInfo.statistics,
          sample_values: columnInfo.sample_values || [],
        };
      }),
      data_quality: {
        missing_values_count: profile.basic_info.null_count,
        duplicate_rows_count: profile.duplicate_analysis?.total_duplicates || 0,
      },
    };
  }, [profile]);

  const memoizedQualityIssuesForDrawer = useMemo((): DataQualityIssue[] => {
    if (!recommendations) return [];
    const typeMap: Record<string, DataQualityIssue['type']> = {
      'missing_value': 'missing_values',
      'duplicate': 'duplicates',
      'outlier': 'outliers',
      'type_mismatch': 'inconsistent_types',
    };
    return recommendations
      .map((rec: CleaningRecommendation): DataQualityIssue => ({
        type: typeMap[rec.type] || 'missing_values',
        severity: rec.severity as 'high' | 'medium' | 'low',
        count: 1,
        description: rec.issue,
        ...(rec.column && { column: rec.column }),
      }))
      .filter((issue) =>
        ['missing_values', 'duplicates', 'outliers', 'inconsistent_types'].includes(issue.type)
      );
  }, [recommendations]);


  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'ready': return 'default';
      case 'processing': return 'secondary';
      case 'error': return 'destructive';
      default: return 'outline';
    }
  };

  // Loading and error states
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p>Loading dataset information...</p>
        </div>
      </div>
    );
  }

  if (hasError || !dataset) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h2 className="text-2xl font-bold mb-4">Dataset Not Found</h2>
          <p className="text-muted-foreground mb-4">
            {datasetError?.message || 'The requested dataset could not be found.'}
          </p>
          <div className="flex gap-2 justify-center">
            <Button onClick={() => navigate('/dashboard')}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Dashboard
            </Button>
            <Button variant="outline" onClick={() => refetchDataset()}>
              Retry
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between"
      >
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={() => navigate('/dashboard')}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
          <div>
            <h1 className="text-3xl font-bold">{dataset.name}</h1>
            <p className="text-muted-foreground">Clean and prepare your data for analysis</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isProfileReady && <Badge variant="outline" className="text-green-600 border-green-600">✓ Analyzed</Badge>}
          {isProfilingInProgress && <Badge variant="outline" className="text-blue-600 border-blue-600">Analyzing...</Badge>}
          {!isProfilingInProgress && needsProfiling && (
            <Button variant="outline" size="sm" onClick={startProfiling} disabled={isStartingProfiling}>
              <Play className="h-4 w-4 mr-2" />
              {isStartingProfiling ? 'Starting...' : 'Analyze Dataset'}
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => setShowPreview(true)}>
            <Eye className="h-4 w-4 mr-2" />
            Preview Data
          </Button>
          <Button 
            variant="default" 
            size="sm" 
            onClick={() => navigate(`/analysis?datasetId=${datasetId}`)}
            className="bg-purple-600 hover:bg-purple-700"
          >
            <BarChart3 className="h-4 w-4 mr-2" />
            Statistical Analysis
          </Button>
        </div>
      </motion.div>

      {/* Dataset Info */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
        <Card>
          <CardHeader>
            <CardTitle>Dataset Information</CardTitle>
            <CardDescription>Basic information about your dataset</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="text-sm font-medium text-muted-foreground">File Name</label>
                <p className="text-sm">{dataset.file_name}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground">File Type</label>
                <div className="text-sm"><Badge variant="outline">{dataset.file_type.toUpperCase()}</Badge></div>
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground">File Size</label>
                <p className="text-sm">{formatFileSize(dataset.file_size)}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-muted-foreground">Status</label>
                <div className="text-sm"><Badge variant={getStatusColor(dataset.status) as any}>{dataset.status}</Badge></div>
              </div>
              {dataset.row_count && (
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Rows</label>
                  <p className="text-sm">{dataset.row_count.toLocaleString()}</p>
                </div>
              )}
              {dataset.column_count && (
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Columns</label>
                  <p className="text-sm">{dataset.column_count}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Profiling Progress / Start Prompt */}
      {isProfilingInProgress && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <Card>
            <CardContent className="py-6">
              <div className="text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
                <h3 className="text-lg font-medium mb-2">Analyzing Dataset...</h3>
                <p className="text-muted-foreground">Please wait while we generate insights.</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {needsProfiling && !isProfilingInProgress && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <Card>
            <CardContent className="py-6">
              <div className="text-center">
                <BarChart3 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-medium mb-2">Dataset Analysis Required</h3>
                <p className="text-muted-foreground mb-4">Analyze your dataset to get cleaning recommendations and insights</p>
                <Button onClick={() => startProfiling()} disabled={isStartingProfiling}>
                  <Play className="h-4 w-4 mr-2" />
                  {isStartingProfiling ? 'Starting Analysis...' : 'Start Analysis'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Data Cleaning Interface */}
      {isProfileReady && profile && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
          <DataCleaningInterface
            datasetId={datasetId!}
            profile={profile}
            recommendations={recommendations}
            cleaningMethods={cleaningMethods}
            // ✅ onComplete prop is removed
            cleaningStatus={cleaningStatus}
            isCleaningInProgress={isCleaningInProgress}
            cleaningResults={hookCleaningResults}
            hasCleaningResults={hasCleaningResults}
            onStartCleaning={startCleaning}
            isStartingCleaning={isStartingCleaning}
            onDownloadCleanedData={downloadCleanedData}
            isDownloading={isDownloading}
          />
        </motion.div>
      )}

      {/* ==================== MODIFIED SECTION START ==================== */}
      {/* Cleaning Results Summary - Now driven by the hook */}
      {hasCleaningResults && hookCleaningResults && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <Card>
            <CardHeader>
              <CardTitle>Cleaning Summary</CardTitle>
              <CardDescription>Summary of the data cleaning process</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">
                    {hookCleaningResults.validation_results?.summary?.overall_score
                      ? (hookCleaningResults.validation_results.summary.overall_score * 100).toFixed(1) + '%'
                      : 'N/A'}
                  </div>
                  <p className="text-sm text-muted-foreground">Overall Quality Score</p>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold">
                    {hookCleaningResults.cleaning_summary?.total_operations || 0}
                  </div>
                  <p className="text-sm text-muted-foreground">Cleaning Operations</p>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold">
                    {hookCleaningResults.final_data_shape
                      ? `${hookCleaningResults.final_data_shape[0].toLocaleString()} × ${hookCleaningResults.final_data_shape[1]}`
                      : 'N/A'}
                  </div>
                  <p className="text-sm text-muted-foreground">Final Dimensions</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}
      {/* ===================== MODIFIED SECTION END ===================== */}


      {/* Data Preview Drawer */}
      <DataPreviewDrawer
        isOpen={showPreview}
        onClose={() => setShowPreview(false)}
        fileId={datasetId!}
        fileName={dataset?.file_name || 'Dataset'}
        dataProfile={memoizedDataProfileForDrawer}
        previewData={previewData?.rows}
        qualityIssues={memoizedQualityIssuesForDrawer}
        onStartCleaning={() => {
          setShowPreview(false);
        }}
      />
    </div>
  );
};