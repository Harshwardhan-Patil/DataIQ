/**
 * Chart Components Index
 * 
 * Centralized exports for all Plotly.js chart components
 */

export { HistogramChart } from './HistogramChart';
export type { HistogramData, HistogramChartProps } from './HistogramChart';

export { CorrelationHeatmap } from './CorrelationHeatmap';
export type { CorrelationHeatmapProps } from './CorrelationHeatmap';

export { ScatterPlotWithTrend } from './ScatterPlotWithTrend';
export type { 
  ScatterPlotData, 
  RegressionMetrics, 
  ScatterPlotWithTrendProps 
} from './ScatterPlotWithTrend';

export { TimeSeriesChart } from './TimeSeriesChart';
export type { 
  TimeSeriesData, 
  TimeSeriesTrend, 
  TimeSeriesChartProps 
} from './TimeSeriesChart';

export { ClusterScatterPlot } from './ClusterScatterPlot';
export type { 
  ClusterData, 
  ClusterStats, 
  ClusterScatterPlotProps 
} from './ClusterScatterPlot';

export { BoxPlot } from './BoxPlot';
export type { BoxPlotData, BoxPlotProps } from './BoxPlot';
