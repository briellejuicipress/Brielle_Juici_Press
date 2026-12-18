'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { MobileBottomNav } from './MobileBottomNav';
import { Sheet, SheetContent } from '@/components/ui/sheet';

interface AppShellProps {
  children: React.ReactNode;
  isSidebarOpen?: boolean;
  onSidebarToggle?: () => void;
  sidebarCollapsed?: boolean;
  onSidebarCollapseToggle?: () => void;
  viewMode: 'customer' | 'admin';
}

export function AppShell({
  children,
  isSidebarOpen = false,
  onSidebarToggle,
  sidebarCollapsed = false,
  onSidebarCollapseToggle,
  viewMode,
}: AppShellProps) {
  return (
    <div className="fixed inset-0 flex h-100dvh w-full overflow-hidden bg-surface">
      {/* Persistent sidebar (desktop) */}
      <aside className="hidden lg:block h-full shrink-0" aria-hidden={isSidebarOpen}>
        <Sidebar
          collapsed={sidebarCollapsed}
          onCollapseToggle={onSidebarCollapseToggle}
          viewMode={viewMode}
        />
      </aside>

      {/* Mobile drawer sidebar */}
      <Sheet open={isSidebarOpen} onOpenChange={onSidebarToggle ? (open => !open && onSidebarToggle()) : undefined}>
        <SheetContent side="left" className="w-[min(80vw,256px)] max-w-[256px] sm:max-w-[256px] p-0">
          <Sidebar
            collapsed={sidebarCollapsed}
            onCollapseToggle={onSidebarCollapseToggle}
            viewMode={viewMode}
          />
        </SheetContent>
      </Sheet>

      <div className="flex flex-1 flex-col overflow-hidden">
        <Topbar
          onMenuClick={onSidebarToggle}
          sidebarCollapsed={sidebarCollapsed}
          viewMode={viewMode}
        />
        <main className={cn('flex-1 min-h-0 overflow-auto', viewMode === 'customer' && 'pb-16 lg:pb-0')}>
          {children}
        </main>
        {viewMode === 'customer' && <MobileBottomNav />}
      </div>
    </div>
  );
}
