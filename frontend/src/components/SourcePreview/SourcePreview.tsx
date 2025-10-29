import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Globe,
  Shield,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Info,
  ExternalLink,
  Table,
  Zap,
  Eye,
  Download,
  AlertCircle,
  TrendingUp,
  Lock,
  Unlock
} from 'lucide-react';
import { useFeedback } from '../feedback/FeedbackSystem';
import { useErrorTracking } from '../../services/errorTracking';

export interface CredibilityData {
  score: number;
  factors: Record<string, any>;
  recommendations: string[];
  warnings: string[];
}

export interface DataTable {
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

export interface TechnicalInfo {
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

export interface ScrapingFeasibility {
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

export interface SourcePreviewData {
  url: string;
  title: string;
  description: string;
  content_preview?: string;
  data_tables: DataTable[];
  credibility: CredibilityData;
  technical_info: TechnicalInfo;
  scraping_feasibility: ScrapingFeasibility;
}

interface SourcePreviewProps {
  data: SourcePreviewData;
  onStartScraping?: (url: string) => void;
  onViewSource?: (url: string) => void;
  compact?: boolean;
}

export function SourcePreview({ 
  data, 
  onStartScraping, 
  onViewSource, 
  compact = false 
}: SourcePreviewProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'credibility' | 'data' | 'technical'>('overview');
  const { showSuccess, showWarning } = useFeedback();
  const { captureUserAction } = useErrorTracking();

  const getCredibilityColor = (score: number) => {
    if (score >= 70) return 'text-green-600 bg-green-100';
    if (score >= 50) return 'text-yellow-600 bg-yellow-100';
    return 'text-red-600 bg-red-100';
  };

  const getCredibilityIcon = (score: number) => {
    if (score >= 70) return <CheckCircle className="w-5 h-5" />;
    if (score >= 50) return <AlertTriangle className="w-5 h-5" />;
    return <XCircle className="w-5 h-5" />;
  };

  const getFeasibilityColor = (score: number) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  const handleStartScraping = () => {
    captureUserAction('start_scraping_from_preview', { url: data.url });
    onStartScraping?.(data.url);
    showSuccess('Scraping Started', `Initiated scraping for ${data.title}`);
  };

  const handleViewSource = () => {
    captureUserAction('view_source_from_preview', { url: data.url });
    onViewSource?.(data.url);
    window.open(data.url, '_blank');
  };

  if (compact) {
    return (
      <div className="bg-white rounded-lg border shadow-sm p-4">
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2">
              <Globe className="w-4 h-4 text-gray-500" />
              <h3 className="font-medium text-gray-900 truncate">{data.title}</h3>
            </div>
            <p className="text-sm text-gray-600 mb-3 line-clamp-2">{data.description}</p>
            
            <div className="flex items-center gap-4 text-sm">
              <div className={`flex items-center gap-1 px-2 py-1 rounded-full ${getCredibilityColor(data.credibility.score)}`}>
                {getCredibilityIcon(data.credibility.score)}
                <span className="font-medium">{data.credibility.score}%</span>
              </div>
              
              <div className="flex items-center gap-1 text-gray-600">
                <Table className="w-4 h-4" />
                <span>{data.data_tables.length} tables</span>
              </div>
              
              <div className={`flex items-center gap-1 ${getFeasibilityColor(data.scraping_feasibility.overall_score)}`}>
                <TrendingUp className="w-4 h-4" />
                <span>{Math.round(data.scraping_feasibility.overall_score)}% feasible</span>
              </div>
            </div>
          </div>
          
          <div className="flex gap-2 ml-4">
            <button
              onClick={handleViewSource}
              className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100"
              title="View Source"
            >
              <ExternalLink className="w-4 h-4" />
            </button>
            
            {onStartScraping && data.scraping_feasibility.overall_score > 30 && (
              <button
                onClick={handleStartScraping}
                className="px-3 py-1 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 transition-colors"
              >
                Scrape
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg border shadow-sm overflow-hidden">
      {/* Header */}
      <div className="p-6 border-b">
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2">
              <Globe className="w-5 h-5 text-gray-500" />
              <h2 className="text-xl font-semibold text-gray-900 truncate">{data.title}</h2>
              {data.credibility.factors.https ? (
                <Lock className="w-4 h-4 text-green-600" title="Secure (HTTPS)" />
              ) : (
                <Unlock className="w-4 h-4 text-red-600" title="Not Secure (HTTP)" />
              )}
            </div>
            
            <p className="text-gray-600 mb-4">{data.description}</p>
            
            <div className="flex items-center gap-4 text-sm text-gray-500">
              <span className="truncate">{data.url}</span>
              <span>•</span>
              <span>{data.technical_info.content_length.toLocaleString()} bytes</span>
              <span>•</span>
              <span>{data.technical_info.load_time_estimate} load</span>
            </div>
          </div>
          
          <div className="flex gap-2 ml-6">
            <button
              onClick={handleViewSource}
              className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <Eye className="w-4 h-4" />
              View Source
            </button>
            
            {onStartScraping && data.scraping_feasibility.overall_score > 30 && (
              <button
                onClick={handleStartScraping}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                <Download className="w-4 h-4" />
                Start Scraping
              </button>
            )}
          </div>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-3 gap-4 mt-6">
          <div className={`p-3 rounded-lg ${getCredibilityColor(data.credibility.score)}`}>
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5" />
              <div>
                <p className="font-semibold">Credibility</p>
                <p className="text-2xl font-bold">{data.credibility.score}%</p>
              </div>
            </div>
          </div>
          
          <div className="p-3 bg-blue-50 rounded-lg">
            <div className="flex items-center gap-2 text-blue-600">
              <Table className="w-5 h-5" />
              <div>
                <p className="font-semibold">Data Tables</p>
                <p className="text-2xl font-bold">{data.data_tables.length}</p>
              </div>
            </div>
          </div>
          
          <div className={`p-3 rounded-lg ${getFeasibilityColor(data.scraping_feasibility.overall_score) === 'text-green-600' ? 'bg-green-50 text-green-600' : getFeasibilityColor(data.scraping_feasibility.overall_score) === 'text-yellow-600' ? 'bg-yellow-50 text-yellow-600' : 'bg-red-50 text-red-600'}`}>
            <div className="flex items-center gap-2">
              <Zap className="w-5 h-5" />
              <div>
                <p className="font-semibold">Feasibility</p>
                <p className="text-2xl font-bold">{Math.round(data.scraping_feasibility.overall_score)}%</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b">
        <nav className="flex">
          {[
            { id: 'overview', label: 'Overview', icon: Info },
            { id: 'credibility', label: 'Credibility', icon: Shield },
            { id: 'data', label: 'Data Tables', icon: Table },
            { id: 'technical', label: 'Technical', icon: Zap }
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id as any)}
              className={`flex items-center gap-2 px-6 py-3 border-b-2 transition-colors ${
                activeTab === id
                  ? 'border-blue-600 text-blue-600 bg-blue-50'
                  : 'border-transparent text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}
      <div className="p-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.2 }}
          >
            {activeTab === 'overview' && (
              <OverviewTab data={data} />
            )}
            
            {activeTab === 'credibility' && (
              <CredibilityTab credibility={data.credibility} />
            )}
            
            {activeTab === 'data' && (
              <DataTablesTab tables={data.data_tables} />
            )}
            
            {activeTab === 'technical' && (
              <TechnicalTab 
                technical={data.technical_info} 
                feasibility={data.scraping_feasibility} 
              />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

function OverviewTab({ data }: { data: SourcePreviewData }) {
  return (
    <div className="space-y-6">
      {/* Content Preview */}
      {data.content_preview && (
        <div>
          <h3 className="text-lg font-semibold mb-3">Content Preview</h3>
          <div className="bg-gray-50 rounded-lg p-4">
            <p className="text-gray-700 leading-relaxed">{data.content_preview}</p>
          </div>
        </div>
      )}

      {/* Key Warnings */}
      {data.credibility.warnings.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-yellow-600" />
            Important Warnings
          </h3>
          <div className="space-y-2">
            {data.credibility.warnings.map((warning, index) => (
              <div key={index} className="flex items-start gap-2 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                <AlertCircle className="w-4 h-4 text-yellow-600 mt-0.5 flex-shrink-0" />
                <p className="text-yellow-800">{warning}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Scraping Challenges */}
      {data.scraping_feasibility.challenges.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold mb-3">Scraping Challenges</h3>
          <div className="space-y-2">
            {data.scraping_feasibility.challenges.map((challenge, index) => (
              <div key={index} className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
                <XCircle className="w-4 h-4 text-red-600 mt-0.5 flex-shrink-0" />
                <p className="text-red-800">{challenge}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recommendations */}
      {data.scraping_feasibility.recommendations.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold mb-3">Recommendations</h3>
          <div className="space-y-2">
            {data.scraping_feasibility.recommendations.map((rec, index) => (
              <div key={index} className="flex items-start gap-2 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <CheckCircle className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                <p className="text-blue-800">{rec}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function CredibilityTab({ credibility }: { credibility: CredibilityData }) {
  return (
    <div className="space-y-6">
      {/* Score Breakdown */}
      <div>
        <h3 className="text-lg font-semibold mb-4">Credibility Assessment</h3>
        <div className="grid grid-cols-2 gap-4">
          {Object.entries(credibility.factors).map(([key, value]) => (
            <div key={key} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <span className="text-gray-700 capitalize">{key.replace(/_/g, ' ')}</span>
              <span className={`font-medium ${
                typeof value === 'boolean' 
                  ? value ? 'text-green-600' : 'text-red-600'
                  : 'text-gray-900'
              }`}>
                {typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Recommendations */}
      <div>
        <h3 className="text-lg font-semibold mb-3">Recommendations</h3>
        <div className="space-y-2">
          {credibility.recommendations.map((rec, index) => (
            <div key={index} className="flex items-start gap-2 p-3 bg-green-50 border border-green-200 rounded-lg">
              <CheckCircle className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
              <p className="text-green-800">{rec}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Warnings */}
      {credibility.warnings.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold mb-3">Warnings</h3>
          <div className="space-y-2">
            {credibility.warnings.map((warning, index) => (
              <div key={index} className="flex items-start gap-2 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                <AlertTriangle className="w-4 h-4 text-yellow-600 mt-0.5 flex-shrink-0" />
                <p className="text-yellow-800">{warning}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function DataTablesTab({ tables }: { tables: DataTable[] }) {
  if (tables.length === 0) {
    return (
      <div className="text-center py-8">
        <Table className="w-12 h-12 text-gray-400 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-gray-900 mb-2">No Data Tables Found</h3>
        <p className="text-gray-600">This source doesn't contain any structured data tables.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {tables.map((table, index) => (
        <div key={index} className="border rounded-lg overflow-hidden">
          <div className="bg-gray-50 px-4 py-3 border-b">
            <div className="flex items-center justify-between">
              <h4 className="font-medium text-gray-900">
                Table {table.index + 1}
              </h4>
              <div className="flex items-center gap-4 text-sm text-gray-600">
                <span>{table.row_count} rows</span>
                <span>{table.column_count} columns</span>
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                  table.estimated_data_quality.score >= 80 
                    ? 'bg-green-100 text-green-800'
                    : table.estimated_data_quality.score >= 60
                    ? 'bg-yellow-100 text-yellow-800'
                    : 'bg-red-100 text-red-800'
                }`}>
                  {table.estimated_data_quality.score}% quality
                </span>
              </div>
            </div>
          </div>
          
          <div className="p-4">
            {/* Headers */}
            {table.has_headers && (
              <div className="mb-3">
                <h5 className="text-sm font-medium text-gray-700 mb-2">Headers:</h5>
                <div className="flex flex-wrap gap-2">
                  {table.headers.map((header, i) => (
                    <span key={i} className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded">
                      {header}
                    </span>
                  ))}
                </div>
              </div>
            )}
            
            {/* Sample Data */}
            {table.sample_data.length > 0 && (
              <div>
                <h5 className="text-sm font-medium text-gray-700 mb-2">Sample Data:</h5>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <tbody className="divide-y divide-gray-200">
                      {table.sample_data.map((row, rowIndex) => (
                        <tr key={rowIndex}>
                          {row.map((cell, cellIndex) => (
                            <td key={cellIndex} className="px-3 py-2 text-gray-900 max-w-xs truncate">
                              {cell || <span className="text-gray-400 italic">empty</span>}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            
            {/* Quality Issues */}
            {table.estimated_data_quality.issues.length > 0 && (
              <div className="mt-3">
                <h5 className="text-sm font-medium text-gray-700 mb-2">Quality Issues:</h5>
                <div className="space-y-1">
                  {table.estimated_data_quality.issues.map((issue, i) => (
                    <div key={i} className="flex items-center gap-2 text-sm text-yellow-700">
                      <AlertTriangle className="w-3 h-3" />
                      {issue}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function TechnicalTab({ 
  technical, 
  feasibility 
}: { 
  technical: TechnicalInfo; 
  feasibility: ScrapingFeasibility; 
}) {
  return (
    <div className="space-y-6">
      {/* Technical Details */}
      <div>
        <h3 className="text-lg font-semibold mb-4">Technical Information</h3>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-gray-600">Content Type:</span>
              <span className="font-medium">{technical.content_type}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Page Size:</span>
              <span className="font-medium">{technical.content_length.toLocaleString()} bytes</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Load Time:</span>
              <span className={`font-medium ${
                technical.load_time_estimate === 'fast' ? 'text-green-600' : 'text-yellow-600'
              }`}>
                {technical.load_time_estimate}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Meta Tags:</span>
              <span className="font-medium">{technical.meta_tags}</span>
            </div>
          </div>
          
          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-gray-600">JavaScript:</span>
              <span className={`font-medium ${technical.has_javascript ? 'text-yellow-600' : 'text-green-600'}`}>
                {technical.has_javascript ? 'Yes' : 'No'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Forms:</span>
              <span className={`font-medium ${technical.has_forms ? 'text-yellow-600' : 'text-green-600'}`}>
                {technical.has_forms ? 'Yes' : 'No'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">iFrames:</span>
              <span className={`font-medium ${technical.has_iframes ? 'text-yellow-600' : 'text-green-600'}`}>
                {technical.has_iframes ? 'Yes' : 'No'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">External Links:</span>
              <span className="font-medium">{technical.external_links}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Feasibility Breakdown */}
      <div>
        <h3 className="text-lg font-semibold mb-4">Scraping Feasibility Breakdown</h3>
        <div className="space-y-4">
          <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
            <span className="text-gray-700">Data Availability</span>
            <div className="flex items-center gap-2">
              <div className="w-32 bg-gray-200 rounded-full h-2">
                <div 
                  className="bg-blue-600 h-2 rounded-full" 
                  style={{ width: `${feasibility.data_availability}%` }}
                />
              </div>
              <span className="font-medium text-sm">{Math.round(feasibility.data_availability)}%</span>
            </div>
          </div>
          
          <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
            <span className="text-gray-700">Technical Complexity</span>
            <div className="flex items-center gap-2">
              <div className="w-32 bg-gray-200 rounded-full h-2">
                <div 
                  className="bg-green-600 h-2 rounded-full" 
                  style={{ width: `${feasibility.technical_complexity}%` }}
                />
              </div>
              <span className="font-medium text-sm">{Math.round(feasibility.technical_complexity)}%</span>
            </div>
          </div>
          
          <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
            <span className="text-gray-700">Legal Compliance</span>
            <div className="flex items-center gap-2">
              <div className="w-32 bg-gray-200 rounded-full h-2">
                <div 
                  className="bg-yellow-600 h-2 rounded-full" 
                  style={{ width: `${feasibility.legal_compliance}%` }}
                />
              </div>
              <span className="font-medium text-sm">{Math.round(feasibility.legal_compliance)}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* Success Rate Estimate */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <div className="flex items-center gap-2 mb-2">
          <TrendingUp className="w-5 h-5 text-blue-600" />
          <h4 className="font-medium text-blue-900">Estimated Success Rate</h4>
        </div>
        <p className="text-2xl font-bold text-blue-600 mb-1">
          {Math.round(feasibility.estimated_success_rate)}%
        </p>
        <p className="text-sm text-blue-700">
          Based on technical analysis and data availability assessment
        </p>
      </div>

      {/* Content Relevance (if available) */}
      {feasibility.content_relevance && (
        <div>
          <h3 className="text-lg font-semibold mb-4">Content Relevance Analysis</h3>
          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="font-medium text-green-900">Relevance Score</span>
              <span className="text-2xl font-bold text-green-600">
                {feasibility.content_relevance.relevance_score}%
              </span>
            </div>
            
            {feasibility.content_relevance.data_extraction_suggestions.length > 0 && (
              <div className="mt-3">
                <h5 className="font-medium text-green-900 mb-2">Extraction Suggestions:</h5>
                <ul className="space-y-1">
                  {feasibility.content_relevance.data_extraction_suggestions.map((suggestion, index) => (
                    <li key={index} className="text-sm text-green-700 flex items-start gap-2">
                      <CheckCircle className="w-3 h-3 mt-0.5 flex-shrink-0" />
                      {suggestion}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
