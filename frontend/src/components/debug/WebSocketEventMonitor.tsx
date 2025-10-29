import { useState, useEffect } from 'react';
import { useWebSocketStore } from '../../store';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Trash2, AlertCircle, CheckCircle, Info, Loader2 } from 'lucide-react';

interface WebSocketEvent {
  id: string;
  type: string;
  data: any;
  timestamp: string;
}

export const WebSocketEventMonitor = () => {
  const [events, setEvents] = useState<WebSocketEvent[]>([]);
  const [filter, setFilter] = useState<string>('all');
  const lastMessage = useWebSocketStore(state => state.lastMessage);
  const isConnected = useWebSocketStore(state => state.isConnected);

  // Capture WebSocket messages
  useEffect(() => {
    if (lastMessage) {
      const event: WebSocketEvent = {
        id: Date.now().toString(),
        type: lastMessage.type,
        data: lastMessage.data,
        timestamp: new Date().toISOString()
      };
      
      setEvents(prev => [event, ...prev].slice(0, 50)); // Keep last 50 events
    }
  }, [lastMessage]);

  const clearEvents = () => setEvents([]);

  const filteredEvents = events.filter(event => {
    if (filter === 'all') return true;
    return event.type === filter;
  });

  const getEventIcon = (type: string) => {
    switch (type) {
      case 'task_completed':
        return <CheckCircle className="h-4 w-4 text-green-600" />;
      case 'task_failed':
        return <AlertCircle className="h-4 w-4 text-red-600" />;
      case 'task_started':
        return <Loader2 className="h-4 w-4 text-blue-600 animate-spin" />;
      case 'task_update':
      case 'progress_update':
        return <Info className="h-4 w-4 text-yellow-600" />;
      default:
        return <Info className="h-4 w-4 text-gray-600" />;
    }
  };

  const getEventColor = (type: string) => {
    switch (type) {
      case 'task_completed':
        return 'default';
      case 'task_failed':
        return 'destructive';
      case 'task_started':
        return 'default';
      case 'task_update':
      case 'progress_update':
        return 'secondary';
      default:
        return 'outline';
    }
  };

  const eventTypes = ['all', ...new Set(events.map(e => e.type))];

  return (
    <Card className="fixed bottom-20 right-4 w-96 max-h-96 shadow-lg z-50">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            📡 WebSocket Events
            <Badge variant={isConnected ? 'default' : 'destructive'} className="text-xs">
              {isConnected ? 'Connected' : 'Disconnected'}
            </Badge>
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={clearEvents}
            className="h-6 w-6 p-0"
          >
            <Trash2 className="h-3 w-3" />
          </Button>
        </div>
        
        {/* Filter */}
        <div className="flex gap-1 flex-wrap mt-2">
          {eventTypes.map(type => (
            <Badge
              key={type}
              variant={filter === type ? 'default' : 'outline'}
              className="cursor-pointer text-xs"
              onClick={() => setFilter(type)}
            >
              {type}
            </Badge>
          ))}
        </div>
      </CardHeader>
      
      <CardContent className="p-0">
        <div className="h-64 overflow-y-auto">
          <div className="space-y-2 p-4">
            {filteredEvents.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                No events yet. Start a task to see WebSocket events.
              </p>
            ) : (
              filteredEvents.map((event) => (
                <div
                  key={event.id}
                  className="border rounded-lg p-3 space-y-2 hover:bg-accent/50 transition-colors"
                >
                  {/* Event Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {getEventIcon(event.type)}
                      <Badge variant={getEventColor(event.type)} className="text-xs">
                        {event.type}
                      </Badge>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {new Date(event.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                  
                  {/* Event Data */}
                  <div className="space-y-1">
                    {event.data?.task_id && (
                      <p className="text-xs text-muted-foreground">
                        Task: {event.data.task_id.substring(0, 8)}...
                      </p>
                    )}
                    
                    {event.data?.message && (
                      <p className="text-xs font-medium">{event.data.message}</p>
                    )}
                    
                    {event.data?.progress !== undefined && (
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1 bg-gray-200 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-600 transition-all"
                            style={{ width: `${event.data.progress}%` }}
                          />
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {event.data.progress}%
                        </span>
                      </div>
                    )}
                    
                    {event.data?.stage && (
                      <p className="text-xs text-muted-foreground">
                        Stage: {event.data.stage}
                      </p>
                    )}
                    
                    {/* Show if data enrichment happened */}
                    {(event.data?.profile || event.data?.cleaning_results || event.data?.analysis_results) && (
                      <Badge variant="default" className="text-xs">
                        ✅ Data Enriched
                      </Badge>
                    )}
                  </div>
                  
                  {/* Expandable JSON */}
                  <details className="text-xs">
                    <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                      View JSON
                    </summary>
                    <pre className="mt-2 p-2 bg-muted rounded text-xs overflow-auto max-h-32">
                      {JSON.stringify(event.data, null, 2)}
                    </pre>
                  </details>
                </div>
              ))
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
