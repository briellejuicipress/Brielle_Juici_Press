'use client';

import * as React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '@/lib/utils';

interface SplitTextProps {
  text: string;
  className?: string;
  delay?: number;
  stagger?: number;
  as?: 'h1' | 'h2' | 'h3' | 'p' | 'span';
}

/**
 * ReactBits-inspired word-stagger headline reveal that respects prefers-reduced-motion
 * and exposes clean accessible text via aria-label.
 */
export function SplitText({
  text,
  className,
  delay = 0,
  stagger = 0.03,
  as: Tag = 'span',
}: SplitTextProps) {
  const prefersReduced = useReducedMotion();
  const words = React.useMemo(() => text.trim().split(/\s+/), [text]);

  if (prefersReduced) {
    return <Tag className={className}>{text}</Tag>;
  }

  return (
    <Tag className={cn('inline', className)}>
      <span className="sr-only">{text}</span>
      {words.map((word, idx) => (
        <React.Fragment key={`${word}-${idx}`}>
          <span
            aria-hidden="true"
            className="inline-block overflow-hidden align-bottom"
          >
            <motion.span
              className="inline-block"
              initial={{ y: '105%' }}
              animate={{ y: '0%' }}
              transition={{
                duration: 0.32,
                delay: delay + idx * stagger,
                ease: [0.16, 1, 0.3, 1],
              }}
            >
              {word}
            </motion.span>
          </span>
          {idx < words.length - 1 ? ' ' : ''}
        </React.Fragment>
      ))}
    </Tag>
  );
}
