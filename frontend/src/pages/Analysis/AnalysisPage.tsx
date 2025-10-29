/**
 * Analysis Page
 * 
 * Main page for statistical analysis of datasets
 * Supports 6 analysis types: descriptive, correlation, distribution, regression, time series, clustering
 */

import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert } from '@/components/ui/alert';
import { Loader2, TrendingUp, BarChart3, GitBranch, LineChart, Clock, Network } from 'lucide-react';
import Plot from 'react-plotly.js';

// Chart components
import {
  HistogramChart,
  CorrelationHeatmap,
  ScatterPlotWithTrend,
  TimeSeriesChart,
  ClusterScatterPlot,
  BoxPlot,
} from '@/components/charts';

// Display components
import {
  StatisticsTable,
  CorrelationPairsList,
  MetricsCard,
} from '@/components/analysis';

// Services
import analysisService from '@/services/analysis';
import type { AnalysisResponse } from '@/services/analysis';

export const AnalysisPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const datasetId = searchParams.get('datasetId');

  const [activeTab, setActiveTab] = useState<string>('descriptive');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // State for different analysis results
  const [descriptiveData, setDescriptiveData] = useState<any>(null);
  const [correlationData, setCorrelationData] = useState<any>(null);
  const [distributionData, setDistributionData] = useState<any>(null);
  const [regressionData, setRegressionData] = useState<any>(null);
  const [timeSeriesData, setTimeSeriesData] = useState<any>(null);
  const [clusteringData, setClusteringData] = useState<any>(null);

  // Dataset metadata
  const [columns, setColumns] = useState<string[]>([]);
  const [numericColumns, setNumericColumns] = useState<string[]>([]);

  useEffect(() => {
    if (datasetId) {
      loadDatasetInfo();
    }
  }, [datasetId]);

  const loadDatasetInfo = async () => {
    try {
      const columnsResponse = await analysisService.getNumericColumns(datasetId!);
      if (columnsResponse.success && columnsResponse.data) {
        setNumericColumns(columnsResponse.data.numeric_columns);
      }
    } catch (err) {
      console.error('Failed to load dataset info:', err);
    }
  };

  const runDescriptiveAnalysis = async () => {
    if (!datasetId) return;

    setLoading(true);
    setError(null);

    try {
      const response = await analysisService.getDescriptiveStatistics(datasetId);
      if (response.success) {
        setDescriptiveData(response.data);
      } else {
        setError(response.error || 'Failed to perform descriptive analysis');
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const runCorrelationAnalysis = async () => {
    if (!datasetId) return;

    setLoading(true);
    setError(null);

    try {
      const response = await analysisService.getCorrelationAnalysis(datasetId, {
        method: 'pearson',
      });
      if (response.success) {
        setCorrelationData(response.data);
      } else {
        setError(response.error || 'Failed to perform correlation analysis');
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const runDistributionAnalysis = async (column: string) => {
    if (!datasetId) return;

    setLoading(true);
    setError(null);

    try {
      const response = await analysisService.getDistributionAnalysis(datasetId, {
        column,
        bins: 30,
      });
      if (response.success) {
        setDistributionData(response.data);
      } else {
        setError(response.error || 'Failed to perform distribution analysis');
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const runRegressionAnalysis = async (xColumn: string, yColumn: string) => {
    if (!datasetId) return;

    setLoading(true);
    setError(null);

    try {
      const response = await analysisService.getRegressionAnalysis(datasetId, {
        x_column: xColumn,
        y_column: yColumn,
      });
      if (response.success) {
        setRegressionData(response.data);
      } else {
        setError(response.error || 'Failed to perform regression analysis');
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const runClusteringAnalysis = async (selectedColumns: string[], k: number) => {
    if (!datasetId) return;

    setLoading(true);
    setError(null);

    try {
      const response = await analysisService.getClusteringAnalysis(datasetId, {
        columns: selectedColumns,
        n_clusters: k,
        random_state: 42,
      });
      if (response.success) {
        setClusteringData(response.data);
      } else {
        setError(response.error || 'Failed to perform clustering analysis');
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  if (!datasetId) {
    return (
      <div className="container mx-auto p-6">
        <Alert>
          <p>No dataset selected. Please select a dataset to analyze.</p>
        </Alert>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Statistical Analysis</h1>
          <p className="text-muted-foreground mt-1">
            Explore your data with comprehensive statistical analysis
          </p>
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <Alert variant="destructive">
          <p>{error}</p>
        </Alert>
      )}

      {/* Analysis Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-6">
          <TabsTrigger value="descriptive" className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            <span className="hidden sm:inline">Descriptive</span>
          </TabsTrigger>
          <TabsTrigger value="correlation" className="flex items-center gap-2">
            <GitBranch className="h-4 w-4" />
            <span className="hidden sm:inline">Correlation</span>
          </TabsTrigger>
          <TabsTrigger value="distribution" className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            <span className="hidden sm:inline">Distribution</span>
          </TabsTrigger>
          <TabsTrigger value="regression" className="flex items-center gap-2">
            <LineChart className="h-4 w-4" />
            <span className="hidden sm:inline">Regression</span>
          </TabsTrigger>
          <TabsTrigger value="timeseries" className="flex items-center gap-2">
            <Clock className="h-4 w-4" />
            <span className="hidden sm:inline">Time Series</span>
          </TabsTrigger>
          <TabsTrigger value="clustering" className="flex items-center gap-2">
            <Network className="h-4 w-4" />
            <span className="hidden sm:inline">Clustering</span>
          </TabsTrigger>
        </TabsList>

        {/* Descriptive Statistics Tab */}
        <TabsContent value="descriptive" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Descriptive Statistics</CardTitle>
              <CardDescription>
                Summary statistics for all numeric columns in your dataset
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                onClick={runDescriptiveAnalysis}
                disabled={loading}
                className="mb-4"
              >
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Run Analysis
              </Button>

              {descriptiveData && descriptiveData.statistics && (
                <div className="space-y-6">
                  {/* Summary Metrics */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <MetricsCard
                      title="Total Columns Analyzed"
                      metrics={[{
                        label: "Numeric Columns",
                        value: descriptiveData.total_columns_analyzed || 0,
                        description: `Across ${descriptiveData.total_rows || 0} rows`
                      }]}
                    />
                  </div>

                  {/* Explanation Card */}
                  <Alert>
                    <BarChart3 className="h-4 w-4" />
                    <div>
                      <h4 className="font-semibold">Charts Grouped by Value Scale</h4>
                      <p className="text-sm text-muted-foreground mt-1">
                        Your columns have very different value ranges (income: ~100K, age/score: ~100, rating: 1-5). 
                        To make all distributions visible, they're grouped into separate charts by scale.
                      </p>
                    </div>
                  </Alert>

                  {/* Box Plots for Distribution - Grouped by Scale */}
                  <div className="space-y-4">
                    {/* High-Value Columns (Income) */}
                    {(() => {
                      const incomeColumns = Object.entries(descriptiveData.statistics)
                        .filter(([column]) => column.toLowerCase().includes('income'))
                        .map(([column, stats]: [string, any]) => ({
                          column,
                          values: [],
                          q1: stats.q1,
                          q2: stats.median,
                          q3: stats.q3,
                          min: stats.min,
                          max: stats.max,
                        }));
                      
                      return incomeColumns.length > 0 ? (
                        <BoxPlot
                          title="Distribution Overview - Income Columns"
                          description="High-value columns (income ranges from ~0 to ~100K)"
                          data={incomeColumns}
                        />
                      ) : null;
                    })()}

                    {/* Medium-Value Columns (Age, Score) */}
                    {(() => {
                      const mediumColumns = Object.entries(descriptiveData.statistics)
                        .filter(([column]) => {
                          const col = column.toLowerCase();
                          return (col.includes('age') || col.includes('score')) && !col.includes('income');
                        })
                        .map(([column, stats]: [string, any]) => ({
                          column,
                          values: [],
                          q1: stats.q1,
                          q2: stats.median,
                          q3: stats.q3,
                          min: stats.min,
                          max: stats.max,
                        }));
                      
                      return mediumColumns.length > 0 ? (
                        <BoxPlot
                          title="Distribution Overview - Age & Score Columns"
                          description="Medium-value columns (ranges from ~0 to ~100)"
                          data={mediumColumns}
                        />
                      ) : null;
                    })()}

                    {/* Low-Value Columns (Rating) */}
                    {(() => {
                      const ratingColumns = Object.entries(descriptiveData.statistics)
                        .filter(([column]) => column.toLowerCase().includes('rating'))
                        .map(([column, stats]: [string, any]) => ({
                          column,
                          values: [],
                          q1: stats.q1,
                          q2: stats.median,
                          q3: stats.q3,
                          min: stats.min,
                          max: stats.max,
                        }));
                      
                      return ratingColumns.length > 0 ? (
                        <BoxPlot
                          title="Distribution Overview - Rating Columns"
                          description="Low-value columns (ratings from 1 to 5)"
                          data={ratingColumns}
                        />
                      ) : null;
                    })()}
                  </div>

                  {/* Bar Chart for Mean Values - Note about scale */}
                  <Card>
                    <CardHeader>
                      <CardTitle>Mean Values Comparison (All Columns)</CardTitle>
                      <CardDescription>
                        Note: Income columns (~50K) dominate this chart. See individual distribution charts above for better visibility of other columns.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="overflow-x-auto">
                      <Plot
                        data={[{
                          type: 'bar',
                          x: Object.keys(descriptiveData.statistics),
                          y: Object.values(descriptiveData.statistics).map((stats: any) => stats.mean),
                          marker: {
                            color: Object.keys(descriptiveData.statistics).map(col => {
                              const lower = col.toLowerCase();
                              if (lower.includes('income')) return 'rgba(99, 102, 241, 0.8)';
                              if (lower.includes('age') || lower.includes('score')) return 'rgba(16, 185, 129, 0.8)';
                              if (lower.includes('rating')) return 'rgba(245, 158, 11, 0.8)';
                              return 'rgba(139, 92, 246, 0.8)';
                            }),
                            line: { 
                              color: 'rgba(255, 255, 255, 0.8)',
                              width: 1 
                            }
                          },
                          name: 'Mean',
                          text: Object.values(descriptiveData.statistics).map((stats: any) => stats.mean.toFixed(2)),
                          textposition: 'outside',
                        }]}
                        layout={{
                          title: '',
                          xaxis: { 
                            title: 'Columns', 
                            tickangle: -45,
                            automargin: true,
                          },
                          yaxis: { title: 'Mean Value', automargin: true },
                          showlegend: false,
                          height: 500,
                          width: Math.max(800, Object.keys(descriptiveData.statistics).length * 80),
                          margin: { b: 150, l: 80, r: 50, t: 50 },
                          paper_bgcolor: 'transparent',
                          plot_bgcolor: 'transparent',
                        }}
                        config={{ responsive: true, displayModeBar: true }}
                        style={{ width: '100%', minWidth: '800px' }}
                      />
                    </CardContent>
                  </Card>

                  {/* Statistics Table */}
                  <StatisticsTable
                    statistics={Object.entries(descriptiveData.statistics).map(([column, stats]: [string, any]) => ({
                      column,
                      count: stats.count,
                      mean: stats.mean,
                      median: stats.median,
                      std: stats.std,
                      min: stats.min,
                      max: stats.max,
                      q1: stats.q1,
                      q3: stats.q3,
                      skewness: stats.skewness,
                      kurtosis: stats.kurtosis,
                    }))}
                  />
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Correlation Analysis Tab */}
        <TabsContent value="correlation" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Correlation Analysis</CardTitle>
              <CardDescription>
                Discover relationships between numeric variables
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                onClick={runCorrelationAnalysis}
                disabled={loading}
                className="mb-4"
              >
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Run Correlation Analysis
              </Button>

              {correlationData && (
                <div className="space-y-6">
                  {correlationData.correlation_matrix && (
                    <CorrelationHeatmap
                      correlationMatrix={correlationData.correlation_matrix}
                      columns={correlationData.columns || []}
                      method="pearson"
                    />
                  )}

                  {correlationData.strong_correlations && correlationData.strong_correlations.length > 0 && (
                    <CorrelationPairsList
                      pairs={correlationData.strong_correlations}
                      title="Strong Correlations"
                      description="Correlations with |r| >= 0.7"
                    />
                  )}

                  {correlationData.moderate_correlations && correlationData.moderate_correlations.length > 0 && (
                    <CorrelationPairsList
                      pairs={correlationData.moderate_correlations}
                      title="Moderate Correlations"
                      description="Correlations with 0.4 <= |r| < 0.7"
                    />
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Distribution Analysis Tab */}
        <TabsContent value="distribution" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Distribution Analysis</CardTitle>
              <CardDescription>
                Analyze the distribution of a variable
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex gap-2">
                  {numericColumns.slice(0, 5).map((col) => (
                    <Button
                      key={col}
                      onClick={() => runDistributionAnalysis(col)}
                      disabled={loading}
                      variant="outline"
                      size="sm"
                    >
                      {col}
                    </Button>
                  ))}
                </div>

                {distributionData && (
                  <div className="space-y-6">
                    {distributionData.histogram && (
                      <HistogramChart
                        data={{
                          bins: distributionData.histogram.bins,
                          counts: distributionData.histogram.counts,
                          bin_edges: distributionData.histogram.bin_edges,
                        }}
                        columnName={distributionData.column}
                        mean={distributionData.mean}
                        median={distributionData.median}
                        std={distributionData.std}
                      />
                    )}

                    {distributionData.normality_tests && (
                      <MetricsCard
                        title="Normality Tests"
                        metrics={[
                          {
                            label: 'Shapiro-Wilk Test',
                            value: distributionData.normality_tests.shapiro_wilk?.is_normal ? 'Normal' : 'Not Normal',
                            description: `p-value: ${distributionData.normality_tests.shapiro_wilk?.p_value?.toFixed(4)}`,
                          },
                          {
                            label: 'Anderson-Darling Test',
                            value: distributionData.normality_tests.anderson_darling?.is_normal ? 'Normal' : 'Not Normal',
                            description: `statistic: ${distributionData.normality_tests.anderson_darling?.statistic?.toFixed(4)}`,
                          },
                        ]}
                      />
                    )}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Regression Analysis Tab */}
        <TabsContent value="regression" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Regression Analysis</CardTitle>
              <CardDescription>
                Perform linear regression between two variables
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Select two numeric columns to perform regression analysis
                </p>
                {numericColumns.length >= 2 && (
                  <Button
                    onClick={() => runRegressionAnalysis(numericColumns[0], numericColumns[1])}
                    disabled={loading}
                  >
                    {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Analyze {numericColumns[0]} vs {numericColumns[1]}
                  </Button>
                )}

                {regressionData && (
                  <div className="space-y-6">
                    <ScatterPlotWithTrend
                      data={{
                        x: regressionData.scatter_data?.x || [],
                        y: regressionData.scatter_data?.y || [],
                        predictions: regressionData.scatter_data?.predictions || [],
                      }}
                      xColumnName={regressionData.x_column}
                      yColumnName={regressionData.y_column}
                      metrics={{
                        slope: regressionData.model?.slope || 0,
                        intercept: regressionData.model?.intercept || 0,
                        r_squared: regressionData.metrics?.r_squared || 0,
                        correlation: regressionData.metrics?.correlation || 0,
                      }}
                    />

                    <MetricsCard
                      title="Regression Metrics"
                      metrics={[
                        {
                          label: 'R-squared',
                          value: regressionData.metrics?.r_squared?.toFixed(4) || 'N/A',
                          description: 'Proportion of variance explained',
                        },
                        {
                          label: 'Correlation',
                          value: regressionData.metrics?.correlation?.toFixed(4) || 'N/A',
                          description: 'Strength of linear relationship',
                        },
                        {
                          label: 'RMSE',
                          value: regressionData.metrics?.rmse?.toFixed(4) || 'N/A',
                          description: 'Root mean squared error',
                        },
                        {
                          label: 'Fit Quality',
                          value: regressionData.interpretation?.fit_quality || 'N/A',
                          description: regressionData.interpretation?.recommendation || '',
                        },
                      ]}
                    />
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Time Series Tab */}
        <TabsContent value="timeseries" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Time Series Analysis</CardTitle>
              <CardDescription>
                Analyze temporal patterns and trends
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Time series analysis requires a date column and a value column.
              </p>
              <p className="text-sm text-muted-foreground mt-2">
                Feature coming soon - configure date and value columns for analysis.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Clustering Tab */}
        <TabsContent value="clustering" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Clustering Analysis</CardTitle>
              <CardDescription>
                Group similar data points using K-means clustering
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {numericColumns.length >= 2 && (
                  <Button
                    onClick={() => runClusteringAnalysis(numericColumns.slice(0, 3), 3)}
                    disabled={loading}
                  >
                    {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Run K-means (k=3)
                  </Button>
                )}

                {clusteringData && (
                  <div className="space-y-6">
                    {clusteringData.visualization_data && (
                      <ClusterScatterPlot
                        data={{
                          x: clusteringData.visualization_data.x || [],
                          y: clusteringData.visualization_data.y || [],
                          labels: clusteringData.visualization_data.labels || [],
                          centroids: clusteringData.visualization_data.centroids,
                        }}
                        featureNames={clusteringData.visualization_data.feature_names || []}
                        clusterStats={clusteringData.cluster_statistics}
                        nClusters={clusteringData.n_clusters}
                      />
                    )}

                    <MetricsCard
                      title="Clustering Metrics"
                      metrics={[
                        {
                          label: 'Number of Clusters',
                          value: clusteringData.n_clusters || 0,
                        },
                        {
                          label: 'Inertia',
                          value: clusteringData.inertia?.toFixed(2) || 'N/A',
                          description: 'Sum of squared distances to centroids',
                        },
                      ]}
                    />
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AnalysisPage;
