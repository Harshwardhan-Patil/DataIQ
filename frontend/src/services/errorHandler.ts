import { toast } from '@/store/toastStore';
import { logger } from './logger';

export interface ErrorContext {
  component?: string;
  action?: string;
  userId?: string;
  metadata?: Record<string, any>;
}

export interface ErrorDetails {
  code: string;
  message: string;
  userMessage: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  recoverable: boolean;
  retryable: boolean;
  category: 'network' | 'validation' | 'auth' | 'server' | 'client' | 'unknown';
}

class ErrorHandlerService {
  private errorCodes: Map<string, ErrorDetails> = new Map();
  private retryAttempts: Map<string, number> = new Map();
  private maxRetries = 3;

  constructor() {
    this.initializeErrorCodes();
  }

  private initializeErrorCodes() {
    // Network errors
    this.errorCodes.set('NETWORK_ERROR', {
      code: 'NETWORK_ERROR',
      message: 'Network connection failed',
      userMessage: 'Unable to connect to the server. Please check your internet connection.',
      severity: 'medium',
      recoverable: true,
      retryable: true,
      category: 'network'
    });

    this.errorCodes.set('TIMEOUT_ERROR', {
      code: 'TIMEOUT_ERROR',
      message: 'Request timeout',
      userMessage: 'The request is taking longer than expected. Please try again.',
      severity: 'medium',
      recoverable: true,
      retryable: true,
      category: 'network'
    });

    // Authentication errors
    this.errorCodes.set('AUTH_TOKEN_EXPIRED', {
      code: 'AUTH_TOKEN_EXPIRED',
      message: 'Authentication token expired',
      userMessage: 'Your session has expired. Please log in again.',
      severity: 'high',
      recoverable: true,
      retryable: false,
      category: 'auth'
    });

    this.errorCodes.set('AUTH_UNAUTHORIZED', {
      code: 'AUTH_UNAUTHORIZED',
      message: 'Unauthorized access',
      userMessage: 'You do not have permission to perform this action.',
      severity: 'high',
      recoverable: false,
      retryable: false,
      category: 'auth'
    });

    // File processing errors
    this.errorCodes.set('FILE_TOO_LARGE', {
      code: 'FILE_TOO_LARGE',
      message: 'File size exceeds limit',
      userMessage: 'The file is too large. Please select a file smaller than 100MB.',
      severity: 'medium',
      recoverable: true,
      retryable: false,
      category: 'validation'
    });

    this.errorCodes.set('FILE_INVALID_FORMAT', {
      code: 'FILE_INVALID_FORMAT',
      message: 'Invalid file format',
      userMessage: 'This file format is not supported. Please upload a CSV, Excel, or PDF file.',
      severity: 'medium',
      recoverable: true,
      retryable: false,
      category: 'validation'
    });

    this.errorCodes.set('FILE_CORRUPTED', {
      code: 'FILE_CORRUPTED',
      message: 'File is corrupted or unreadable',
      userMessage: 'The file appears to be corrupted. Please try uploading a different file.',
      severity: 'medium',
      recoverable: true,
      retryable: false,
      category: 'validation'
    });

    // Data processing errors
    this.errorCodes.set('DATA_PROCESSING_FAILED', {
      code: 'DATA_PROCESSING_FAILED',
      message: 'Data processing failed',
      userMessage: 'Unable to process your data. Our team has been notified.',
      severity: 'high',
      recoverable: true,
      retryable: true,
      category: 'server'
    });

    this.errorCodes.set('INSUFFICIENT_MEMORY', {
      code: 'INSUFFICIENT_MEMORY',
      message: 'Insufficient memory for processing',
      userMessage: 'The dataset is too large to process. Try uploading a smaller file.',
      severity: 'high',
      recoverable: true,
      retryable: false,
      category: 'server'
    });

    // AI/Scraping errors
    this.errorCodes.set('AI_SERVICE_UNAVAILABLE', {
      code: 'AI_SERVICE_UNAVAILABLE',
      message: 'AI service is temporarily unavailable',
      userMessage: 'AI features are temporarily unavailable. Please try again later.',
      severity: 'medium',
      recoverable: true,
      retryable: true,
      category: 'server'
    });

    this.errorCodes.set('SCRAPING_BLOCKED', {
      code: 'SCRAPING_BLOCKED',
      message: 'Web scraping blocked by target site',
      userMessage: 'Unable to access the requested website. The site may be blocking automated requests.',
      severity: 'medium',
      recoverable: true,
      retryable: false,
      category: 'server'
    });

    // Server errors
    this.errorCodes.set('SERVER_ERROR', {
      code: 'SERVER_ERROR',
      message: 'Internal server error',
      userMessage: 'Something went wrong on our end. Please try again later.',
      severity: 'high',
      recoverable: true,
      retryable: true,
      category: 'server'
    });

    this.errorCodes.set('SERVICE_UNAVAILABLE', {
      code: 'SERVICE_UNAVAILABLE',
      message: 'Service temporarily unavailable',
      userMessage: 'The service is temporarily unavailable. Please try again in a few minutes.',
      severity: 'high',
      recoverable: true,
      retryable: true,
      category: 'server'
    });
  }

  handleError(error: any, context: ErrorContext = {}): void {
    const errorDetails = this.parseError(error);
    const errorKey = `${context.component || 'unknown'}_${context.action || 'unknown'}`;

    // Log the error
    logger.error('Error handled', {
      error: errorDetails,
      context,
      stack: error?.stack,
      timestamp: new Date().toISOString()
    });

    // Show user notification
    this.showUserNotification(errorDetails, context);

    // Handle recovery if possible
    if (errorDetails.recoverable) {
      this.attemptRecovery(errorDetails, context, errorKey);
    }

    // Report critical errors
    if (errorDetails.severity === 'critical') {
      this.reportCriticalError(errorDetails, context);
    }
  }

  private parseError(error: any): ErrorDetails {
    // Handle API errors with specific error codes
    if (error?.response?.data?.error_code) {
      const errorCode = error.response.data.error_code;
      const knownError = this.errorCodes.get(errorCode);
      if (knownError) {
        return knownError;
      }
    }

    // Handle HTTP status codes
    if (error?.response?.status) {
      switch (error.response.status) {
        case 401:
          return this.errorCodes.get('AUTH_UNAUTHORIZED')!;
        case 403:
          return this.errorCodes.get('AUTH_UNAUTHORIZED')!;
        case 408:
          return this.errorCodes.get('TIMEOUT_ERROR')!;
        case 413:
          return this.errorCodes.get('FILE_TOO_LARGE')!;
        case 500:
          return this.errorCodes.get('SERVER_ERROR')!;
        case 503:
          return this.errorCodes.get('SERVICE_UNAVAILABLE')!;
      }
    }

    // Handle network errors
    if (error?.code === 'NETWORK_ERROR' || error?.message?.includes('Network Error')) {
      return this.errorCodes.get('NETWORK_ERROR')!;
    }

    // Handle timeout errors
    if (error?.code === 'ECONNABORTED' || error?.message?.includes('timeout')) {
      return this.errorCodes.get('TIMEOUT_ERROR')!;
    }

    // Default unknown error
    return {
      code: 'UNKNOWN_ERROR',
      message: error?.message || 'An unknown error occurred',
      userMessage: 'An unexpected error occurred. Please try again.',
      severity: 'medium',
      recoverable: true,
      retryable: true,
      category: 'unknown'
    };
  }

  private showUserNotification(errorDetails: ErrorDetails, context: ErrorContext): void {
    const toastOptions = {
      duration: this.getToastDuration(errorDetails.severity),
      action: errorDetails.retryable ? {
        label: 'Retry',
        onClick: () => this.retryAction(context)
      } : undefined
    };

    switch (errorDetails.severity) {
      case 'critical':
      case 'high':
        toast.error(errorDetails.userMessage, this.getErrorDescription(errorDetails), toastOptions);
        break;
      case 'medium':
        toast.warning(errorDetails.userMessage, this.getErrorDescription(errorDetails), toastOptions);
        break;
      case 'low':
        toast.info(errorDetails.userMessage, this.getErrorDescription(errorDetails), toastOptions);
        break;
    }
  }

  private getToastDuration(severity: string): number {
    switch (severity) {
      case 'critical': return 0; // Persistent
      case 'high': return 10000; // 10 seconds
      case 'medium': return 6000; // 6 seconds
      case 'low': return 4000; // 4 seconds
      default: return 5000;
    }
  }

  private getErrorDescription(errorDetails: ErrorDetails): string {
    const suggestions: string[] = [];

    switch (errorDetails.category) {
      case 'network':
        suggestions.push('Check your internet connection');
        suggestions.push('Try refreshing the page');
        break;
      case 'auth':
        suggestions.push('Try logging in again');
        suggestions.push('Clear your browser cache');
        break;
      case 'validation':
        suggestions.push('Check your input data');
        suggestions.push('Refer to the help documentation');
        break;
      case 'server':
        suggestions.push('Try again in a few minutes');
        suggestions.push('Contact support if the issue persists');
        break;
    }

    return suggestions.length > 0 ? suggestions.join(' • ') : '';
  }

  private attemptRecovery(errorDetails: ErrorDetails, context: ErrorContext, errorKey: string): void {
    if (!errorDetails.retryable) return;

    const currentAttempts = this.retryAttempts.get(errorKey) || 0;
    if (currentAttempts >= this.maxRetries) {
      toast.error(
        'Maximum retry attempts reached',
        'Please refresh the page or contact support if the issue persists.',
        { persistent: true }
      );
      return;
    }

    // Implement exponential backoff
    const delay = Math.pow(2, currentAttempts) * 1000; // 1s, 2s, 4s, 8s...

    setTimeout(() => {
      this.retryAttempts.set(errorKey, currentAttempts + 1);
      this.retryAction(context);
    }, delay);
  }

  private retryAction(context: ErrorContext): void {
    // This would trigger the original action that failed
    // Implementation depends on the specific context
    logger.info('Retrying action', { context });
    
    // Show retry notification
    toast.info('Retrying...', 'Attempting to perform the action again.');
    
    // Emit retry event that components can listen to
    window.dispatchEvent(new CustomEvent('error-retry', { detail: context }));
  }

  private reportCriticalError(errorDetails: ErrorDetails, context: ErrorContext): void {
    // Send critical errors to monitoring service
    logger.error('Critical error reported', {
      error: errorDetails,
      context,
      userAgent: navigator.userAgent,
      url: window.location.href,
      timestamp: new Date().toISOString()
    });

    // Show persistent notification for critical errors
    toast.error(
      'Critical Error',
      'A critical error has occurred. Our team has been automatically notified.',
      {
        persistent: true,
        action: {
          label: 'Contact Support',
          onClick: () => {
            // Open support contact
            window.open('mailto:support@dataiq.com?subject=Critical Error Report', '_blank');
          }
        }
      }
    );
  }

  clearRetryAttempts(errorKey: string): void {
    this.retryAttempts.delete(errorKey);
  }

  // Utility method for handling async operations with error handling
  async withErrorHandling<T>(
    operation: () => Promise<T>,
    context: ErrorContext,
    options: {
      showLoading?: boolean;
      loadingMessage?: string;
      successMessage?: string;
    } = {}
  ): Promise<T | null> {
    let loadingToastId: string | undefined;

    try {
      if (options.showLoading) {
        loadingToastId = toast.loading(
          options.loadingMessage || 'Processing...',
          'Please wait while we process your request.'
        );
      }

      const result = await operation();

      if (loadingToastId) {
        toast.dismiss(loadingToastId);
      }

      if (options.successMessage) {
        toast.success(options.successMessage);
      }

      // Clear retry attempts on success
      const errorKey = `${context.component || 'unknown'}_${context.action || 'unknown'}`;
      this.clearRetryAttempts(errorKey);

      return result;
    } catch (error) {
      if (loadingToastId) {
        toast.dismiss(loadingToastId);
      }

      this.handleError(error, context);
      return null;
    }
  }
}

export const errorHandler = new ErrorHandlerService();
