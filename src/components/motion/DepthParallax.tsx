'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { useMotionEngine } from './MotionEngineContext';

interface DepthParallaxProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  depth?: number;
  maxShiftPx?: number;
}

/**
 * Lightweight, GPU-only subtle vertical parallax container.
 * Suspends RAF automatically when out of view or under mobile/reduced-motion/low-power modes.
 */
export function DepthParallax({
  children,
  depth = 18,
  maxShiftPx = 28,
  className,
  style,
  ...props
}: DepthParallaxProps) {
  const { canParallax, intensity } = useMotionEngine();
  const ref = React.useRef<HTMLDivElement | null>(null);
  const [shiftY, setShiftY] = React.useState(0);

  const scale = intensity === 'expressive' ? 1.25 : intensity === 'subtle' ? 0.55 : 1;
  const effectiveDepth = Math.min(maxShiftPx, Math.round(depth * scale));

  React.useEffect(() => {
    const node = ref.current;
    if (!node || !canParallax || typeof window === 'undefined') {
      const id = window.setTimeout(() => setShiftY(0), 0);
      return () => window.clearTimeout(id);
    }

    let inView = false;
    let frameId = 0;

    const updateShift = () => {
      frameId = 0;
      if (!inView || !ref.current) return;
      const rect = ref.current.getBoundingClientRect();
      const viewportH = window.innerHeight || 800;
      const progress = (rect.top + rect.height / 2 - viewportH / 2) / viewportH;
      const clamped = Math.max(-1, Math.min(1, progress));
      setShiftY(Math.round(clamped * effectiveDepth * -10) / 10);
    };

    const scheduleUpdate = () => {
      if (!inView || frameId) return;
      frameId = requestAnimationFrame(updateShift);
    };

    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            ([entry]) => {
              inView = entry.isIntersecting;
              if (inView) scheduleUpdate();
            },
            { threshold: 0.01, rootMargin: '120px 0px' }
          )
        : null;
    observer?.observe(node);

    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    return () => {
      if (frameId) cancelAnimationFrame(frameId);
      observer?.disconnect();
      window.removeEventListener('scroll', scheduleUpdate);
    };
  }, [canParallax, effectiveDepth]);

  return (
    <div
      ref={ref}
      className={cn('will-change-transform transition-transform duration-150 ease-out', className)}
      style={{
        transform: canParallax ? `translate3d(0, ${shiftY}px, 0)` : undefined,
        ...style,
      }}
      {...props}
    >
      {children}
    </div>
  );
}
