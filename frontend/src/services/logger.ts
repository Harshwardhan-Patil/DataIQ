interface LogLevel {
  DEBUG: 0;
  INFO: 1;
  WARN: 2;
  ERROR: 3;
}

const LOG_LEVELS: LogLevel = {
  DEBUG: 0,
  INFO: 1,
  WARN: 2,
  ERROR: 3
};

interface LogEntry {
  timestamp: string;
  level: keyof LogLevel;
  message: string;
  context?: Record<string, any>;
  error?: Error;
}

class Logger {
  private currentLevel: keyof LogLevel = 'INFO';
  private logs: LogEntry[] = [];
  private maxLogs = 1000;

  constructor() {
    // Set log level based on environment
    if (import.meta.env.DEV) {
      this.currentLevel = 'DEBUG';
    } else if (import.meta.env.PROD) {
      this.currentLevel = 'WARN';
    }
  }

  private shouldLog(level: keyof LogLevel): boolean {
    return LOG_LEVELS[level] >= LOG_LEVELS[this.currentLevel];
  }

  private createLogEntry(
    level: keyof LogLevel,
    message: string,
    context?: Record<string, any>,
    error?: Error
  ): LogEntry {
    return {
      timestamp: new Date().toISOString(),
      level,
      message,
      context,
      error
    };
  }

  private addLog(entry: LogEntry): void {
    this.logs.push(entry);
    
    // Keep only the most recent logs
    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs);
    }
  }

  private formatMessage(entry: LogEntry): string {
    const { timestamp, level, message, context } = entry;
    let formatted = `[${timestamp}] ${level}: ${message}`;
    
    if (context && Object.keys(context).length > 0) {
      formatted += ` | Context: ${JSON.stringify(context)}`;
    }
    
    return formatted;
  }

  debug(message: string, context?: Record<string, any>): void {
    if (!this.shouldLog('DEBUG')) return;
    
    const entry = this.createLogEntry('DEBUG', message, context);
    this.addLog(entry);
    
    if (import.meta.env.DEV) {
      console.debug(this.formatMessage(entry), context);
    }
  }

  info(message: string, context?: Record<string, any>): void {
    if (!this.shouldLog('INFO')) return;
    
    const entry = this.createLogEntry('INFO', message, context);
    this.addLog(entry);
    
    console.info(this.formatMessage(entry), context);
  }

  warn(message: string, context?: Record<string, any>): void {
    if (!this.shouldLog('WARN')) return;
    
    const entry = this.createLogEntry('WARN', message, context);
    this.addLog(entry);
    
    console.warn(this.formatMessage(entry), context);
  }

  error(message: string, context?: Record<string, any>, error?: Error): void {
    if (!this.shouldLog('ERROR')) return;
    
    const entry = this.createLogEntry('ERROR', message, context, error);
    this.addLog(entry);
    
    console.error(this.formatMessage(entry), context, error);
    
    // In production, you might want to send errors to a monitoring service
    if (import.meta.env.PROD) {
      this.sendToMonitoring(entry);
    }
  }

  private sendToMonitoring(entry: LogEntry): void {
    // Placeholder for sending logs to monitoring service
    // This could be Sentry, LogRocket, or your own logging endpoint
    try {
      // Example: Send to your logging endpoint
      fetch('/api/logs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(entry),
      }).catch(() => {
        // Silently fail if logging endpoint is not available
      });
    } catch {
      // Silently fail to avoid infinite error loops
    }
  }

  getLogs(level?: keyof LogLevel): LogEntry[] {
    if (!level) return [...this.logs];
    
    return this.logs.filter(log => log.level === level);
  }

  clearLogs(): void {
    this.logs = [];
  }

  setLevel(level: keyof LogLevel): void {
    this.currentLevel = level;
  }

  getLevel(): keyof LogLevel {
    return this.currentLevel;
  }

  // Utility method for performance logging
  time(label: string): void {
    console.time(label);
  }

  timeEnd(label: string): void {
    console.timeEnd(label);
  }

  // Group related logs
  group(label: string): void {
    console.group(label);
  }

  groupEnd(): void {
    console.groupEnd();
  }
}

// Export singleton instance
export const logger = new Logger();

// Export types for use in other modules
export type { LogEntry, LogLevel };
