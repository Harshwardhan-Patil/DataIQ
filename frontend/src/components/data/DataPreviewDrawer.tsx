import React, { useState, useEffect, useMemo, useCallback, lazy, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  FileText,
  BarChart3,
  AlertTriangle,
  CheckCircle,
  Download,
  Eye,
  ArrowLeft,
  ArrowRight,
  Filter,
  Search,
  Zap,
  Loader2,
} from 'lucide-react';
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription } from '@/components/ui/drawer';
import { useDebounce } from '@/hooks/useDebounce';

// Lazy load the heavy table component
const VirtualizedDataTable = lazy(() =>
  import('./VirtualizedDataTable').then(module => ({ default: module.VirtualizedDataTable }))
);

interface DataProfile {
  row_count: number;
  column_count: number;
  missing_values: number;
  memory_usage: number;
  columns: ColumnProfile[];
  data_quality?: {
    missing_values_count: number;
    duplicate_rows_count: number;
  };
}

interface ColumnProfile {
  name: string;
  data_type: string;
  unique_count: number;
  missing_percentage: number;
  statistics?: Record<string, any>;
  sample_values: any[];
}

interface DataQualityIssue {
  type: string;
  severity: 'high' | 'medium' | 'low';
  count: number;
  description: string;
  column?: string;
}

interface DataPreviewDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  fileId: string;
  fileName: string;
  dataProfile?: DataProfile;
  previewData?: any[];
  qualityIssues?: DataQualityIssue[];
  onStartCleaning?: () => void;
  onDownload?: () => void;
}

// Helper functions
const getDataTypeColor = (dataType: string) => {
  switch (dataType.toLowerCase()) {
    case 'string': case 'object': return 'bg-blue-100 text-blue-800';
    case 'int64': case 'float64': case 'number': return 'bg-green-100 text-green-800';
    case 'datetime': case 'date': return 'bg-purple-100 text-purple-800';
    case 'bool': case 'boolean': return 'bg-yellow-100 text-yellow-800';
    default: return 'bg-gray-100 text-gray-800';
  }
};

const getSeverityColor = (severity: string) => {
  switch (severity) {
    case 'high': return 'bg-red-100 text-red-800 border-red-200';
    case 'medium': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
    case 'low': return 'bg-blue-100 text-blue-800 border-blue-200';
    default: return 'bg-gray-100 text-gray-800 border-gray-200';
  }
};

const formatFileSize = (bytes: number) => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

const DataPreviewDrawer: React.FC<DataPreviewDrawerProps> = React.memo(({
  isOpen,
  onClose,
  fileId,
  fileName,
  dataProfile,
  previewData = [],
  qualityIssues = [],
  onStartCleaning,
  onDownload
}) => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'preview' | 'profile' | 'quality'>('preview');
  const [globalFilter, setGlobalFilter] = useState('');

  // --- PERFORMANCE OPTIMIZATIONS ---
  const [shouldMountTable, setShouldMountTable] = useState(false);
  const [columnSlice, setColumnSlice] = useState({ start: 0, end: 15 });
  const COLUMNS_PER_PAGE = 15;

  const debouncedGlobalFilter = useDebounce(globalFilter, 300);

  // Delay table mounting until drawer animation completes
  useEffect(() => {
    if (isOpen && previewData.length > 0 && activeTab === 'preview') {
      // Wait for drawer animation (typically 300-400ms) + buffer
      // In DataPreviewDrawer.tsx, modify the delay:
      const delay = previewData.length > 1000 ? 800 : 500;
      const timer = setTimeout(() => setShouldMountTable(true), delay);
      return () => clearTimeout(timer);
    } else {
      // Reset state when drawer closes or tab changes
      setShouldMountTable(false);
      setColumnSlice({ start: 0, end: COLUMNS_PER_PAGE });
      setGlobalFilter('');
    }
  }, [isOpen, previewData.length, activeTab]);

  // Sliced columns for performance
  const slicedColumns = useMemo(() => {
    if (!dataProfile?.columns) return [];
    return dataProfile.columns.slice(columnSlice.start, columnSlice.end);
  }, [dataProfile?.columns, columnSlice.start, columnSlice.end]);

  // Sliced data to only include visible columns
  const slicedData = useMemo(() => {
    if (!previewData.length || !slicedColumns.length) return [];

    const columnNames = slicedColumns.map(col => col.name);
    return previewData.map(row => {
      const slicedRow: any = {};
      columnNames.forEach(name => {
        slicedRow[name] = row[name];
      });
      return slicedRow;
    });
  }, [previewData, slicedColumns]);

  const handleNavigateToAdvancedClean = useCallback(() => {
    onClose();
    navigate(`/data-cleaning/${fileId}`);
  }, [fileId, navigate, onClose]);

  // Column Pagination Handlers
  const handleNextColumns = useCallback(() => {
    setColumnSlice(prev => ({
      start: prev.start + COLUMNS_PER_PAGE,
      end: prev.end + COLUMNS_PER_PAGE,
    }));
    setShouldMountTable(false); // Remount table with new columns
  }, []);

  const handlePrevColumns = useCallback(() => {
    setColumnSlice(prev => ({
      start: Math.max(0, prev.start - COLUMNS_PER_PAGE),
      end: Math.max(COLUMNS_PER_PAGE, prev.end - COLUMNS_PER_PAGE),
    }));
    setShouldMountTable(false); // Remount table with new columns
  }, []);

  const canGoNext = dataProfile ? columnSlice.end < dataProfile.column_count : false;
  const canGoPrev = columnSlice.start > 0;

  // Filtered rows count for display
  const [filteredRowsCount, setFilteredRowsCount] = useState(previewData.length);

  return (
    <Drawer open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DrawerContent className="h-[98vh] flex flex-col">
        {/* Header */}
        <DrawerHeader className="border-b flex-shrink-0 pb-3">
          <div className="flex items-start justify-between w-full">
            <div className="flex items-start gap-4 min-w-0">
              <div className="p-2 bg-blue-100 rounded-lg flex-shrink-0">
                <FileText className="h-5 w-5 text-blue-600" aria-hidden />
              </div>

              <div className="min-w-0">
                <div className="flex items-center justify-between gap-3">
                  <DrawerTitle
                    className="text-base sm:text-lg font-semibold truncate"
                    title={fileName}
                  >
                    {fileName}
                  </DrawerTitle>
                </div>

                <div className="flex items-center gap-3 mt-1">
                  <DrawerDescription className="text-sm text-gray-500 truncate">
                    {dataProfile
                      ? `${dataProfile.row_count.toLocaleString()} rows × ${dataProfile.column_count} columns`
                      : '—'}
                  </DrawerDescription>

                  {/* Inline tabs */}
                  <div className="flex items-center gap-1">
                    {[
                      { id: 'preview', label: 'Preview', icon: Eye },
                      { id: 'profile', label: 'Profile', icon: BarChart3 },
                      { id: 'quality', label: 'Quality', icon: AlertTriangle }
                    ].map(tab => (
                      <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id as any)}
                        aria-pressed={activeTab === tab.id}
                        className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-200
                  ${activeTab === tab.id ? 'bg-blue-100 text-blue-700' : 'text-gray-600 hover:bg-gray-100'}`}
                      >
                        <tab.icon className="h-3.5 w-3.5" />
                        <span className="whitespace-nowrap">{tab.label}</span>

                        {tab.id === 'quality' && qualityIssues.length > 0 && (
                          <span className="ml-0.5 px-1.5 py-0.5 bg-red-100 text-red-600 text-xs rounded-full font-semibold">
                            {qualityIssues.length}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Right: actions */}
            <div className="flex items-center gap-2">
              {qualityIssues.length > 0 && (
                <div className="flex items-center gap-2">
                  {onStartCleaning && (
                    <button
                      onClick={onStartCleaning}
                      className="px-3 py-1.5 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition-colors font-medium cursor-pointer"
                    >
                      Quick Clean
                    </button>
                  )}
                  <button
                    onClick={handleNavigateToAdvancedClean}
                    className="flex items-center gap-1 px-3 py-1.5 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 transition-colors font-medium cursor-pointer"
                  >
                    <Zap className="h-3 w-3" />
                    Advanced Clean
                  </button>
                </div>
              )}

              {onDownload && (
                <button
                  onClick={onDownload}
                  className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100"
                  title="Download"
                  aria-label="Download"
                >
                  <Download className="h-5 w-5" />
                </button>
              )}

              <button
                onClick={onClose}
                className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 cursor-pointer"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
        </DrawerHeader>

        {/* Content */}
        <div className="flex-1 h-full overflow-y-auto">
          {activeTab === 'preview' && (
            <div className="h-full flex flex-col">
              {/* Controls */}
              <div className="p-4 border-b bg-gray-50 flex-shrink-0">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4 flex-1">
                    <div className="relative flex-1 max-w-xs">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <input
                        type="text"
                        placeholder="Search current columns..."
                        value={globalFilter}
                        onChange={(e) => setGlobalFilter(e.target.value)}
                        className="pl-10 pr-4 py-2 w-full border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Filter className="h-4 w-4" />
                      <span>{filteredRowsCount.toLocaleString()} of {previewData.length.toLocaleString()} rows</span>
                    </div>
                  </div>

                  {/* Column Pagination */}
                  {dataProfile && dataProfile.column_count > COLUMNS_PER_PAGE && (
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-gray-600">
                        Cols {columnSlice.start + 1}-{Math.min(columnSlice.end, dataProfile.column_count)} of {dataProfile.column_count}
                      </span>
                      <button
                        onClick={handlePrevColumns}
                        disabled={!canGoPrev}
                        className="p-2 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-100 rounded"
                        aria-label="Previous columns"
                      >
                        <ArrowLeft className="h-4 w-4" />
                      </button>
                      <button
                        onClick={handleNextColumns}
                        disabled={!canGoNext}
                        className="p-2 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-100 rounded"
                        aria-label="Next columns"
                      >
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Lazy-loaded Table with Suspense */}
              {!shouldMountTable ? (
                <div className="flex-1 flex items-center justify-center text-gray-500">
                  <Loader2 className="h-6 w-6 animate-spin mr-2" />
                  <span>Loading Data Preview...</span>
                </div>
              ) : (
                <Suspense
                  fallback={
                    <div className="flex-1 flex items-center justify-center text-gray-500">
                      <Loader2 className="h-6 w-6 animate-spin mr-2" />
                      <span>Initializing Table...</span>
                    </div>
                  }
                >
                  <VirtualizedDataTable
                    data={slicedData}
                    columns={slicedColumns}
                    globalFilter={debouncedGlobalFilter}
                    onGlobalFilterChange={setGlobalFilter}
                  />
                </Suspense>
              )}
            </div>
          )}

          {/* Data Profile Tab */}
          {activeTab === 'profile' && dataProfile && (
            <div className="p-6 overflow-auto">
              {/* Summary Stats */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                <div className="bg-blue-50 p-4 rounded-lg">
                  <div className="text-2xl font-bold text-blue-600">{dataProfile.row_count.toLocaleString()}</div>
                  <div className="text-sm text-blue-800">Rows</div>
                </div>
                <div className="bg-green-50 p-4 rounded-lg">
                  <div className="text-2xl font-bold text-green-600">{dataProfile.column_count}</div>
                  <div className="text-sm text-green-800">Columns</div>
                </div>
                <div className="bg-yellow-50 p-4 rounded-lg">
                  <div className="text-2xl font-bold text-yellow-600">{dataProfile.missing_values.toLocaleString()}</div>
                  <div className="text-sm text-yellow-800">Missing Values</div>
                </div>
                <div className="bg-purple-50 p-4 rounded-lg">
                  <div className="text-2xl font-bold text-purple-600">{formatFileSize(dataProfile.memory_usage)}</div>
                  <div className="text-sm text-purple-800">Memory Usage</div>
                </div>
              </div>

              {/* Column Details */}
              <div className="space-y-4 overflow-auto">
                <h3 className="text-lg font-semibold text-gray-900">Column Analysis</h3>
                <div className="grid gap-4">
                  {dataProfile.columns.map(column => (
                    <div key={column.name} className="bg-white border rounded-lg p-4">
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <h4 className="font-medium text-gray-900">{column.name}</h4>
                          <div className="flex items-center gap-2 mt-1">
                            <span className={`px-2 py-1 rounded text-xs ${getDataTypeColor(column.data_type)}`}>
                              {column.data_type}
                            </span>
                            <span className="text-sm text-gray-500">
                              {column.unique_count.toLocaleString()} unique
                            </span>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-sm text-gray-500">Missing</div>
                          <div className="font-medium text-gray-900">
                            {column.missing_percentage.toFixed(1)}%
                          </div>
                        </div>
                      </div>

                      {column.statistics && (
                        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-3">
                          {Object.entries(column.statistics).map(([key, value]) => (
                            <div key={key} className="text-center">
                              <div className="text-xs text-gray-500 uppercase">{key}</div>
                              <div className="font-medium text-gray-900">
                                {typeof value === 'number' ? value.toFixed(2) : String(value)}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      <div>
                        <div className="text-xs text-gray-500 mb-2">Sample Values</div>
                        <div className="flex flex-wrap gap-1">
                          {column.sample_values.slice(0, 5).map((value, index) => (
                            <span
                              key={index}
                              className="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded"
                            >
                              {String(value)}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Quality Issues Tab */}
          {activeTab === 'quality' && (
            <div className="p-6 h-full overflow-y-auto">
              {qualityIssues.length === 0 ? (
                <div className="text-center py-12">
                  <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No Quality Issues Found</h3>
                  <p className="text-gray-600">Your data looks clean and ready for analysis!</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-gray-900">
                      Data Quality Issues ({qualityIssues.length})
                    </h3>
                    {onStartCleaning && (
                      <button
                        onClick={onStartCleaning}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                      >
                        Start Auto-Cleaning
                      </button>
                    )}
                  </div>

                  <div className="space-y-3">
                    {qualityIssues.map((issue, index) => (
                      <div
                        key={index}
                        className={`p-4 rounded-lg border ${getSeverityColor(issue.severity)}`}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <AlertTriangle className="h-4 w-4" />
                              <span className="font-medium capitalize">
                                {issue.type.replace('_', ' ')}
                              </span>
                              {issue.column && (
                                <span className="text-sm">in column "{issue.column}"</span>
                              )}
                            </div>
                            <p className="text-sm mb-2">{issue.description}</p>
                            <div className="text-xs opacity-75">
                              Affected records: {issue.count.toLocaleString()}
                            </div>
                          </div>
                          <span className={`px-2 py-1 rounded text-xs font-medium ${getSeverityColor(issue.severity)}`}>
                            {issue.severity.toUpperCase()}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
});

DataPreviewDrawer.displayName = 'DataPreviewDrawer';

export default DataPreviewDrawer;