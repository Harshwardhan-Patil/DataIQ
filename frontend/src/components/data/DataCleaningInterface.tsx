import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Progress } from '../ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { Alert, AlertDescription } from '../ui/alert';
import { Separator } from '../ui/separator';
import {
  CheckCircle,
  AlertTriangle,
  Info,
  Settings,
  BarChart3,
  Zap,
  Loader2,
  Download,
  Eye
} from 'lucide-react';
import { useWebSocketMessage } from '../../hooks/useWebSocket';
import { useStartComprehensiveCleaning } from '../../hooks/useDataCleaning';
import { toast } from '../../store/toastStore';
import type {
  CleaningConfig,
  CleaningRecommendation,
  DataProfile,
  CleaningMethods
} from '../../types/dataCleaning';

interface DataCleaningInterfaceProps {
  datasetId: string;
  profile: DataProfile;
  recommendations: CleaningRecommendation[];
  cleaningMethods?: CleaningMethods;  // ✅ Fixed: Use proper type instead of 'any'
  cleaningStatus?: 'not_started' | 'processing' | 'completed' | 'failed';
  isCleaningInProgress?: boolean;
  cleaningResults?: any;
  hasCleaningResults?: boolean;
  onStartCleaning?: (config: CleaningConfig) => Promise<string | null>;
  isStartingCleaning?: boolean;
  onDownloadCleanedData: (datasetId: string) => void;
  isDownloading?: boolean;
}

export const DataCleaningInterface: React.FC<DataCleaningInterfaceProps> = ({
  datasetId,
  profile,
  recommendations,
  cleaningMethods,
  // ✅ Use cleaning status from hook
  cleaningStatus: hookCleaningStatus,
  isCleaningInProgress: hookIsCleaningInProgress,
  cleaningResults: hookCleaningResults,
  hasCleaningResults: hookHasCleaningResults,
  onStartCleaning,
  isStartingCleaning,
  onDownloadCleanedData,
  isDownloading,
}) => {
  const [activeTab, setActiveTab] = useState('overview');
  const [cleaningConfig, setCleaningConfig] = useState<CleaningConfig>({
    handle_missing_values: true,
    missing_value_method: 'fill_mean',
    handle_duplicates: true,
    duplicate_keep: 'first',
    similarity_threshold: 0.8,
    correct_data_types: true,
    auto_convert_types: true,
    standardize_text: true,
    text_operations: ['normalize_case', 'trim_whitespace'],
    handle_outliers: true,
    outlier_method: 'iqr',
    outlier_action: 'flag',
    normalize_data: false,
    scaling_method: 'standard',
    engineer_features: false,
    feature_operations: ['create_bins']
  });
  console.log(cleaningMethods);
  // ✅ Use hook's state when available, fallback to local state for backward compatibility
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [cleaningProgress, setCleaningProgress] = useState(0);
  const [localCleaningStatus, setLocalCleaningStatus] = useState<string>('');

  // Use hook's state if provided, otherwise fallback to local state
  const cleaningStatus = hookCleaningStatus || localCleaningStatus;
  const isCleaningActive = hookIsCleaningInProgress ?? (!!activeTaskId);
  const cleaningResults = hookCleaningResults;
  console.log(cleaningResults);
  // Mutation for starting cleaning (only if hook doesn't provide onStartCleaning)
  const startCleaningMutation = useStartComprehensiveCleaning();

  // ✅ Check for existing cleaning results on mount (cache/database reuse)
  useEffect(() => {
    if (hookCleaningResults && !isCleaningActive) {
      setCleaningProgress(100);
      setLocalCleaningStatus('Previously cleaned');
    }
  }, [hookCleaningResults, isCleaningActive]);

  // ✅ Compute analysis summary from profile
  const analysisSummary = React.useMemo(() => {
    if (!profile) return null;

    const textColumns = Object.values(profile.schema_info || {}).filter(
      (info: any) => info.inferred_type === 'text' || info.inferred_type === 'categorical'
    ).length;

    const numericColumns = Object.values(profile.schema_info || {}).filter(
      (info: any) => info.inferred_type === 'integer' || info.inferred_type === 'float'
    ).length;

    const missingColumns = Object.keys(profile.missing_patterns?.column_missing || {}).length;

    return {
      total_columns: profile.basic_info.columns,
      missing_columns: missingColumns,
      duplicate_percentage: profile.duplicate_analysis?.duplicate_percentage || 0,
      text_columns: textColumns,
      numeric_columns: numericColumns
    };
  }, [profile]);



  // ✅ Listen for cleaning progress updates via WebSocket (ALWAYS handle progress, even when hook manages state)
  const handleTaskUpdate = useCallback((data: any) => {
    if (!activeTaskId || data.task_id !== activeTaskId) return;

    setCleaningProgress(data.progress || 0);
    setLocalCleaningStatus(data.message || '');
  }, [activeTaskId]);

  const handleTaskCompleted = useCallback((data: any) => {
    if (!activeTaskId || data.task_id !== activeTaskId) return;

    setCleaningProgress(100);
    setLocalCleaningStatus('Cleaning completed successfully!');

    setTimeout(() => setActiveTaskId(null), 2000);
  }, [activeTaskId]);

  const handleTaskFailed = useCallback((data: any) => {
    if (!activeTaskId || data.task_id !== activeTaskId) return;
    toast.error("Cleaning Failed", data.error || 'An error occurred');
    setActiveTaskId(null);
    setCleaningProgress(0);
  }, [activeTaskId]);

  useWebSocketMessage('task_update', handleTaskUpdate);
  useWebSocketMessage('task_completed', handleTaskCompleted);
  useWebSocketMessage('task_failed', handleTaskFailed);

  // Auto-configure based on profile analysis
  useEffect(() => {
    if (profile) {
      // Generate the suggested configuration based on the data analysis
      const missingCount = profile.basic_info.null_count || 0;
      const duplicatePercentage = profile.duplicate_analysis?.duplicate_percentage || 0;
      const hasTextColumns = Object.values(profile.schema_info || {}).some(
        (info: any) => info.inferred_type === 'text' || info.inferred_type === 'categorical'
      );

      const suggestedConfig: Partial<CleaningConfig> = {
        handle_missing_values: missingCount > 0,
        handle_duplicates: duplicatePercentage > 1,
        standardize_text: hasTextColumns,
        handle_outliers: true, // Always suggest checking for outliers
        // Set defaults for other fields
        missing_value_method: 'fill_mean',
        duplicate_keep: 'first',
        outlier_action: 'flag',
      };

      // Merge with default config to ensure all keys are present
      setCleaningConfig(prev => ({ ...prev, ...suggestedConfig }));
    }
  }, [profile]);


  const handleStartCleaning = async () => {
    // ✅ Use hook's function if provided (with WebSocket tracking)
    if (onStartCleaning) {
      console.log('🚀 Starting cleaning via hook...');

      // Hook's function calls the mutation and returns task_id
      const taskId = await onStartCleaning(cleaningConfig);

      if (taskId) {
        // ✅ Track task ID locally for progress updates
        setActiveTaskId(taskId);
        setCleaningProgress(0);
        setLocalCleaningStatus('Initializing cleaning process...');
        console.log('📋 Tracking task:', taskId);
      }
      return;
    }

    // Fallback to local mutation (backward compatibility)
    try {
      const result = await startCleaningMutation.mutateAsync({
        datasetId,
        config: cleaningConfig
      });

      if (result?.task_id) {
        setActiveTaskId(result.task_id);
        setCleaningProgress(0);
        setLocalCleaningStatus('Initializing cleaning process...');
      }
    } catch (error) {
      console.error('Failed to start cleaning:', error);
    }
  };

  const handleCheckboxChange = (
    category: 'text_operations' | 'feature_operations',
    operation: string
  ) => {
    setCleaningConfig(prev => {
      const selected = prev[category];
      const newSelected = selected.includes(operation)
        ? selected.filter(item => item !== operation)
        : [...selected, operation];
      return { ...prev, [category]: newSelected };
    });
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'destructive';
      case 'high': return 'destructive';
      case 'medium': return 'default';
      case 'low': return 'secondary';
      default: return 'secondary';
    }
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'critical': return <AlertTriangle className="h-4 w-4" />;
      case 'high': return <AlertTriangle className="h-4 w-4" />;
      case 'medium': return <Info className="h-4 w-4" />;
      case 'low': return <Info className="h-4 w-4" />;
      default: return <Info className="h-4 w-4" />;
    }
  };

  // ✅ isCleaningActive is already defined above using hook's state
  const analysisComplete = profile && Object.keys(profile).length > 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Data Cleaning</h2>
          <p className="text-muted-foreground">
            Clean and prepare your data for analysis
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            onClick={handleStartCleaning}
            disabled={isCleaningActive || !analysisComplete || startCleaningMutation.isPending}
            size="sm"
          >
            {isCleaningActive ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Cleaning...
              </>
            ) : (
              <>
                <Zap className="h-4 w-4 mr-2" />
                Start Cleaning
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Progress Bar */}
      {isCleaningActive && (
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Cleaning Progress</span>
                <span className="text-sm text-muted-foreground">{cleaningProgress}%</span>
              </div>
              <Progress value={cleaningProgress} className="w-full" />
              {cleaningStatus && (
                <p className="text-sm text-muted-foreground flex items-center gap-2">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  {cleaningStatus}
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="recommendations">
            Issues
            {recommendations.length > 0 && (
              <Badge variant="destructive" className="ml-2">
                {recommendations.length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="configuration">Configuration</TabsTrigger>
          <TabsTrigger value="results">Results</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-4">
          {profile && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Total Rows</CardTitle>
                    <BarChart3 className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {profile.basic_info.rows.toLocaleString()}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Columns</CardTitle>
                    <BarChart3 className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{profile.basic_info.columns}</div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Missing Values</CardTitle>
                    <AlertTriangle className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{profile.basic_info.null_count}</div>
                    <p className="text-xs text-muted-foreground">
                      {profile.missing_patterns?.total_missing_percentage?.toFixed(1) || 0}% of total
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Duplicates</CardTitle>
                    <AlertTriangle className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {profile.duplicate_analysis?.total_duplicates || 0}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {profile.duplicate_analysis?.duplicate_percentage?.toFixed(1) || 0}% of rows
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* Data Types Breakdown */}
              <Card>
                <CardHeader>
                  <CardTitle>Column Types</CardTitle>
                  <CardDescription>Distribution of data types in your dataset</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {/* ✅ Corrected: Use profile.basic_info.dtypes_count */}
                    {Object.entries(profile.basic_info?.dtypes_count || {}).map(([type, count]) => (
                      <div key={type} className="text-center">
                        {/* Now 'count' will be a number (e.g., 12), which React can render */}
                        <div className="text-xl font-bold">{count as number}</div>
                        <p className="text-sm text-muted-foreground capitalize">{type}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Analysis Summary */}
              {analysisSummary && (
                <Card>
                  <CardHeader>
                    <CardTitle>Analysis Summary</CardTitle>
                    <CardDescription>
                      AI-powered insights about your dataset
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                      <div className="text-center p-3 rounded-lg bg-muted">
                        <div className="text-2xl font-bold">{analysisSummary.total_columns}</div>
                        <p className="text-sm text-muted-foreground">Total Columns</p>
                      </div>
                      <div className="text-center p-3 rounded-lg bg-muted">
                        <div className="text-2xl font-bold text-orange-600">
                          {analysisSummary.missing_columns}
                        </div>
                        <p className="text-sm text-muted-foreground">Columns with Missing</p>
                      </div>
                      <div className="text-center p-3 rounded-lg bg-muted">
                        <div className="text-2xl font-bold text-red-600">
                          {analysisSummary.duplicate_percentage.toFixed(1)}%
                        </div>
                        <p className="text-sm text-muted-foreground">Duplicate Rows</p>
                      </div>
                      <div className="text-center p-3 rounded-lg bg-muted">
                        <div className="text-2xl font-bold text-blue-600">
                          {analysisSummary.text_columns}
                        </div>
                        <p className="text-sm text-muted-foreground">Text Columns</p>
                      </div>
                      <div className="text-center p-3 rounded-lg bg-muted">
                        <div className="text-2xl font-bold text-green-600">
                          {analysisSummary.numeric_columns}
                        </div>
                        <p className="text-sm text-muted-foreground">Numeric Columns</p>
                      </div>
                    </div>

                    {/* Quick insights */}
                    <div className="mt-4 pt-4 border-t">
                      <h4 className="font-medium mb-2">Quick Insights</h4>
                      <div className="space-y-1 text-sm text-muted-foreground">
                        {analysisSummary.missing_columns > 0 && (
                          <p>• {analysisSummary.missing_columns} column(s) need attention for missing values</p>
                        )}
                        {analysisSummary.duplicate_percentage > 1 && (
                          <p>• {analysisSummary.duplicate_percentage.toFixed(1)}% duplicate rows detected</p>
                        )}
                        {recommendations.length > 0 && (
                          <p>• {recommendations.length} data quality issue(s) identified</p>
                        )}
                        {analysisSummary.missing_columns === 0 &&
                          analysisSummary.duplicate_percentage < 1 &&
                          recommendations.length === 0 && (
                            <p>• Dataset appears to be in good condition</p>
                          )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </TabsContent>

        {/* Recommendations Tab */}
        <TabsContent value="recommendations" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Data Quality Issues</CardTitle>
              <CardDescription>
                Identified issues and recommended actions for your dataset
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!recommendations || recommendations.length === 0 ? (
                <div className="text-center py-8">
                  <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-4" />
                  <h3 className="text-lg font-medium">No Issues Found</h3>
                  <p className="text-muted-foreground">Your data appears to be in good condition!</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {recommendations.map((rec, index) => (
                    <Alert key={index}>
                      <div className="flex items-start gap-3">
                        {getSeverityIcon(rec.severity)}
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <Badge variant={getSeverityColor(rec.severity) as any}>
                              {rec.severity}
                            </Badge>
                            <Badge variant="outline">{rec.type}</Badge>
                            {rec.column && (
                              <Badge variant="secondary">{rec.column}</Badge>
                            )}
                          </div>
                          <AlertDescription>
                            <strong>{rec.issue}</strong>
                            <br />
                            <span className="text-muted-foreground">{rec.suggestion}</span>
                          </AlertDescription>
                        </div>
                      </div>
                    </Alert>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Configuration Tab */}
        <TabsContent value="configuration" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Data Cleaning Configuration</CardTitle>
              <CardDescription>
                Configure the automated data cleaning and preparation operations.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">

                {/* --- Handle Missing Values --- */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-medium">Handle Missing Values</h4>
                      <p className="text-sm text-gray-500">Fill or remove missing data points.</p>
                    </div>
                    <Button
                      variant={cleaningConfig.handle_missing_values ? "default" : "outline"}
                      size="sm"
                      onClick={() => setCleaningConfig(prev => ({ ...prev, handle_missing_values: !prev.handle_missing_values }))}
                    >
                      {cleaningConfig.handle_missing_values ? 'Enabled' : 'Disabled'}
                    </Button>
                  </div>
                  {cleaningConfig.handle_missing_values && (
                    <div className="pl-4 pt-2">
                      <label className="text-sm font-medium text-gray-700">Method:</label>
                      <select
                        value={cleaningConfig.missing_value_method}
                        onChange={(e) => setCleaningConfig(prev => ({ ...prev, missing_value_method: e.target.value }))}
                        className="mt-1 w-full p-2 border border-gray-300 rounded-md bg-white shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                      >
                        {Object.entries(cleaningMethods?.missing_value_methods || {}).map(([value, label]) => (
                          <option key={value} value={value}>{label}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <Separator />

                {/* --- Handle Duplicates --- */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-medium">Handle Duplicates</h4>
                      <p className="text-sm text-gray-500">Remove duplicate rows from the dataset.</p>
                    </div>
                    <Button
                      variant={cleaningConfig.handle_duplicates ? "default" : "outline"}
                      size="sm"
                      onClick={() => setCleaningConfig(prev => ({ ...prev, handle_duplicates: !prev.handle_duplicates }))}
                    >
                      {cleaningConfig.handle_duplicates ? 'Enabled' : 'Disabled'}
                    </Button>
                  </div>
                  {cleaningConfig.handle_duplicates && (
                    <div className="pl-4 pt-2">
                      <label className="text-sm font-medium text-gray-700">Keep Which Duplicate:</label>
                      <select
                        value={cleaningConfig.duplicate_keep}
                        onChange={(e) => setCleaningConfig(prev => ({ ...prev, duplicate_keep: e.target.value }))}
                        className="mt-1 w-full p-2 border border-gray-300 rounded-md bg-white shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                      >
                        {Object.entries(cleaningMethods?.duplicate_methods || {}).map(([value, label]) => (
                          <option key={value} value={value}>{label}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <Separator />

                {/* --- Correct Data Types --- */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-medium">Correct Data Types</h4>
                      <p className="text-sm text-gray-500">Optimize column data types for memory and performance.</p>
                    </div>
                    <Button
                      variant={cleaningConfig.correct_data_types ? "default" : "outline"}
                      size="sm"
                      onClick={() => setCleaningConfig(prev => ({ ...prev, correct_data_types: !prev.correct_data_types }))}
                    >
                      {cleaningConfig.correct_data_types ? 'Enabled' : 'Disabled'}
                    </Button>
                  </div>
                  {cleaningConfig.correct_data_types && (
                    <div className="pl-4 pt-3 space-y-3">
                      <div className="flex items-center">
                        <input
                          type="checkbox"
                          id="auto-convert-types"
                          checked={cleaningConfig.auto_convert_types}
                          onChange={(e) => setCleaningConfig(prev => ({ ...prev, auto_convert_types: e.target.checked }))}
                          className="h-4 w-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                        />
                        <label htmlFor="auto-convert-types" className="ml-3 text-sm text-gray-600">Auto-convert inferred types</label>
                      </div>
                    </div>
                  )}
                </div>

                <Separator />

                {/* --- Standardize Text --- */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-medium">Standardize Text</h4>
                      <p className="text-sm text-gray-500">Normalize text and categorical data.</p>
                    </div>
                    <Button
                      variant={cleaningConfig.standardize_text ? "default" : "outline"}
                      size="sm"
                      onClick={() => setCleaningConfig(prev => ({ ...prev, standardize_text: !prev.standardize_text }))}
                    >
                      {cleaningConfig.standardize_text ? 'Enabled' : 'Disabled'}
                    </Button>
                  </div>
                  {cleaningConfig.standardize_text && (
                    <div className="pl-4 pt-3 space-y-3">
                      <label className="text-sm font-medium text-gray-700">Operations:</label>
                      {Object.entries(cleaningMethods?.text_operations || {}).map(([value, label]) => (
                        <div key={value} className="flex items-center">
                          <input
                            type="checkbox"
                            id={`text-op-${value}`}
                            checked={cleaningConfig.text_operations.includes(value)}
                            onChange={() => handleCheckboxChange('text_operations', value)}
                            className="h-4 w-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                          />
                          <label htmlFor={`text-op-${value}`} className="ml-3 text-sm text-gray-600">{label}</label>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <Separator />

                {/* --- Handle Outliers --- */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-medium">Handle Outliers</h4>
                      <p className="text-sm text-gray-500">Detect and treat statistical outliers.</p>
                    </div>
                    <Button
                      variant={cleaningConfig.handle_outliers ? "default" : "outline"}
                      size="sm"
                      onClick={() => setCleaningConfig(prev => ({ ...prev, handle_outliers: !prev.handle_outliers }))}
                    >
                      {cleaningConfig.handle_outliers ? 'Enabled' : 'Disabled'}
                    </Button>
                  </div>
                  {cleaningConfig.handle_outliers && (
                    <div className="pl-4 pt-2 space-y-4">
                      <div>
                        <label className="text-sm font-medium text-gray-700">Detection Method:</label>
                        <select
                          value={cleaningConfig.outlier_method}
                          onChange={(e) => setCleaningConfig(prev => ({ ...prev, outlier_method: e.target.value }))}
                          className="mt-1 w-full p-2 border border-gray-300 rounded-md bg-white shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                        >
                          {Object.entries(cleaningMethods?.outlier_methods || {}).map(([value, label]) => (
                            <option key={value} value={value}>{label}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-700">Action:</label>
                        <select
                          value={cleaningConfig.outlier_action}
                          onChange={(e) => setCleaningConfig(prev => ({ ...prev, outlier_action: e.target.value }))}
                          className="mt-1 w-full p-2 border border-gray-300 rounded-md bg-white shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                        >
                          {Object.entries(cleaningMethods?.outlier_actions || {}).map(([value, label]) => (
                            <option key={value} value={value}>{label}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}
                </div>

                <Separator />

                {/* --- Normalize Data --- */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-medium">Normalize Numeric Data</h4>
                      <p className="text-sm text-gray-500">Scale numeric features to a common range.</p>
                    </div>
                    <Button
                      variant={cleaningConfig.normalize_data ? "default" : "outline"}
                      size="sm"
                      onClick={() => setCleaningConfig(prev => ({ ...prev, normalize_data: !prev.normalize_data }))}
                    >
                      {cleaningConfig.normalize_data ? 'Enabled' : 'Disabled'}
                    </Button>
                  </div>
                  {cleaningConfig.normalize_data && (
                    <div className="pl-4 pt-2">
                      <label className="text-sm font-medium text-gray-700">Scaling Method:</label>
                      <select
                        value={cleaningConfig.scaling_method}
                        onChange={(e) => setCleaningConfig(prev => ({ ...prev, scaling_method: e.target.value }))}
                        className="mt-1 w-full p-2 border border-gray-300 rounded-md bg-white shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                      >
                        {Object.entries(cleaningMethods?.scaling_methods || {}).map(([value, label]) => (
                          <option key={value} value={value}>{label}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <Separator />

                {/* --- Feature Engineering --- */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-medium">Engineer Features</h4>
                      <p className="text-sm text-gray-500">Create new features from existing data.</p>
                    </div>
                    <Button
                      variant={cleaningConfig.engineer_features ? "default" : "outline"}
                      size="sm"
                      onClick={() => setCleaningConfig(prev => ({ ...prev, engineer_features: !prev.engineer_features }))}
                    >
                      {cleaningConfig.engineer_features ? 'Enabled' : 'Disabled'}
                    </Button>
                  </div>
                  {cleaningConfig.engineer_features && (
                    <div className="pl-4 pt-3 space-y-3">
                      <label className="text-sm font-medium text-gray-700">Operations:</label>
                      {Object.entries(cleaningMethods?.feature_operations || {}).map(([value, label]) => (
                        <div key={value} className="flex items-center">
                          <input
                            type="checkbox"
                            id={`feature-${value}`}
                            checked={cleaningConfig.feature_operations.includes(value)}
                            onChange={() => handleCheckboxChange('feature_operations', value)}
                            className="h-4 w-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                          />
                          <label htmlFor={`feature-${value}`} className="ml-3 text-sm text-gray-600">{label}</label>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Results Tab */}
        <TabsContent value="results" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Cleaning Results</CardTitle>
              <CardDescription>Summary and statistics from the cleaning process</CardDescription>
            </CardHeader>
            <CardContent>
              {!cleaningResults && !isCleaningActive ? (
                <div className="text-center py-8">
                  <Settings className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-medium">No Results Yet</h3>
                  <p className="text-muted-foreground">Start the cleaning process to see results here</p>
                </div>
              ) : isCleaningActive ? (
                <div className="space-y-4">
                  <div className="text-center">
                    <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto mb-4" />
                    <div className="text-2xl font-bold">{cleaningProgress}%</div>
                    <p className="text-muted-foreground">Processing...</p>
                  </div>
                  {cleaningStatus && (
                    <Alert>
                      <Info className="h-4 w-4" /><AlertDescription>{cleaningStatus}</AlertDescription>
                    </Alert>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="text-center">
                      <div className="text-2xl font-bold text-green-600">
                        {cleaningResults?.validation_results?.summary?.overall_score
                          ? (cleaningResults.validation_results.summary.overall_score * 100).toFixed(1) + '%'
                          : '100%'}
                      </div>
                      <p className="text-sm text-muted-foreground">Quality Score</p>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold">
                        {cleaningResults?.cleaning_summary?.total_steps || 0}
                      </div>
                      <p className="text-sm text-muted-foreground">Cleaning Steps</p>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-blue-600">
                        {cleaningResults?.cleaned_row_count
                          ? cleaningResults.cleaned_row_count.toLocaleString()
                          : cleaningResults?.final_data_shape
                            ? cleaningResults.final_data_shape[0].toLocaleString()
                            : 'N/A'}
                      </div>
                      <p className="text-sm text-muted-foreground">Cleaned Rows</p>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold">
                        {cleaningResults?.final_data_shape
                          ? cleaningResults.final_data_shape[1]
                          : 'N/A'}
                      </div>
                      <p className="text-sm text-muted-foreground">Columns</p>
                    </div>
                  </div>
                  <Separator />
                  <Alert>
                    <CheckCircle className="h-4 w-4" />
                    <AlertDescription>
                      Data cleaning completed successfully! Your dataset is now ready for analysis.
                      {cleaningResults?.cleaning_timestamp && (
                        <span className="block text-xs text-muted-foreground mt-1">
                          Cleaned on: {new Date(cleaningResults.cleaning_timestamp).toLocaleString()}
                        </span>
                      )}
                    </AlertDescription>
                  </Alert>
                  {cleaningResults?.cleaned_file_path && (
                    <div className="flex justify-center gap-3 pt-4">
                      <Button
                        variant="default"
                        disabled={isDownloading}
                        onClick={() => onDownloadCleanedData(datasetId)}
                      >
                        {isDownloading ? (
                          <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            Preparing...
                          </>
                        ) : (
                          <>
                            <Download className="h-4 w-4 mr-2" />
                            Download Cleaned Data
                          </>
                        )}
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => {
                          toast.info("Preview", "Preview functionality coming soon!");
                        }}
                      >
                        <Eye className="h-4 w-4 mr-2" />
                        Preview Data
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};