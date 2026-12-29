'use client';

import * as React from 'react';
import { AdminSidebar } from './AdminSidebar';
import { AdminHeader } from './AdminHeader';
import { AdminContextBar } from './AdminContextBar';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '@/components/ui/sheet';

const SIDEBAR_STORAGE_KEY = 'bjp:admin:sidebar-collapsed';

interface AdminPageShellProps {
  children: React.ReactNode;
  placeholder?: string;
  onSearch?: (query: string) => void;
}

export function AdminPageShell({
  children,
  placeholder = 'Search anything...',
  onSearch,
}: AdminPageShellProps) {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        if (window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1') {
          setSidebarCollapsed(true);
        }
      } catch {
        // Ignore storage read errors in restricted contexts
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const handleToggleCollapse = React.useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage write errors in restricted contexts
      }
      return next;
    });
  }, []);

  return (
    <div className="flex h-dvh supports-[height:100dvh]:h-dvh w-full bg-[var(--bjp-bg-secondary,#050508)] text-[var(--bjp-text-primary,#ffffff)] overflow-hidden">
      <AdminSidebar collapsed={sidebarCollapsed} onToggleCollapse={handleToggleCollapse} />

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          hideCloseButton
          data-lenis-prevent="true"
          className="w-[min(80vw,256px)] max-w-[260px] sm:max-w-[260px] p-0 bg-[var(--bjp-bg-secondary,#050508)] border-r border-[var(--bjp-border,rgba(255,255,255,0.1))] md:hidden lg:hidden"
        >
          <SheetTitle className="sr-only">Admin Navigation</SheetTitle>
          <SheetDescription className="sr-only">
            Navigate between BRIELLE Juici Press administrative modules.
          </SheetDescription>
          <AdminSidebar mobile onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
        <AdminHeader
          placeholder={placeholder}
          onSearch={onSearch}
          onOpenMobileMenu={() => setMobileOpen(true)}
        />
        <AdminContextBar />
        {children}
      </div>
    </div>
  );
}
