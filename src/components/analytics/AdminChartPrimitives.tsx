'use client';

import * as React from 'react';
import { AlertCircle, BarChart3, Loader2, RefreshCw } from 'lucide-react';
import { cn, formatCurrency } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export interface ChartTooltipItem {
  name?: string | number;
  value?: number | string;
  color?: string;
  dataKey?: string | number;
}

interface AdminChartTooltipProps {
  active?: boolean;
  payload?: ChartTooltipItem[];
  label?: string | number;
  formatValue?: (value: number, name: string) => string;
  labelFormatter?: (label: string) => string;
}

/**
 * Monochrome Recharts tooltip surface matching the BRIELLE admin design language.
 */
export function AdminChartTooltip({
  active,
  payload,
  label,
  formatValue = (val) => formatCurrency(val),
  labelFormatter,
}: AdminChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  const heading = label != null ? (labelFormatter ? labelFormatter(String(label)) : String(label)) : null;

  return (
    <div className="rounded-xl border border-white/15 bg-[#0c0c0c]/95 px-3 py-2 text-xs text-white shadow-2xl backdrop-blur-md">
      {heading && (
        <p className="mb-1.5 border-b border-white/10 pb-1 text-[11px] font-semibold text-neutral-300">
          {heading}
        </p>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => {
          const name = String(entry.name ?? entry.dataKey ?? 'Value');
          const numeric = Number(entry.value);
          const rendered = Number.isFinite(numeric)
            ? formatValue(numeric, name)
            : String(entry.value ?? '—');
          return (
            <div key={`${name}-${idx}`} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-neutral-400">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: entry.color || '#ffffff' }}
                />
                <span>{name}</span>
              </span>
              <span className="font-mono font-semibold tabular-nums text-white">{rendered}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface AdminChartEmptyProps {
  title?: string;
  subtitle?: string;
  className?: string;
}

/**
 * Honest empty visualization placeholder when a chart series has no datapoints yet.
 */
export function AdminChartEmpty({
  title = 'No chart data in this window',
  subtitle = 'Adjust the date preset or record new activity to populate trends.',
  className,
}: AdminChartEmptyProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-white/[0.02] px-4 py-8 text-center',
        className
      )}
    >
      <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-neutral-400">
        <BarChart3 className="h-4 w-4" />
      </div>
      <p className="text-xs font-semibold text-neutral-300">{title}</p>
      <p className="mt-1 max-w-xs text-[11px] text-neutral-500">{subtitle}</p>
    </div>
  );
}

interface AdminErrorBannerProps {
  message?: string | null;
  onRetry?: () => void;
  className?: string;
}

/**
 * Compact inline alert banner with an optional manual retry trigger.
 */
export function AdminErrorBanner({ message, onRetry, className }: AdminErrorBannerProps) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2.5 text-xs text-neutral-200',
        className
      )}
    >
      <div className="flex items-start gap-2 min-w-0 flex-1">
        <AlertCircle className="h-4 w-4 shrink-0 text-neutral-300 mt-0.5" />
        <span className="break-words">{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="cta-base cta-touch inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-white/15"
        >
          <RefreshCw className="h-3 w-3" />
          <span>Retry</span>
        </button>
      )}
    </div>
  );
}

interface AdminTableSkeletonRowsProps {
  rows?: number;
  cols: number;
}

/**
 * Consistent skeleton rows rendered inside table bodies while data loads.
 */
export function AdminTableSkeletonRows({ rows = 5, cols }: AdminTableSkeletonRowsProps) {
  const widths = ['w-28', 'w-20', 'w-16', 'w-24', 'w-14', 'w-20', 'w-16', 'w-24'];
  return (
    <>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <tr key={`skeleton-row-${rowIndex}`} className="border-b border-white/5">
          {Array.from({ length: cols }).map((__, colIndex) => (
            <td key={`skeleton-cell-${rowIndex}-${colIndex}`} className="py-3.5 px-4">
              <Skeleton className={cn('h-4', widths[(rowIndex + colIndex) % widths.length])} />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

interface AdminConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  busy?: boolean;
  onConfirm: () => void | Promise<void>;
}

/**
 * Accessible confirmation dialog used before destructive administrative operations.
 */
export function AdminConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  busy = false,
  onConfirm,
}: AdminConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-lenis-prevent className="max-w-md border-white/15 bg-[#121212] text-white">
        <DialogHeader>
          <DialogTitle className="text-base font-bold text-white">{title}</DialogTitle>
          <DialogDescription className="text-xs leading-relaxed text-neutral-400">
            {description}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="mt-2 gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => onOpenChange(false)}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={busy}
            onClick={() => void onConfirm()}
            className="bg-white text-black hover:bg-neutral-200 border-transparent font-semibold"
          >
            {busy && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
