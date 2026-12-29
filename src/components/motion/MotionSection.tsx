'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import type { ExperienceSectionMotionConfig } from '@/lib/experience/types';
import { resolveTransitionDurationMs } from '@/lib/experience/presets';
import { useMotionEngine } from './MotionEngineContext';

interface MotionSectionProps extends React.HTMLAttributes<HTMLElement> {
  as?: 'section' | 'div';
  motion?: ExperienceSectionMotionConfig;
  children: React.ReactNode;
}

/**
 * Coordinates section-level animation presets (entrance, scroll reveal, background
 * drift, transition timing, and reduced-motion compliance) with global Motion Engine settings.
 */
export function MotionSection({
  as: Tag = 'section',
  motion,
  className,
  style,
  children,
  ...props
}: MotionSectionProps) {
  const { canAnimate, canScrollReveal, canAnimateGradients, capabilities, speedScale } =
    useMotionEngine();
  const ref = React.useRef<HTMLElement | null>(null);
  const [visible, setVisible] = React.useState(false);

  const entrance = motion?.entranceAnimation ?? 'fade-up';
  const scrollAnim = motion?.scrollAnimation ?? 'reveal-once';
  const effectiveIntensity = motion?.intensity ?? 'balanced';
  const respectReduced = motion?.respectReducedMotion !== false;
  const shouldAnimate =
    canAnimate &&
    canScrollReveal &&
    entrance !== 'none' &&
    scrollAnim !== 'none' &&
    effectiveIntensity !== 'off' &&
    !(respectReduced && capabilities.reducedMotion);

  const durationMs = Math.round(
    resolveTransitionDurationMs(
      motion?.transitionSpeed ?? 'normal',
      effectiveIntensity,
      respectReduced,
      capabilities.reducedMotion
    ) * (speedScale || 1)
  );

  React.useEffect(() => {
    const node = ref.current;
    if (!node || !shouldAnimate) {
      const id = window.setTimeout(() => setVisible(true), 0);
      return () => window.clearTimeout(id);
    }

    if (typeof IntersectionObserver === 'undefined') {
      const id = window.setTimeout(() => setVisible(true), 0);
      return () => window.clearTimeout(id);
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -4% 0px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [shouldAnimate]);

  const hiddenTransformClass =
    !shouldAnimate || visible
      ? 'translate-x-0 translate-y-0 scale-100 opacity-100'
      : entrance === 'zoom-soft'
        ? 'scale-[0.985] opacity-90'
        : entrance === 'slide-in'
          ? '-translate-x-3 opacity-90'
          : 'translate-y-4 opacity-90';

  const bgMovement =
    canAnimateGradients && motion?.backgroundMovement === 'aurora-drift'
      ? 'bg-brielle-gradient-animated'
      : '';

  return (
    <Tag
      ref={ref as React.Ref<never>}
      className={cn(
        'transition-[transform,opacity]',
        hiddenTransformClass,
        bgMovement,
        className
      )}
      style={{
        transitionDuration: shouldAnimate ? `${durationMs}ms` : '0ms',
        transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
        ...style,
      }}
      {...props}
    >
      {children}
    </Tag>
  );
}
