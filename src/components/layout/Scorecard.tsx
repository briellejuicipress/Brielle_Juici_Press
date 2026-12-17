'use client';

import * as React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { cn, formatCurrency, formatNumber, formatPercentage } from '@/lib/utils';
import { evaluateScorecard } from '@/lib/analytics/metrics';
import { TrendingUp, TrendingDown, AlertCircle, CheckCircle } from 'lucide-react';
import { CountUp } from '@/components/motion/CountUp';

type ScorecardStatus = 'On Track' | 'Needs Attention' | 'Below Target' | 'Exceeding Target';

interface ScorecardProps {
  label: string;
  value: number;
  target: number;
  unit?: string;
  format?: 'currency' | 'number' | 'percentage';
  trend?: 'up' | 'down' | 'neutral';
  changePercentage?: number;
  status?: ScorecardStatus;
  className?: string;
  metricKey?: string;
  period?: string;
  lowerIsBetter?: boolean;
  onTargetSaved?: (target: number) => void;
}

export function Scorecard({
  label,
  value,
  target,
  unit = '',
  format = 'number',
  trend = 'neutral',
  changePercentage,
  status,
  className,
  metricKey,
  period = '7d',
  lowerIsBetter = false,
  onTargetSaved,
}: ScorecardProps) {
  const [targetDraftState, setTargetDraftState] = React.useState({ target, value: String(target) });
  const [savingTarget, setSavingTarget] = React.useState(false);
  const [targetError, setTargetError] = React.useState<string | null>(null);

  const targetDraft = targetDraftState.target === target ? targetDraftState.value : String(target);
  const { progress: progressPercentage, status: calculatedStatus } = evaluateScorecard({
    actual: value,
    target,
    lowerIsBetter,
  });

  const formatValue = (val: number) => {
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

  const resolvedStatus = status ?? calculatedStatus;

  const getStatusConfig = () => {
    switch (resolvedStatus) {
      case 'Exceeding Target':
        return {
          label: 'Exceeding Target',
          color: 'text-black bg-white border border-white/20',
          icon: CheckCircle,
        };
      case 'On Track':
        return {
          label: 'On Track',
          color: 'text-white bg-white/15 border border-white/20',
          icon: TrendingUp,
        };
      case 'Needs Attention':
        return {
          label: 'Needs Attention',
          color: 'text-neutral-200 bg-white/10 border border-white/15',
          icon: AlertCircle,
        };
      case 'Below Target':
        return {
          label: 'Below Target',
          color: 'text-neutral-400 bg-white/5 border border-white/10',
          icon: TrendingDown,
        };
    }
  };

  const saveTarget = async () => {
    const nextTarget = Number(targetDraft);
    if (!metricKey || !Number.isFinite(nextTarget) || nextTarget <= 0 || nextTarget === target) return;
    setSavingTarget(true);
    setTargetError(null);
    try {
      const response = await fetch('/api/admin/analytics/scorecards', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          metricKey,
          target: nextTarget,
          label,
          unit,
          lowerIsBetter,
          period,
        }),
      });
      if (!response.ok) throw new Error('Unable to save target');
      onTargetSaved?.(nextTarget);
    } catch {
      setTargetError('Unable to save target');
    } finally {
      setSavingTarget(false);
    }
  };

  const { label: statusLabel, color: statusColor, icon: StatusIcon } = getStatusConfig();
  const TrendIcon = trend === 'up' ? TrendingUp : trend === 'down' ? TrendingDown : null;
  const trendColor = trend === 'up' ? 'text-white' : trend === 'down' ? 'text-white' : 'text-neutral-500';

  return (
    <Card className={cn('group lift-sm animate-rise overflow-hidden transition-shadow hover:shadow-md', className)}>
      <CardContent className="p-4 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
          <div className="flex-1 min-w-0">
            <p className="text-xs sm:text-sm font-medium text-neutral-400 truncate">{label}</p>
            <div className="mt-1 flex flex-wrap items-baseline gap-2">
              <p className="text-xl sm:text-2xl font-bold text-white break-words"><CountUp value={value} format={formatValue} /></p>
              {unit && <span className="text-xs sm:text-sm text-neutral-400">{unit}</span>}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <StatusIcon className={cn('h-4 w-4 shrink-0', statusColor.replace('bg-', '').replace('text-', ''))} aria-hidden="true" />
              <span className={cn('text-xs sm:text-sm font-medium px-2 py-0.5 rounded-full whitespace-nowrap', statusColor)}>
                {statusLabel}
              </span>
              {changePercentage !== undefined && TrendIcon && (
                <span className={cn('text-xs sm:text-sm font-medium whitespace-nowrap', trendColor)}>
                  <TrendIcon className="h-3.5 w-3.5 inline" aria-hidden="true" />
                  {trend === 'up' ? '+' : ''}{changePercentage.toFixed(1)}%
                </span>
              )}
            </div>
          </div>
          <div className="w-full sm:w-28 flex-shrink-0">
            {metricKey ? (
              <label className="text-xs text-neutral-400 sm:text-right flex sm:block items-center justify-between gap-2 mb-1.5">
                <span className="shrink-0">Target:</span>
                <input
                  type="number"
                  min={0}
                  step={format === 'currency' ? '1' : '0.1'}
                  value={targetDraft}
                  onChange={(event) => setTargetDraftState({ target, value: event.target.value })}
                  onBlur={saveTarget}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') event.currentTarget.blur();
                  }}
                  disabled={savingTarget}
                  className="w-24 sm:w-full bg-transparent text-right text-white focus:outline-none border-b border-white/10 focus:border-white/40 pb-0.5"
                />
              </label>
            ) : (
              <p className="text-xs text-neutral-400 sm:text-right mb-1.5 break-words">Target: {formatValue(target)}</p>
            )}
            {targetError && <p className="text-[10px] text-neutral-400 sm:text-right mb-1">{targetError}</p>}
            <Progress value={progressPercentage} className="h-2" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
