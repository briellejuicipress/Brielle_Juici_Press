import * as React from 'react';
import { Slot, Slottable } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { AlertCircle, Check, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { CtaActionState } from '@/lib/motion/cta';

const buttonVariants = cva(
  'cta-base cta-state group rounded-xl text-sm font-semibold disabled:cursor-not-allowed',
  {
    variants: {
      variant: {
        default:
          'bg-white text-black hover:bg-neutral-200 shadow-sm hover:-translate-y-0.5 hover:shadow-[0_8px_24px_-10px_rgba(255,255,255,0.45)]',
        primary:
          'shine bg-white text-black hover:bg-neutral-200 shadow-[0_0_16px_rgba(255,255,255,0.28)] hover:-translate-y-0.5 hover:shadow-[0_10px_28px_-8px_rgba(255,255,255,0.55)]',
        lime:
          'shine bg-white text-black hover:bg-neutral-200 shadow-[0_0_16px_rgba(255,255,255,0.28)] hover:-translate-y-0.5 hover:shadow-[0_10px_28px_-8px_rgba(255,255,255,0.55)]',
        secondary:
          'bg-white/10 text-white hover:bg-white/18 border border-white/12 hover:border-white/25',
        outline:
          'border border-white/20 bg-transparent text-white hover:border-white/40 hover:bg-white/8',
        destructive:
          'border border-red-400/25 bg-red-500/15 text-red-100 hover:bg-red-500/25 hover:border-red-400/45 shadow-sm',
        ghost:
          'bg-transparent text-neutral-300 hover:bg-white/8 hover:text-white',
        link:
          'bg-transparent text-white underline-offset-4 hover:underline',
        success:
          'bg-white text-black hover:bg-neutral-200 border border-white shadow-[0_0_20px_rgba(255,255,255,0.4)]',
        nav:
          'rounded-full border border-white/12 bg-white/5 text-neutral-200 hover:border-white/30 hover:bg-white/12 hover:text-white',
        cart:
          'shine bg-white text-black hover:bg-neutral-200 shadow-[0_0_14px_rgba(255,255,255,0.25)] hover:shadow-[0_8px_22px_-8px_rgba(255,255,255,0.5)]',
        checkout:
          'shine rounded-full bg-white text-black font-extrabold hover:bg-neutral-200 shadow-[0_0_24px_rgba(255,255,255,0.35)] hover:-translate-y-0.5 hover:shadow-[0_12px_32px_-8px_rgba(255,255,255,0.65)]',
        admin:
          'bg-white/8 border border-white/12 text-neutral-100 hover:bg-white/14 hover:border-white/25 hover:text-white',
        fab:
          'rounded-full border border-white/20 bg-[#0b0b0b]/95 text-white shadow-[0_14px_34px_-10px_rgba(0,0,0,0.95)] backdrop-blur-xl hover:border-white/45 hover:bg-[#161616]',
      },
      size: {
        default: 'min-h-[44px] px-4 py-2',
        sm: 'cta-touch min-h-[44px] sm:min-h-0 sm:h-9 rounded-lg px-3 text-xs',
        lg: 'min-h-[44px] h-11 rounded-xl px-6 text-sm sm:text-base',
        xl: 'min-h-[48px] h-12 rounded-xl px-8 text-base',
        touch: 'min-h-[44px] min-w-[44px] px-5 py-2.5 text-sm',
        icon: 'h-11 w-11 p-0',
        'icon-sm': 'cta-touch cta-touch-square h-11 w-11 sm:h-9 sm:w-9 p-0',
        'icon-lg': 'h-12 w-12 p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
  state?: CtaActionState;
  loadingLabel?: string;
  successLabel?: string;
  errorLabel?: string;
  showStateIcon?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      asChild = false,
      loading = false,
      state,
      loadingLabel,
      successLabel,
      errorLabel,
      showStateIcon = true,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    const Comp = asChild ? Slot : 'button';
    const resolvedState: CtaActionState = loading ? 'loading' : (state ?? 'idle');
    const isLoading = resolvedState === 'loading';
    const isSuccess = resolvedState === 'success';
    const isError = resolvedState === 'error';

    const stateContent = isLoading
      ? (loadingLabel ?? children)
      : isSuccess && successLabel
        ? successLabel
        : isError && errorLabel
          ? errorLabel
          : children;

    return (
      <Comp
        className={cn(
          buttonVariants({ variant, size }),
          isError && !variant?.includes('destructive') && 'border-red-400/60',
          className
        )}
        ref={ref}
        disabled={disabled || isLoading}
        aria-busy={isLoading || undefined}
        data-cta-state={resolvedState}
        {...props}
      >
        {!asChild && showStateIcon && isLoading && (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
        )}
        {!asChild && showStateIcon && isSuccess && (
          <Check className="h-4 w-4 shrink-0 animate-hit-pop" aria-hidden="true" />
        )}
        {!asChild && showStateIcon && isError && (
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        )}
        <Slottable>{stateContent}</Slottable>
      </Comp>
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
