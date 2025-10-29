/**
 * Statistics Table Component
 * 
 * Displays descriptive statistics using VirtualizedDataTable for performance
 */

import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { VirtualizedDataTable } from '@/components/data/VirtualizedDataTable';

export interface ColumnStatistics {
  column: string;
  count: number;
  mean?: number;
  median?: number;
  std?: number;
  min?: number;
  max?: number;
  q1?: number;
  q3?: number;
  skewness?: number;
  kurtosis?: number;
  missing?: number;
}

export interface StatisticsTableProps {
  statistics: ColumnStatistics[];
  title?: string;
  description?: string;
  className?: string;
}

const formatNumber = (value: number | undefined, decimals = 4): string => {
  if (value === undefined || value === null) return 'N/A';
  return value.toFixed(decimals);
};

export const StatisticsTable: React.FC<StatisticsTableProps> = ({
  statistics,
  title,
  description,
  className = '',
}) => {
  const [globalFilter, setGlobalFilter] = useState('');

  // Transform statistics data to table format
  const tableData = useMemo(() => {
    return statistics.map((stat) => ({
      Column: stat.column,
      Count: stat.count,
      Mean: formatNumber(stat.mean, 2),
      Median: formatNumber(stat.median, 2),
      'Std Dev': formatNumber(stat.std, 2),
      Min: formatNumber(stat.min, 2),
      Q1: formatNumber(stat.q1, 2),
      Q3: formatNumber(stat.q3, 2),
      Max: formatNumber(stat.max, 2),
      Skewness: formatNumber(stat.skewness, 3),
      Kurtosis: formatNumber(stat.kurtosis, 3),
    }));
  }, [statistics]);

  // Define column profiles for VirtualizedDataTable
  const columnProfiles = useMemo(() => [
    { name: 'Column', data_type: 'string' },
    { name: 'Count', data_type: 'number' },
    { name: 'Mean', data_type: 'number' },
    { name: 'Median', data_type: 'number' },
    { name: 'Std Dev', data_type: 'number' },
    { name: 'Min', data_type: 'number' },
    { name: 'Q1', data_type: 'number' },
    { name: 'Q3', data_type: 'number' },
    { name: 'Max', data_type: 'number' },
    { name: 'Skewness', data_type: 'number' },
    { name: 'Kurtosis', data_type: 'number' },
  ], []);

  if (!statistics || statistics.length === 0) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle>{title || 'Descriptive Statistics'}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-32 text-muted-foreground">
            No statistics available
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title || 'Descriptive Statistics'}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="p-0">
        <div className="h-[500px]">
          <VirtualizedDataTable
            data={tableData}
            columns={columnProfiles}
            globalFilter={globalFilter}
            onGlobalFilterChange={setGlobalFilter}
          />
        </div>
      </CardContent>
    </Card>
  );
};

export default StatisticsTable;
