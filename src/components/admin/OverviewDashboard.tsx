"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileEdit,
  Image as ImageIcon,
  Megaphone,
  Package,
  Plus,
  ShieldCheck,
  Store,
  TriangleAlert,
} from "lucide-react";
import type { SiteContent } from "@/lib/content-schema";
import type { ContentHistoryEntry } from "@/lib/content-store";
import type { AdminState } from "@/lib/admin-state";

function formatDate(iso?: string) {
  if (!iso) return "Not yet";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-GH", { dateStyle: "medium", timeStyle: "short" });
}

function StatCard({ label, value, note, tone = "default" }: { label: string; value: string; note: string; tone?: "default" | "good" | "warn" }) {
  const toneClass = tone === "good" ? "text-lime-300" : tone === "warn" ? "text-amber-300" : "text-white";
  return (
    <div className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500">{label}</p>
      <p className={`mt-2 text-2xl font-bold ${toneClass}`}>{value}</p>
      <p className="mt-1 text-xs leading-relaxed text-neutral-400">{note}</p>
    </div>
  );
}

export function OverviewDashboard({
  content,
  history,
  adminState,
  siteUrl,
  storeConfigured,
  imagesConfigured,
}: {
  content: SiteContent;
  history: ContentHistoryEntry[];
  adminState: AdminState;
  siteUrl: string;
  storeConfigured: boolean;
  imagesConfigured: boolean;
}) {
  const recentActivity = adminState.activity.slice(0, 6);
  const scheduled = adminState.calendar.filter((i) => i.status === "planned" || i.status === "ready" || i.status === "in_progress").slice(0, 5);
  const activeCampaign = adminState.campaigns.find((c) => c.status === "active") ?? adminState.campaigns[0];
  const recentOrders = adminState.orders.slice(0, 4);
  const pendingNotifications = adminState.notifications.filter((n) => n.status === "open");
  const productsCount = content.products.curatedBoxes.length + content.products.signatureBlends.length;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Website publication"
          value={storeConfigured ? "Live" : "Setup needed"}
          note={storeConfigured ? `Last published ${formatDate(content.updatedAt)}` : "Connect CONTENT_BLOB_READ_WRITE_TOKEN to publish live."}
          tone={storeConfigured ? "good" : "warn"}
        />
        <StatCard
          label="Active theme"
          value={adminState.theme.activeTheme.replace(/_/g, " ")}
          note={adminState.theme.announcementBarEnabled ? "Announcement bar enabled" : "Announcement bar off"}
        />
        <StatCard
          label="Homepage campaign"
          value={activeCampaign ? activeCampaign.status : "None"}
          note={activeCampaign ? activeCampaign.name : "No campaign created yet"}
          tone={activeCampaign?.status === "active" ? "good" : "default"}
        />
        <StatCard
          label="Product catalogue"
          value={`${productsCount} items`}
          note={`${content.products.curatedBoxes.length} gift boxes, ${content.products.signatureBlends.length} blends`}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <section className="rounded-2xl border border-white/10 bg-[#0b0b0b]">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-white">Quick actions</h2>
                <p className="mt-1 text-xs text-neutral-400">Common owner tasks across the website and operations.</p>
              </div>
            </div>
            <div className="grid gap-3 p-5 sm:grid-cols-2">
              {[
                { href: "/admin/experience/homepage-studio", label: "Edit homepage", note: "Update hero, highlights, and CTAs", icon: FileEdit },
                { href: "/admin/experience/page-manager", label: "Manage pages", note: "Edit all 5 public pages", icon: Store },
                { href: "/admin/brand/asset-library", label: "Upload images", note: "Replace logo, hero, and product photos", icon: ImageIcon },
                { href: "/admin/operations/orders-products", label: "Manage orders & products", note: "Track enquiries and update catalogue", icon: Package },
                { href: "/admin/experience/publishing-calendar", label: "Plan content", note: "Schedule website and social posts", icon: CalendarDays },
                { href: "/admin/experience/advertisements", label: "Manage promotions", note: "Create and review campaign drafts", icon: Megaphone },
              ].map((action) => {
                const Icon = action.icon;
                return (
                  <Link key={action.href} href={action.href} className="group flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-4 hover:border-lime-400/25 hover:bg-white/[0.04]">
                    <div className="rounded-lg bg-lime-400/10 p-2 text-lime-300"><Icon className="h-4 w-4" /></div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-white">{action.label}</p>
                      <p className="mt-1 text-xs text-neutral-400">{action.note}</p>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-neutral-600 group-hover:text-neutral-300" />
                  </Link>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl border border-white/10 bg-[#0b0b0b]">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-white">Recent WhatsApp order enquiries</h2>
                <p className="mt-1 text-xs text-neutral-400">Sample records shown until you add real enquiries. Manage them in Orders & Products.</p>
              </div>
              <Link href="/admin/operations/orders-products" className="text-xs font-semibold text-lime-300 hover:text-lime-200">Open</Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="text-[11px] uppercase tracking-[0.14em] text-neutral-500">
                  <tr className="border-b border-white/8">
                    <th className="px-5 py-3 font-semibold">Customer</th>
                    <th className="px-5 py-3 font-semibold">Items</th>
                    <th className="px-5 py-3 font-semibold">Channel</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.length === 0 ? (
                    <tr><td colSpan={4} className="px-5 py-10 text-center text-sm text-neutral-500">No order enquiries yet. Add one in Orders & Products.</td></tr>
                  ) : recentOrders.map((order) => (
                    <tr key={order.id} className="border-b border-white/6 last:border-0">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-white">{order.customerName}</p>
                        <p className="text-xs text-neutral-500">{order.phone || "No phone"}</p>
                      </td>
                      <td className="px-5 py-3.5 text-neutral-300">{order.items}</td>
                      <td className="px-5 py-3.5 capitalize text-neutral-400">{order.channel.replace("_", " ")}</td>
                      <td className="px-5 py-3.5"><span className="rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold capitalize text-neutral-200">{order.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <section className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-white">System status</h2>
              <ShieldCheck className="h-4 w-4 text-lime-300" />
            </div>
            <div className="mt-4 space-y-3 text-sm">
              <StatusRow ok={storeConfigured} label="Content publishing store" value={storeConfigured ? "Connected" : "Missing token"} />
              <StatusRow ok={imagesConfigured} label="Image upload store" value={imagesConfigured ? "Connected" : "Missing token"} />
              <StatusRow ok={true} label="Owner login protection" value="Password + TOTP" />
              <StatusRow ok={true} label="Public website" value="5 pages live" />
            </div>
            <a href={siteUrl} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-lime-300 hover:text-lime-200">Open live website <ArrowUpRight className="h-3.5 w-3.5" /></a>
          </section>

          <section className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-white">Scheduled content</h2>
              <Link href="/admin/experience/publishing-calendar" className="text-xs font-semibold text-lime-300 hover:text-lime-200">Calendar</Link>
            </div>
            <div className="mt-4 space-y-3">
              {scheduled.length === 0 ? <p className="text-sm text-neutral-500">No scheduled items.</p> : scheduled.map((item) => (
                <div key={item.id} className="rounded-xl border border-white/8 bg-white/[0.02] p-3">
                  <p className="text-sm font-medium text-white">{item.title}</p>
                  <p className="mt-1 text-[11px] text-neutral-500">{item.date} · {item.channel} · <span className="capitalize">{item.status.replace("_", " ")}</span></p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-white">Notifications</h2>
              <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold text-neutral-300">{pendingNotifications.length} open</span>
            </div>
            <div className="mt-4 space-y-3">
              {(pendingNotifications.length ? pendingNotifications : adminState.notifications).slice(0, 3).map((n) => (
                <div key={n.id} className="flex gap-3 rounded-xl border border-white/8 bg-white/[0.02] p-3">
                  {n.status === "open" ? <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-lime-300" />}
                  <div>
                    <p className="text-xs font-semibold text-white">{n.title}</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-neutral-400">{n.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      <section className="rounded-2xl border border-white/10 bg-[#0b0b0b]">
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-white">Recent administrative activity</h2>
            <p className="mt-1 text-xs text-neutral-400">A local record of recent console actions and publish events.</p>
          </div>
          <Clock3 className="h-4 w-4 text-neutral-500" />
        </div>
        <div className="divide-y divide-white/6">
          {recentActivity.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-neutral-500">No activity recorded yet.</p>
          ) : recentActivity.map((item) => (
            <div key={item.id} className="flex items-start justify-between gap-4 px-5 py-3.5">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 rounded-lg bg-white/[0.05] p-1.5 text-neutral-300"><Plus className="h-3.5 w-3.5" /></div>
                <div>
                  <p className="text-sm text-white">{item.message}</p>
                  <p className="mt-0.5 text-[11px] text-neutral-500">{item.area}</p>
                </div>
              </div>
              <span className="shrink-0 text-[11px] text-neutral-500">{formatDate(item.at)}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function StatusRow({ ok, label, value }: { ok: boolean; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2 text-neutral-300">
        <span className={`h-2 w-2 rounded-full ${ok ? "bg-lime-400" : "bg-amber-400"}`} />
        <span>{label}</span>
      </div>
      <span className={`text-xs font-semibold ${ok ? "text-neutral-400" : "text-amber-300"}`}>{value}</span>
    </div>
  );
}
