'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { MessageCircle } from 'lucide-react';
import { FloatingActionButton } from '@/components/motion/CtaButtons';
import { useAuth } from '@/lib/auth/auth-context';
import { isAdminLoginPath, isAdminPath } from '@/lib/auth/route-permissions';
import { OPEN_ASSISTANT_EVENT, type OpenAssistantDetail } from '@/lib/support/assistant-events';

const BrielleAssistantPanel = dynamic(
  () =>
    import('@/components/support/BrielleAssistantPanel').then(
      (mod) => mod.BrielleAssistantPanel
    ),
  { ssr: false, loading: () => null }
);

const AUTH_PREFIXES = ['/login', '/auth'];

export function BrielleAssistantLauncher() {
  const pathname = usePathname() || '/';
  const { user, role } = useAuth();
  const [openPath, setOpenPath] = React.useState<string | null>(null);
  const [mountedOnce, setMountedOnce] = React.useState(false);

  const isAuthPage =
    isAdminLoginPath(pathname) || AUTH_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  const isAdminRoute = isAdminPath(pathname) && !isAdminLoginPath(pathname);
  const isCheckoutRoute = pathname.startsWith('/checkout');
  const canUseAdminMode = isAdminRoute && Boolean(user) && role !== 'customer';

  React.useEffect(() => {
    const onOpen = (event: Event) => {
      if (isAuthPage) return;
      const custom = event as CustomEvent<OpenAssistantDetail | undefined>;
      if (custom.detail?.mode === 'admin' && !canUseAdminMode) return;
      setMountedOnce(true);
      setOpenPath(pathname);
    };

    window.addEventListener(OPEN_ASSISTANT_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_ASSISTANT_EVENT, onOpen);
  }, [canUseAdminMode, isAuthPage, pathname]);

  if (isAuthPage) return null;

  const hideFloatingButton = isAdminRoute || isCheckoutRoute;
  const assistantMode = canUseAdminMode ? 'admin' : 'customer';
  const open = openPath === pathname && (!isAdminRoute || canUseAdminMode);

  const handleOpen = () => {
    setMountedOnce(true);
    setOpenPath(pathname);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    setOpenPath(nextOpen ? pathname : null);
  };

  return (
    <>
      {!hideFloatingButton && (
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
          <MessageCircle
            className="h-4 w-4 transition-transform duration-300 group-hover:scale-110"
            aria-hidden="true"
          />
          <span className="hidden sm:inline">Ask Brielle</span>
        </FloatingActionButton>
      )}

      {mountedOnce && (
        <BrielleAssistantPanel
          key={assistantMode}
          open={open}
          onOpenChange={handleOpenChange}
          mode={assistantMode}
        />
      )}
    </>
  );
}
