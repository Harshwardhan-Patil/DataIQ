/**
 * Correlation Heatmap Component
 * 
 * Interactive heatmap for correlation matrix visualization
 * Shows correlation coefficients with color intensity
 */

import React from 'react';
import Plot from 'react-plotly.js';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export interface CorrelationHeatmapProps {
  correlationMatrix: number[][];
  columns: string[];
  method?: 'pearson' | 'spearman' | 'kendall';
  title?: string;
  description?: string;
  className?: string;
}

export const CorrelationHeatmap: React.FC<CorrelationHeatmapProps> = ({
  correlationMatrix,
  columns,
  method = 'pearson',
  title,
  description,
  className = '',
}) => {
  if (!correlationMatrix || correlationMatrix.length === 0 || !columns || columns.length === 0) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle>{title || 'Correlation Matrix'}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-64 text-muted-foreground">
            No correlation data available
          </div>
        </CardContent>
      </Card>
    );
  }

  // Create heatmap trace
  const heatmapTrace = {
    z: correlationMatrix,
    x: columns,
    y: columns,
    type: 'heatmap' as const,
    colorscale: [
      [0, 'rgb(49, 54, 149)'],      // Dark blue (strong negative)
      [0.25, 'rgb(69, 117, 180)'],  // Blue
      [0.5, 'rgb(255, 255, 255)'],  // White (no correlation)
      [0.75, 'rgb(215, 48, 39)'],   // Red
      [1, 'rgb(165, 0, 38)'],       // Dark red (strong positive)
    ],
    zmid: 0,
    zmin: -1,
    zmax: 1,
    text: correlationMatrix.map(row =>
      row.map(val => val.toFixed(3))
    ),
    hovertemplate: '<b>%{y}</b> vs <b>%{x}</b><br>Correlation: %{z:.3f}<extra></extra>',
    colorbar: {
      title: 'Correlation',
      titleside: 'right',
      tickmode: 'linear',
      tick0: -1,
      dtick: 0.5,
      thickness: 15,
      len: 0.7,
    },
  };

  // Add text annotations for correlation values
  const annotations = [];
  for (let i = 0; i < columns.length; i++) {
    for (let j = 0; j < columns.length; j++) {
      const value = correlationMatrix[i][j];
      const textColor = Math.abs(value) > 0.5 ? 'white' : 'black';
      
      annotations.push({
        x: columns[j],
        y: columns[i],
        text: value.toFixed(2),
        showarrow: false,
        font: {
          color: textColor,
          size: 10,
          family: 'monospace',
        },
      });
    }
  }

  const layout = {
    title: {
      text: title || `${method.charAt(0).toUpperCase() + method.slice(1)} Correlation Matrix`,
      font: { size: 16, family: 'Inter, system-ui, sans-serif' },
    },
    xaxis: {
      side: 'bottom' as const,
      tickangle: -45,
      automargin: true,
    },
    yaxis: {
      automargin: true,
    },
    annotations,
    plot_bgcolor: 'rgba(0, 0, 0, 0)',
    paper_bgcolor: 'rgba(0, 0, 0, 0)',
    margin: { t: 50, r: 100, b: 100, l: 100 },
    autosize: true,
  };

  const config = {
    responsive: true,
    displayModeBar: true,
    displaylogo: false,
    modeBarButtonsToRemove: ['select2d', 'lasso2d', 'autoScale2d'],
    toImageButtonOptions: {
      format: 'png' as const,
      filename: `correlation_heatmap_${method}`,
      height: 800,
      width: 800,
      scale: 2,
    },
  };

  const methodLabels = {
    pearson: 'Pearson (linear relationships)',
    spearman: 'Spearman (monotonic relationships)',
    kendall: 'Kendall (rank correlations)',
  };

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title || 'Correlation Matrix'}</CardTitle>
        <CardDescription>
          {description || methodLabels[method]}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Plot
          data={[heatmapTrace]}
          layout={layout}
          config={config}
          style={{ width: '100%', height: '500px' }}
          useResizeHandler
        />
      </CardContent>
    </Card>
  );
};

export default CorrelationHeatmap;
