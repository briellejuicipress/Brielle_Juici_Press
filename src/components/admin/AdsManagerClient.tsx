"use client";
import { useMemo, useState } from "react";
import { Loader2, Megaphone, Plus, Save, Search, Trash2 } from "lucide-react";
import { useAdminState } from "./use-admin-state";
import type { AdminCampaign } from "@/lib/admin-state";

const card = "rounded-2xl border border-white/10 bg-[#0b0b0b] p-5";
const input = "h-10 w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 text-sm text-white placeholder:text-neutral-500 focus:border-lime-400/40 focus:outline-none";
const label = "mb-1.5 block text-xs font-medium text-neutral-300";
const btn = "inline-flex min-h-[40px] items-center gap-2 rounded-full border border-white/15 px-4 text-xs font-semibold text-white hover:bg-white/5";
const primary = "inline-flex min-h-[42px] items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-black hover:bg-neutral-200 disabled:opacity-50";
function id() { return `camp-${Date.now()}-${Math.random().toString(36).slice(2,7)}`; }

const empty: AdminCampaign = { id: "", name: "", placement: "homepage_hero", status: "draft", headline: "", body: "", ctaLabel: "Shop now", ctaHref: "/products", startsAt: "", endsAt: "", notes: "" };

export function AdsManagerClient() {
  const { state, setState, loading, saving, error, save, storeConfigured } = useAdminState();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [notice, setNotice] = useState<string | null>(null);
  const [draft, setDraft] = useState<AdminCampaign>({ ...empty, id: id() });

  const filtered = useMemo(() => state.campaigns.filter((c) => (status === "all" || c.status === status) && `${c.name} ${c.headline} ${c.placement} ${c.status}`.toLowerCase().includes(q.toLowerCase())), [state.campaigns, q, status]);

  if (loading) return <div className="text-sm text-neutral-400">Loading campaigns...</div>;

  const upsert = (campaign: AdminCampaign) => {
    const exists = state.campaigns.some((c) => c.id === campaign.id);
    setState({ ...state, campaigns: exists ? state.campaigns.map((c) => c.id === campaign.id ? campaign : c) : [campaign, ...state.campaigns] });
  };
  const remove = (cid: string) => setState({ ...state, campaigns: state.campaigns.filter((c) => c.id !== cid) });

  return (
    <div className="space-y-6">
      {error && <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}
      {notice && <div className="rounded-xl border border-lime-400/30 bg-lime-400/10 px-4 py-3 text-sm text-lime-200">{notice}</div>}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className={card}><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500">Total campaigns</p><p className="mt-2 text-2xl font-bold text-white">{state.campaigns.length}</p></div>
        <div className={card}><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500">Active</p><p className="mt-2 text-2xl font-bold text-lime-300">{state.campaigns.filter((c)=>c.status==="active").length}</p></div>
        <div className={card}><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500">Scheduled / draft</p><p className="mt-2 text-2xl font-bold text-white">{state.campaigns.filter((c)=>c.status==="scheduled"||c.status==="draft").length}</p></div>
      </div>

      <div className={card}>
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div><h2 className="text-sm font-semibold text-white">Campaigns</h2><p className="mt-1 text-xs text-neutral-400">Create and manage website promotions. Sample data is included for setup and can be edited or removed.</p></div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" /><input value={q} onChange={(e)=>setQ(e.target.value)} placeholder="Search campaigns..." className={`${input} pl-9 sm:w-64`} /></div>
            <select value={status} onChange={(e)=>setStatus(e.target.value)} className={`${input} sm:w-44`}>
              <option value="all">All statuses</option><option value="draft">Draft</option><option value="active">Active</option><option value="paused">Paused</option><option value="scheduled">Scheduled</option>
            </select>
          </div>
        </div>

        <div className="mt-5 space-y-4">
          {filtered.map((c) => (
            <div key={c.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <div><label className={label}>Campaign name</label><input value={c.name} onChange={(e)=>upsert({...c,name:e.target.value})} className={input} /></div>
                <div><label className={label}>Placement</label><select value={c.placement} onChange={(e)=>upsert({...c,placement:e.target.value as any})} className={input}><option value="homepage_hero">Homepage hero</option><option value="homepage_banner">Homepage banner</option><option value="products_top">Products page top</option><option value="sitewide_banner">Sitewide banner</option></select></div>
                <div><label className={label}>Status</label><select value={c.status} onChange={(e)=>upsert({...c,status:e.target.value as any})} className={input}><option value="draft">Draft</option><option value="active">Active</option><option value="paused">Paused</option><option value="scheduled">Scheduled</option></select></div>
                <div><label className={label}>CTA label</label><input value={c.ctaLabel} onChange={(e)=>upsert({...c,ctaLabel:e.target.value})} className={input} /></div>
                <div className="xl:col-span-2"><label className={label}>Headline</label><input value={c.headline} onChange={(e)=>upsert({...c,headline:e.target.value})} className={input} /></div>
                <div className="xl:col-span-2"><label className={label}>CTA link</label><input value={c.ctaHref} onChange={(e)=>upsert({...c,ctaHref:e.target.value})} className={input} placeholder="/products" /></div>
                <div className="md:col-span-2 xl:col-span-4"><label className={label}>Message</label><textarea value={c.body} onChange={(e)=>upsert({...c,body:e.target.value})} className={`${input} min-h-[80px] py-2.5`} /></div>
                <div><label className={label}>Starts</label><input type="date" value={c.startsAt} onChange={(e)=>upsert({...c,startsAt:e.target.value})} className={input} /></div>
                <div><label className={label}>Ends</label><input type="date" value={c.endsAt} onChange={(e)=>upsert({...c,endsAt:e.target.value})} className={input} /></div>
                <div className="md:col-span-2"><label className={label}>Notes</label><input value={c.notes} onChange={(e)=>upsert({...c,notes:e.target.value})} className={input} /></div>
              </div>
              <div className="mt-3 flex justify-end"><button onClick={()=>remove(c.id)} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/10"><Trash2 className="h-4 w-4" /> Remove</button></div>
            </div>
          ))}
          {filtered.length === 0 && <div className="rounded-xl border border-dashed border-white/15 p-10 text-center"><Megaphone className="mx-auto h-6 w-6 text-neutral-600" /><p className="mt-3 text-sm font-medium text-white">No campaigns found</p><p className="mt-1 text-xs text-neutral-500">Create a campaign below or clear your filters.</p></div>}
        </div>
      </div>

      <div className={card}>
        <h3 className="text-sm font-semibold text-white">Add new campaign</h3>
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <div><label className={label}>Campaign name</label><input value={draft.name} onChange={(e)=>setDraft({...draft,name:e.target.value})} className={input} placeholder="Easter Juice Box Promo" /></div>
          <div><label className={label}>Placement</label><select value={draft.placement} onChange={(e)=>setDraft({...draft,placement:e.target.value as any})} className={input}><option value="homepage_hero">Homepage hero</option><option value="homepage_banner">Homepage banner</option><option value="products_top">Products page top</option><option value="sitewide_banner">Sitewide banner</option></select></div>
          <div><label className={label}>Status</label><select value={draft.status} onChange={(e)=>setDraft({...draft,status:e.target.value as any})} className={input}><option value="draft">Draft</option><option value="active">Active</option><option value="paused">Paused</option><option value="scheduled">Scheduled</option></select></div>
          <div><label className={label}>CTA label</label><input value={draft.ctaLabel} onChange={(e)=>setDraft({...draft,ctaLabel:e.target.value})} className={input} /></div>
          <div className="xl:col-span-2"><label className={label}>Headline</label><input value={draft.headline} onChange={(e)=>setDraft({...draft,headline:e.target.value})} className={input} /></div>
          <div className="xl:col-span-2"><label className={label}>CTA link</label><input value={draft.ctaHref} onChange={(e)=>setDraft({...draft,ctaHref:e.target.value})} className={input} /></div>
          <div className="md:col-span-2 xl:col-span-4"><label className={label}>Message</label><textarea value={draft.body} onChange={(e)=>setDraft({...draft,body:e.target.value})} className={`${input} min-h-[80px] py-2.5`} /></div>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <button onClick={() => { if (!draft.name.trim()) { setNotice("Campaign name is required."); return; } upsert({ ...draft, id: draft.id || id() }); setDraft({ ...empty, id: id() }); setNotice("Campaign added to the list. Click Save campaigns to persist."); }} className={btn}><Plus className="h-4 w-4" /> Add campaign</button>
          <button onClick={async ()=>{ await save(state,{area:"Advertisement Manager", message:"Saved advertisement campaigns.", kind:"content"}); setNotice("Campaigns saved."); }} disabled={saving} className={primary}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save campaigns</button>
        </div>
        {!storeConfigured && <p className="mt-3 text-xs text-amber-200">Publishing storage is not connected. Connect the private Blob store to persist campaign changes.</p>}
      </div>
    </div>
  );
}
