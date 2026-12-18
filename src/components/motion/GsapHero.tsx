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
          { opacity: 0, y: 14 },
          { opacity: 1, y: 0, duration: 0.5, clearProps: 'transform,opacity' },
          0
        );
      }
      if (copy) {
        tl.fromTo(
          copy,
          { opacity: 0, y: 16 },
          { opacity: 1, y: 0, clearProps: 'transform,opacity' },
          0.14
        );
      }
      if (cta) {
        tl.fromTo(
          cta,
          { opacity: 0, y: 14 },
          { opacity: 1, y: 0, duration: 0.58, clearProps: 'transform,opacity' },
          0.22
        );
      }
      if (trust) {
        tl.fromTo(
          trust,
          { opacity: 0, y: 14 },
          { opacity: 1, y: 0, duration: 0.56, clearProps: 'transform,opacity' },
          0.3
        );
      }
      if (showcase) {
        tl.fromTo(
          showcase,
          { opacity: 0, scale: 0.96, y: 18 },
          { opacity: 1, scale: 1, y: 0, duration: 0.8, clearProps: 'transform,opacity' },
          0.12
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
