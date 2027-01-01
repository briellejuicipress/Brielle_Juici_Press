"use client";
import { useState } from "react";
import { Loader2, Save } from "lucide-react";
import { useAdminState } from "./use-admin-state";

const card = "rounded-2xl border border-white/10 bg-[#0b0b0b] p-5";
const input = "h-10 w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 text-sm text-white placeholder:text-neutral-500 focus:border-lime-400/40 focus:outline-none";

export function MotionMediaClient() {
  const { state, setState, loading, saving, error, save } = useAdminState();
  const [notice, setNotice] = useState<string | null>(null);
  if (loading) return <div className="text-sm text-neutral-400">Loading media settings...</div>;
  return (
    <div className="space-y-6">
      {error && <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}
      {notice && <div className="rounded-xl border border-lime-400/30 bg-lime-400/10 px-4 py-3 text-sm text-lime-200">{notice}</div>}
      <div className={card}>
        <h2 className="text-sm font-semibold text-white">Motion settings</h2>
        <p className="mt-1 text-xs text-neutral-400">Control motion behavior across the website experience.</p>
        <div className="mt-4 space-y-4">
          <label className="flex items-start justify-between gap-4 rounded-xl border border-white/10 p-4">
            <div><p className="text-sm font-medium text-white">Enable motion effects</p><p className="mt-1 text-xs text-neutral-400">Allow subtle animations and transitions on supported sections.</p></div>
            <input type="checkbox" checked={state.theme.motionEnabled} onChange={(e)=>setState({...state, theme:{...state.theme, motionEnabled:e.target.checked}})} className="mt-1 h-4 w-4 accent-lime-400" />
          </label>
          <label className="flex items-start justify-between gap-4 rounded-xl border border-white/10 p-4">
            <div><p className="text-sm font-medium text-white">Respect reduced-motion preference</p><p className="mt-1 text-xs text-neutral-400">Honors visitor accessibility settings (recommended).</p></div>
            <input type="checkbox" checked={state.theme.reducedMotionRespect} onChange={(e)=>setState({...state, theme:{...state.theme, reducedMotionRespect:e.target.checked}})} className="mt-1 h-4 w-4 accent-lime-400" />
          </label>
        </div>
        <div className="mt-5 flex justify-end">
          <button onClick={async ()=>{ await save(state,{area:"Motion & Media", message:"Updated motion and media settings.", kind:"settings"}); setNotice("Motion settings saved."); }} disabled={saving} className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-black hover:bg-neutral-200 disabled:opacity-50">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save settings
          </button>
        </div>
      </div>
      <div className={card}>
        <h2 className="text-sm font-semibold text-white">Media library</h2>
        <p className="mt-1 text-xs text-neutral-400">Brand and product images are managed in the Asset Library. Use Homepage Studio/Page Manager for page copy around media.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <a href="/admin/brand/asset-library" className="inline-flex min-h-[40px] items-center rounded-full border border-white/15 px-4 text-xs font-semibold text-white hover:bg-white/5">Open Asset Library</a>
          <a href="/admin/experience/homepage-studio" className="inline-flex min-h-[40px] items-center rounded-full border border-white/15 px-4 text-xs font-semibold text-white hover:bg-white/5">Open Homepage Studio</a>
        </div>
      </div>
      <div className={card}>
        <h2 className="text-sm font-semibold text-white">Homepage announcement</h2>
        <p className="mt-1 text-xs text-neutral-400">A configurable announcement message for campaigns and updates.</p>
        <div className="mt-4 space-y-4">
          <label className="flex items-start justify-between gap-4 rounded-xl border border-white/10 p-4">
            <div><p className="text-sm font-medium text-white">Show announcement bar</p><p className="mt-1 text-xs text-neutral-400">Enable when you have an active promotion or notice.</p></div>
            <input type="checkbox" checked={state.theme.announcementBarEnabled} onChange={(e)=>setState({...state, theme:{...state.theme, announcementBarEnabled:e.target.checked}})} className="mt-1 h-4 w-4 accent-lime-400" />
          </label>
          <div><label className="mb-1.5 block text-xs font-medium text-neutral-300">Announcement text</label><input value={state.theme.announcementText} onChange={(e)=>setState({...state, theme:{...state.theme, announcementText:e.target.value}})} className={input} /></div>
        </div>
      </div>
    </div>
  );
}
