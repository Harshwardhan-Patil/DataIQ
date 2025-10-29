import React from 'react';
import { API_BASE_URL } from '../utils/constants';

export interface ErrorReport {
    errorId: string;
    message: string;
    stack?: string;
    componentStack?: string;
    timestamp: string;
    userAgent: string;
    url: string;
    userId?: string;
    context?: string;
    severity: 'low' | 'medium' | 'high' | 'critical';
    tags?: Record<string, string>;
    breadcrumbs?: Breadcrumb[];
}

export interface Breadcrumb {
    timestamp: string;
    message: string;
    category: 'navigation' | 'user' | 'http' | 'error' | 'info';
    level: 'info' | 'warning' | 'error';
    data?: Record<string, any>;
}

class ErrorTrackingService {
    private breadcrumbs: Breadcrumb[] = [];
    private maxBreadcrumbs = 50;
    private isEnabled = true;
    private userId?: string;
    private sessionId: string;

    constructor() {
        this.sessionId = this.generateSessionId();
        this.setupGlobalErrorHandlers();
        this.setupUnhandledRejectionHandler();
    }

    private generateSessionId(): string {
        return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    private setupGlobalErrorHandlers(): void {
        // Catch unhandled JavaScript errors
        window.addEventListener('error', (event) => {
            this.captureError(new Error(event.message), {
                context: 'Global error handler',
                severity: 'high',
                tags: {
                    source: event.filename || 'unknown',
                    line: event.lineno?.toString() || 'unknown',
                    column: event.colno?.toString() || 'unknown'
                }
            });
        });

        // Catch unhandled promise rejections
        window.addEventListener('unhandledrejection', (event) => {
            this.captureError(new Error(event.reason), {
                context: 'Unhandled promise rejection',
                severity: 'high',
                tags: {
                    type: 'promise_rejection'
                }
            });
        });
    }

    private setupUnhandledRejectionHandler(): void {
        const originalConsoleError = console.error;
        console.error = (...args) => {
            // Call original console.error
            originalConsoleError.apply(console, args);

            // Track console errors as breadcrumbs
            this.addBreadcrumb({
                message: args.join(' '),
                category: 'error',
                level: 'error'
            });
        };
    }

    setUserId(userId: string): void {
        this.userId = userId;
    }

    setEnabled(enabled: boolean): void {
        this.isEnabled = enabled;
    }

    addBreadcrumb(breadcrumb: Omit<Breadcrumb, 'timestamp'>): void {
        if (!this.isEnabled) return;

        const fullBreadcrumb: Breadcrumb = {
            ...breadcrumb,
            timestamp: new Date().toISOString()
        };

        this.breadcrumbs.push(fullBreadcrumb);

        // Keep only the last N breadcrumbs
        if (this.breadcrumbs.length > this.maxBreadcrumbs) {
            this.breadcrumbs = this.breadcrumbs.slice(-this.maxBreadcrumbs);
        }
    }

    captureError(error: Error, options: {
        context?: string;
        severity?: ErrorReport['severity'];
        tags?: Record<string, string>;
        userId?: string;
    } = {}): string {
        if (!this.isEnabled) return '';

        const errorId = `error_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

        const errorReport: ErrorReport = {
            errorId,
            message: error.message,
            stack: error.stack,
            timestamp: new Date().toISOString(),
            userAgent: navigator.userAgent,
            url: window.location.href,
            userId: options.userId || this.userId,
            context: options.context,
            severity: options.severity || 'medium',
            tags: options.tags,
            breadcrumbs: [...this.breadcrumbs] // Copy breadcrumbs
        };

        // Log to console in development
        if (import.meta.env.VITE_APP_ENV === 'development') {
            console.group(`🚨 Error Captured: ${errorId}`);
            console.error('Error:', error);
            console.log('Report:', errorReport);
            console.groupEnd();
        }

        // Send to backend
        this.sendErrorReport(errorReport);

        // Add error as breadcrumb for future context
        this.addBreadcrumb({
            message: `Error captured: ${error.message}`,
            category: 'error',
            level: 'error',
            data: { errorId, context: options.context }
        });

        return errorId;
    }

    captureMessage(message: string, level: 'info' | 'warning' | 'error' = 'info', context?: string): void {
        this.addBreadcrumb({
            message,
            category: 'info',
            level,
            data: { context }
        });

        if (level === 'error') {
            this.captureError(new Error(message), { context, severity: 'low' });
        }
    }

    captureUserAction(action: string, data?: Record<string, any>): void {
        this.addBreadcrumb({
            message: `User action: ${action}`,
            category: 'user',
            level: 'info',
            data
        });
    }

    captureNavigation(from: string, to: string): void {
        this.addBreadcrumb({
            message: `Navigation: ${from} → ${to}`,
            category: 'navigation',
            level: 'info',
            data: { from, to }
        });
    }

    captureHttpRequest(url: string, method: string, status: number, duration?: number): void {
        const level = status >= 400 ? 'error' : status >= 300 ? 'warning' : 'info';

        this.addBreadcrumb({
            message: `HTTP ${method} ${url} - ${status}`,
            category: 'http',
            level,
            data: { url, method, status, duration }
        });

        // Capture HTTP errors as actual errors
        if (status >= 500) {
            this.captureError(new Error(`HTTP ${status}: ${method} ${url}`), {
                context: 'HTTP request failed',
                severity: 'medium',
                tags: {
                    http_status: status.toString(),
                    http_method: method,
                    http_url: url
                }
            });
        }
    }

    private async sendErrorReport(errorReport: ErrorReport): Promise<void> {
        try {
            const response = await fetch(`${API_BASE_URL}/api/v1/errors/report`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    ...errorReport,
                    sessionId: this.sessionId
                })
            });

            if (!response.ok) {
                console.warn('Failed to send error report to backend');
            }
        } catch (error) {
            // Don't create infinite loops by reporting errors about error reporting
            console.warn('Error tracking service failed to send report:', error);
        }
    }

    // Get current session info for debugging
    getSessionInfo(): {
        sessionId: string;
        userId?: string;
        breadcrumbCount: number;
        isEnabled: boolean;
    } {
        return {
            sessionId: this.sessionId,
            userId: this.userId,
            breadcrumbCount: this.breadcrumbs.length,
            isEnabled: this.isEnabled
        };
    }

    // Clear breadcrumbs (useful for privacy or memory management)
    clearBreadcrumbs(): void {
        this.breadcrumbs = [];
    }

    // Export session data for support
    exportSessionData(): string {
        return JSON.stringify({
            sessionInfo: this.getSessionInfo(),
            breadcrumbs: this.breadcrumbs,
            timestamp: new Date().toISOString()
        }, null, 2);
    }
}

// Create singleton instance
export const errorTracker = new ErrorTrackingService();

// React hook for error tracking
export function useErrorTracking() {
    const captureError = React.useCallback((error: Error, context?: string) => {
        return errorTracker.captureError(error, { context });
    }, []);

    const captureMessage = React.useCallback((message: string, level?: 'info' | 'warning' | 'error', context?: string) => {
        errorTracker.captureMessage(message, level, context);
    }, []);

    const captureUserAction = React.useCallback((action: string, data?: Record<string, any>) => {
        errorTracker.captureUserAction(action, data);
    }, []);

    return {
        captureError,
        captureMessage,
        captureUserAction,
        sessionInfo: errorTracker.getSessionInfo()
    };
}

// Utility function for API error handling
export function handleApiError(error: any, context: string): string {
    let errorMessage = 'An unexpected error occurred';
    let severity: ErrorReport['severity'] = 'medium';

    if (error.response) {
        // HTTP error response
        const status = error.response.status;
        errorMessage = error.response.data?.message || `HTTP ${status} error`;
        severity = status >= 500 ? 'high' : 'medium';

        errorTracker.captureHttpRequest(
            error.config?.url || 'unknown',
            error.config?.method?.toUpperCase() || 'UNKNOWN',
            status
        );
    } else if (error.request) {
        // Network error
        errorMessage = 'Network error - please check your connection';
        severity = 'high';
    } else {
        // Other error
        errorMessage = error.message || errorMessage;
    }

    return errorTracker.captureError(new Error(errorMessage), {
        context,
        severity,
        tags: {
            error_type: error.response ? 'http_error' : error.request ? 'network_error' : 'unknown_error'
        }
    });
}

export default errorTracker;
