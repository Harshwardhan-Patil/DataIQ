import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  AlertCircle, 
  CheckCircle, 
  Info, 
  AlertTriangle, 
  X, 
  Loader2,
  Bug,
  MessageSquare,
  ThumbsUp,
  ThumbsDown
} from 'lucide-react';
import { errorTracker } from '../../services/errorTracking';

export type FeedbackType = 'success' | 'error' | 'warning' | 'info' | 'loading';
export type FeedbackPosition = 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left' | 'top-center' | 'bottom-center';

export interface FeedbackMessage {
  id: string;
  type: FeedbackType;
  title: string;
  message: string;
  duration?: number;
  persistent?: boolean;
  actions?: FeedbackAction[];
  onClose?: () => void;
  context?: string;
}

export interface FeedbackAction {
  label: string;
  action: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
}

interface FeedbackSystemProps {
  position?: FeedbackPosition;
  maxMessages?: number;
}

interface FeedbackContextType {
  showFeedback: (feedback: Omit<FeedbackMessage, 'id'>) => string;
  showSuccess: (title: string, message?: string, duration?: number) => string;
  showError: (title: string, message?: string, actions?: FeedbackAction[]) => string;
  showWarning: (title: string, message?: string, duration?: number) => string;
  showInfo: (title: string, message?: string, duration?: number) => string;
  showLoading: (title: string, message?: string) => string;
  hideFeedback: (id: string) => void;
  hideAll: () => void;
}

const FeedbackContext = React.createContext<FeedbackContextType | null>(null);

export function FeedbackProvider({ children, position = 'top-right', maxMessages = 5 }: { 
  children: React.ReactNode; 
  position?: FeedbackPosition;
  maxMessages?: number;
}) {
  const [messages, setMessages] = useState<FeedbackMessage[]>([]);

  const showFeedback = (feedback: Omit<FeedbackMessage, 'id'>): string => {
    const id = `feedback_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const newMessage: FeedbackMessage = {
      ...feedback,
      id,
      duration: feedback.duration ?? (feedback.type === 'error' ? 0 : 5000) // Errors persist by default
    };

    setMessages(prev => {
      const updated = [...prev, newMessage];
      
      // Limit number of messages
      if (updated.length > maxMessages) {
        return updated.slice(-maxMessages);
      }
      
      return updated;
    });

    // Auto-hide after duration (if specified)
    if (newMessage.duration && newMessage.duration > 0) {
      setTimeout(() => {
        hideFeedback(id);
      }, newMessage.duration);
    }

    // Track user feedback for analytics
    errorTracker.captureUserAction('feedback_shown', {
      feedbackId: id,
      type: feedback.type,
      context: feedback.context
    });

    return id;
  };

  const showSuccess = (title: string, message = '', duration = 5000): string => {
    return showFeedback({ type: 'success', title, message, duration });
  };

  const showError = (title: string, message = '', actions?: FeedbackAction[]): string => {
    const errorId = errorTracker.captureError(new Error(title), {
      context: 'User feedback error',
      severity: 'low'
    });

    return showFeedback({ 
      type: 'error', 
      title, 
      message, 
      persistent: true,
      actions: actions || [
        {
          label: 'Report Issue',
          action: () => handleReportIssue(title, message, errorId),
          variant: 'secondary'
        }
      ]
    });
  };

  const showWarning = (title: string, message = '', duration = 7000): string => {
    return showFeedback({ type: 'warning', title, message, duration });
  };

  const showInfo = (title: string, message = '', duration = 5000): string => {
    return showFeedback({ type: 'info', title, message, duration });
  };

  const showLoading = (title: string, message = ''): string => {
    return showFeedback({ type: 'loading', title, message, persistent: true });
  };

  const hideFeedback = (id: string): void => {
    setMessages(prev => prev.filter(msg => msg.id !== id));
  };

  const hideAll = (): void => {
    setMessages([]);
  };

  const handleReportIssue = (title: string, message: string, errorId: string) => {
    // Open issue reporting modal or redirect to support
    const issueData = {
      title,
      message,
      errorId,
      timestamp: new Date().toISOString(),
      sessionData: errorTracker.exportSessionData()
    };

    // Copy to clipboard for now (in real app, you'd open a modal or send to support)
    navigator.clipboard.writeText(JSON.stringify(issueData, null, 2))
      .then(() => {
        showSuccess('Issue Report Copied', 'Issue details copied to clipboard. Please share with support.');
      })
      .catch(() => {
        console.error('Failed to copy issue report', issueData);
      });
  };

  const contextValue: FeedbackContextType = {
    showFeedback,
    showSuccess,
    showError,
    showWarning,
    showInfo,
    showLoading,
    hideFeedback,
    hideAll
  };

  const getPositionClasses = (position: FeedbackPosition): string => {
    const baseClasses = 'fixed z-50 flex flex-col gap-2 p-4';
    
    switch (position) {
      case 'top-right':
        return `${baseClasses} top-0 right-0`;
      case 'top-left':
        return `${baseClasses} top-0 left-0`;
      case 'bottom-right':
        return `${baseClasses} bottom-0 right-0`;
      case 'bottom-left':
        return `${baseClasses} bottom-0 left-0`;
      case 'top-center':
        return `${baseClasses} top-0 left-1/2 transform -translate-x-1/2`;
      case 'bottom-center':
        return `${baseClasses} bottom-0 left-1/2 transform -translate-x-1/2`;
      default:
        return `${baseClasses} top-0 right-0`;
    }
  };

  return (
    <FeedbackContext.Provider value={contextValue}>
      {children}
      <div className={getPositionClasses(position)}>
        <AnimatePresence>
          {messages.map((message) => (
            <FeedbackMessage
              key={message.id}
              message={message}
              onClose={() => hideFeedback(message.id)}
            />
          ))}
        </AnimatePresence>
      </div>
    </FeedbackContext.Provider>
  );
}

function FeedbackMessage({ message, onClose }: { message: FeedbackMessage; onClose: () => void }) {
  const getIcon = (type: FeedbackType) => {
    switch (type) {
      case 'success':
        return <CheckCircle className="w-5 h-5 text-green-600" />;
      case 'error':
        return <AlertCircle className="w-5 h-5 text-red-600" />;
      case 'warning':
        return <AlertTriangle className="w-5 h-5 text-yellow-600" />;
      case 'info':
        return <Info className="w-5 h-5 text-blue-600" />;
      case 'loading':
        return <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />;
      default:
        return <Info className="w-5 h-5 text-gray-600" />;
    }
  };

  const getBackgroundColor = (type: FeedbackType): string => {
    switch (type) {
      case 'success':
        return 'bg-green-50 border-green-200';
      case 'error':
        return 'bg-red-50 border-red-200';
      case 'warning':
        return 'bg-yellow-50 border-yellow-200';
      case 'info':
        return 'bg-blue-50 border-blue-200';
      case 'loading':
        return 'bg-blue-50 border-blue-200';
      default:
        return 'bg-gray-50 border-gray-200';
    }
  };

  const handleActionClick = (action: FeedbackAction) => {
    errorTracker.captureUserAction('feedback_action_clicked', {
      feedbackId: message.id,
      actionLabel: action.label
    });
    action.action();
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -50, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -50, scale: 0.95 }}
      transition={{ duration: 0.2 }}
      className={`max-w-sm w-full border rounded-lg shadow-lg ${getBackgroundColor(message.type)}`}
    >
      <div className="p-4">
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0">
            {getIcon(message.type)}
          </div>
          
          <div className="flex-1 min-w-0">
            <h4 className="text-sm font-medium text-gray-900 mb-1">
              {message.title}
            </h4>
            {message.message && (
              <p className="text-sm text-gray-600">
                {message.message}
              </p>
            )}
            
            {message.actions && message.actions.length > 0 && (
              <div className="flex gap-2 mt-3">
                {message.actions.map((action, index) => (
                  <button
                    key={index}
                    onClick={() => handleActionClick(action)}
                    className={`px-3 py-1 text-xs font-medium rounded transition-colors ${
                      action.variant === 'primary'
                        ? 'bg-blue-600 text-white hover:bg-blue-700'
                        : action.variant === 'danger'
                        ? 'bg-red-600 text-white hover:bg-red-700'
                        : 'bg-gray-200 text-gray-800 hover:bg-gray-300'
                    }`}
                  >
                    {action.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          
          <button
            onClick={onClose}
            className="flex-shrink-0 p-1 text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </motion.div>
  );
}

// Hook to use the feedback system
export function useFeedback(): FeedbackContextType {
  const context = React.useContext(FeedbackContext);
  if (!context) {
    throw new Error('useFeedback must be used within a FeedbackProvider');
  }
  return context;
}

// Utility hook for common feedback patterns
export function useToast() {
  const feedback = useFeedback();

  const success = (message: string) => feedback.showSuccess('Success', message);
  const error = (message: string) => feedback.showError('Error', message);
  const warning = (message: string) => feedback.showWarning('Warning', message);
  const info = (message: string) => feedback.showInfo('Info', message);
  const loading = (message: string) => feedback.showLoading('Loading', message);

  return { success, error, warning, info, loading };
}

// Component for user satisfaction feedback
export function SatisfactionFeedback({ 
  onFeedback, 
  context 
}: { 
  onFeedback?: (rating: 'positive' | 'negative', comment?: string) => void;
  context?: string;
}) {
  const [showComment, setShowComment] = useState(false);
  const [comment, setComment] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleRating = (rating: 'positive' | 'negative') => {
    errorTracker.captureUserAction('satisfaction_rating', {
      rating,
      context
    });

    if (rating === 'negative') {
      setShowComment(true);
    } else {
      onFeedback?.(rating);
      setSubmitted(true);
    }
  };

  const handleSubmitComment = () => {
    errorTracker.captureUserAction('satisfaction_comment', {
      rating: 'negative',
      comment,
      context
    });

    onFeedback?.('negative', comment);
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <div className="flex items-center gap-2 text-green-600">
        <CheckCircle className="w-4 h-4" />
        <span className="text-sm">Thank you for your feedback!</span>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <span className="text-sm text-gray-600">Was this helpful?</span>
        <button
          onClick={() => handleRating('positive')}
          className="p-1 text-gray-400 hover:text-green-600 transition-colors"
          title="Yes, this was helpful"
        >
          <ThumbsUp className="w-4 h-4" />
        </button>
        <button
          onClick={() => handleRating('negative')}
          className="p-1 text-gray-400 hover:text-red-600 transition-colors"
          title="No, this was not helpful"
        >
          <ThumbsDown className="w-4 h-4" />
        </button>
      </div>

      {showComment && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          className="space-y-2"
        >
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="How can we improve this?"
            className="w-full p-2 text-sm border border-gray-300 rounded resize-none"
            rows={3}
          />
          <div className="flex gap-2">
            <button
              onClick={handleSubmitComment}
              className="px-3 py-1 text-xs bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
            >
              Submit Feedback
            </button>
            <button
              onClick={() => setShowComment(false)}
              className="px-3 py-1 text-xs bg-gray-200 text-gray-800 rounded hover:bg-gray-300 transition-colors"
            >
              Cancel
            </button>
          </div>
        </motion.div>
      )}
    </div>
  );
}
