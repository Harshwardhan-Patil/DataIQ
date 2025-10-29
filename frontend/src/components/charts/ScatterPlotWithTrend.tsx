/**
 * Scatter Plot with Trend Line Component
 * 
 * Scatter plot visualization with linear regression trend line
 * Used for regression analysis and relationship visualization
 */

import React from 'react';
import Plot from 'react-plotly.js';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export interface ScatterPlotData {
  x: number[];
  y: number[];
  predictions?: number[];
}

export interface RegressionMetrics {
  slope: number;
  intercept: number;
  r_squared: number;
  correlation: number;
}

export interface ScatterPlotWithTrendProps {
  data: ScatterPlotData;
  xColumnName: string;
  yColumnName: string;
  metrics?: RegressionMetrics;
  title?: string;
  description?: string;
  className?: string;
}

export const ScatterPlotWithTrend: React.FC<ScatterPlotWithTrendProps> = ({
  data,
  xColumnName,
  yColumnName,
  metrics,
  title,
  description,
  className = '',
}) => {
  if (!data || !data.x || data.x.length === 0 || !data.y || data.y.length === 0) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle>{title || 'Regression Analysis'}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-64 text-muted-foreground">
            No data available for scatter plot
          </div>
        </CardContent>
      </Card>
    );
  }

  // Scatter plot trace
  const scatterTrace = {
    x: data.x,
    y: data.y,
    mode: 'markers' as const,
    type: 'scatter' as const,
    name: 'Data Points',
    marker: {
      color: 'rgba(99, 102, 241, 0.6)',
      size: 8,
      line: {
        color: 'rgba(99, 102, 241, 1)',
        width: 1,
      },
    },
    hovertemplate: `<b>${xColumnName}</b>: %{x:.2f}<br><b>${yColumnName}</b>: %{y:.2f}<extra></extra>`,
  };

  const traces: any[] = [scatterTrace];

  // Add trend line if predictions are available
  if (data.predictions && data.predictions.length > 0) {
    // Sort x values and corresponding predictions for proper line rendering
    const sortedData = data.x.map((x, i) => ({ x, pred: data.predictions![i] }))
      .sort((a, b) => a.x - b.x);

    const trendTrace = {
      x: sortedData.map(d => d.x),
      y: sortedData.map(d => d.pred),
      mode: 'lines' as const,
      type: 'scatter' as const,
      name: 'Trend Line',
      line: {
        color: 'rgb(239, 68, 68)',
        width: 2,
        dash: 'dash' as const,
      },
      hovertemplate: `<b>Predicted ${yColumnName}</b>: %{y:.2f}<extra></extra>`,
    };

    traces.push(trendTrace);
  }

  // Build equation text
  let equationText = '';
  if (metrics) {
    const sign = metrics.intercept >= 0 ? '+' : '';
    equationText = `y = ${metrics.slope.toFixed(4)}x ${sign} ${metrics.intercept.toFixed(4)}`;
  }

  const layout = {
    title: {
      text: title || `${yColumnName} vs ${xColumnName}`,
      font: { size: 16, family: 'Inter, system-ui, sans-serif' },
    },
    xaxis: {
      title: xColumnName,
      gridcolor: 'rgba(0, 0, 0, 0.1)',
      zeroline: false,
    },
    yaxis: {
      title: yColumnName,
      gridcolor: 'rgba(0, 0, 0, 0.1)',
      zeroline: false,
    },
    hovermode: 'closest' as const,
    showlegend: data.predictions && data.predictions.length > 0,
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
    annotations: equationText ? [{
      xref: 'paper' as const,
      yref: 'paper' as const,
      x: 0.98,
      y: 0.02,
      xanchor: 'right' as const,
      yanchor: 'bottom' as const,
      text: equationText,
      showarrow: false,
      bgcolor: 'rgba(255, 255, 255, 0.9)',
      bordercolor: 'rgba(0, 0, 0, 0.2)',
      borderwidth: 1,
      borderpad: 4,
      font: {
        family: 'monospace',
        size: 12,
      },
    }] : [],
  };

  const config = {
    responsive: true,
    displayModeBar: true,
    displaylogo: false,
    modeBarButtonsToRemove: ['select2d', 'lasso2d'],
    toImageButtonOptions: {
      format: 'png' as const,
      filename: `scatter_${xColumnName}_vs_${yColumnName}`,
      height: 600,
      width: 800,
      scale: 2,
    },
  };

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title || 'Regression Analysis'}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        {metrics && (
          <div className="grid grid-cols-2 gap-2 mt-2 text-xs">
            <CardDescription>
              <span className="font-semibold">R²:</span> {metrics.r_squared.toFixed(4)}
            </CardDescription>
            <CardDescription>
              <span className="font-semibold">Correlation:</span> {metrics.correlation.toFixed(4)}
            </CardDescription>
          </div>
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

export default ScatterPlotWithTrend;
