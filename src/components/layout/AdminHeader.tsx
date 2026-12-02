'use client';

import * as React from 'react';
import Link from 'next/link';
import { Search, Bell, MessageSquare, ChevronDown, Store } from 'lucide-react';

interface AdminHeaderProps {
  placeholder?: string;
  onSearch?: (query: string) => void;
}

export function AdminHeader({ placeholder = 'Search anything...', onSearch }: AdminHeaderProps) {
  const [searchVal, setSearchVal] = React.useState('');

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchVal(e.target.value);
    onSearch?.(e.target.value);
  };

  return (
    <header className="h-16 w-full bg-[#0a0a0a] border-b border-white/8 px-4 sm:px-6 flex items-center justify-between gap-2 sm:gap-4 sticky top-0 z-40">
      {/* Search Bar matching Image 5 & 2 */}
      <div className="flex-1 min-w-0 max-w-xl">
        <div className="group relative">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400 transition-colors duration-300 group-focus-within:text-white" />
          <input
            type="text"
            value={searchVal}
            onChange={handleChange}
            placeholder={placeholder}
            className="h-10 w-full rounded-xl border border-white/10 bg-white/5 pl-10 pr-12 text-xs text-white placeholder-neutral-500 transition-all duration-300 focus:border-white/50 focus:bg-white/[0.07] focus:outline-none focus:ring-1 focus:ring-white/50 sm:text-sm"
          />
          <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-[9px] font-medium text-neutral-500 sm:block">
            /
          </kbd>
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2 sm:gap-4 shrink-0">
        {/* Date Display (Mon, 26 Aug 2025) */}
        <span className="hidden xl:inline-block text-xs font-medium text-neutral-400">
          Mon, 26 Aug 2025
        </span>

        {/* Storefront Switcher */}
        <Link
          href="/"
          title="Back to Customer Storefront"
          className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-neutral-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors"
        >
          <Store className="w-3.5 h-3.5 text-white" />
          <span>Customer View</span>
        </Link>

        {/* Notification Bell */}
        <button
          className="group relative rounded-lg p-2 text-neutral-400 transition-colors hover:bg-white/5 hover:text-white"
          aria-label="Notifications"
        >
          <Bell className="h-4 w-4 transition-transform duration-300 group-hover:-rotate-12" />
          <span className="animate-pulse-ring absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-white px-1 text-[9px] font-bold text-black">
            3
          </span>
        </button>

        {/* Chat Messages */}
        <button className="hidden sm:block p-2 text-neutral-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors">
          <MessageSquare className="w-4 h-4" />
        </button>

        {/* Admin Avatar & Dropdown */}
        <div className="flex items-center gap-2.5 pl-2 border-l border-white/10">
          <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-gradient-to-tr from-white to-neutral-900 text-xs font-extrabold text-black ring-2 ring-transparent transition-all duration-300 hover:ring-white/40">
            JD
          </div>
          <div className="hidden md:block text-left leading-tight">
            <p className="text-xs font-bold text-white">Admin</p>
            <p className="text-[10px] text-neutral-400">Super Admin</p>
          </div>
          <ChevronDown className="w-3.5 h-3.5 text-neutral-500" />
        </div>
      </div>
    </header>
  );
}
