'use client';

import * as React from 'react';
import gsap from 'gsap';

export type CtaActionState = 'idle' | 'loading' | 'success' | 'error';

export type CtaPatternVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'destructive'
  | 'icon'
  | 'fab'
  | 'nav'
  | 'submit'
  | 'cart'
  | 'checkout'
  | 'admin';

export const CTA_TIMING = {
  hoverMs: 200,
  pressMs: 120,
  feedbackHoldMs: 1400,
  errorHoldMs: 2200,
  gsapPulseDuration: 0.42,
  easeCss: 'cubic-bezier(0.16, 1, 0.3, 1)',
  easeSpringCss: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
} as const;

export const CART_ADDED_EVENT = 'bjp:cart-added';

export interface CartAddedDetail {
  productId?: string;
  productName: string;
  quantity: number;
}

/**
 * Checks whether the user prefers reduced motion without reading layout properties.
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function subscribeReducedMotion(callback: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => undefined;
  }
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (typeof media.addEventListener === 'function') {
    media.addEventListener('change', callback);
    return () => media.removeEventListener('change', callback);
  }
  media.addListener(callback);
  return () => media.removeListener(callback);
}

/**
 * Subscribes safely to `prefers-reduced-motion: reduce` across SSR and hydration.
 */
export function useReducedMotion(): boolean {
  return React.useSyncExternalStore(
    subscribeReducedMotion,
    prefersReducedMotion,
    () => false
  );
}

/**
 * Emits a global custom event so navigation cart badges react coherently when items are added.
 */
export function emitCartAdded(detail: CartAddedDetail): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<CartAddedDetail>(CART_ADDED_EVENT, { detail }));
}

/**
 * Runs a subtle GPU-composited GSAP confirmation pulse on a trigger or badge target
 * without colliding with CSS hover transitions.
 */
export function playCtaConfirmPulse(target: HTMLElement | null): void {
  if (!target || prefersReducedMotion()) return;
  gsap.killTweensOf(target);
  gsap.fromTo(
    target,
    { scale: 0.96 },
    {
      scale: 1,
      duration: CTA_TIMING.gsapPulseDuration,
      ease: 'back.out(2)',
      clearProps: 'transform',
    }
  );
}

/**
 * Runs a coordinated GSAP pulse on the navigation cart trigger when an item enters the bag.
 */
export function playCartBagFeedback(target: HTMLElement | null): void {
  if (!target || prefersReducedMotion()) return;
  gsap.killTweensOf(target);
  const tl = gsap.timeline();
  tl.to(target, {
    scale: 1.12,
    y: -2,
    duration: 0.16,
    ease: 'power2.out',
  }).to(target, {
    scale: 1,
    y: 0,
    duration: 0.28,
    ease: 'back.out(2.2)',
    clearProps: 'transform',
  });
}

/**
 * Tracks interactive CTA async execution across default/loading/success/error states,
 * prevents duplicate triggers while loading, and cleans up feedback reset timers on unmount.
 */
export function useCtaFeedback(options?: {
  successHoldMs?: number;
  errorHoldMs?: number;
}) {
  const successHoldMs = options?.successHoldMs ?? CTA_TIMING.feedbackHoldMs;
  const errorHoldMs = options?.errorHoldMs ?? CTA_TIMING.errorHoldMs;
  const [state, setState] = React.useState<CtaActionState>('idle');
  const timerRef = React.useRef<number | null>(null);
  const mountedRef = React.useRef(true);

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const clearScheduledReset = React.useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const scheduleReset = React.useCallback(
    (delayMs: number) => {
      clearScheduledReset();
      if (delayMs <= 0 || typeof window === 'undefined') return;
      timerRef.current = window.setTimeout(() => {
        if (mountedRef.current) setState('idle');
      }, delayMs);
    },
    [clearScheduledReset]
  );

  const reset = React.useCallback(() => {
    clearScheduledReset();
    if (mountedRef.current) setState('idle');
  }, [clearScheduledReset]);

  const triggerSuccess = React.useCallback(
    (holdMs = successHoldMs) => {
      clearScheduledReset();
      if (mountedRef.current) {
        setState('success');
        scheduleReset(holdMs);
      }
    },
    [clearScheduledReset, scheduleReset, successHoldMs]
  );

  const triggerError = React.useCallback(
    (holdMs = errorHoldMs) => {
      clearScheduledReset();
      if (mountedRef.current) {
        setState('error');
        scheduleReset(holdMs);
      }
    },
    [clearScheduledReset, errorHoldMs, scheduleReset]
  );

  const run = React.useCallback(
    async <T,>(action: () => Promise<T> | T): Promise<T | undefined> => {
      if (state === 'loading') return undefined;
      clearScheduledReset();
      setState('loading');
      try {
        const result = await action();
        if (!mountedRef.current) return result;
        if (result === false) {
          setState('error');
          scheduleReset(errorHoldMs);
        } else {
          setState('success');
          scheduleReset(successHoldMs);
        }
        return result;
      } catch {
        if (mountedRef.current) {
          setState('error');
          scheduleReset(errorHoldMs);
        }
        return undefined;
      }
    },
    [clearScheduledReset, errorHoldMs, scheduleReset, state, successHoldMs]
  );

  return {
    state,
    isLoading: state === 'loading',
    isSuccess: state === 'success',
    isError: state === 'error',
    setState,
    triggerSuccess,
    triggerError,
    reset,
    run,
  };
}
