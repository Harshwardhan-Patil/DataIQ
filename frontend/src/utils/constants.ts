// Application constants and configuration

// API Configuration
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
export const API_VERSION = '/api/v1';

// WebSocket Configuration
export const WEBSOCKET_CONFIG = {
  // Reconnection settings
  MAX_RECONNECT_ATTEMPTS: 5,
  RECONNECT_INTERVAL: 3000, // 3 seconds

  // Ping settings
  PING_INTERVAL: 30000, // 30 seconds
  PING_TIMEOUT: 60000, // 60 seconds

  // Socket.IO specific
  TRANSPORTS: ['websocket', 'polling'] as const,
};


// Other constants...
export const API_ENDPOINTS = {
  // Auth
  LOGIN: '/api/v1/auth/login/json',
  REGISTER: '/api/v1/auth/register',
  LOGOUT: '/api/v1/auth/logout',
  REFRESH: '/api/v1/auth/refresh',
  ME: '/api/v1/auth/me',

  // Upload
  UPLOAD_FILE: '/api/v1/upload/file',
  GET_UPLOAD_STATUS: '/api/v1/upload/:id/status',

  // Processing
  GET_TASKS: '/api/v1/tasks',
  GET_TASK: '/api/v1/tasks/:id',
  CANCEL_TASK: '/api/v1/tasks/:id/cancel',

  // Data
  GET_DATA_PROFILE: '/api/v1/data/:id/profile',
  GET_DATA_PREVIEW: '/api/v1/data/:id/preview',

  // Scraping
  SCRAPING_REQUEST: '/api/v1/scraping',
  GET_SCRAPING_STATUS: '/api/v1/scraping/:id/status',

  // Projects
  GET_PROJECTS: '/api/v1/projects',
  GET_PROJECT: '/api/v1/projects/:id',
  CREATE_PROJECT: '/api/v1/projects',
  UPDATE_PROJECT: '/api/v1/projects/:id',
  DELETE_PROJECT: '/api/v1/projects/:id',
} as const;

export const FILE_UPLOAD_CONFIG = {
  MAX_FILE_SIZE: 100 * 1024 * 1024, // 100MB
  ACCEPTED_FILE_TYPES: {
    'text/csv': ['.csv'],
    'application/vnd.ms-excel': ['.xls'],
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
    'application/pdf': ['.pdf'],
  },
  CHUNK_SIZE: 1024 * 1024, // 1MB chunks for upload
} as const;


export const QUERY_KEYS = {
  AUTH: 'auth',
  USER: 'user',
  PROJECTS: 'projects',
  PROJECT: 'project',
  TASKS: 'tasks',
  TASK: 'task',
  DATA_PROFILE: 'data-profile',
  DATA_PREVIEW: 'data-preview',
  UPLOAD_STATUS: 'upload-status',
  SCRAPING_STATUS: 'scraping-status',
  SCRAPING_JOBS: 'scraping-jobs',
  SCRAPING_JOB: 'scraping-job',
} as const;
