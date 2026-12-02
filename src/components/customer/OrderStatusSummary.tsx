'use client';

import * as React from 'react';
import { CheckCircle2, Clock, Package, Truck } from 'lucide-react';
import type { CustomerOrderSummary } from '@/lib/commerce/types';
import { cn } from '@/lib/utils';

interface OrderStatusSummaryProps {
  summary: CustomerOrderSummary;
  className?: string;
}

export function OrderStatusSummary({ summary, className }: OrderStatusSummaryProps) {
  const cards = [
    { label: 'Pending', value: summary.pending, icon: Clock },
    { label: 'Preparing', value: summary.preparing, icon: Package },
    { label: 'Out for Delivery', value: summary.outForDelivery, icon: Truck },
    { label: 'Delivered', value: summary.delivered, icon: CheckCircle2 },
  ];

  return (
    <div className={cn('grid grid-cols-2 gap-3 sm:grid-cols-4', className)}>
      {cards.map(({ label, value, icon: Icon }) => (
        <div
          key={label}
          className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/[0.06]"
        >
          <div className="flex items-center gap-2 text-neutral-400">
            <Icon className="h-4 w-4" />
            <span className="text-xs font-medium">{label}</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-white">{value}</p>
        </div>
      ))}
    </div>
  );
}
