'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { useMotionEngine } from './MotionEngineContext';

interface SplitTextProps {
  text: string;
  className?: string;
  delay?: number;
  stagger?: number;
  as?: 'h1' | 'h2' | 'h3' | 'p' | 'span';
}

/**
 * ReactBits-inspired word-stagger headline reveal with invariant SSR/client DOM markup
 * (zero hydration mismatch), non-blocking LCP opacity, and Motion Engine gating.
 */
export function SplitText({
  text,
  className,
  delay = 0,
  stagger = 0.03,
  as: Tag = 'span',
}: SplitTextProps) {
  const { canAnimateHero, speedScale, intensity } = useMotionEngine();
  const words = React.useMemo(() => text.trim().split(/\s+/), [text]);
  const shouldAnimate = canAnimateHero && intensity !== 'off';
  const mult = 1 / (speedScale || 1);

  return (
    <Tag className={cn('inline', className)}>
      <span className="sr-only">{text}</span>
      {words.map((word, idx) => (
        <React.Fragment key={`${word}-${idx}`}>
          <span
            aria-hidden="true"
            className="inline-block overflow-hidden align-bottom"
          >
            <span
              className={
                shouldAnimate
                  ? 'animate-split-word inline-block motion-reduce:animate-none motion-reduce:transform-none'
                  : 'inline-block'
              }
              style={
                shouldAnimate
                  ? {
                      animationDelay: `${Math.round((delay + idx * stagger) * mult * 1000)}ms`,
                    }
                  : undefined
              }
            >
              {word}
            </span>
          </span>
          {idx < words.length - 1 ? ' ' : ''}
        </React.Fragment>
      ))}
    </Tag>
  );
}
