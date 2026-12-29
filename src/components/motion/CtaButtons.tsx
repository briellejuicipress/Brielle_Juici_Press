'use client';

import * as React from 'react';
import Link, { type LinkProps } from 'next/link';
import { ArrowRight, Check, Plus, ShoppingCart } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button, type ButtonProps } from '@/components/ui/button';
import { Magnetic } from '@/components/motion/Magnetic';
import {
  emitCartAdded,
  playCtaConfirmPulse,
  useCtaFeedback,
  useReducedMotion,
} from '@/lib/motion/cta';
import { useMotionEngine } from './MotionEngineContext';

export interface CtaButtonProps extends ButtonProps {
  magnetic?: boolean;
  magneticStrength?: number;
}

/**
 * Enhanced CTA button with unified 8-state microinteraction feedback and optional fine-pointer magnetic pull.
 */
export function CtaButton({
  magnetic = false,
  magneticStrength = 6,
  disabled,
  loading,
  state,
  className,
  ...props
}: CtaButtonProps) {
  const reduced = useReducedMotion();
  const { canUseCtaMicro } = useMotionEngine();
  const isBusy = Boolean(loading || state === 'loading');
  const buttonNode = (
    <Button
      disabled={disabled}
      loading={loading}
      state={state}
      className={className}
      {...props}
    />
  );

  if (!magnetic || reduced || !canUseCtaMicro || disabled || isBusy) {
    return buttonNode;
  }

  return (
    <Magnetic strength={magneticStrength} disabled={Boolean(disabled || isBusy)}>
      {buttonNode}
    </Magnetic>
  );
}

interface AddToCartButtonProps {
  productId?: string;
  productName: string;
  quantity?: number;
  stock: number;
  onAdd: () => void | boolean | Promise<void | boolean>;
  added?: boolean;
  iconOnly?: boolean;
  size?: 'sm' | 'default' | 'lg' | 'xl' | 'icon' | 'icon-sm';
  label?: string;
  className?: string;
  showCartIcon?: boolean;
}

/**
 * Standardized Add-to-Cart button across cards, menus, and product detail views.
 * Emits global cart-added feedback so navigation bag badges coordinate smoothly.
 */
export function AddToCartButton({
  productId,
  productName,
  quantity = 1,
  stock,
  onAdd,
  added: controlledAdded,
  iconOnly = false,
  size = 'sm',
  label = 'Add to Cart',
  className,
  showCartIcon = false,
}: AddToCartButtonProps) {
  const buttonRef = React.useRef<HTMLButtonElement | null>(null);
  const feedback = useCtaFeedback({ successHoldMs: 1300 });
  const isOutOfStock = stock <= 0;
  const isAdded = Boolean(controlledAdded || feedback.isSuccess);

  const handleClick = async () => {
    if (isOutOfStock) return;
    const ok = await onAdd();
    if (ok === false) {
      feedback.triggerError();
      return;
    }
    feedback.triggerSuccess();
    playCtaConfirmPulse(buttonRef.current);
    emitCartAdded({ productId, productName, quantity });
  };

  return (
    <Button
      ref={buttonRef}
      type="button"
      variant={isOutOfStock ? 'outline' : isAdded ? 'success' : 'cart'}
      size={iconOnly ? (size === 'icon' ? 'icon' : 'icon-sm') : size}
      disabled={isOutOfStock}
      state={isAdded ? 'success' : feedback.isError ? 'error' : 'idle'}
      showStateIcon={false}
      onClick={() => void handleClick()}
      aria-label={iconOnly ? `Add ${productName} to cart` : undefined}
      className={cn(className)}
    >
      {iconOnly ? (
        isAdded ? (
          <Check className="h-4 w-4 animate-hit-pop" aria-hidden="true" />
        ) : (
          <Plus className="h-4 w-4 transition-transform duration-200 group-hover:scale-110" aria-hidden="true" />
        )
      ) : isOutOfStock ? (
        <span>Out of Stock</span>
      ) : isAdded ? (
        <span className="animate-hit-pop inline-flex items-center gap-1.5">
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{label === 'Add to Cart' ? 'Added' : label}</span>
        </span>
      ) : (
        <span className="inline-flex items-center gap-1.5">
          {showCartIcon ? (
            <ShoppingCart className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:-translate-y-0.5" aria-hidden="true" />
          ) : null}
          <span>{label}</span>
        </span>
      )}
    </Button>
  );
}

interface NavigationCtaLinkProps extends LinkProps {
  children: React.ReactNode;
  variant?: 'primary' | 'outline' | 'nav' | 'checkout' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  showArrow?: boolean;
  magnetic?: boolean;
  className?: string;
  onClick?: React.MouseEventHandler<HTMLAnchorElement>;
  'aria-label'?: string;
  'aria-current'?: React.AriaAttributes['aria-current'];
}

/**
 * Navigation button/link CTA with immediate click feedback, arrow glide, and zero navigation delay.
 */
export function NavigationCtaLink({
  children,
  variant = 'primary',
  size = 'md',
  showArrow = true,
  magnetic = false,
  className,
  ...props
}: NavigationCtaLinkProps) {
  const reduced = useReducedMotion();

  const variantClasses =
    variant === 'primary' || variant === 'checkout'
      ? 'shine rounded-full bg-white text-black font-bold shadow-[0_0_20px_rgba(255,255,255,0.3)] hover:bg-neutral-200 hover:-translate-y-0.5 hover:shadow-[0_10px_32px_-8px_rgba(255,255,255,0.6)]'
      : variant === 'outline'
        ? 'rounded-full border border-white/20 bg-transparent text-white font-medium hover:border-white/45 hover:bg-white/6'
        : variant === 'nav'
          ? 'rounded-full border border-white/12 bg-white/5 text-neutral-200 hover:border-white/30 hover:bg-white/10 hover:text-white'
          : 'rounded-lg bg-transparent text-neutral-300 hover:bg-white/8 hover:text-white';

  const sizeClasses =
    size === 'sm'
      ? 'cta-touch px-4 py-2 text-xs'
      : size === 'lg'
        ? 'cta-touch-always px-8 py-4 text-sm'
        : 'cta-touch-always px-6 py-3 text-sm';

  const linkEl = (
    <Link
      className={cn('cta-base cta-nav group', variantClasses, sizeClasses, className)}
      {...props}
    >
      <span>{children}</span>
      {showArrow && (
        <ArrowRight
          className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-1"
          aria-hidden="true"
        />
      )}
    </Link>
  );

  if (!magnetic || reduced) {
    return linkEl;
  }

  return <Magnetic strength={6}>{linkEl}</Magnetic>;
}

export interface FloatingActionButtonProps
  extends Omit<ButtonProps, 'variant' | 'size'> {
  compact?: boolean;
}

/**
 * Floating Action Button (FAB) adhering to minimum 44x44px touch accessibility guidelines.
 */
export const FloatingActionButton = React.forwardRef<
  HTMLButtonElement,
  FloatingActionButtonProps
>(({ compact = false, className, children, ...props }, ref) => {
  return (
    <Button
      ref={ref}
      type="button"
      variant="fab"
      size={compact ? 'icon' : 'touch'}
      className={cn(
        'rounded-full transition-all duration-200 hover:-translate-y-0.5',
        className
      )}
      {...props}
    >
      {children}
    </Button>
  );
});
FloatingActionButton.displayName = 'FloatingActionButton';
