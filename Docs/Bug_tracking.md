# Bug Tracking & Known Issues

## Current Issues

### Minor Issues (Non-Blocking)

#### 1. Unused WebSocketStatus Import
**File:** `/frontend/src/App.tsx` line 15  
**Severity:** Warning (TypeScript lint)  
**Description:** WebSocketStatus component is imported but not used (it's commented out in JSX)  
**Impact:** None - just a lint warning  
**Resolution:** Remove the import or uncomment the component  
**Status:** Open  
**Priority:** Low  
**Date Reported:** October 25, 2024

#### 2. TypeScript Types for react-plotly.js
**Severity:** Warning  
**Description:** `@types/react-plotly.js` package may be missing  
**Impact:** TypeScript may show 'any' type warnings for Plotly imports  
**Resolution:** Run `npm install --save-dev @types/react-plotly.js` OR use the custom declaration file at `/frontend/src/types/react-plotly.d.ts` (already created)  
**Status:** Resolved (custom .d.ts file created)  
**Priority:** Low  
**Date Reported:** October 25, 2024  
**Date Resolved:** October 25, 2024

### Testing Required

#### 1. Analysis Features End-to-End Testing
**Status:** Pending  
**Requirements:**
- Upload test dataset with numeric columns
- Run each of the 6 analysis types
- Verify charts render correctly
- Test error handling (invalid columns, missing data, etc.)
- Test with large datasets (>10,000 rows)
- Cross-browser testing (Chrome, Firefox, Safari, Edge)

---

## Resolved Issues

### Stage 4 Implementation

#### ✅ Charts Only Showing Income Columns (Scale Issue)
**File:** `/frontend/src/pages/Analysis/AnalysisPage.tsx`  
**Severity:** High (UX Issue - Data Not Visible)  
**Description:** Box plots and bar charts appeared to only show income columns. Actually all 11 columns were rendered but columns with small values (age: 18-79, score: 0-100, rating: 1-5) were invisible because income columns (0-100K) dominated the y-axis scale.  
**Resolution:**
1. Split box plots into 3 separate charts grouped by value scale:
   - High-value: Income columns (~100K range)
   - Medium-value: Age & Score columns (~0-100 range)
   - Low-value: Rating columns (1-5 range)
2. Added explanation alert to inform users why charts are grouped
3. Color-coded bar chart bars by column type (income=blue, age/score=green, rating=orange)
4. Added descriptive notes explaining scale differences
**Date Reported:** October 29, 2024  
**Date Resolved:** October 29, 2024

#### ✅ Missing Visualizations in Descriptive Statistics
**File:** `/frontend/src/pages/Analysis/AnalysisPage.tsx`, `/frontend/src/components/charts/BoxPlot.tsx`  
**Severity:** Medium (UX Issue)  
**Description:** Descriptive statistics displayed data but no charts/graphs were shown, and when added, only showed 3-4 columns instead of all 11  
**Resolution:**
1. Updated `AnalysisPage.tsx` to add box plots, bar charts, and metrics cards
2. Modified `BoxPlot.tsx` to support rendering from summary statistics using single trace with arrays for all columns
3. Fixed chart dimensions: dynamic width based on column count (`Math.max(900, columns * 80)`)
4. Added horizontal scrolling with `overflow-x-auto` for wide charts
5. Angled x-axis labels at -45° with larger bottom margin (150px)
6. Added inline Plotly bar chart for mean values comparison with proper spacing
**Date Reported:** October 29, 2024  
**Date Resolved:** October 29, 2024

#### ✅ Analysis Endpoints 500 Error - ObjectId Conversion Missing
**File:** `/backend/app/api/endpoints/analysis.py`  
**Severity:** Critical (500 Internal Server Error)  
**Description:** All analysis endpoints returning 500 error because `dataset_id` string parameter wasn't converted to ObjectId for database query  
**Resolution:** 
1. Added `from bson import ObjectId` import
2. Convert string `dataset_id` to `ObjectId` in `get_dataset_dataframe()` helper
3. Fixed user ownership check from `Dataset.user_id` to `Dataset.uploaded_by.id`
**Date Reported:** October 28, 2024  
**Date Resolved:** October 28, 2024

#### ✅ Analysis Endpoints 404 Error - Missing /api/v1 Prefix
**File:** `/frontend/src/services/analysis.ts`  
**Severity:** High (404 Not Found)  
**Description:** All 9 analysis endpoint URLs missing `/api/v1` prefix  
**Resolution:** Added `/api/v1` prefix to all endpoint URLs to match backend routing  
**Date Reported:** October 28, 2024  
**Date Resolved:** October 28, 2024

#### ✅ Table Component Missing
**File:** `/frontend/src/components/ui/table.tsx`  
**Severity:** Error (TypeScript)  
**Description:** StatisticsTable component couldn't import table components  
**Resolution:** Created shadcn/ui compatible table component  
**Date Reported:** October 25, 2024  
**Date Resolved:** October 25, 2024

#### ✅ TypeScript Import Error - LucideIcon
**File:** `/frontend/src/components/analysis/MetricsCard.tsx`  
**Severity:** Warning (TypeScript)  
**Description:** `LucideIcon` must use type-only import with `verbatimModuleSyntax` enabled  
**Resolution:** Changed `import { LucideIcon }` to `import type { LucideIcon }`  
**Date Reported:** October 28, 2024  
**Date Resolved:** October 28, 2024

#### ✅ Property Name Mismatch - total_steps vs total_operations
**File:** `/frontend/src/pages/DataCleaning/DataCleaningPage.tsx`  
**Severity:** Error (TypeScript)  
**Description:** Accessing `cleaning_summary.total_steps` but property is `total_operations`  
**Resolution:** Changed property access to `total_operations`  
**Date Reported:** October 25, 2024  
**Date Resolved:** October 25, 2024

---

## Feature Requests

### High Priority
- [ ] AI-powered insights generation (Stage 5)
- [ ] Natural language query interface (Stage 5)
- [ ] Export analysis results to Excel/CSV
- [ ] Save analysis configurations

### Medium Priority
- [ ] Analysis result caching (Redis)
- [ ] Time series column selector UI
- [ ] Multiple regression analysis
- [ ] Advanced clustering algorithms (DBSCAN, hierarchical)

### Low Priority
- [ ] 3D visualization for clustering
- [ ] Analysis history tracking
- [ ] Automated report generation (PDF)
- [ ] Shareable analysis links

---

## Testing Log

### Manual Tests Performed

#### Stage 4: Statistical Analysis
- ⏳ Descriptive statistics with sample data
- ⏳ Correlation analysis with multiple columns
- ⏳ Distribution analysis with different bin sizes
- ⏳ Regression analysis with different variable pairs
- ⏳ Time series analysis with date data
- ⏳ Clustering with 2-10 clusters
- ⏳ Chart interactivity (zoom, pan, export)
- ⏳ Error handling for invalid inputs
- ⏳ Performance with large datasets

---

## Performance Notes

### Known Performance Considerations

1. **Large Datasets (>100K rows)**
   - Analysis may take 5-30 seconds
   - Consider implementing progress indicators
   - May need to add server-side pagination

2. **Many Columns (>50 numeric columns)**
   - Correlation matrix becomes large
   - Consider limiting correlation analysis to top N columns
   - May need column selection interface

3. **Clustering Analysis**
   - Memory intensive for large datasets
   - Visualization limited to first 2 features
   - Consider PCA for dimensionality reduction

---

## Browser Compatibility

### Tested Browsers
- ⏳ Chrome (latest)
- ⏳ Firefox (latest)
- ⏳ Safari (latest)
- ⏳ Edge (latest)

### Known Browser Issues
- None reported yet

---

## Error Tracking

### Common User Errors

| Error Message | Cause | Solution |
|---------------|-------|----------|
| "No numeric columns found" | Dataset has no numeric data | Run data cleaning to convert types |
| "Insufficient data points" | Dataset has <3 rows | Upload more data |
| "Column not found" | Invalid column name | Check column names via columns endpoint |
| "Invalid bins parameter" | bins < 5 or > 100 | Use 10-50 bins for best results |
| "Singular matrix error" | Perfect correlation | Remove duplicate columns |

---

## Security Considerations

### Implemented
- ✅ JWT authentication required for all endpoints
- ✅ Dataset ownership validation
- ✅ Input validation (Pydantic schemas)
- ✅ SQL injection prevention (Beanie ODM)

### To Review
- [ ] Rate limiting for analysis endpoints
- [ ] Dataset size limits
- [ ] Analysis timeout limits

---

## Documentation Status

### Complete
- ✅ Stage 4 Implementation Summary
- ✅ Analysis Quick Reference Guide
- ✅ API endpoint documentation
- ✅ Component documentation (JSDoc)
- ✅ Code comments

### Pending
- [ ] Video tutorials
- [ ] User guide with screenshots
- [ ] API integration examples
- [ ] Troubleshooting guide

---

**Last Updated:** October 25, 2024  
**Current Stage:** 4 - Statistical Analysis Engine  
**Overall Status:** Stable - Minor issues only
