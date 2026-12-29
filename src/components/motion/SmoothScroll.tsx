'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useMotionEngine } from './MotionEngineContext';

let scrollTriggerRegistered = false;

function ensureScrollTrigger() {
  if (!scrollTriggerRegistered) {
    gsap.registerPlugin(ScrollTrigger);
    scrollTriggerRegistered = true;
  }
}

function hasNestedScrollContainer(node: Element): boolean {
  let current: Element | null = node;
  while (current && current !== document.body && current !== document.documentElement) {
    const style = window.getComputedStyle(current);
    const overflowY = style.overflowY;
    const isScrollableY =
      (overflowY === 'auto' || overflowY === 'scroll') &&
      current.scrollHeight > current.clientHeight + 1;
    if (isScrollableY) {
      return true;
    }
    current = current.parentElement;
  }
  return false;
}

export function SmoothScroll() {
  const pathname = usePathname();
  const { canUseSmoothDesktopScroll } = useMotionEngine();

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'auto';
    }
    if (pathname.startsWith('/admin') || !canUseSmoothDesktopScroll) return;

    const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const desktopQuery = window.matchMedia(
      '(hover: hover) and (pointer: fine) and (min-width: 1024px)'
    );

    let cleanupLenis: (() => void) | null = null;

    const mountLenis = () => {
      cleanupLenis?.();
      cleanupLenis = null;

      if (reducedQuery.matches || !desktopQuery.matches) {
        return;
      }

      ensureScrollTrigger();

      const htmlEl = document.documentElement;
      const prevScrollBehavior = htmlEl.style.scrollBehavior;
      htmlEl.style.scrollBehavior = 'auto';

      const lenis = new Lenis({
        autoRaf: false,
        duration: 1.05,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        syncTouch: false,
        wheelMultiplier: 0.95,
        prevent: (node) => {
          if (!(node instanceof Element)) return false;
          if (
            node.closest(
              '[data-lenis-prevent], [data-lenis-prevent-wheel], [role="dialog"], [data-radix-popper-content-wrapper], .driver-popover'
            )
          ) {
            return true;
          }
          return hasNestedScrollContainer(node);
        },
      });

      let rafId = 0;
      let settleTimer: number | null = null;
      let ticking = false;

      const onScroll = () => {
        ScrollTrigger.update();
      };
      lenis.on('scroll', onScroll);

      const stopLoop = () => {
        ticking = false;
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      };

      const step = (now: number) => {
        rafId = 0;
        if (!ticking || document.hidden) {
          stopLoop();
          return;
        }
        lenis.raf(now);
        const moving = lenis.isScrolling !== false || Math.abs(lenis.velocity) > 0.01;
        if (moving) {
          if (settleTimer) {
            window.clearTimeout(settleTimer);
            settleTimer = null;
          }
          rafId = requestAnimationFrame(step);
        } else {
          if (!settleTimer) {
            settleTimer = window.setTimeout(() => {
              settleTimer = null;
              stopLoop();
            }, 140);
          }
          rafId = requestAnimationFrame(step);
        }
      };

      const wakeLoop = () => {
        if (settleTimer) {
          window.clearTimeout(settleTimer);
          settleTimer = null;
        }
        if (!ticking && !document.hidden) {
          ticking = true;
          rafId = requestAnimationFrame(step);
        }
      };

      const unsubscribeVirtualScroll = lenis.on('virtual-scroll', wakeLoop);
      window.addEventListener('wheel', wakeLoop, { passive: true });
      window.addEventListener('scroll', wakeLoop, { passive: true });

      const syncScrollLock = () => {
        const hasOpenDialog =
          document.body.style.overflow === 'hidden' ||
          document.body.hasAttribute('data-scroll-locked') ||
          Boolean(
            document.querySelector(
              '[role="dialog"][data-state="open"], [data-scroll-lock="true"], .driver-active'
            )
          );
        if (hasOpenDialog) {
          lenis.stop();
          stopLoop();
        } else {
          lenis.start();
        }
      };

      const observer = new MutationObserver(syncScrollLock);
      observer.observe(document.body, {
        attributes: true,
        attributeFilter: ['style', 'class', 'data-scroll-locked'],
        childList: true,
        subtree: false,
      });

      const onAnchorClick = (event: MouseEvent) => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) {
          return;
        }
        const target = event.target instanceof Element ? event.target.closest('a[href^="#"]') : null;
        if (!(target instanceof HTMLAnchorElement)) return;
        const hash = target.getAttribute('href');
        if (!hash || hash === '#') return;
        const dest = document.getElementById(hash.slice(1));
        if (!dest) return;
        event.preventDefault();
        wakeLoop();
        lenis.scrollTo(dest, { offset: -72 });
      };
      document.addEventListener('click', onAnchorClick);

      const refreshTimer = window.setTimeout(() => {
        ScrollTrigger.refresh();
      }, 260);

      cleanupLenis = () => {
        window.clearTimeout(refreshTimer);
        if (settleTimer) window.clearTimeout(settleTimer);
        stopLoop();
        unsubscribeVirtualScroll?.();
        window.removeEventListener('wheel', wakeLoop);
        window.removeEventListener('scroll', wakeLoop);
        document.removeEventListener('click', onAnchorClick);
        observer.disconnect();
        lenis.off('scroll', onScroll);
        lenis.destroy();
        htmlEl.style.scrollBehavior = prevScrollBehavior;
      };
    };

    mountLenis();

    const handleMediaChange = () => mountLenis();
    reducedQuery.addEventListener('change', handleMediaChange);
    desktopQuery.addEventListener('change', handleMediaChange);

    return () => {
      reducedQuery.removeEventListener('change', handleMediaChange);
      desktopQuery.removeEventListener('change', handleMediaChange);
      cleanupLenis?.();
    };
  }, [canUseSmoothDesktopScroll, pathname]);

  return null;
}
