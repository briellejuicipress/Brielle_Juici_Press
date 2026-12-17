'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { MessageCircle } from 'lucide-react';
import { FloatingActionButton } from '@/components/motion/CtaButtons';

const BrielleAssistantPanel = dynamic(
  () =>
    import('@/components/support/BrielleAssistantPanel').then(
      (mod) => mod.BrielleAssistantPanel
    ),
  { ssr: false, loading: () => null }
);

const EXCLUDED_PREFIXES = ['/admin', '/login', '/auth', '/checkout'];

export function BrielleAssistantLauncher() {
  const pathname = usePathname();
  const [openPath, setOpenPath] = React.useState<string | null>(null);
  const [mountedOnce, setMountedOnce] = React.useState(false);

  const isHiddenRoute = EXCLUDED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  if (isHiddenRoute) return null;

  const open = openPath === pathname;

  const handleOpen = () => {
    setMountedOnce(true);
    setOpenPath(pathname);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    setOpenPath(nextOpen ? pathname : null);
  };

  return (
    <>
      <FloatingActionButton
        onClick={handleOpen}
        data-tour="concierge-trigger"
        aria-label="Open BRIELLE juice concierge"
        className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-40 px-3.5 text-xs font-semibold md:bottom-6 md:right-6 md:px-4"
      >
        <span className="relative flex h-2 w-2" aria-hidden="true">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-70" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
        </span>
        <MessageCircle className="h-4 w-4 transition-transform duration-300 group-hover:scale-110" aria-hidden="true" />
        <span className="hidden sm:inline">Ask Brielle</span>
      </FloatingActionButton>

      {mountedOnce && <BrielleAssistantPanel open={open} onOpenChange={handleOpenChange} />}
    </>
  );
}
