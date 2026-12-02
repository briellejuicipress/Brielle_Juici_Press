'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';

export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [progress, setProgress] = React.useState(0);
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    const start = requestAnimationFrame(() => {
      setVisible(true);
      setProgress(12);
    });

    const toSeventy = setTimeout(() => setProgress(72), 140);
    const toFull = setTimeout(() => setProgress(100), 420);
    const hide = setTimeout(() => setVisible(false), 760);
    const reset = setTimeout(() => setProgress(0), 1100);

    return () => {
      cancelAnimationFrame(start);
      clearTimeout(toSeventy);
      clearTimeout(toFull);
      clearTimeout(hide);
      clearTimeout(reset);
    };
  }, [pathname]);

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[2px] origin-left bg-gradient-to-r from-white via-neutral-300 to-white shadow-[0_0_12px_rgba(255, 255, 255,0.8)]"
        style={{
          transform: `scaleX(${progress / 100})`,
          opacity: visible ? 1 : 0,
          transition: 'transform 420ms cubic-bezier(0.22,1,0.36,1), opacity 260ms ease',
        }}
      />
      <div key={pathname} className="animate-page-enter min-h-screen w-full">
        {children}
      </div>
    </>
  );
}
