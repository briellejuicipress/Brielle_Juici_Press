'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

interface MarqueeProps {
  items: React.ReactNode[];
  duration?: number;
  className?: string;
  itemClassName?: string;
  separator?: React.ReactNode;
}

export function Marquee({
  items,
  duration = 32,
  className,
  itemClassName,
  separator = <span className="text-white/70">✦</span>,
}: MarqueeProps) {
  const renderRow = (hidden: boolean) => (
    <div
      className={cn('flex shrink-0 items-center gap-10 pr-10', itemClassName)}
      aria-hidden={hidden || undefined}
    >
      {items.map((item, index) => (
        <React.Fragment key={index}>
          <span className="whitespace-nowrap">{item}</span>
          {separator}
        </React.Fragment>
      ))}
    </div>
  );

  return (
    <div className={cn('marquee', className)}>
      <div
        className="marquee-track"
        style={{ '--marquee-duration': `${duration}s` } as React.CSSProperties}
      >
        {renderRow(false)}
        {renderRow(true)}
      </div>
    </div>
  );
}
