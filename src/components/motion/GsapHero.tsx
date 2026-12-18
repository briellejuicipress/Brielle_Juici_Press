'use client';

import * as React from 'react';
import gsap from 'gsap';
import { prefersReducedMotion } from '@/lib/motion/capabilities';
import { cn } from '@/lib/utils';

interface GsapHeroSequenceProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

/**
 * Coordinates the homepage hero entrance into a single scoped GSAP timeline so headline,
 * supporting copy, CTAs, trust icons, and showcase imagery enter in crisp unison.
 */
export function GsapHeroSequence({ children, className, ...props }: GsapHeroSequenceProps) {
  const rootRef = React.useRef<HTMLDivElement | null>(null);

  React.useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || typeof window === 'undefined') return;
    if (prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        defaults: { ease: 'power3.out', duration: 0.68 },
      });

      const eyebrow = root.querySelector('[data-hero-eyebrow]');
      const copy = root.querySelector('[data-hero-copy]');
      const cta = root.querySelector('[data-hero-cta]');
      const trust = root.querySelector('[data-hero-trust]');
      const showcase = root.querySelector('[data-hero-showcase]');
      const badges = gsap.utils.toArray<HTMLElement>('[data-hero-badge]', root);

      if (eyebrow) {
        tl.fromTo(
          eyebrow,
          { opacity: 0, y: 12 },
          { opacity: 1, y: 0, duration: 0.45, clearProps: 'transform,opacity' },
          0
        );
      }
      if (copy) {
        // Keep hero copy non-transparent on first paint so H1 text paints without blocking LCP.
        tl.fromTo(
          copy,
          { y: 10 },
          { y: 0, duration: 0.55, clearProps: 'transform' },
          0.06
        );
      }
      if (cta) {
        tl.fromTo(
          cta,
          { opacity: 0, y: 12 },
          { opacity: 1, y: 0, duration: 0.5, clearProps: 'transform,opacity' },
          0.16
        );
      }
      if (trust) {
        tl.fromTo(
          trust,
          { opacity: 0, y: 12 },
          { opacity: 1, y: 0, duration: 0.5, clearProps: 'transform,opacity' },
          0.24
        );
      }
      if (showcase) {
        // Animate transform only so priority hero bottle image can record LCP immediately.
        tl.fromTo(
          showcase,
          { scale: 0.97, y: 14 },
          { scale: 1, y: 0, duration: 0.65, clearProps: 'transform' },
          0.08
        );
      }
      if (badges.length > 0) {
        tl.fromTo(
          badges,
          { opacity: 0, y: 10 },
          {
            opacity: 1,
            y: 0,
            stagger: 0.08,
            duration: 0.45,
            clearProps: 'transform,opacity',
          },
          0.42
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
