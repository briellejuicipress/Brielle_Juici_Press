'use client';

import * as React from 'react';
import gsap from 'gsap';
import { prefersReducedMotion } from '@/lib/motion/capabilities';
import { cn } from '@/lib/utils';

interface GsapHeroSequenceProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

/**
 * Coordinates the homepage hero text entrance into a compact scoped GSAP timeline
 * without animating the hero bottle showcase visuals.
 */
export function GsapHeroSequence({ children, className, ...props }: GsapHeroSequenceProps) {
  const rootRef = React.useRef<HTMLDivElement | null>(null);

  React.useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || typeof window === 'undefined') return;
    if (prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        defaults: { ease: 'power3.out', duration: 0.32 },
      });

      const eyebrow = root.querySelector('[data-hero-eyebrow]');
      const copy = root.querySelector('[data-hero-copy]');
      const cta = root.querySelector('[data-hero-cta]');
      const trust = root.querySelector('[data-hero-trust]');

      if (eyebrow) {
        tl.fromTo(
          eyebrow,
          { opacity: 0, y: 10 },
          { opacity: 1, y: 0, duration: 0.28, clearProps: 'transform,opacity' },
          0
        );
      }
      if (copy) {
        // Keep hero copy non-transparent on first paint so H1 text paints without blocking LCP.
        tl.fromTo(
          copy,
          { y: 8 },
          { y: 0, duration: 0.32, clearProps: 'transform' },
          0.04
        );
      }
      if (cta) {
        tl.fromTo(
          cta,
          { opacity: 0, y: 10 },
          { opacity: 1, y: 0, duration: 0.3, clearProps: 'transform,opacity' },
          0.08
        );
      }
      if (trust) {
        tl.fromTo(
          trust,
          { opacity: 0, y: 10 },
          { opacity: 1, y: 0, duration: 0.3, clearProps: 'transform,opacity' },
          0.12
        );
      }
    }, rootRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={rootRef} className={cn(className)} {...props}>
      {children}
    </div>
  );
}
