'use client';

import * as React from 'react';
import { AdminSidebar } from './AdminSidebar';
import { AdminHeader } from './AdminHeader';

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
  return (
    <div className="flex h-screen bg-[#050508] text-white overflow-hidden">
      <AdminSidebar />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <AdminHeader placeholder={placeholder} onSearch={onSearch} />
        {children}
      </div>
    </div>
  );
}
