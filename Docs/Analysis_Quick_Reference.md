# Statistical Analysis - Quick Reference Guide

## Overview

The DataIQ statistical analysis module provides 6 comprehensive analysis types with interactive Plotly.js visualizations.

## Accessing Analysis

**URL:** `/analysis?datasetId={your_dataset_id}`

**Requirements:**
- Authenticated user
- Valid dataset ID (cleaned or original data)
- At least 2 numeric columns for most analyses

## Analysis Types

### 1. Descriptive Statistics 📊

**Purpose:** Get comprehensive summary statistics for all numeric columns

**What You Get:**
- Count, mean, median, mode
- Standard deviation, variance
- Min, max, range
- Quartiles (Q1, Q2/median, Q3)
- Percentiles (10th, 25th, 50th, 75th, 90th, 95th, 99th)
- Skewness (distribution shape)
- Kurtosis (tail heaviness)
- Missing value counts

**Use Cases:**
- Initial data exploration
- Understanding data distributions
- Identifying outliers
- Comparing column statistics

**API Endpoint:**
```http
POST /api/v1/analysis/datasets/{dataset_id}/descriptive
Content-Type: application/json

{
  "columns": ["age", "income", "score"]  // Optional, defaults to all numeric
}
```

---

### 2. Correlation Analysis 🔗

**Purpose:** Discover relationships between numeric variables

**What You Get:**
- Full correlation matrix (heatmap visualization)
- Strong correlations (|r| >= 0.7)
- Moderate correlations (0.4 <= |r| < 0.7)
- Correlation strength interpretation
- Direction (positive/negative)

**Methods Supported:**
- **Pearson** - Linear relationships (default)
- **Spearman** - Monotonic relationships
- **Kendall** - Rank correlations

**Use Cases:**
- Feature selection for machine learning
- Understanding variable relationships
- Identifying multicollinearity
- Finding predictive features

**API Endpoint:**
```http
POST /api/v1/analysis/datasets/{dataset_id}/correlation
Content-Type: application/json

{
  "method": "pearson",  // or "spearman", "kendall"
  "columns": null       // null = all numeric columns
}
```

**Interpretation:**
- **|r| >= 0.9:** Very strong correlation
- **0.7 <= |r| < 0.9:** Strong correlation
- **0.4 <= |r| < 0.7:** Moderate correlation
- **0.2 <= |r| < 0.4:** Weak correlation
- **|r| < 0.2:** Very weak/no correlation

---

### 3. Distribution Analysis 📈

**Purpose:** Analyze the shape and characteristics of a variable's distribution

**What You Get:**
- Interactive histogram
- Mean and median lines
- Normality tests (Shapiro-Wilk, Anderson-Darling)
- Distribution shape metrics (skewness, kurtosis)
- Central tendency and spread measures

**Use Cases:**
- Checking normality assumptions
- Identifying distribution types
- Detecting skewness
- Understanding data spread

**API Endpoint:**
```http
POST /api/v1/analysis/datasets/{dataset_id}/distribution
Content-Type: application/json

{
  "column": "age",
  "bins": 30  // Number of histogram bins (5-100)
}
```

**Skewness Interpretation:**
- **> 0:** Right-skewed (tail on right)
- **= 0:** Symmetric
- **< 0:** Left-skewed (tail on left)

**Kurtosis Interpretation:**
- **> 0:** Heavy tails (more outliers)
- **= 0:** Normal distribution
- **< 0:** Light tails (fewer outliers)

---

### 4. Regression Analysis 📉

**Purpose:** Model linear relationships between two variables

**What You Get:**
- Scatter plot with trend line
- Linear equation (y = mx + b)
- R-squared (goodness of fit)
- Correlation coefficient
- RMSE (prediction error)
- Fit quality interpretation

**Use Cases:**
- Predicting one variable from another
- Understanding linear relationships
- Model validation
- Trend analysis

**API Endpoint:**
```http
POST /api/v1/analysis/datasets/{dataset_id}/regression
Content-Type: application/json

{
  "x_column": "experience_years",
  "y_column": "salary"
}
```

**R² Interpretation:**
- **>= 0.9:** Excellent fit
- **0.7-0.9:** Good fit
- **0.5-0.7:** Moderate fit
- **0.3-0.5:** Weak fit
- **< 0.3:** Poor fit

---

### 5. Time Series Analysis ⏰

**Purpose:** Analyze temporal patterns and trends

**What You Get:**
- Time series line plot
- Moving averages (configurable window)
- Trend detection (increasing/decreasing/stable)
- Trend strength and direction
- Basic temporal statistics

**Use Cases:**
- Identifying trends over time
- Smoothing noisy data
- Forecasting (basic)
- Seasonal pattern detection

**API Endpoint:**
```http
POST /api/v1/analysis/datasets/{dataset_id}/timeseries
Content-Type: application/json

{
  "date_column": "transaction_date",
  "value_column": "revenue",
  "window_size": 7  // Moving average window (2-365 days)
}
```

**Requirements:**
- Date/datetime column
- Numeric value column
- At least 3 data points

---

### 6. Clustering Analysis 🎯

**Purpose:** Group similar data points using K-means algorithm

**What You Get:**
- 2D scatter plot with cluster colors
- Cluster centroids
- Cluster sizes and percentages
- Per-cluster statistics
- Inertia (within-cluster sum of squares)

**Use Cases:**
- Customer segmentation
- Pattern discovery
- Data grouping
- Anomaly detection

**API Endpoint:**
```http
POST /api/v1/analysis/datasets/{dataset_id}/clustering
Content-Type: application/json

{
  "columns": ["age", "income", "spending_score"],
  "n_clusters": 3,      // Number of clusters (2-10)
  "random_state": 42    // For reproducibility
}
```

**Choosing K:**
- Start with domain knowledge
- Use elbow method (plot inertia vs K)
- Typical range: 2-7 clusters
- Consider cluster interpretability

---

## Chart Features (Plotly.js)

All charts support:
- **Zoom:** Click and drag to zoom in
- **Pan:** Shift + drag to pan
- **Hover:** Detailed tooltips
- **Reset:** Double-click to reset view
- **Export:** Download as PNG (toolbar button)
- **Responsive:** Auto-resize with window

---

## Common Workflows

### Exploratory Data Analysis (EDA)
1. Start with **Descriptive Statistics** - Get overview
2. Run **Correlation Analysis** - Find relationships
3. Check **Distribution Analysis** - Understand shape
4. Use **Regression** for strong correlations

### Feature Selection
1. **Correlation Analysis** - Find correlated features
2. **Regression Analysis** - Validate relationships
3. Remove highly correlated redundant features

### Customer Segmentation
1. **Descriptive Statistics** - Understand customer metrics
2. **Clustering Analysis** - Group customers
3. **Distribution Analysis** - Profile each cluster

### Predictive Modeling Prep
1. **Distribution Analysis** - Check normality
2. **Correlation Analysis** - Select features
3. **Regression Analysis** - Validate relationships

---

## Error Handling

**Common Errors:**

| Error | Cause | Solution |
|-------|-------|----------|
| "No numeric columns found" | Dataset has no numbers | Ensure data cleaning converted types |
| "Insufficient data points" | < 3 rows | Upload more data |
| "Column not found" | Typo in column name | Check column names via API |
| "Invalid bins parameter" | bins < 5 or > 100 | Use 10-50 bins |
| "Singular matrix" | Perfect correlation | Remove duplicate columns |

---

## Performance Tips

1. **Large Datasets (>100K rows):**
   - Analysis may take 5-30 seconds
   - Consider sampling for exploration

2. **Many Columns (>50):**
   - Specify columns explicitly
   - Run correlation on subsets

3. **Clustering:**
   - Limit to 2-5 features initially
   - Use PCA for dimensionality reduction (future)

---

## API Response Format

All analysis endpoints return:

```typescript
{
  "success": boolean,
  "message": string,
  "data": {
    // Analysis-specific results
  },
  "error"?: string  // Only if success=false
}
```

---

## Frontend Components Reference

### Chart Components
- `HistogramChart` - Distribution visualization
- `CorrelationHeatmap` - Correlation matrix
- `ScatterPlotWithTrend` - Regression visualization
- `TimeSeriesChart` - Temporal data
- `ClusterScatterPlot` - K-means results
- `BoxPlot` - Quartiles and outliers

### Display Components
- `StatisticsTable` - Descriptive stats table
- `CorrelationPairsList` - Significant correlations
- `MetricsCard` - Key metrics display

### Usage Example

```tsx
import { HistogramChart } from '@/components/charts';

<HistogramChart
  data={{
    bins: [1, 2, 3, 4, 5],
    counts: [10, 20, 30, 20, 10],
    bin_edges: [0.5, 1.5, 2.5, 3.5, 4.5, 5.5]
  }}
  columnName="age"
  mean={3.0}
  median={3.0}
  std={1.2}
/>
```

---

## Next Steps

### Stage 4 Completion
- ✅ All 6 analysis types implemented
- ✅ Interactive Plotly.js charts
- ✅ Full API endpoints
- ✅ TypeScript type safety

### Future Enhancements (Stage 7+)
- 📋 Advanced statistical tests (ANOVA, t-test, chi-square)
- 📋 Multiple regression
- 📋 Time series forecasting (ARIMA)
- 📋 Advanced clustering (DBSCAN, hierarchical)
- 📋 AI-powered insights generation
- 📋 Natural language queries
- 📋 Export analysis reports (PDF)

---

## Support

**Documentation:**
- Implementation: `/Docs/implementation.md`
- Stage 4 Summary: `/Docs/Stage4_Implementation_Summary.md`
- Project Structure: `/Docs/project_structure.md`

**Code Locations:**
- Backend Service: `/backend/app/services/statistical_analysis.py`
- API Endpoints: `/backend/app/api/endpoints/analysis.py`
- Frontend Page: `/frontend/src/pages/Analysis/AnalysisPage.tsx`
- Chart Components: `/frontend/src/components/charts/`

---

**Last Updated:** October 25, 2024  
**Stage:** 4 - Statistical Analysis Engine  
**Status:** Core features complete (70%)
