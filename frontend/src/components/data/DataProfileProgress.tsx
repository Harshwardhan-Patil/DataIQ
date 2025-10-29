import React, { useState } from 'react';
import { useWebSocketMessage } from '../../hooks/useWebSocket';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Progress } from '../ui/progress';
import { Loader2, CheckCircle, AlertCircle } from 'lucide-react';

interface DataProfilingProgressProps {
    taskId: string;
    onComplete: (profile: any, recommendations: any) => void;
    onError: (error: string) => void;
}

export const DataProfilingProgress: React.FC<DataProfilingProgressProps> = ({
    taskId,
    onComplete,
    onError
}) => {
    const [progress, setProgress] = useState(0);
    const [status, setStatus] = useState('starting');
    const [message, setMessage] = useState('Starting data analysis...');

    // Listen for profiling updates
    useWebSocketMessage('task_update', (data: any) => {
        if (data.task_id !== taskId) return;

        console.log('Profiling update:', data);

        setProgress(data.progress || 50); // Profiling typically shows 50% while processing
        setStatus(data.status || 'analyzing');
        setMessage(data.message || 'Analyzing data structure...');

        if (data.status === 'completed' && data.results) {
            onComplete(data.results.profile, data.results.recommendations);
        }

        if (data.status === 'error') {
            onError(data.message || 'Profiling failed');
        }
    });

    // Also listen for task_completed event
    useWebSocketMessage('task_completed', (data: any) => {
        if (data.task_id !== taskId) return;

        if (data.result) {
            onComplete(data.result.profile, data.result.recommendations);
        }
    });

    // Listen for task_failed event
    useWebSocketMessage('task_failed', (data: any) => {
        if (data.task_id !== taskId) return;

        onError(data.error || 'Profiling task failed');
    });

    const getStatusIcon = () => {
        if (status === 'completed') return <CheckCircle className="h-5 w-5 text-green-500" />;
        if (status === 'error') return <AlertCircle className="h-5 w-5 text-red-500" />;
        return <Loader2 className="h-5 w-5 animate-spin text-blue-500" />;
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    {getStatusIcon()}
                    Analyzing Dataset
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                <div>
                    <div className="flex justify-between text-sm mb-2">
                        <span className="text-muted-foreground">{message}</span>
                        <span className="font-medium">{progress}%</span>
                    </div>
                    <Progress value={progress} />
                </div>

                <div className="text-xs text-muted-foreground space-y-1">
                    <p>• Examining data structure and types</p>
                    <p>• Detecting missing values and patterns</p>
                    <p>• Identifying data quality issues</p>
                    <p>• Generating recommendations</p>
                </div>
            </CardContent>
        </Card>
    );
};