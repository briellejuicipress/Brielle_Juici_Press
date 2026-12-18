'use client';

import * as React from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefersReducedMotion } from '@/lib/motion/capabilities';
import { cn } from '@/lib/utils';

let pluginRegistered = false;

function ensureGsapPlugin() {
  if (!pluginRegistered) {
    gsap.registerPlugin(ScrollTrigger);
    pluginRegistered = true;
  }
}

interface GsapStaggerProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  itemSelector?: string;
  stagger?: number;
  yOffset?: number;
  duration?: number;
  once?: boolean;
}

/**
 * Scroll-triggered stagger container powered by GSAP with automatic React context cleanup,
 *ScrollTrigger refresh calibration, and zero movement under prefers-reduced-motion.
 */
export function GsapStagger({
  children,
  itemSelector = '[data-gsap-item]',
  stagger = 0.08,
  yOffset = 22,
  duration = 0.72,
  once = true,
  className,
  ...props
}: GsapStaggerProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);

  React.useLayoutEffect(() => {
    const root = containerRef.current;
    if (!root || typeof window === 'undefined') return;
    if (prefersReducedMotion()) return;

    ensureGsapPlugin();

    const ctx = gsap.context(() => {
      const items = gsap.utils.toArray<HTMLElement>(itemSelector, root);
      if (items.length === 0) return;

      gsap.fromTo(
        items,
        { opacity: 0, y: yOffset },
        {
          opacity: 1,
          y: 0,
          duration,
          stagger,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: root,
            start: 'top 86%',
            once,
          },
        }
      );
    }, containerRef);

    const raf = requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });

    return () => {
      cancelAnimationFrame(raf);
      ctx.revert();
    };
  }, [duration, itemSelector, once, stagger, yOffset]);

  return (
    <div ref={containerRef} className={cn(className)} {...props}>
      {children}
    </div>
  );
}

interface GsapParallaxProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  yRange?: number;
  idleFloat?: boolean;
}

/**
 * Gentle GPU-composited scroll parallax + subtle idle levitation for showcase imagery.
 */
export function GsapParallax({
  children,
  yRange = 18,
  idleFloat = false,
  className,
  ...props
}: GsapParallaxProps) {
  const ref = React.useRef<HTMLDivElement | null>(null);

  React.useLayoutEffect(() => {
    const node = ref.current;
    if (!node || typeof window === 'undefined') return;
    if (prefersReducedMotion()) return;
    if (!window.matchMedia('(min-width: 1024px)').matches) return;

    ensureGsapPlugin();

    let floatTween: gsap.core.Tween | null = null;
    let isVisible = true;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        node,
        { y: -yRange * 0.35 },
        {
          y: yRange,
          ease: 'none',
          scrollTrigger: {
            trigger: node,
            start: 'top 85%',
            end: 'bottom top',
            scrub: 0.75,
          },
        }
      );

      if (idleFloat) {
        const inner = node.firstElementChild;
        if (inner) {
          floatTween = gsap.to(inner, {
            y: -7,
            duration: 3.4,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
          });
        }
      }
    }, ref);

    const syncFloat = () => {
      if (!floatTween) return;
      if (isVisible && !document.hidden) floatTween.resume();
      else floatTween.pause();
    };

    const observer =
      idleFloat && typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            ([entry]) => {
              isVisible = entry.isIntersecting;
              syncFloat();
            },
            { threshold: 0.05 }
          )
        : null;
    observer?.observe(node);
    document.addEventListener('visibilitychange', syncFloat);

    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', syncFloat);
      ctx.revert();
    };
  }, [idleFloat, yRange]);

  return (
    <div ref={ref} className={cn(className)} {...props}>
      {children}
    </div>
  );
}

interface GsapGalleryStageProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  transitionKey: string;
}

/**
 * Scoped GSAP transition container for gallery mode switches, promotional card swaps,
 * and modal/drawer inner step reveals without disturbing outer Radix portal lifecycles.
 */
export function GsapGalleryStage({
  children,
  transitionKey,
  className,
  ...props
}: GsapGalleryStageProps) {
  const stageRef = React.useRef<HTMLDivElement | null>(null);
  const firstRender = React.useRef(true);

  React.useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el || typeof window === 'undefined') return;
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { opacity: 0.5, scale: 0.985 },
        {
          opacity: 1,
          scale: 1,
          duration: 0.38,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
        }
      );
    }, stageRef);

    return () => ctx.revert();
  }, [transitionKey]);

  return (
    <div ref={stageRef} className={cn(className)} {...props}>
      {children}
    </div>
  );
}
