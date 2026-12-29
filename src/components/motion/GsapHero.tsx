'use client';

import * as React from 'react';
import gsap from 'gsap';
import { prefersReducedMotion } from '@/lib/motion/capabilities';
import { cn } from '@/lib/utils';
import { useMotionEngine } from './MotionEngineContext';

interface GsapHeroSequenceProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

/**
 * Coordinates the homepage hero text & bottle silhouette entrance into a compact scoped GSAP timeline
 * without hiding LCP hero copy/artwork or running under reduced motion.
 */
export function GsapHeroSequence({ children, className, ...props }: GsapHeroSequenceProps) {
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const { canAnimateHero, canAnimateBottleEntrance, speedScale, intensity } = useMotionEngine();

  React.useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || typeof window === 'undefined') return;
    if (prefersReducedMotion() || !canAnimateHero) return;

    const scale = speedScale || 1;
    const shiftY = intensity === 'subtle' ? 6 : intensity === 'expressive' ? 14 : 10;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        defaults: { ease: 'power3.out', duration: 0.34 * scale },
      });

      const eyebrow = root.querySelector('[data-hero-eyebrow]');
      const copy = root.querySelector('[data-hero-copy]');
      const bottle = root.querySelector('[data-hero-bottle]');
      const cta = root.querySelector('[data-hero-cta]');
      const trust = root.querySelector('[data-hero-trust]');

      if (eyebrow) {
        tl.fromTo(
          eyebrow,
          { opacity: 0, y: shiftY },
          { opacity: 1, y: 0, duration: 0.28 * scale, clearProps: 'transform,opacity' },
          0
        );
      }
      if (copy) {
        // Keep hero copy non-transparent on first paint so H1 text paints without blocking LCP.
        tl.fromTo(
          copy,
          { y: Math.round(shiftY * 0.75) },
          { y: 0, duration: 0.32 * scale, clearProps: 'transform' },
          0.04
        );
      }
      if (bottle && canAnimateBottleEntrance) {
        // Keep opacity: 1 so hero photography LCP renders without delay while gliding subtly into frame.
        tl.fromTo(
          bottle,
          { scale: 0.96, y: 8 },
          { scale: 1, y: 0, duration: 0.44 * scale, clearProps: 'transform' },
          0.03
        );
      }
      if (cta) {
        tl.fromTo(
          cta,
          { opacity: 0, y: shiftY },
          { opacity: 1, y: 0, duration: 0.3 * scale, clearProps: 'transform,opacity' },
          0.08
        );
      }
      if (trust) {
        tl.fromTo(
          trust,
          { opacity: 0, y: shiftY },
          { opacity: 1, y: 0, duration: 0.3 * scale, clearProps: 'transform,opacity' },
          0.12
        );
      }
    }, rootRef);

    return () => ctx.revert();
  }, [canAnimateBottleEntrance, canAnimateHero, intensity, speedScale]);

  return (
    <div ref={rootRef} className={cn(className)} {...props}>
      {children}
    </div>
  );
}
