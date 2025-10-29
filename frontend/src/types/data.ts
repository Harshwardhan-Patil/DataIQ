// Data processing and analysis types

export type FileType = 'csv' | 'excel' | 'pdf';

export interface UploadedFile {
  id: string;
  name: string;
  size: number;
  type: FileType;
  uploaded_at: string;
  status: 'uploading' | 'processing' | 'completed' | 'failed';
}

export interface DataProfile {
  row_count: number;
  column_count: number;
  columns: ColumnProfile[];
  missing_values: number;
  duplicate_rows: number;
  memory_usage: number;
}

export interface ColumnProfile {
  name: string;
  data_type: string;
  missing_count: number;
  missing_percentage: number;
  unique_count: number;
  sample_values: any[];
  statistics?: ColumnStatistics;
}

export interface ColumnStatistics {
  mean?: number;
  median?: number;
  std?: number;
  min?: number;
  max?: number;
  quartiles?: number[];
}

export interface DataQualityIssue {
  type: 'missing_values' | 'duplicates' | 'outliers' | 'inconsistent_types';
  severity: 'low' | 'medium' | 'high';
  column?: string;
  count: number;
  description: string;
}

export interface ProcessingTask {
  id: string;
  type: 'upload' | 'cleaning' | 'analysis' | 'scraping';
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  progress: number;
  message?: string;
  created_at: string;
  updated_at: string;
  result?: any;
  error?: string;
}

export type ProjectStatus = 'draft' | 'active' | 'completed' | 'archived';

export interface Project {
  id: string;
  name: string;
  description?: string;
  status: ProjectStatus;
  owner_id: string;
  collaborators: string[];
  settings: Record<string, any>;
  tags: string[];
  datasets_count: number;
  analyses_count: number;
  exports_count: number;
  created_at: string;
  updated_at: string;
}

export interface ProjectCreate {
  name: string;
  description?: string;
  status?: ProjectStatus;
  settings?: Record<string, any>;
  tags?: string[];
}

export interface ProjectUpdate {
  name?: string;
  description?: string;
  status?: ProjectStatus;
  settings?: Record<string, any>;
  tags?: string[];
}

export interface ScrapingRequest {
  prompt: string;
  max_sources?: number;
  credibility_threshold?: number;
}

export interface ScrapingSource {
  url: string;
  title: string;
  credibility_score: number;
  data_preview?: any;
}
