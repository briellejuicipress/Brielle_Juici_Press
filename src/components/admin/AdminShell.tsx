"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, useState } from "react";
import {
  BarChart3,
  Bell,
  Boxes,
  CalendarDays,
  ChevronRight,
  Clapperboard,
  Image as ImageIcon,
  LayoutDashboard,
  Library,
  LogOut,
  Megaphone,
  Menu,
  Package,
  Palette,
  PanelsTopLeft,
  Search,
  Settings,
  Share2,
  Store,
  SwatchBook,
  X,
} from "lucide-react";
import { ADMIN_NAV, getAdminNavItem, type AdminNavItem } from "@/lib/admin-nav";

const ICONS = {
  overview: LayoutDashboard,
  home: PanelsTopLeft,
  pages: Library,
  motion: Clapperboard,
  ads: Megaphone,
  social: Share2,
  calendar: CalendarDays,
  brand: SwatchBook,
  theme: Palette,
  templates: LayoutDashboard,
  assets: ImageIcon,
  orders: Package,
  inventory: Boxes,
  analytics: BarChart3,
  settings: Settings,
} as const;

function NavIcon({ name, className }: { name: AdminNavItem["icon"]; className?: string }) {
  const Icon = ICONS[name] ?? LayoutDashboard;
  return <Icon className={className} aria-hidden="true" />;
}

export function AdminShell({
  children,
  brandName,
  siteUrl,
  storeConfigured,
  imagesConfigured,
}: {
  children: React.ReactNode;
  brandName: string;
  siteUrl: string;
  storeConfigured: boolean;
  imagesConfigured: boolean;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [noticeOpen, setNoticeOpen] = useState(false);
  const active = getAdminNavItem(pathname);
  const section = ADMIN_NAV.find((s) => s.items.some((i) => i.href === active.href));

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return ADMIN_NAV.flatMap((s) => s.items)
      .filter((item) => `${item.label} ${item.description}`.toLowerCase().includes(q))
      .slice(0, 8);
  }, [query]);

  const notices = [
    ...(storeConfigured ? [] : [{ tone: "warn" as const, text: "Publishing storage is not connected. Add CONTENT_BLOB_READ_WRITE_TOKEN to enable live publishing." }]),
    ...(imagesConfigured ? [] : [{ tone: "warn" as const, text: "Image storage is not connected. Add BLOB_READ_WRITE_TOKEN to enable image uploads." }]),
    { tone: "info" as const, text: "Sample orders, inventory, and calendar records are shown for setup. Replace them with real business data." },
  ];

  const Nav = ({ onNavigate }: { onNavigate?: () => void }) => (
    <nav className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4">
      {ADMIN_NAV.map((group) => (
        <div key={group.title}>
          <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-500">{group.title}</p>
          <div className="space-y-1">
            {group.items.map((item) => {
              const isActive = item.href === "/admin" ? pathname === "/admin" : pathname === item.href || pathname.startsWith(item.href + "/");
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
                    isActive
                      ? "bg-lime-400/12 text-white ring-1 ring-lime-400/25"
                      : "text-neutral-400 hover:bg-white/[0.04] hover:text-white"
                  }`}
                >
                  <NavIcon name={item.icon} className={`h-4 w-4 shrink-0 ${isActive ? "text-lime-300" : "text-neutral-500"}`} />
                  <span className="min-w-0 truncate font-medium">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-dvh bg-[#050508] text-white">
      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button aria-label="Close menu" className="absolute inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[290px] max-w-[85vw] flex-col border-r border-white/10 bg-[#0a0a0d]">
            <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
              <BrandBlock brandName={brandName} />
              <button onClick={() => setMobileOpen(false)} className="rounded-lg p-2 text-neutral-400 hover:bg-white/5 hover:text-white"><X className="h-5 w-5" /></button>
            </div>
            <Nav onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex min-h-dvh">
        {/* Desktop sidebar */}
        <aside className="hidden w-[280px] shrink-0 flex-col border-r border-white/10 bg-[#0a0a0d] lg:flex">
          <div className="flex h-16 items-center gap-3 border-b border-white/10 px-5">
            <BrandBlock brandName={brandName} />
          </div>
          <Nav />
          <div className="border-t border-white/10 p-4">
            <a href={siteUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2.5 text-xs font-semibold text-neutral-300 hover:bg-white/[0.04] hover:text-white">
              <Store className="h-4 w-4 text-neutral-500" /> View live website
            </a>
          </div>
        </aside>

        {/* Main */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-white/10 bg-[#050508]/90 px-4 backdrop-blur-md sm:px-6">
            <button onClick={() => setMobileOpen(true)} className="rounded-lg p-2 text-neutral-400 hover:bg-white/5 hover:text-white lg:hidden" aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </button>

            <div className="relative hidden min-w-0 flex-1 md:block md:max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
              <input
                value={query}
                onChange={(e) => { setQuery(e.target.value); setNoticeOpen(false); }}
                placeholder="Search admin modules..."
                className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.03] pl-9 pr-3 text-sm text-white placeholder:text-neutral-500 focus:border-lime-400/40 focus:outline-none"
              />
              {searchResults.length > 0 && (
                <div className="absolute left-0 right-0 top-[calc(100%+8px)] rounded-xl border border-white/10 bg-[#0f0f12] p-1.5 shadow-2xl">
                  {searchResults.map((item) => (
                    <Link key={item.href} href={item.href} onClick={() => setQuery("")} className="flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm hover:bg-white/[0.05]">
                      <span>
                        <span className="block font-medium text-white">{item.label}</span>
                        <span className="block text-[11px] text-neutral-500">{item.description}</span>
                      </span>
                      <ChevronRight className="h-4 w-4 text-neutral-600" />
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="ml-auto flex items-center gap-2">
              <div className="relative">
                <button onClick={() => { setNoticeOpen((v) => !v); setQuery(""); }} className="relative rounded-xl border border-white/10 p-2.5 text-neutral-300 hover:bg-white/[0.04] hover:text-white" aria-label="Notifications">
                  <Bell className="h-4 w-4" />
                  {notices.length > 0 && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-lime-400" />}
                </button>
                {noticeOpen && (
                  <div className="absolute right-0 top-[calc(100%+8px)] w-[340px] max-w-[calc(100vw-2rem)] rounded-xl border border-white/10 bg-[#0f0f12] p-2 shadow-2xl">
                    <p className="px-2 py-2 text-xs font-semibold text-white">Notifications</p>
                    <div className="space-y-1">
                      {notices.map((n, i) => (
                        <div key={i} className={`rounded-lg px-3 py-2.5 text-[11px] leading-relaxed ${n.tone === "warn" ? "bg-amber-400/10 text-amber-100" : "bg-white/[0.04] text-neutral-300"}`}>{n.text}</div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="hidden items-center gap-2 rounded-xl border border-white/10 px-3 py-2 sm:flex">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-lime-400/15 text-[11px] font-bold text-lime-300">B</div>
                <div className="leading-tight">
                  <p className="text-xs font-semibold text-white">Owner</p>
                  <p className="text-[10px] text-neutral-500">Administrator</p>
                </div>
              </div>

              <form action="/api/admin/auth/logout" method="post">
                <button
                  type="submit"
                  onClick={async (e) => { e.preventDefault(); await fetch('/api/admin/auth/logout', {method:'POST'}); window.location.href='/admin/login?reason=signed_out'; }}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2.5 text-xs font-semibold text-neutral-300 hover:bg-white/[0.04] hover:text-white"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </form>
            </div>
          </header>

          <div className="border-b border-white/8 px-4 py-4 sm:px-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="flex items-center gap-1.5 text-[11px] text-neutral-500">
                  <span>Admin</span>
                  <ChevronRight className="h-3 w-3" />
                  <span>{section?.title ?? "Overview"}</span>
                  <ChevronRight className="h-3 w-3" />
                  <span className="text-neutral-300">{active.label}</span>
                </div>
                <h1 className="mt-2 text-2xl font-bold tracking-tight text-white">{active.label}</h1>
                <p className="mt-1 text-sm text-neutral-400">{active.description}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold ${storeConfigured ? "border-lime-400/25 bg-lime-400/10 text-lime-200" : "border-amber-400/25 bg-amber-400/10 text-amber-200"}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${storeConfigured ? "bg-lime-400" : "bg-amber-400"}`} />
                  {storeConfigured ? "Publishing connected" : "Publishing setup needed"}
                </span>
              </div>
            </div>
          </div>

          <main className="flex-1 px-4 py-6 sm:px-6">{children}</main>
        </div>
      </div>
    </div>
  );
}

function BrandBlock({ brandName }: { brandName: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-lime-400 text-sm font-black text-black">B</div>
      <div className="min-w-0">
        <p className="truncate text-sm font-bold text-white">{brandName}</p>
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-neutral-500">Admin Console</p>
      </div>
    </div>
  );
}
