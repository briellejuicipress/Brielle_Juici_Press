import * as React from 'react';
import { cn } from '@/lib/utils';

const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          'flex min-h-[44px] h-11 sm:h-10 w-full min-w-0 rounded-[var(--bjp-radius-input,0.5rem)] border border-white/10 bg-[#0b0b0b] px-3 py-2 text-base sm:text-sm text-white ring-offset-[color:var(--bjp-bg-secondary,#050508)] file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-neutral-500 focus-visible:outline-none focus-visible:border-[color:var(--bjp-focus-ring,#a3e635)]/50 focus-visible:ring-2 focus-visible:ring-[color:var(--bjp-focus-ring,#a3e635)]/40 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 transition-colors duration-200',
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';

export { Input };
