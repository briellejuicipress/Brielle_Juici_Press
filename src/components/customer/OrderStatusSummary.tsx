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
    { label: 'Pending', value: summary.pending, icon: Clock, accent: 'text-[#84CC16]', border: 'hover:border-[#84CC16]/30' },
    { label: 'Preparing', value: summary.preparing, icon: Package, accent: 'text-[#84CC16]', border: 'hover:border-[#84CC16]/30' },
    { label: 'Out for Delivery', value: summary.outForDelivery, icon: Truck, accent: 'text-[#22C55E]', border: 'hover:border-[#22C55E]/30' },
    { label: 'Delivered', value: summary.delivered, icon: CheckCircle2, accent: 'text-[#22C55E]', border: 'hover:border-[#22C55E]/35' },
  ];

  return (
    <div className={cn('grid grid-cols-2 gap-3 sm:grid-cols-4', className)}>
      {cards.map(({ label, value, icon: Icon, accent, border }) => (
        <div
          key={label}
          className={cn(
            'rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition-all duration-300 hover:-translate-y-0.5 hover:bg-white/[0.06]',
            border
          )}
        >
          <div className={cn('flex items-center gap-2', accent)}>
            <Icon className="h-4 w-4" />
            <span className="text-xs font-medium text-neutral-300">{label}</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-white">{value}</p>
        </div>
      ))}
    </div>
  );
}
