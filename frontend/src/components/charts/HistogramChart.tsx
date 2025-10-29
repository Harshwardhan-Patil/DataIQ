/**
 * Histogram Chart Component
 * 
 * Interactive histogram visualization for distribution analysis
 * Uses Plotly.js for rendering with zoom, pan, and hover capabilities
 */

import React from 'react';
import Plot from 'react-plotly.js';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export interface HistogramData {
  bins: number[];
  counts: number[];
  bin_edges: number[];
}

export interface HistogramChartProps {
  data: HistogramData;
  columnName: string;
  mean?: number;
  median?: number;
  std?: number;
  title?: string;
  description?: string;
  className?: string;
}

export const HistogramChart: React.FC<HistogramChartProps> = ({
  data,
  columnName,
  mean,
  median,
  std,
  title,
  description,
  className = '',
}) => {
  if (!data || !data.bins || data.bins.length === 0) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle>{title || `Distribution of ${columnName}`}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-64 text-muted-foreground">
            No data available for histogram
          </div>
        </CardContent>
      </Card>
    );
  }

  // Create histogram trace
  const histogramTrace = {
    x: data.bins,
    type: 'histogram' as const,
    name: 'Frequency',
    marker: {
      color: 'rgba(99, 102, 241, 0.7)',
      line: {
        color: 'rgba(99, 102, 241, 1)',
        width: 1,
      },
    },
    hovertemplate: '<b>Range</b>: %{x}<br><b>Count</b>: %{y}<extra></extra>',
  };

  // Add mean and median lines if provided
  const shapes = [];
  const annotations = [];

  if (mean !== undefined) {
    shapes.push({
      type: 'line' as const,
      x0: mean,
      x1: mean,
      y0: 0,
      y1: 1,
      yref: 'paper' as const,
      line: {
        color: 'rgb(239, 68, 68)',
        width: 2,
        dash: 'dash' as const,
      },
    });

    annotations.push({
      x: mean,
      y: 1,
      yref: 'paper' as const,
      text: `Mean: ${mean.toFixed(2)}`,
      showarrow: true,
      arrowhead: 2,
      arrowsize: 1,
      arrowwidth: 2,
      arrowcolor: 'rgb(239, 68, 68)',
      ax: 40,
      ay: -40,
      bgcolor: 'rgba(255, 255, 255, 0.9)',
      bordercolor: 'rgb(239, 68, 68)',
      borderwidth: 1,
      borderpad: 4,
    });
  }

  if (median !== undefined) {
    shapes.push({
      type: 'line' as const,
      x0: median,
      x1: median,
      y0: 0,
      y1: 1,
      yref: 'paper' as const,
      line: {
        color: 'rgb(34, 197, 94)',
        width: 2,
        dash: 'dot' as const,
      },
    });

    annotations.push({
      x: median,
      y: 0.9,
      yref: 'paper' as const,
      text: `Median: ${median.toFixed(2)}`,
      showarrow: true,
      arrowhead: 2,
      arrowsize: 1,
      arrowwidth: 2,
      arrowcolor: 'rgb(34, 197, 94)',
      ax: -40,
      ay: -40,
      bgcolor: 'rgba(255, 255, 255, 0.9)',
      bordercolor: 'rgb(34, 197, 94)',
      borderwidth: 1,
      borderpad: 4,
    });
  }

  const layout = {
    title: {
      text: title || `Distribution of ${columnName}`,
      font: { size: 16, family: 'Inter, system-ui, sans-serif' },
    },
    xaxis: {
      title: columnName,
      gridcolor: 'rgba(0, 0, 0, 0.1)',
    },
    yaxis: {
      title: 'Frequency',
      gridcolor: 'rgba(0, 0, 0, 0.1)',
    },
    shapes,
    annotations,
    hovermode: 'closest' as const,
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
      filename: `histogram_${columnName}`,
      height: 600,
      width: 800,
      scale: 2,
    },
  };

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title || `Distribution of ${columnName}`}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        {std !== undefined && (
          <CardDescription className="text-xs mt-2">
            Standard Deviation: {std.toFixed(4)}
          </CardDescription>
        )}
      </CardHeader>
      <CardContent>
        <Plot
          data={[histogramTrace]}
          layout={layout}
          config={config}
          style={{ width: '100%', height: '400px' }}
          useResizeHandler
        />
      </CardContent>
    </Card>
  );
};

export default HistogramChart;
