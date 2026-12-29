import * as React from 'react';
import { cn } from '@/lib/utils';

const badgeVariants = {
  default: 'bg-white/10 text-white border border-white/15',
  secondary: 'bg-white/5 text-neutral-300 border border-white/10',
  destructive: 'bg-white/15 text-white border border-white/20',
  success: 'bg-white text-black border border-white',
  warning: 'bg-white/10 text-neutral-200 border border-white/15',
  info: 'bg-white/5 text-neutral-300 border border-white/10',
  lime: 'bg-white text-black border border-white',
  outline: 'border border-white/20 bg-transparent text-white',
  limeOutline: 'border border-white/20 bg-transparent text-white',
};

export type BadgeVariant = keyof typeof badgeVariants;

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = 'default', ...props }, ref) => {
    return (
      <span
        ref={ref}
        className={cn(
          'inline-flex items-center rounded-[var(--bjp-radius-badge,9999px)] px-2.5 py-0.5 text-xs font-medium transition-colors',
          badgeVariants[variant],
          className
        )}
        {...props}
      />
    );
  }
);
Badge.displayName = 'Badge';

export { Badge };
