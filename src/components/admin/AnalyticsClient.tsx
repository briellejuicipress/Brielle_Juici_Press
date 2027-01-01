"use client";
import { useState } from "react";
import { ExternalLink, Loader2, Save } from "lucide-react";
import { useAdminState } from "./use-admin-state";

const card = "rounded-2xl border border-white/10 bg-[#0b0b0b] p-5";
const input = "h-10 w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 text-sm text-white placeholder:text-neutral-500 focus:border-lime-400/40 focus:outline-none";
const label = "mb-1.5 block text-xs font-medium text-neutral-300";
const primary = "inline-flex min-h-[42px] items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-black hover:bg-neutral-200 disabled:opacity-50";

export function AnalyticsClient({ siteUrl, productCount, boxCount, blendCount }: { siteUrl: string; productCount: number; boxCount: number; blendCount: number }) {
  const { state, setState, loading, saving, error, save, storeConfigured } = useAdminState();
  const [notice, setNotice] = useState<string | null>(null);
  if (loading) return <div className="text-sm text-neutral-400">Loading analytics...</div>;
  const a = (state as any).analytics || { gaMeasurementId:"", searchConsoleProperty:"", monthlyVisitorsNote:"", monthlyOrdersNote:"", topChannelNote:"" };
  const setA = (patch: any) => setState({ ...state, ...( { analytics: { ...a, ...patch } } as any) });
  const orderCount = state.orders.length;
  const newOrders = state.orders.filter(o=>o.status==="new").length;
  const fulfilled = state.orders.filter(o=>o.status==="fulfilled").length;

  return (
    <div className="space-y-6">
      {error && <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}
      {notice && <div className="rounded-xl border border-lime-400/30 bg-lime-400/10 px-4 py-3 text-sm text-lime-200">{notice}</div>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Catalogue items", String(productCount), `${boxCount} boxes · ${blendCount} blends`],
          ["Order enquiries (records)", String(orderCount), `${newOrders} new · ${fulfilled} fulfilled`],
          ["Primary channel", a.topChannelNote || "WhatsApp", "Based on your configured business flow"],
          ["Tracking", a.gaMeasurementId ? "Configured" : "Not configured", a.gaMeasurementId || "Add GA Measurement ID below"],
        ].map(([k,v,n]) => (
          <div key={String(k)} className={card}><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500">{k}</p><p className="mt-2 text-2xl font-bold text-white">{v}</p><p className="mt-1 text-xs text-neutral-400">{n}</p></div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <div className={card}>
          <h2 className="text-sm font-semibold text-white">Tracking configuration</h2>
          <p className="mt-1 text-xs text-neutral-400">Store your analytics IDs and notes. To activate Google Analytics on the live site, also set <code className="rounded bg-white/5 px-1">NEXT_PUBLIC_GA_MEASUREMENT_ID</code> in Vercel.</p>
          <div className="mt-4 space-y-4">
            <div><label className={label}>GA4 Measurement ID (reference)</label><input value={a.gaMeasurementId} onChange={(e)=>setA({gaMeasurementId:e.target.value})} className={input} placeholder="G-XXXXXXXXXX" /></div>
            <div><label className={label}>Search Console property / URL</label><input value={a.searchConsoleProperty} onChange={(e)=>setA({searchConsoleProperty:e.target.value})} className={input} placeholder="https://briellejuicipress.com" /></div>
            <div><label className={label}>Monthly visitors (owner note)</label><input value={a.monthlyVisitorsNote} onChange={(e)=>setA({monthlyVisitorsNote:e.target.value})} className={input} placeholder="e.g. 1,200 (from GA)" /></div>
            <div><label className={label}>Monthly orders (owner note)</label><input value={a.monthlyOrdersNote} onChange={(e)=>setA({monthlyOrdersNote:e.target.value})} className={input} placeholder="e.g. 45" /></div>
            <div><label className={label}>Top channel (owner note)</label><input value={a.topChannelNote} onChange={(e)=>setA({topChannelNote:e.target.value})} className={input} placeholder="WhatsApp" /></div>
          </div>
          <div className="mt-5 flex justify-end">
            <button onClick={async ()=>{ await save(state as any,{area:"Analytics", message:"Updated analytics settings/notes.", kind:"settings"}); setNotice("Analytics settings saved."); }} disabled={saving} className={primary}>{saving?<Loader2 className="h-4 w-4 animate-spin"/>:<Save className="h-4 w-4" />} Save analytics</button>
          </div>
          {!storeConfigured && <p className="mt-3 text-xs text-amber-200">Connect content storage to persist these settings.</p>}
        </div>

        <div className={card}>
          <h2 className="text-sm font-semibold text-white">Useful links</h2>
          <p className="mt-1 text-xs text-neutral-400">External tools for real traffic and search performance (no fabricated metrics).</p>
          <div className="mt-4 space-y-3">
            {[
              ["Live website", siteUrl],
              ["Google Search Console", "https://search.google.com/search-console"],
              ["Google Analytics", "https://analytics.google.com/"],
              ["PageSpeed Insights", `https://pagespeed.web.dev/analysis?url=${encodeURIComponent(siteUrl)}`],
              ["Vercel Dashboard", "https://vercel.com/dashboard"],
            ].map(([name, href]) => (
              <a key={name} href={href} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 text-sm hover:bg-white/[0.04]">
                <span className="font-medium text-white">{name}</span>
                <span className="flex items-center gap-2 text-xs text-neutral-500"><span className="hidden max-w-[220px] truncate sm:block">{href}</span><ExternalLink className="h-4 w-4" /></span>
              </a>
            ))}
          </div>
          <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.02] p-4">
            <p className="text-xs font-semibold text-white">Note about metrics</p>
            <p className="mt-1 text-xs leading-relaxed text-neutral-400">This dashboard does not invent traffic or revenue numbers. Real visitor analytics come from Google Analytics/Vercel Analytics when configured. Order counts above reflect records entered in this admin console.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
