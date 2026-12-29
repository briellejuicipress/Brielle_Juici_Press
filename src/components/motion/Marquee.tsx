'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { useMotionEngine } from './MotionEngineContext';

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
  const { canAnimate, capabilities, speedScale, intensity } = useMotionEngine();
  const animateTrack = canAnimate && intensity !== 'off' && !capabilities.reducedMotion;
  const effectiveDuration = Math.max(8, Math.round(duration / (speedScale || 1)));

  if (!animateTrack) {
    return (
      <div className={cn('px-4 py-1', className)}>
        <div
          className={cn(
            'flex flex-wrap items-center justify-center gap-x-6 gap-y-2',
            itemClassName
          )}
        >
          {items.map((item, index) => (
            <React.Fragment key={index}>
              <span className="whitespace-nowrap">{item}</span>
              {index < items.length - 1 ? separator : null}
            </React.Fragment>
          ))}
        </div>
      </div>
    );
  }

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
        style={{ '--marquee-duration': `${effectiveDuration}s` } as React.CSSProperties}
      >
        {renderRow(false)}
        {renderRow(true)}
      </div>
    </div>
  );
}
