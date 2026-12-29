'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';

export function CursorGlow() {
  const pathname = usePathname();
  const ref = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (pathname.startsWith('/admin')) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    const target = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const current = { ...target };
    let frame = 0;
    let active = false;
    let currentOpacity = 0;

    const stopLoop = () => {
      if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    };

    const render = () => {
      frame = 0;
      if (document.hidden) return;

      const dx = target.x - current.x;
      const dy = target.y - current.y;
      const targetOpacity = active ? 1 : 0;
      const dOpacity = targetOpacity - currentOpacity;

      current.x += dx * 0.1;
      current.y += dy * 0.1;
      currentOpacity += dOpacity * 0.12;

      const settled =
        Math.abs(dx) < 0.25 &&
        Math.abs(dy) < 0.25 &&
        Math.abs(dOpacity) < 0.015;

      if (settled) {
        current.x = target.x;
        current.y = target.y;
        currentOpacity = targetOpacity;
      }

      if (ref.current) {
        ref.current.style.transform = `translate3d(${current.x - 300}px, ${current.y - 300}px, 0)`;
        ref.current.style.opacity = String(currentOpacity);
      }

      if (!settled) {
        frame = requestAnimationFrame(render);
      }
    };

    const scheduleRender = () => {
      if (!frame && !document.hidden) {
        frame = requestAnimationFrame(render);
      }
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      target.x = event.clientX;
      target.y = event.clientY;
      active = true;
      scheduleRender();
    };

    const onLeave = () => {
      active = false;
      scheduleRender();
    };

    const onVisibility = () => {
      if (document.hidden) stopLoop();
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerleave', onLeave);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      stopLoop();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [pathname]);

  if (pathname.startsWith('/admin')) return null;

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-[1] h-[600px] w-[600px] rounded-full opacity-0 mix-blend-screen will-change-transform"
      style={{
        background:
          'radial-gradient(circle, rgba(163, 230, 53, 0.085) 0%, rgba(255, 255, 255, 0.045) 35%, transparent 68%)',
      }}
    />
  );
}
