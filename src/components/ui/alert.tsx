import * as React from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export type AlertVariant = 'default' | 'destructive' | 'success' | 'warning' | 'info' | 'lime';

const Alert = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement> & { variant?: AlertVariant }>(
  ({ className, variant = 'default', ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        'relative w-full rounded-lg border p-4 [&>svg~*]:pl-7 [&>svg+div]:translate-y-[-3px] [&>svg]:absolute [&>svg]:left-4 [&>svg]:top-4 [&>svg]:text-current',
        {
          'bg-white/5 text-white border-white/10': variant === 'default',
          'bg-white text-black border-white': variant === 'destructive',
          'bg-white/10 text-white border-white/25': variant === 'success',
          'bg-white/5 text-neutral-200 border-white/15': variant === 'warning',
          'bg-white/5 text-neutral-300 border-white/10': variant === 'info',
          'bg-white/10 text-white border-white/20': variant === 'lime',
        },
        className
      )}
      role="alert"
      {...props}
    />
  )
);
Alert.displayName = 'Alert';

const AlertTitle = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLHeadingElement>>(
  ({ className, ...props }, ref) => (
    <h5
      ref={ref}
      className={cn('mb-1 font-medium leading-none tracking-tight', className)}
      {...props}
    />
  )
);
AlertTitle.displayName = 'AlertTitle';

const AlertDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('text-sm [&_p]:leading-relaxed', className)}
    {...props}
  />
));
AlertDescription.displayName = 'AlertDescription';

const AlertAction = React.forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement>>(
  ({ className, ...props }, ref) => (
    <button
      ref={ref}
      className={cn('absolute right-4 top-4 rounded-sm opacity-70 ring-offset-[#050508] transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-neutral-400 focus:ring-offset-2', className)}
      {...props}
    >
      <X className="h-4 w-4" />
      <span className="sr-only">Dismiss</span>
    </button>
  )
);
AlertAction.displayName = 'AlertAction';

export { Alert, AlertTitle, AlertDescription, AlertAction };
