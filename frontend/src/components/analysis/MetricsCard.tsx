/**
 * Metrics Card Component
 * 
 * Displays key metrics in a visually appealing card format
 */

import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { LucideIcon } from 'lucide-react';

export interface Metric {
  label: string;
  value: string | number;
  description?: string;
  icon?: LucideIcon;
}

export interface MetricsCardProps {
  title: string;
  metrics: Metric[];
  description?: string;
  className?: string;
}

export const MetricsCard: React.FC<MetricsCardProps> = ({
  title,
  metrics,
  description,
  className = '',
}) => {
  if (!metrics || metrics.length === 0) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-24 text-muted-foreground">
            No metrics available
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {metrics.map((metric, index) => (
            <div
              key={index}
              className="flex items-start gap-3 p-3 border rounded-lg bg-accent/30"
            >
              {metric.icon && (
                <div className="mt-1">
                  <metric.icon className="h-5 w-5 text-primary" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-muted-foreground">
                  {metric.label}
                </p>
                <p className="text-2xl font-bold mt-1 font-mono">
                  {typeof metric.value === 'number'
                    ? metric.value.toLocaleString(undefined, { maximumFractionDigits: 4 })
                    : metric.value}
                </p>
                {metric.description && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {metric.description}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};

export default MetricsCard;
