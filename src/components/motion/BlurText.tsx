'use client';

import * as React from 'react';
import { prefersReducedMotion } from '@/lib/motion/capabilities';
import { cn } from '@/lib/utils';
import { useMotionEngine } from './MotionEngineContext';

interface BlurTextProps {
  text: string;
  className?: string;
  as?: 'h1' | 'h2' | 'h3' | 'p' | 'span';
  staggerMs?: number;
  delayMs?: number;
}

/**
 * ReactBits-inspired editorial word reveal combining subtle fade, vertical settle,
 * and brief optical unblur that clears once settled and bypasses under reduced motion or engine off.
 */
export function BlurText({
  text,
  className,
  as: Tag = 'p',
  staggerMs = 45,
  delayMs = 0,
}: BlurTextProps) {
  const { canScrollReveal, speedScale, intensity } = useMotionEngine();
  const ref = React.useRef<HTMLElement | null>(null);
  const [visible, setVisible] = React.useState(false);
  const words = React.useMemo(() => text.trim().split(/\s+/), [text]);
  const shouldAnimate = canScrollReveal && intensity !== 'off';
  const mult = 1 / (speedScale || 1);

  React.useEffect(() => {
    const node = ref.current;
    if (!node || typeof window === 'undefined') return;
    if (!shouldAnimate || prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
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
      { threshold: 0.2 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [shouldAnimate]);

  const isShown = !shouldAnimate || visible;

  return (
    <Tag
      ref={ref as React.Ref<never>}
      className={cn(className)}
    >
      <span className="sr-only">{text}</span>
      {words.map((word, index) => (
        <React.Fragment key={`${word}-${index}`}>
          <span
            aria-hidden="true"
            style={
              shouldAnimate
                ? {
                    transitionDelay: `${Math.round((delayMs + index * staggerMs) * mult)}ms`,
                  }
                : undefined
            }
            className={cn(
              'inline-block',
              shouldAnimate &&
                'transition-[opacity,transform,filter] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]',
              isShown ? 'translate-y-0 opacity-100 blur-0' : 'translate-y-2.5 opacity-0 blur-[5px]'
            )}
          >
            {word}
          </span>
          {index < words.length - 1 ? ' ' : ''}
        </React.Fragment>
      ))}
    </Tag>
  );
}
