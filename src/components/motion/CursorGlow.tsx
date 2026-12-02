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

    const render = () => {
      current.x += (target.x - current.x) * 0.08;
      current.y += (target.y - current.y) * 0.08;

      if (ref.current) {
        ref.current.style.transform = `translate3d(${current.x - 300}px, ${current.y - 300}px, 0)`;
        ref.current.style.opacity = active ? '1' : '0';
      }
      frame = requestAnimationFrame(render);
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      target.x = event.clientX;
      target.y = event.clientY;
      active = true;
    };

    const onLeave = () => {
      active = false;
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerleave', onLeave);
    frame = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerleave', onLeave);
    };
  }, [pathname]);

  if (pathname.startsWith('/admin')) return null;

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-[1] h-[600px] w-[600px] rounded-full opacity-0 transition-opacity duration-500 mix-blend-screen"
      style={{
        background:
          'radial-gradient(circle, rgba(255, 255, 255,0.10) 0%, rgba(255, 255, 255,0.05) 35%, transparent 68%)',
      }}
    />
  );
}
