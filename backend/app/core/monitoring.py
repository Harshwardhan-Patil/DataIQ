"""
Monitoring and metrics collection system for the application.
"""

import time
from typing import Dict, Any, Optional
from datetime import datetime, timedelta
from collections import defaultdict, deque
import threading
from dataclasses import dataclass, field
from enum import Enum

from app.core.logging import get_logger

logger = get_logger("monitoring")


class MetricType(Enum):
    COUNTER = "counter"
    GAUGE = "gauge"
    HISTOGRAM = "histogram"
    TIMER = "timer"


@dataclass
class Metric:
    """Represents a single metric."""
    name: str
    type: MetricType
    value: float
    timestamp: datetime
    labels: Dict[str, str] = field(default_factory=dict)
    
    def to_dict(self) -> Dict[str, Any]:
        return {
            "name": self.name,
            "type": self.type.value,
            "value": self.value,
            "timestamp": self.timestamp.isoformat(),
            "labels": self.labels
        }


class MetricsCollector:
    """Thread-safe metrics collector."""
    
    def __init__(self, max_metrics: int = 10000):
        self._metrics: deque = deque(maxlen=max_metrics)
        self._counters: Dict[str, float] = defaultdict(float)
        self._gauges: Dict[str, float] = {}
        self._histograms: Dict[str, deque] = defaultdict(lambda: deque(maxlen=1000))
        self._lock = threading.RLock()
        
    def increment_counter(self, name: str, value: float = 1.0, labels: Optional[Dict[str, str]] = None) -> None:
        """Increment a counter metric."""
        with self._lock:
            key = self._make_key(name, labels)
            self._counters[key] += value
            self._add_metric(Metric(
                name=name,
                type=MetricType.COUNTER,
                value=self._counters[key],
                timestamp=datetime.utcnow(),
                labels=labels or {}
            ))
    
    def set_gauge(self, name: str, value: float, labels: Optional[Dict[str, str]] = None) -> None:
        """Set a gauge metric."""
        with self._lock:
            key = self._make_key(name, labels)
            self._gauges[key] = value
            self._add_metric(Metric(
                name=name,
                type=MetricType.GAUGE,
                value=value,
                timestamp=datetime.utcnow(),
                labels=labels or {}
            ))
    
    def observe_histogram(self, name: str, value: float, labels: Optional[Dict[str, str]] = None) -> None:
        """Add an observation to a histogram."""
        with self._lock:
            key = self._make_key(name, labels)
            self._histograms[key].append(value)
            self._add_metric(Metric(
                name=name,
                type=MetricType.HISTOGRAM,
                value=value,
                timestamp=datetime.utcnow(),
                labels=labels or {}
            ))
    
    def time_function(self, name: str, labels: Optional[Dict[str, str]] = None):
        """Decorator to time function execution."""
        def decorator(func):
            def wrapper(*args, **kwargs):
                start_time = time.time()
                try:
                    result = func(*args, **kwargs)
                    return result
                finally:
                    duration = time.time() - start_time
                    self.observe_histogram(f"{name}_duration_seconds", duration, labels)
            return wrapper
        return decorator
    
    def get_metrics(self, since: Optional[datetime] = None) -> list[Dict[str, Any]]:
        """Get all metrics since a given timestamp."""
        with self._lock:
            if since is None:
                return [metric.to_dict() for metric in self._metrics]
            
            return [
                metric.to_dict() 
                for metric in self._metrics 
                if metric.timestamp >= since
            ]
    
    def get_counter_value(self, name: str, labels: Optional[Dict[str, str]] = None) -> float:
        """Get current counter value."""
        with self._lock:
            key = self._make_key(name, labels)
            return self._counters.get(key, 0.0)
    
    def get_gauge_value(self, name: str, labels: Optional[Dict[str, str]] = None) -> Optional[float]:
        """Get current gauge value."""
        with self._lock:
            key = self._make_key(name, labels)
            return self._gauges.get(key)
    
    def get_histogram_stats(self, name: str, labels: Optional[Dict[str, str]] = None) -> Dict[str, float]:
        """Get histogram statistics."""
        with self._lock:
            key = self._make_key(name, labels)
            values = list(self._histograms.get(key, []))
            
            if not values:
                return {}
            
            values.sort()
            n = len(values)
            
            return {
                "count": n,
                "sum": sum(values),
                "min": values[0],
                "max": values[-1],
                "mean": sum(values) / n,
                "p50": values[n // 2],
                "p95": values[int(n * 0.95)] if n > 0 else 0,
                "p99": values[int(n * 0.99)] if n > 0 else 0,
            }
    
    def _make_key(self, name: str, labels: Optional[Dict[str, str]]) -> str:
        """Create a unique key for a metric."""
        if not labels:
            return name
        
        label_str = ",".join(f"{k}={v}" for k, v in sorted(labels.items()))
        return f"{name}[{label_str}]"
    
    def _add_metric(self, metric: Metric) -> None:
        """Add a metric to the collection."""
        self._metrics.append(metric)


# Global metrics collector instance
metrics = MetricsCollector()


class PerformanceMonitor:
    """Monitor application performance and health."""
    
    def __init__(self):
        self.start_time = datetime.utcnow()
        
    def record_request(self, method: str, path: str, status_code: int, duration: float) -> None:
        """Record HTTP request metrics."""
        labels = {
            "method": method,
            "path": path,
            "status": str(status_code)
        }
        
        metrics.increment_counter("http_requests_total", labels=labels)
        metrics.observe_histogram("http_request_duration_seconds", duration, labels=labels)
        
        # Track error rates
        if status_code >= 400:
            metrics.increment_counter("http_errors_total", labels=labels)
    
    def record_websocket_connection(self, action: str, user_id: Optional[str] = None) -> None:
        """Record WebSocket connection events."""
        labels = {"action": action}
        if user_id:
            labels["user_id"] = user_id
            
        metrics.increment_counter("websocket_connections_total", labels=labels)
    
    def record_file_upload(self, file_size: int, file_type: str, success: bool) -> None:
        """Record file upload metrics."""
        labels = {
            "file_type": file_type,
            "status": "success" if success else "failure"
        }
        
        metrics.increment_counter("file_uploads_total", labels=labels)
        if success:
            metrics.observe_histogram("file_upload_size_bytes", file_size, labels={"file_type": file_type})
    
    def record_task_execution(self, task_name: str, duration: float, success: bool) -> None:
        """Record Celery task execution metrics."""
        labels = {
            "task": task_name,
            "status": "success" if success else "failure"
        }
        
        metrics.increment_counter("celery_tasks_total", labels=labels)
        metrics.observe_histogram("celery_task_duration_seconds", duration, labels=labels)
    
    def record_data_processing(self, operation: str, rows_processed: int, duration: float) -> None:
        """Record data processing metrics."""
        labels = {"operation": operation}
        
        metrics.increment_counter("data_operations_total", labels=labels)
        metrics.observe_histogram("data_processing_duration_seconds", duration, labels=labels)
        metrics.observe_histogram("data_rows_processed", rows_processed, labels=labels)
    
    def get_health_status(self) -> Dict[str, Any]:
        """Get application health status."""
        uptime = datetime.utcnow() - self.start_time
        
        return {
            "status": "healthy",
            "uptime_seconds": uptime.total_seconds(),
            "timestamp": datetime.utcnow().isoformat(),
            "version": "1.0.0",  # Should come from config
            "metrics": {
                "total_requests": metrics.get_counter_value("http_requests_total"),
                "total_errors": metrics.get_counter_value("http_errors_total"),
                "active_websockets": metrics.get_gauge_value("websocket_active_connections") or 0,
                "total_uploads": metrics.get_counter_value("file_uploads_total"),
                "total_tasks": metrics.get_counter_value("celery_tasks_total"),
            }
        }
    
    def update_active_connections(self, count: int) -> None:
        """Update active WebSocket connections gauge."""
        metrics.set_gauge("websocket_active_connections", count)
    
    def get_current_timestamp(self) -> str:
        """Get current timestamp in ISO format."""
        return datetime.utcnow().isoformat() + "Z"


# Global performance monitor instance
performance_monitor = PerformanceMonitor()


class ErrorTracker:
    """Track and analyze application errors."""
    
    def __init__(self, max_errors: int = 1000):
        self._errors: deque = deque(maxlen=max_errors)
        self._error_counts: Dict[str, int] = defaultdict(int)
        self._lock = threading.RLock()
    
    def record_error(self, error: Exception, context: Optional[Dict[str, Any]] = None) -> None:
        """Record an application error."""
        error_info = {
            "type": type(error).__name__,
            "message": str(error),
            "timestamp": datetime.utcnow().isoformat(),
            "context": context or {}
        }
        
        with self._lock:
            self._errors.append(error_info)
            self._error_counts[error_info["type"]] += 1
        
        # Log the error
        logger.error(
            "Application error recorded",
            extra={
                "error_type": error_info["type"],
                "error_message": error_info["message"],
                "context": context
            },
            exc_info=True
        )
        
        # Update metrics
        metrics.increment_counter(
            "application_errors_total",
            labels={"error_type": error_info["type"]}
        )
    
    def get_error_summary(self, hours: int = 24) -> Dict[str, Any]:
        """Get error summary for the last N hours."""
        cutoff = datetime.utcnow() - timedelta(hours=hours)
        
        with self._lock:
            recent_errors = [
                error for error in self._errors
                if datetime.fromisoformat(error["timestamp"]) >= cutoff
            ]
            
            error_types = defaultdict(int)
            for error in recent_errors:
                error_types[error["type"]] += 1
            
            return {
                "total_errors": len(recent_errors),
                "error_types": dict(error_types),
                "recent_errors": recent_errors[-10:],  # Last 10 errors
                "period_hours": hours
            }


# Global error tracker instance
error_tracker = ErrorTracker()
