'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { useMotionEngine } from './MotionEngineContext';

interface SpotlightCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  spotlightColor?: string;
}

/**
 * ReactBits-inspired cursor spotlight card surface using CSS variables for GPU-friendly
 * pointer hover illumination governed by Motion Engine CTA/microinteraction settings.
 */
export function SpotlightCard({
  children,
  spotlightColor = 'rgba(255, 255, 255, 0.11)',
  className,
  style,
  onPointerMove,
  onPointerLeave,
  ...props
}: SpotlightCardProps) {
  const { canAnimate, canUseCtaMicro, intensity } = useMotionEngine();
  const ref = React.useRef<HTMLDivElement | null>(null);
  const spotlightEnabled = canAnimate && canUseCtaMicro && intensity !== 'off';

  const handleMove = (event: React.PointerEvent<HTMLDivElement>) => {
    onPointerMove?.(event);
    if (!spotlightEnabled || event.pointerType !== 'mouse') return;
    const node = ref.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    node.style.setProperty('--spot-x', `${event.clientX - rect.left}px`);
    node.style.setProperty('--spot-y', `${event.clientY - rect.top}px`);
    node.style.setProperty('--spot-opacity', '1');
  };

  const handleLeave = (event: React.PointerEvent<HTMLDivElement>) => {
    onPointerLeave?.(event);
    ref.current?.style.setProperty('--spot-opacity', '0');
  };

  return (
    <div
      ref={ref}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={cn('spotlight-card relative overflow-hidden', className)}
      style={{ '--spot-color': spotlightColor, ...style } as React.CSSProperties}
      {...props}
    >
      {spotlightEnabled && (
        <div className="spotlight-sheen pointer-events-none absolute inset-0 z-[1]" aria-hidden="true" />
      )}
      <div className="relative z-[2] h-full">{children}</div>
    </div>
  );
}
