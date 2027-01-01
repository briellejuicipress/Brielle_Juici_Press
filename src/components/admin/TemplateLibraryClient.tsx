"use client";
import { useState } from "react";
import { Copy, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { useAdminState } from "./use-admin-state";

const card = "rounded-2xl border border-white/10 bg-[#0b0b0b] p-5";
const input = "h-10 w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 text-sm text-white placeholder:text-neutral-500 focus:border-lime-400/40 focus:outline-none";
const label = "mb-1.5 block text-xs font-medium text-neutral-300";
const btn = "inline-flex min-h-[40px] items-center gap-2 rounded-full border border-white/15 px-4 text-xs font-semibold text-white hover:bg-white/5";
const primary = "inline-flex min-h-[42px] items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-black hover:bg-neutral-200 disabled:opacity-50";
function id() { return `tpl-${Date.now()}-${Math.random().toString(36).slice(2,7)}`; }

export function TemplateLibraryClient() {
  const { state, setState, loading, saving, error, save } = useAdminState();
  const [notice, setNotice] = useState<string | null>(null);
  const [filter, setFilter] = useState("all");
  if (loading) return <div className="text-sm text-neutral-400">Loading templates...</div>;
  const items = state.templates.filter((t) => filter === "all" || t.type === filter);
  const update = (tid: string, patch: any) => setState({ ...state, templates: state.templates.map((t) => t.id === tid ? { ...t, ...patch, updatedAt: new Date().toISOString() } : t) });
  const add = () => setState({ ...state, templates: [{ id: id(), name: "New template", type: "promo_banner", content: "", updatedAt: new Date().toISOString() }, ...state.templates] });
  const remove = (tid: string) => setState({ ...state, templates: state.templates.filter((t) => t.id !== tid) });
  return (
    <div className="space-y-6">
      {error && <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}
      {notice && <div className="rounded-xl border border-lime-400/30 bg-lime-400/10 px-4 py-3 text-sm text-lime-200">{notice}</div>}
      <div className={card}>
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div><h2 className="text-sm font-semibold text-white">Templates</h2><p className="mt-1 text-xs text-neutral-400">Reusable message and content templates for promotions, WhatsApp replies, and campaigns.</p></div>
          <div className="flex gap-2">
            <select value={filter} onChange={(e)=>setFilter(e.target.value)} className={`${input} w-48`}><option value="all">All types</option><option value="homepage_hero">Homepage hero</option><option value="promo_banner">Promo banner</option><option value="social_post">Social post</option><option value="whatsapp_reply">WhatsApp reply</option><option value="email_reply">Email reply</option></select>
            <button onClick={add} className={btn}><Plus className="h-4 w-4" /> Add template</button>
          </div>
        </div>
        <div className="mt-5 space-y-4">
          {items.map((t) => (
            <div key={t.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
              <div className="grid gap-3 md:grid-cols-[1fr_220px]">
                <div><label className={label}>Template name</label><input value={t.name} onChange={(e)=>update(t.id,{name:e.target.value})} className={input} /></div>
                <div><label className={label}>Type</label><select value={t.type} onChange={(e)=>update(t.id,{type:e.target.value})} className={input}><option value="homepage_hero">Homepage hero</option><option value="promo_banner">Promo banner</option><option value="social_post">Social post</option><option value="whatsapp_reply">WhatsApp reply</option><option value="email_reply">Email reply</option></select></div>
                <div className="md:col-span-2"><label className={label}>Content</label><textarea value={t.content} onChange={(e)=>update(t.id,{content:e.target.value})} className={`${input} min-h-[110px] py-2.5`} /></div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button onClick={async ()=>{ await navigator.clipboard.writeText(t.content); setNotice("Template copied."); }} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-neutral-200 hover:bg-white/5"><Copy className="h-4 w-4" /> Copy</button>
                <button onClick={()=>remove(t.id)} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/10"><Trash2 className="h-4 w-4" /> Remove</button>
              </div>
            </div>
          ))}
          {items.length === 0 && <div className="rounded-xl border border-dashed border-white/15 p-10 text-center text-sm text-neutral-500">No templates in this view.</div>}
        </div>
        <div className="mt-5 flex justify-end">
          <button onClick={async ()=>{ await save(state,{area:"Template Library", message:"Saved template library changes.", kind:"content"}); setNotice("Templates saved."); }} disabled={saving} className={primary}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save templates</button>
        </div>
      </div>
    </div>
  );
}
