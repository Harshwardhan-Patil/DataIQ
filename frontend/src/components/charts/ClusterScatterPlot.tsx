/**
 * Cluster Scatter Plot Component
 * 
 * Interactive scatter plot for K-means clustering visualization
 * Shows data points colored by cluster assignment
 */

import React from 'react';
import Plot from 'react-plotly.js';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export interface ClusterData {
  x: number[];
  y: number[];
  labels: number[];
  centroids?: {
    x: number[];
    y: number[];
  };
}

export interface ClusterStats {
  cluster_id: number;
  size: number;
  percentage: number;
}

export interface ClusterScatterPlotProps {
  data: ClusterData;
  featureNames: string[];
  clusterStats?: ClusterStats[];
  nClusters: number;
  title?: string;
  description?: string;
  className?: string;
}

export const ClusterScatterPlot: React.FC<ClusterScatterPlotProps> = ({
  data,
  featureNames,
  clusterStats,
  nClusters,
  title,
  description,
  className = '',
}) => {
  if (!data || !data.x || data.x.length === 0 || !data.y || data.y.length === 0) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle>{title || 'Cluster Analysis'}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-64 text-muted-foreground">
            No cluster data available
          </div>
        </CardContent>
      </Card>
    );
  }

  // Define color palette for clusters
  const colors = [
    'rgb(99, 102, 241)',   // Indigo
    'rgb(239, 68, 68)',    // Red
    'rgb(34, 197, 94)',    // Green
    'rgb(234, 179, 8)',    // Yellow
    'rgb(168, 85, 247)',   // Purple
    'rgb(236, 72, 153)',   // Pink
    'rgb(14, 165, 233)',   // Sky
    'rgb(251, 146, 60)',   // Orange
    'rgb(20, 184, 166)',   // Teal
    'rgb(163, 163, 163)',  // Gray
  ];

  // Create traces for each cluster
  const traces: any[] = [];

  for (let i = 0; i < nClusters; i++) {
    const clusterIndices = data.labels
      .map((label, idx) => (label === i ? idx : -1))
      .filter(idx => idx !== -1);

    const clusterX = clusterIndices.map(idx => data.x[idx]);
    const clusterY = clusterIndices.map(idx => data.y[idx]);

    traces.push({
      x: clusterX,
      y: clusterY,
      mode: 'markers' as const,
      type: 'scatter' as const,
      name: `Cluster ${i}`,
      marker: {
        color: colors[i % colors.length],
        size: 8,
        opacity: 0.7,
        line: {
          color: colors[i % colors.length],
          width: 1,
        },
      },
      hovertemplate: `<b>Cluster ${i}</b><br>${featureNames[0]}: %{x:.2f}<br>${featureNames[1]}: %{y:.2f}<extra></extra>`,
    });
  }

  // Add centroids if available
  if (data.centroids && data.centroids.x && data.centroids.x.length > 0) {
    traces.push({
      x: data.centroids.x,
      y: data.centroids.y,
      mode: 'markers' as const,
      type: 'scatter' as const,
      name: 'Centroids',
      marker: {
        color: 'black',
        size: 16,
        symbol: 'x',
        line: {
          color: 'white',
          width: 2,
        },
      },
      hovertemplate: '<b>Centroid</b><br>%{x:.2f}, %{y:.2f}<extra></extra>',
    });
  }

  const layout = {
    title: {
      text: title || `K-means Clustering (k=${nClusters})`,
      font: { size: 16, family: 'Inter, system-ui, sans-serif' },
    },
    xaxis: {
      title: featureNames[0] || 'Feature 1',
      gridcolor: 'rgba(0, 0, 0, 0.1)',
      zeroline: true,
      zerolinecolor: 'rgba(0, 0, 0, 0.3)',
    },
    yaxis: {
      title: featureNames[1] || 'Feature 2',
      gridcolor: 'rgba(0, 0, 0, 0.1)',
      zeroline: true,
      zerolinecolor: 'rgba(0, 0, 0, 0.3)',
    },
    hovermode: 'closest' as const,
    showlegend: true,
    legend: {
      x: 1.02,
      y: 1,
      xanchor: 'left' as const,
      bgcolor: 'rgba(255, 255, 255, 0.8)',
      bordercolor: 'rgba(0, 0, 0, 0.2)',
      borderwidth: 1,
    },
    plot_bgcolor: 'rgba(0, 0, 0, 0)',
    paper_bgcolor: 'rgba(0, 0, 0, 0)',
    margin: { t: 50, r: 150, b: 50, l: 60 },
    autosize: true,
  };

  const config = {
    responsive: true,
    displayModeBar: true,
    displaylogo: false,
    modeBarButtonsToRemove: ['select2d', 'lasso2d'],
    toImageButtonOptions: {
      format: 'png' as const,
      filename: `kmeans_clustering_k${nClusters}`,
      height: 600,
      width: 900,
      scale: 2,
    },
  };

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title || `K-means Clustering (k=${nClusters})`}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        {clusterStats && clusterStats.length > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mt-2">
            {clusterStats.map((stat) => (
              <CardDescription key={stat.cluster_id} className="text-xs">
                <span className="font-semibold" style={{ color: colors[stat.cluster_id % colors.length] }}>
                  Cluster {stat.cluster_id}:
                </span>{' '}
                {stat.size} ({stat.percentage.toFixed(1)}%)
              </CardDescription>
            ))}
          </div>
        )}
      </CardHeader>
      <CardContent>
        <Plot
          data={traces}
          layout={layout}
          config={config}
          style={{ width: '100%', height: '500px' }}
          useResizeHandler
        />
      </CardContent>
    </Card>
  );
};

export default ClusterScatterPlot;
