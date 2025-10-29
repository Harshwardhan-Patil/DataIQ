import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, 
  Globe, 
  Shield, 
  AlertTriangle, 
  CheckCircle, 
  Info,
  ExternalLink,
  Table,
  Code,
  Clock,
  Star,
  AlertCircle,
  TrendingUp,
  Database,
  Zap
} from 'lucide-react';
import { toast } from '@/store/toastStore';

interface SourceCredibility {
  score: number;
  factors: Record<string, any>;
  recommendations: string[];
  warnings: string[];
}

interface DataTable {
  index: number;
  headers: string[];
  row_count: number;
  column_count: number;
  sample_data: string[][];
  has_headers: boolean;
  estimated_data_quality: {
    score: number;
    issues: string[];
    empty_cell_ratio: number;
  };
}

interface TechnicalInfo {
  content_type: string;
  content_length: number;
  has_javascript: boolean;
  has_forms: boolean;
  has_iframes: boolean;
  meta_tags: number;
  external_links: number;
  images: number;
  load_time_estimate: string;
}

interface ScrapingFeasibility {
  overall_score: number;
  data_availability: number;
  technical_complexity: number;
  legal_compliance: number;
  recommendations: string[];
  challenges: string[];
  estimated_success_rate: number;
  content_relevance?: {
    relevance_score: number;
    relevant_sections: string[];
    data_extraction_suggestions: string[];
    potential_issues: string[];
  };
}

interface SourcePreview {
  url: string;
  title: string;
  description: string;
  content_preview?: string;
  data_tables: DataTable[];
  credibility: SourceCredibility;
  technical_info: TechnicalInfo;
  scraping_feasibility: ScrapingFeasibility;
}

interface SourcePreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  url: string;
  userQuery?: string;
  onStartScraping?: (url: string, options: any) => void;
}

const SourcePreviewModal: React.FC<SourcePreviewModalProps> = ({
  isOpen,
  onClose,
  url,
  userQuery = '',
  onStartScraping
}) => {
  const [preview, setPreview] = useState<SourcePreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'credibility' | 'technical' | 'data'>('overview');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && url) {
      fetchSourcePreview();
    }
  }, [isOpen, url, userQuery]);

  const fetchSourcePreview = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch('/api/source-preview/preview', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          url,
          user_query: userQuery,
          include_content: true,
          include_tables: true
        })
      });

      if (!response.ok) {
        throw new Error(`Failed to preview source: ${response.statusText}`);
      }

      const data = await response.json();
      setPreview(data);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to preview source';
      setError(errorMessage);
      toast.error('Preview Failed', errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-600 bg-green-100';
    if (score >= 60) return 'text-yellow-600 bg-yellow-100';
    if (score >= 40) return 'text-orange-600 bg-orange-100';
    return 'text-red-600 bg-red-100';
  };

  const getScoreIcon = (score: number) => {
    if (score >= 80) return CheckCircle;
    if (score >= 60) return AlertTriangle;
    return AlertCircle;
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const handleStartScraping = () => {
    if (preview && onStartScraping) {
      const options = {
        credibility_score: preview.credibility.score,
        feasibility_score: preview.scraping_feasibility.overall_score,
        data_tables: preview.data_tables.length,
        challenges: preview.scraping_feasibility.challenges,
        user_query: userQuery
      };
      onStartScraping(preview.url, options);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-black/50"
          onClick={onClose}
        />

        {/* Modal */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: -20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: -20 }}
          transition={{ duration: 0.2 }}
          className="relative bg-white rounded-xl shadow-2xl w-full max-w-6xl max-h-[90vh] m-4 flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Globe className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-gray-900">Source Preview</h2>
                <p className="text-sm text-gray-600 max-w-md truncate">{url}</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100"
              >
                <ExternalLink className="h-5 w-5" />
              </a>
              <button
                onClick={onClose}
                className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Loading State */}
          {loading && (
            <div className="flex-1 flex items-center justify-center py-12">
              <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                <p className="text-gray-600">Analyzing source...</p>
              </div>
            </div>
          )}

          {/* Error State */}
          {error && (
            <div className="flex-1 flex items-center justify-center py-12">
              <div className="text-center">
                <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">Preview Failed</h3>
                <p className="text-gray-600 mb-4">{error}</p>
                <button
                  onClick={fetchSourcePreview}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  Try Again
                </button>
              </div>
            </div>
          )}

          {/* Content */}
          {preview && !loading && !error && (
            <>
              {/* Tabs */}
              <div className="flex border-b">
                {[
                  { id: 'overview', label: 'Overview', icon: Info },
                  { id: 'credibility', label: 'Credibility', icon: Shield },
                  { id: 'technical', label: 'Technical', icon: Code },
                  { id: 'data', label: 'Data Tables', icon: Table }
                ].map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`flex items-center gap-2 px-6 py-3 text-sm font-medium border-b-2 transition-colors ${
                      activeTab === tab.id
                        ? 'border-blue-500 text-blue-600 bg-blue-50'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    <tab.icon className="h-4 w-4" />
                    {tab.label}
                    {tab.id === 'data' && preview.data_tables.length > 0 && (
                      <span className="ml-1 px-2 py-0.5 bg-blue-100 text-blue-600 text-xs rounded-full">
                        {preview.data_tables.length}
                      </span>
                    )}
                  </button>
                ))}
              </div>

              {/* Tab Content */}
              <div className="flex-1 overflow-auto p-6">
                {/* Overview Tab */}
                {activeTab === 'overview' && (
                  <div className="space-y-6">
                    {/* Quick Stats */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="bg-blue-50 p-4 rounded-lg">
                        <div className="flex items-center gap-2 mb-2">
                          <Shield className="h-5 w-5 text-blue-600" />
                          <span className="text-sm font-medium text-blue-800">Credibility</span>
                        </div>
                        <div className={`text-2xl font-bold ${getScoreColor(preview.credibility.score).split(' ')[0]}`}>
                          {preview.credibility.score.toFixed(0)}%
                        </div>
                      </div>

                      <div className="bg-green-50 p-4 rounded-lg">
                        <div className="flex items-center gap-2 mb-2">
                          <TrendingUp className="h-5 w-5 text-green-600" />
                          <span className="text-sm font-medium text-green-800">Success Rate</span>
                        </div>
                        <div className="text-2xl font-bold text-green-600">
                          {preview.scraping_feasibility.estimated_success_rate.toFixed(0)}%
                        </div>
                      </div>

                      <div className="bg-purple-50 p-4 rounded-lg">
                        <div className="flex items-center gap-2 mb-2">
                          <Database className="h-5 w-5 text-purple-600" />
                          <span className="text-sm font-medium text-purple-800">Data Tables</span>
                        </div>
                        <div className="text-2xl font-bold text-purple-600">
                          {preview.data_tables.length}
                        </div>
                      </div>

                      <div className="bg-yellow-50 p-4 rounded-lg">
                        <div className="flex items-center gap-2 mb-2">
                          <Zap className="h-5 w-5 text-yellow-600" />
                          <span className="text-sm font-medium text-yellow-800">Complexity</span>
                        </div>
                        <div className="text-2xl font-bold text-yellow-600">
                          {preview.scraping_feasibility.technical_complexity > 80 ? 'Low' :
                           preview.scraping_feasibility.technical_complexity > 50 ? 'Med' : 'High'}
                        </div>
                      </div>
                    </div>

                    {/* Site Information */}
                    <div className="bg-white border rounded-lg p-6">
                      <h3 className="text-lg font-semibold text-gray-900 mb-4">{preview.title}</h3>
                      <p className="text-gray-600 mb-4">{preview.description}</p>
                      
                      {preview.content_preview && (
                        <div className="bg-gray-50 p-4 rounded-lg">
                          <h4 className="font-medium text-gray-900 mb-2">Content Preview</h4>
                          <p className="text-sm text-gray-600">{preview.content_preview}</p>
                        </div>
                      )}
                    </div>

                    {/* Warnings & Recommendations */}
                    {(preview.credibility.warnings.length > 0 || preview.scraping_feasibility.challenges.length > 0) && (
                      <div className="space-y-4">
                        {preview.credibility.warnings.length > 0 && (
                          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                            <div className="flex items-center gap-2 mb-2">
                              <AlertTriangle className="h-5 w-5 text-yellow-600" />
                              <h4 className="font-medium text-yellow-900">Credibility Warnings</h4>
                            </div>
                            <ul className="space-y-1">
                              {preview.credibility.warnings.map((warning, index) => (
                                <li key={index} className="text-sm text-yellow-800">• {warning}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {preview.scraping_feasibility.challenges.length > 0 && (
                          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                            <div className="flex items-center gap-2 mb-2">
                              <AlertCircle className="h-5 w-5 text-red-600" />
                              <h4 className="font-medium text-red-900">Scraping Challenges</h4>
                            </div>
                            <ul className="space-y-1">
                              {preview.scraping_feasibility.challenges.map((challenge, index) => (
                                <li key={index} className="text-sm text-red-800">• {challenge}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Credibility Tab */}
                {activeTab === 'credibility' && (
                  <div className="space-y-6">
                    <div className="text-center">
                      <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-lg font-semibold ${getScoreColor(preview.credibility.score)}`}>
                        {React.createElement(getScoreIcon(preview.credibility.score), { className: "h-6 w-6" })}
                        Credibility Score: {preview.credibility.score.toFixed(0)}%
                      </div>
                    </div>

                    <div className="grid md:grid-cols-2 gap-6">
                      <div className="space-y-4">
                        <h3 className="font-semibold text-gray-900">Key Factors</h3>
                        <div className="space-y-3">
                          {Object.entries(preview.credibility.factors).map(([key, value]) => (
                            <div key={key} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                              <span className="text-sm font-medium text-gray-700 capitalize">
                                {key.replace(/_/g, ' ')}
                              </span>
                              <span className={`px-2 py-1 rounded text-xs font-medium ${
                                typeof value === 'boolean' 
                                  ? value ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                                  : 'bg-blue-100 text-blue-800'
                              }`}>
                                {typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-4">
                        <h3 className="font-semibold text-gray-900">Recommendations</h3>
                        <ul className="space-y-2">
                          {preview.credibility.recommendations.map((rec, index) => (
                            <li key={index} className="flex items-start gap-2 text-sm text-gray-600">
                              <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                              {rec}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}

                {/* Technical Tab */}
                {activeTab === 'technical' && (
                  <div className="space-y-6">
                    <div className="grid md:grid-cols-2 gap-6">
                      <div className="space-y-4">
                        <h3 className="font-semibold text-gray-900">Page Information</h3>
                        <div className="space-y-3">
                          <div className="flex justify-between p-3 bg-gray-50 rounded-lg">
                            <span className="text-sm font-medium text-gray-700">Content Type</span>
                            <span className="text-sm text-gray-600">{preview.technical_info.content_type}</span>
                          </div>
                          <div className="flex justify-between p-3 bg-gray-50 rounded-lg">
                            <span className="text-sm font-medium text-gray-700">Size</span>
                            <span className="text-sm text-gray-600">{formatFileSize(preview.technical_info.content_length)}</span>
                          </div>
                          <div className="flex justify-between p-3 bg-gray-50 rounded-lg">
                            <span className="text-sm font-medium text-gray-700">Load Time</span>
                            <span className={`text-sm font-medium ${
                              preview.technical_info.load_time_estimate === 'fast' ? 'text-green-600' : 'text-yellow-600'
                            }`}>
                              {preview.technical_info.load_time_estimate}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-4">
                        <h3 className="font-semibold text-gray-900">Technical Features</h3>
                        <div className="grid grid-cols-2 gap-3">
                          {[
                            { key: 'has_javascript', label: 'JavaScript' },
                            { key: 'has_forms', label: 'Forms' },
                            { key: 'has_iframes', label: 'iFrames' },
                            { key: 'external_links', label: 'External Links', isCount: true },
                            { key: 'images', label: 'Images', isCount: true },
                            { key: 'meta_tags', label: 'Meta Tags', isCount: true }
                          ].map(({ key, label, isCount }) => (
                            <div key={key} className="p-3 bg-gray-50 rounded-lg text-center">
                              <div className={`text-lg font-semibold ${
                                isCount ? 'text-blue-600' : 
                                preview.technical_info[key as keyof TechnicalInfo] ? 'text-green-600' : 'text-gray-400'
                              }`}>
                                {isCount ? preview.technical_info[key as keyof TechnicalInfo] : 
                                 preview.technical_info[key as keyof TechnicalInfo] ? '✓' : '✗'}
                              </div>
                              <div className="text-xs text-gray-600">{label}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Feasibility Scores */}
                    <div className="bg-white border rounded-lg p-6">
                      <h3 className="font-semibold text-gray-900 mb-4">Scraping Feasibility Breakdown</h3>
                      <div className="space-y-4">
                        {[
                          { label: 'Data Availability', score: preview.scraping_feasibility.data_availability },
                          { label: 'Technical Complexity', score: preview.scraping_feasibility.technical_complexity },
                          { label: 'Legal Compliance', score: preview.scraping_feasibility.legal_compliance }
                        ].map(({ label, score }) => (
                          <div key={label}>
                            <div className="flex justify-between mb-1">
                              <span className="text-sm font-medium text-gray-700">{label}</span>
                              <span className="text-sm text-gray-600">{score.toFixed(0)}%</span>
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-2">
                              <div 
                                className={`h-2 rounded-full ${getScoreColor(score).includes('green') ? 'bg-green-500' : 
                                  getScoreColor(score).includes('yellow') ? 'bg-yellow-500' : 
                                  getScoreColor(score).includes('orange') ? 'bg-orange-500' : 'bg-red-500'}`}
                                style={{ width: `${score}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Data Tables Tab */}
                {activeTab === 'data' && (
                  <div className="space-y-6">
                    {preview.data_tables.length === 0 ? (
                      <div className="text-center py-12">
                        <Table className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                        <h3 className="text-lg font-medium text-gray-900 mb-2">No Data Tables Found</h3>
                        <p className="text-gray-600">This page doesn't contain any structured data tables.</p>
                      </div>
                    ) : (
                      <div className="space-y-6">
                        {preview.data_tables.map((table, index) => (
                          <div key={index} className="bg-white border rounded-lg p-6">
                            <div className="flex items-center justify-between mb-4">
                              <h3 className="font-semibold text-gray-900">Table {index + 1}</h3>
                              <div className="flex items-center gap-4 text-sm text-gray-600">
                                <span>{table.row_count} rows</span>
                                <span>{table.column_count} columns</span>
                                <span className={`px-2 py-1 rounded text-xs font-medium ${getScoreColor(table.estimated_data_quality.score)}`}>
                                  Quality: {table.estimated_data_quality.score}%
                                </span>
                              </div>
                            </div>

                            {/* Table Preview */}
                            <div className="overflow-x-auto">
                              <table className="w-full text-sm">
                                {table.has_headers && (
                                  <thead className="bg-gray-50">
                                    <tr>
                                      {table.headers.map((header, i) => (
                                        <th key={i} className="px-3 py-2 text-left font-medium text-gray-900 border-r border-gray-200">
                                          {header}
                                        </th>
                                      ))}
                                    </tr>
                                  </thead>
                                )}
                                <tbody>
                                  {table.sample_data.slice(0, 5).map((row, i) => (
                                    <tr key={i} className="border-t border-gray-200">
                                      {row.map((cell, j) => (
                                        <td key={j} className="px-3 py-2 text-gray-700 border-r border-gray-200 max-w-xs truncate">
                                          {cell || <span className="text-gray-400 italic">empty</span>}
                                        </td>
                                      ))}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>

                            {/* Quality Issues */}
                            {table.estimated_data_quality.issues.length > 0 && (
                              <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                                <h4 className="font-medium text-yellow-900 mb-2">Quality Issues</h4>
                                <ul className="space-y-1">
                                  {table.estimated_data_quality.issues.map((issue, i) => (
                                    <li key={i} className="text-sm text-yellow-800">• {issue}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between p-6 border-t bg-gray-50">
                <div className="text-sm text-gray-600">
                  Overall Success Rate: {preview.scraping_feasibility.estimated_success_rate.toFixed(0)}%
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={onClose}
                    className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Cancel
                  </button>
                  {onStartScraping && (
                    <button
                      onClick={handleStartScraping}
                      className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                      disabled={preview.scraping_feasibility.estimated_success_rate < 20}
                    >
                      Start Scraping
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default SourcePreviewModal;
