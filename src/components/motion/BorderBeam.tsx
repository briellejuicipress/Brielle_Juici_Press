'use client';

import * as React from 'react';
import { isLowPowerDevice, prefersReducedMotion } from '@/lib/motion/capabilities';
import { cn } from '@/lib/utils';
import { useMotionEngine } from './MotionEngineContext';

interface BorderBeamProps {
  className?: string;
  size?: number;
  durationSec?: number;
}

/**
 * ReactBits-inspired restrained border light sweep for select focal storytelling cards.
 * Pauses offscreen and respects global Motion Engine, reduced motion, and low-power guards.
 */
export function BorderBeam({ className, durationSec = 9 }: BorderBeamProps) {
  const { canAnimate, canUseCtaMicro, speedScale, intensity } = useMotionEngine();
  const ref = React.useRef<HTMLDivElement | null>(null);
  const [active, setActive] = React.useState(false);
  const beamAllowed = canAnimate && canUseCtaMicro && intensity !== 'off';
  const scaledDuration = Math.max(3, Math.round((durationSec / (speedScale || 1)) * 10) / 10);

  React.useEffect(() => {
    const node = ref.current;
    if (!node || typeof window === 'undefined' || !beamAllowed) return;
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
  }, [beamAllowed]);

  if (!beamAllowed) return null;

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
            '--beam-duration': `${scaledDuration}s`,
            animationPlayState: active ? 'running' : 'paused',
          } as React.CSSProperties
        }
      />
    </div>
  );
}
