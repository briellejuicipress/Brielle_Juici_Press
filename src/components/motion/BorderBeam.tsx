'use client';

import * as React from 'react';
import { isLowPowerDevice, prefersReducedMotion } from '@/lib/motion/capabilities';
import { cn } from '@/lib/utils';

interface BorderBeamProps {
  className?: string;
  size?: number;
  durationSec?: number;
}

/**
 * ReactBits-inspired restrained border light sweep for select focal storytelling cards.
 * Automatically pauses when scrolled out of view and disables under reduced motion or low-power devices.
 */
export function BorderBeam({ className, durationSec = 9 }: BorderBeamProps) {
  const ref = React.useRef<HTMLDivElement | null>(null);
  const [active, setActive] = React.useState(false);

  React.useEffect(() => {
    const node = ref.current;
    if (!node || typeof window === 'undefined') return;
    if (prefersReducedMotion() || isLowPowerDevice()) return;
    if (typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setActive(entry.isIntersecting);
      },
      { threshold: 0.1 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={cn('pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]', className)}
    >
      <div
        className={cn(
          'border-beam-ring absolute -inset-px rounded-[inherit] opacity-0 transition-opacity duration-500',
          active && 'opacity-70'
        )}
        style={
          {
            '--beam-duration': `${durationSec}s`,
            animationPlayState: active ? 'running' : 'paused',
          } as React.CSSProperties
        }
      />
    </div>
  );
}
