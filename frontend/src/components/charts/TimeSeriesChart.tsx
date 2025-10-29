/**
 * Time Series Chart Component
 * 
 * Interactive line chart for time series analysis
 * Displays temporal data with moving averages and trend lines
 */

import React from 'react';
import Plot from 'react-plotly.js';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export interface TimeSeriesData {
  dates: string[];
  values: number[];
  moving_average?: number[];
  trend?: number[];
}

export interface TimeSeriesTrend {
  direction: 'increasing' | 'decreasing' | 'stable';
  strength: string;
  slope: number;
}

export interface TimeSeriesChartProps {
  data: TimeSeriesData;
  dateColumn: string;
  valueColumn: string;
  trend?: TimeSeriesTrend;
  windowSize?: number;
  title?: string;
  description?: string;
  className?: string;
}

export const TimeSeriesChart: React.FC<TimeSeriesChartProps> = ({
  data,
  dateColumn,
  valueColumn,
  trend,
  windowSize,
  title,
  description,
  className = '',
}) => {
  if (!data || !data.dates || data.dates.length === 0 || !data.values || data.values.length === 0) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle>{title || 'Time Series Analysis'}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-64 text-muted-foreground">
            No time series data available
          </div>
        </CardContent>
      </Card>
    );
  }

  // Main time series trace
  const timeSeriesTrace = {
    x: data.dates,
    y: data.values,
    type: 'scatter' as const,
    mode: 'lines+markers' as const,
    name: valueColumn,
    line: {
      color: 'rgba(99, 102, 241, 1)',
      width: 2,
    },
    marker: {
      color: 'rgba(99, 102, 241, 0.8)',
      size: 6,
    },
    hovertemplate: `<b>${dateColumn}</b>: %{x}<br><b>${valueColumn}</b>: %{y:.2f}<extra></extra>`,
  };

  const traces: any[] = [timeSeriesTrace];

  // Add moving average if available
  if (data.moving_average && data.moving_average.length > 0) {
    const maTrace = {
      x: data.dates,
      y: data.moving_average,
      type: 'scatter' as const,
      mode: 'lines' as const,
      name: `Moving Average (${windowSize || 'N'})`,
      line: {
        color: 'rgba(34, 197, 94, 1)',
        width: 2,
        dash: 'dash' as const,
      },
      hovertemplate: `<b>MA</b>: %{y:.2f}<extra></extra>`,
    };

    traces.push(maTrace);
  }

  // Add trend line if available
  if (data.trend && data.trend.length > 0) {
    const trendTrace = {
      x: data.dates,
      y: data.trend,
      type: 'scatter' as const,
      mode: 'lines' as const,
      name: 'Trend',
      line: {
        color: 'rgba(239, 68, 68, 1)',
        width: 2,
        dash: 'dot' as const,
      },
      hovertemplate: `<b>Trend</b>: %{y:.2f}<extra></extra>`,
    };

    traces.push(trendTrace);
  }

  const layout = {
    title: {
      text: title || `${valueColumn} Over Time`,
      font: { size: 16, family: 'Inter, system-ui, sans-serif' },
    },
    xaxis: {
      title: dateColumn,
      type: 'date' as const,
      gridcolor: 'rgba(0, 0, 0, 0.1)',
      zeroline: false,
    },
    yaxis: {
      title: valueColumn,
      gridcolor: 'rgba(0, 0, 0, 0.1)',
      zeroline: false,
    },
    hovermode: 'x unified' as const,
    showlegend: true,
    legend: {
      x: 0.02,
      y: 0.98,
      bgcolor: 'rgba(255, 255, 255, 0.8)',
      bordercolor: 'rgba(0, 0, 0, 0.2)',
      borderwidth: 1,
    },
    plot_bgcolor: 'rgba(0, 0, 0, 0)',
    paper_bgcolor: 'rgba(0, 0, 0, 0)',
    margin: { t: 50, r: 30, b: 50, l: 60 },
    autosize: true,
  };

  const config = {
    responsive: true,
    displayModeBar: true,
    displaylogo: false,
    modeBarButtonsToRemove: ['select2d', 'lasso2d'],
    toImageButtonOptions: {
      format: 'png' as const,
      filename: `timeseries_${valueColumn}`,
      height: 600,
      width: 1000,
      scale: 2,
    },
  };

  const getTrendIcon = (direction: string) => {
    switch (direction) {
      case 'increasing': return '📈';
      case 'decreasing': return '📉';
      default: return '➡️';
    }
  };

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title || 'Time Series Analysis'}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        {trend && (
          <CardDescription className="text-xs mt-2">
            {getTrendIcon(trend.direction)} Trend: <span className="font-semibold capitalize">{trend.direction}</span> ({trend.strength})
          </CardDescription>
        )}
      </CardHeader>
      <CardContent>
        <Plot
          data={traces}
          layout={layout}
          config={config}
          style={{ width: '100%', height: '450px' }}
          useResizeHandler
        />
      </CardContent>
    </Card>
  );
};

export default TimeSeriesChart;
