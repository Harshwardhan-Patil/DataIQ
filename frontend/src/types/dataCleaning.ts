// Data Cleaning Types

export interface CleaningMethods {
  missing_value_methods: Record<string, string>;
  duplicate_methods: Record<string, string>;
  outlier_methods: Record<string, string>;
  outlier_actions: Record<string, string>;
  scaling_methods: Record<string, string>;
  text_operations: Record<string, string>;
  feature_operations: Record<string, string>;
}

export interface CleaningConfig {
  handle_missing_values: boolean;
  missing_value_method: string;
  missing_value_columns?: string[];
  custom_fill_value?: any;
  handle_duplicates: boolean;
  duplicate_columns?: string[];
  duplicate_keep: string;  // ✅ Single method: "first", "last", etc.
  similarity_threshold: number;
  correct_data_types: boolean;
  type_corrections?: Record<string, string>;
  auto_convert_types: boolean;
  standardize_text: boolean;
  text_columns?: string[];
  text_operations: string[];
  handle_outliers: boolean;
  outlier_method: string;
  outlier_columns?: string[];
  outlier_action: string;
  normalize_data: boolean;
  scaling_method: string;
  scaling_columns?: string[];
  engineer_features: boolean;
  feature_operations: string[];
}

export interface DataProfile {
  basic_info: {
    rows: number;
    columns: number;
    memory_usage: number;
    null_count: number;
    duplicate_count: number;
  };
  schema_info: Record<string, {
    inferred_type: string;
    current_type: string;
    unique_count: number;
    null_count: number;
    null_percentage: number;
    sample_values: any[];
    statistics?: Record<string, any>;
  }>;
  missing_patterns: {
    column_missing: Record<string, {
      count: number;
      percentage: number;
      pattern: string;
    }>;
    total_missing_percentage: number;
  };
  duplicate_analysis: {
    total_duplicates: number;
    duplicate_percentage: number;
    duplicate_columns: string[];
  };
  data_types: Record<string, {
    current: string;
    optimal: string;
    needs_conversion: boolean;
    memory_savings?: number;
  }>;
}

export interface CleaningRecommendation {
  type: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  column?: string;
  issue: string;
  suggestion: string;
}

export interface TaskStatus {
  task_id: string;
  state: 'PENDING' | 'PROGRESS' | 'SUCCESS' | 'FAILURE';
  current: number;
  total: number;
  status: string;
  result?: any;
  error?: string;
}

export interface CleaningResults {
  status: string;
  validation_results: {
    summary: {
      overall_score: number;
      data_shape: [number, number];
      total_cleaning_steps: number;
      validation_passed: boolean;
      critical_issues: Array<{
        type: string;
        severity: string;
        issue: string;
        suggestion: string;
      }>;
      warnings: Array<{
        type: string;
        severity: string;
        issue: string;
        suggestion: string;
      }>;
    };
    validation_results: {
      data_quality: {
        score: number;
        missing_percentage: number;
        duplicate_percentage: number;
        issues: string[];
      };
      data_integrity: {
        score: number;
        issues: string[];
        constraints_checked: string[];
      };
      business_rules: {
        score: number;
        issues: string[];
        rules_checked: string[];
      };
      statistical_validation: {
        score: number;
        issues: string[];
        properties_checked: string[];
      };
      completeness: {
        score: number;
        average_completeness: number;
        completeness_by_column: Record<string, number>;
        columns_below_threshold: string[];
      };
    };
    recommendations: CleaningRecommendation[];
    cleaning_history: Array<{
      step: string;
      timestamp: string;
      [key: string]: any;
    }>;
  };
  cleaning_summary: {
    total_operations: number;
    operations_by_type: Record<string, number>;
    timeline: Array<{
      step: string;
      timestamp: string;
      details: any;
    }>;
    data_transformation: {
      original_shape: [number, number] | null;
      current_shape: [number, number] | null;
    };
  };
  final_data_shape: [number, number];
  // ✅ NEW: Backend now saves cleaned data to file
  cleaned_file_path?: string;
  cleaned_row_count?: number;
  cleaning_timestamp?: string;
}

export interface Dataset {
  id: string;
  name: string;
  file_name: string;
  file_type: string;
  file_size: number;
  status: string;
  row_count?: number;
  column_count?: number;
  created_at: string;
  updated_at?: string;
  uploaded_by?: {
    id: string;
    email: string;
  };

  // ✅ Data profiling fields
  profile_data?: any;
  profile_recommendations?: any[];
  profile_status?: 'not_started' | 'processing' | 'completed' | 'failed';
  profile_generated_at?: string;

  // ✅ Data cleaning fields
  cleaning_status?: 'not_started' | 'processing' | 'completed' | 'failed';
  cleaning_results?: CleaningResults;
  cleaning_history?: Array<{
    operation: string;
    config?: any;
    result?: any;
    timestamp: string;
    task_id?: string;
  }>;
  cleaned_file_path?: string;
  cleaning_generated_at?: string;

  // ✅ Data analysis fields
  analysis_status?: 'not_started' | 'processing' | 'completed' | 'failed';
  analysis_results?: any;
  analysis_generated_at?: string;

  // ✅ Processing metadata
  processing_steps?: Array<{
    step: string;
    status: string;
    timestamp: string;
  }>;
  active_tasks?: Record<string, string>;
}

export interface DataPreview {
  data: any[];
  total_rows: number;
  columns: string[];
  data_types: Record<string, string>;
  sample_size: number;
}

// WebSocket message types for data cleaning
export interface DataCleaningWebSocketMessage {
  progress: number;
  status: 'starting' | 'inspecting' | 'missing_values' | 'duplicates' | 'data_types' |
  'text_standardization' | 'outliers' | 'normalization' | 'feature_engineering' |
  'validation' | 'completed' | 'error';
  message: string;
  results?: CleaningResults;
}
