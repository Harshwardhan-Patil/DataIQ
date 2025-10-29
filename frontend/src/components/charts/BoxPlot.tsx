/**
 * Box Plot Component
 * 
 * Box and whisker plot for visualizing quartiles and outliers
 * Shows distribution statistics including median, Q1, Q3, and outliers
 */

import React from 'react';
import Plot from 'react-plotly.js';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export interface BoxPlotData {
  column: string;
  values: number[];
  q1?: number;
  q2?: number;
  q3?: number;
  min?: number;
  max?: number;
  outliers?: number[];
}

export interface BoxPlotProps {
  data: BoxPlotData | BoxPlotData[];
  title?: string;
  description?: string;
  horizontal?: boolean;
  className?: string;
}

export const BoxPlot: React.FC<BoxPlotProps> = ({
  data,
  title,
  description,
  horizontal = false,
  className = '',
}) => {
  const datasets = Array.isArray(data) ? data : [data];

  if (datasets.length === 0) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle>{title || 'Box Plot'}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-64 text-muted-foreground">
            No data available for box plot
          </div>
        </CardContent>
      </Card>
    );
  }

  // Check if we're using summary statistics for all datasets
  const usingSummaryStats = datasets.length > 0 && 
    datasets[0].q1 !== undefined && 
    datasets[0].q2 !== undefined && 
    datasets[0].q3 !== undefined;

  let traces: any[];

  if (usingSummaryStats) {
    // For summary statistics, create a single trace with all boxes
    traces = [{
      type: 'box',
      x: datasets.map(d => d.column),
      lowerfence: datasets.map(d => d.min),
      q1: datasets.map(d => d.q1),
      median: datasets.map(d => d.q2),
      q3: datasets.map(d => d.q3),
      upperfence: datasets.map(d => d.max),
      marker: {
        color: 'rgba(99, 102, 241, 0.7)',
        outliercolor: 'rgba(239, 68, 68, 0.8)',
        line: {
          color: 'rgba(99, 102, 241, 1)',
          width: 1,
          outliercolor: 'rgba(239, 68, 68, 1)',
          outlierwidth: 2,
        },
      },
      hovertemplate: 
        '<b>%{x}</b><br>' +
        'Max: %{upperfence:.2f}<br>' +
        'Q3: %{q3:.2f}<br>' +
        'Median: %{median:.2f}<br>' +
        'Q1: %{q1:.2f}<br>' +
        'Min: %{lowerfence:.2f}<br>' +
        '<extra></extra>',
    }];
  } else {
    // For raw values, create separate traces per dataset
    traces = datasets.map((dataset, idx) => {
      if (!dataset.values || dataset.values.length === 0) return null;

      const trace: any = {
        type: 'box',
        name: dataset.column,
        marker: {
          color: `rgba(${99 + idx * 40}, ${102 - idx * 20}, ${241 - idx * 30}, 0.7)`,
          outliercolor: 'rgba(239, 68, 68, 0.8)',
          line: {
            outliercolor: 'rgba(239, 68, 68, 1)',
            outlierwidth: 2,
          },
        },
        boxmean: 'sd' as const,
      };

      if (horizontal) {
        trace.x = dataset.values;
        trace.orientation = 'h';
      } else {
        trace.y = dataset.values;
      }

      return trace;
    }).filter(Boolean);
  }

  const layout: any = {
    title: {
      text: title || (datasets.length > 1 ? 'Distribution Comparison' : `Distribution of ${datasets[0].column}`),
      font: { size: 16, family: 'Inter, system-ui, sans-serif' },
    },
    hovermode: 'closest' as const,
    showlegend: !usingSummaryStats && datasets.length > 1,
    plot_bgcolor: 'rgba(0, 0, 0, 0)',
    paper_bgcolor: 'rgba(0, 0, 0, 0)',
    margin: { t: 50, r: 30, b: 150, l: 80 },
    autosize: true,
    height: 500,
    width: usingSummaryStats ? Math.max(900, datasets.length * 80) : Math.max(800, datasets.length * 80),
  };

  if (horizontal) {
    layout.xaxis = {
      title: 'Value',
      gridcolor: 'rgba(0, 0, 0, 0.1)',
      zeroline: false,
    };
    layout.yaxis = {
      gridcolor: 'rgba(0, 0, 0, 0.1)',
    };
  } else {
    layout.xaxis = {
      gridcolor: 'rgba(0, 0, 0, 0.1)',
      tickangle: -45,
      automargin: true,
    };
    layout.yaxis = {
      title: 'Value',
      gridcolor: 'rgba(0, 0, 0, 0.1)',
      zeroline: false,
      automargin: true,
    };
  }

  const config = {
    responsive: true,
    displayModeBar: true,
    displaylogo: false,
    modeBarButtonsToRemove: ['select2d', 'lasso2d'],
    toImageButtonOptions: {
      format: 'png' as const,
      filename: `boxplot_${datasets.map(d => d.column).join('_')}`,
      height: 600,
      width: 800,
      scale: 2,
    },
  };

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title || 'Distribution Analysis'}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <Plot
          data={traces}
          layout={layout}
          config={config}
          style={{ width: '100%', minWidth: '800px', height: '500px' }}
          useResizeHandler
        />
      </CardContent>
    </Card>
  );
};

export default BoxPlot;
