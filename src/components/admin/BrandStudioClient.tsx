"use client";
import { useState } from "react";
import { Loader2, Save } from "lucide-react";
import { useAdminState } from "./use-admin-state";

const input = "h-10 w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 text-sm text-white placeholder:text-neutral-500 focus:border-lime-400/40 focus:outline-none";
const label = "mb-1.5 block text-xs font-medium text-neutral-300";
const card = "rounded-2xl border border-white/10 bg-[#0b0b0b] p-5";

export function BrandStudioClient() {
  const { state, setState, loading, saving, error, save } = useAdminState();
  const [notice, setNotice] = useState<string | null>(null);
  if (loading) return <div className="text-sm text-neutral-400">Loading brand settings...</div>;
  const b = state.brandProfile;
  const set = (patch: Partial<typeof b>) => setState({ ...state, brandProfile: { ...b, ...patch } });
  return (
    <div className="space-y-6">
      {error && <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}
      {notice && <div className="rounded-xl border border-lime-400/30 bg-lime-400/10 px-4 py-3 text-sm text-lime-200">{notice}</div>}
      <div className={card}>
        <h2 className="text-sm font-semibold text-white">Brand identity</h2>
        <p className="mt-1 text-xs text-neutral-400">Define the voice and visual basics used across the website and admin materials.</p>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div className="md:col-span-2"><label className={label}>Brand mission</label><textarea value={b.mission} onChange={(e)=>set({mission:e.target.value})} className={`${input} min-h-[90px] py-2.5`} /></div>
          <div className="md:col-span-2"><label className={label}>Brand voice</label><textarea value={b.voice} onChange={(e)=>set({voice:e.target.value})} className={`${input} min-h-[90px] py-2.5`} /></div>
          <div><label className={label}>Primary color</label><div className="flex gap-2"><input type="color" value={b.primaryColor} onChange={(e)=>set({primaryColor:e.target.value})} className="h-10 w-12 rounded-lg border border-white/10 bg-transparent p-1" /><input value={b.primaryColor} onChange={(e)=>set({primaryColor:e.target.value})} className={input} /></div></div>
          <div><label className={label}>Secondary color</label><div className="flex gap-2"><input type="color" value={b.secondaryColor} onChange={(e)=>set({secondaryColor:e.target.value})} className="h-10 w-12 rounded-lg border border-white/10 bg-transparent p-1" /><input value={b.secondaryColor} onChange={(e)=>set({secondaryColor:e.target.value})} className={input} /></div></div>
          <div><label className={label}>Background color</label><div className="flex gap-2"><input type="color" value={b.backgroundColor} onChange={(e)=>set({backgroundColor:e.target.value})} className="h-10 w-12 rounded-lg border border-white/10 bg-transparent p-1" /><input value={b.backgroundColor} onChange={(e)=>set({backgroundColor:e.target.value})} className={input} /></div></div>
          <div className="md:col-span-2"><label className={label}>Logo usage notes</label><textarea value={b.logoUsageNotes} onChange={(e)=>set({logoUsageNotes:e.target.value})} className={`${input} min-h-[90px] py-2.5`} /></div>
        </div>
        <div className="mt-5 flex justify-end">
          <button onClick={async ()=>{ await save(state,{area:"Brand Studio", message:"Updated brand identity settings.", kind:"content"}); setNotice("Brand settings saved."); }} disabled={saving} className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-black hover:bg-neutral-200 disabled:opacity-50">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save brand settings
          </button>
        </div>
      </div>
      <div className={card}>
        <h3 className="text-sm font-semibold text-white">Preview</h3>
        <div className="mt-4 rounded-2xl border border-white/10 p-6" style={{backgroundColor:b.backgroundColor}}>
          <p className="text-[10px] font-bold uppercase tracking-[0.24em]" style={{color:b.primaryColor}}>BRIELLE JUICI PRESS</p>
          <p className="mt-3 text-2xl font-bold" style={{color:b.secondaryColor}}>Pure. Fresh. Powerful.</p>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-neutral-300">{b.mission}</p>
        </div>
      </div>
    </div>
  );
}
