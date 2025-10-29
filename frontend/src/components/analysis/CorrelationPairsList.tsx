/**
 * Correlation Pairs List Component
 * 
 * Displays strong and moderate correlations in an easy-to-read list
 */

import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TrendingUp, TrendingDown, ArrowRight } from 'lucide-react';

export interface CorrelationPair {
  variable1: string;
  variable2: string;
  correlation: number;
  strength: string;
  direction: 'positive' | 'negative';
}

export interface CorrelationPairsListProps {
  pairs: CorrelationPair[];
  title?: string;
  description?: string;
  className?: string;
}

export const CorrelationPairsList: React.FC<CorrelationPairsListProps> = ({
  pairs,
  title,
  description,
  className = '',
}) => {
  if (!pairs || pairs.length === 0) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle>{title || 'Significant Correlations'}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-32 text-muted-foreground">
            No significant correlations found
          </div>
        </CardContent>
      </Card>
    );
  }

  const getStrengthColor = (strength: string) => {
    const lowerStrength = strength.toLowerCase();
    if (lowerStrength.includes('very strong')) return 'bg-red-500';
    if (lowerStrength.includes('strong')) return 'bg-orange-500';
    if (lowerStrength.includes('moderate')) return 'bg-yellow-500';
    return 'bg-blue-500';
  };

  const sortedPairs = [...pairs].sort((a, b) => Math.abs(b.correlation) - Math.abs(a.correlation));

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title || 'Significant Correlations'}</CardTitle>
        <CardDescription>
          {description || `Found ${pairs.length} significant correlation${pairs.length !== 1 ? 's' : ''}`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {sortedPairs.map((pair, index) => (
            <div
              key={index}
              className="flex items-center justify-between p-3 border rounded-lg hover:bg-accent/50 transition-colors"
            >
              <div className="flex items-center gap-3 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm">{pair.variable1}</span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  <span className="font-medium text-sm">{pair.variable2}</span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1">
                  {pair.direction === 'positive' ? (
                    <TrendingUp className="h-4 w-4 text-green-600" />
                  ) : (
                    <TrendingDown className="h-4 w-4 text-red-600" />
                  )}
                  <span className="font-mono text-sm font-semibold">
                    {pair.correlation.toFixed(3)}
                  </span>
                </div>

                <Badge className={getStrengthColor(pair.strength)}>
                  {pair.strength}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};

export default CorrelationPairsList;
