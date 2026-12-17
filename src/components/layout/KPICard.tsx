'use client';

import * as React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { cn, formatCurrency, formatNumber, formatPercentage } from '@/lib/utils';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { CountUp } from '@/components/motion/CountUp';
import { Skeleton } from '@/components/ui/skeleton';

interface KPICardProps {
  label: string;
  value: number | string;
  previousValue?: number | string;
  changePercentage?: number;
  trend?: 'up' | 'down' | 'neutral';
  format?: 'currency' | 'number' | 'percentage' | 'raw';
  icon?: React.ReactNode;
  className?: string;
  loading?: boolean;
}

export function KPICard({
  label,
  value,
  previousValue,
  changePercentage,
  trend = 'neutral',
  format = 'raw',
  icon,
  className,
  loading = false,
}: KPICardProps) {
  const formatValue = (val: number | string) => {
    if (typeof val === 'string') return val;
    switch (format) {
      case 'currency':
        return formatCurrency(val);
      case 'number':
        return formatNumber(val);
      case 'percentage':
        return formatPercentage(val);
      default:
        return val.toString();
    }
  };

  const TrendIcon = trend === 'up' ? TrendingUp : trend === 'down' ? TrendingDown : Minus;
  const trendColor = trend === 'up' ? 'text-white' : trend === 'down' ? 'text-neutral-300' : 'text-neutral-500';

  if (loading) {
    return (
      <Card className={cn('overflow-hidden', className)}>
        <CardContent className="p-4 sm:p-6">
          <div className="flex items-start justify-between gap-3 sm:gap-4">
            <div className="flex-1 min-w-0 space-y-2.5">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-28" />
              <Skeleton className="h-3.5 w-20" />
            </div>
            <Skeleton className="h-9 w-9 shrink-0 rounded-lg" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn('group lift-sm animate-rise overflow-hidden transition-all duration-300 hover:border-white/20 hover:shadow-md', className)}>
      <CardContent className="p-4 sm:p-6">
        <div className="flex items-start justify-between gap-3 sm:gap-4">
          <div className="flex-1 min-w-0">
            <p className="text-xs sm:text-sm font-medium text-neutral-400 truncate">{label}</p>
            <p className="mt-1 text-xl sm:text-2xl font-bold text-white break-words">
              {typeof value === 'number' ? <CountUp value={value} format={formatValue} /> : value}
            </p>
            {previousValue !== undefined && changePercentage !== undefined && (
              <div className="mt-2 flex flex-wrap items-center gap-1">
                <TrendIcon className={cn('h-4 w-4 shrink-0', trendColor)} aria-hidden="true" />
                <span className={cn('text-xs sm:text-sm font-medium', trendColor)}>
                  {trend === 'up' ? '+' : ''}{changePercentage.toFixed(1)}%
                </span>
                <span className="text-xs sm:text-sm text-neutral-400">vs last period</span>
              </div>
            )}
          </div>
          {icon && <div className="flex-shrink-0 text-gray-300 transition-transform duration-300 group-hover:scale-110">{icon}</div>}
        </div>
      </CardContent>
    </Card>
  );
}
