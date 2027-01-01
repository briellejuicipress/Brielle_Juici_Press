"use client";
import { useState } from "react";
import { Check, Loader2, Save } from "lucide-react";
import { useAdminState } from "./use-admin-state";

const card = "rounded-2xl border border-white/10 bg-[#0b0b0b] p-5";
const themes = [
  { id: "signature_dark", name: "Signature Dark", description: "Current premium dark look with lime accents.", swatches: ["#050508","#A3E635","#FFFFFF"] },
  { id: "fresh_light", name: "Fresh Light", description: "A bright, clean daytime look (configuration preset).", swatches: ["#FAFAF7","#65A30D","#111111"] },
  { id: "campaign_lime", name: "Campaign Lime", description: "High-energy promo look for seasonal campaigns.", swatches: ["#0A0A0A","#BEF264","#F7FEE7"] },
] as const;

export function ThemeManagerClient() {
  const { state, setState, loading, saving, error, save } = useAdminState();
  const [notice, setNotice] = useState<string | null>(null);
  if (loading) return <div className="text-sm text-neutral-400">Loading theme settings...</div>;
  return (
    <div className="space-y-6">
      {error && <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}
      {notice && <div className="rounded-xl border border-lime-400/30 bg-lime-400/10 px-4 py-3 text-sm text-lime-200">{notice}</div>}
      <div className={card}>
        <h2 className="text-sm font-semibold text-white">Theme presets</h2>
        <p className="mt-1 text-xs text-neutral-400">Select the active visual theme preset for the brand. The Signature Dark theme matches the current live website.</p>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {themes.map((theme) => {
            const active = state.theme.activeTheme === theme.id;
            return (
              <button key={theme.id} onClick={() => setState({ ...state, theme: { ...state.theme, activeTheme: theme.id } })} className={`rounded-2xl border p-4 text-left transition-colors ${active ? "border-lime-400/35 bg-lime-400/[0.06]" : "border-white/10 bg-white/[0.02] hover:border-white/20"}`}>
                <div className="flex items-center justify-between gap-3">
                  <p className="font-semibold text-white">{theme.name}</p>
                  {active && <span className="inline-flex items-center gap-1 rounded-full bg-lime-400/15 px-2 py-1 text-[10px] font-bold text-lime-200"><Check className="h-3 w-3" /> Active</span>}
                </div>
                <div className="mt-3 flex gap-2">{theme.swatches.map((c) => <span key={c} className="h-7 w-7 rounded-full border border-white/15" style={{backgroundColor:c}} />)}</div>
                <p className="mt-3 text-xs leading-relaxed text-neutral-400">{theme.description}</p>
              </button>
            );
          })}
        </div>
      </div>
      <div className={card}>
        <h3 className="text-sm font-semibold text-white">Display options</h3>
        <div className="mt-4 space-y-4">
          <label className="flex items-start justify-between gap-4 rounded-xl border border-white/10 p-4">
            <div><p className="text-sm font-medium text-white">Enable motion effects</p><p className="mt-1 text-xs text-neutral-400">Controls animated visual flourishes where supported.</p></div>
            <input type="checkbox" checked={state.theme.motionEnabled} onChange={(e)=>setState({...state, theme:{...state.theme, motionEnabled:e.target.checked}})} className="mt-1 h-4 w-4 accent-lime-400" />
          </label>
          <label className="flex items-start justify-between gap-4 rounded-xl border border-white/10 p-4">
            <div><p className="text-sm font-medium text-white">Respect reduced-motion preference</p><p className="mt-1 text-xs text-neutral-400">Recommended. Reduces motion for visitors who request it.</p></div>
            <input type="checkbox" checked={state.theme.reducedMotionRespect} onChange={(e)=>setState({...state, theme:{...state.theme, reducedMotionRespect:e.target.checked}})} className="mt-1 h-4 w-4 accent-lime-400" />
          </label>
          <label className="flex items-start justify-between gap-4 rounded-xl border border-white/10 p-4">
            <div><p className="text-sm font-medium text-white">Announcement bar</p><p className="mt-1 text-xs text-neutral-400">Enable a sitewide announcement message (content controlled here).</p></div>
            <input type="checkbox" checked={state.theme.announcementBarEnabled} onChange={(e)=>setState({...state, theme:{...state.theme, announcementBarEnabled:e.target.checked}})} className="mt-1 h-4 w-4 accent-lime-400" />
          </label>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-neutral-300">Announcement text</label>
            <input value={state.theme.announcementText} onChange={(e)=>setState({...state, theme:{...state.theme, announcementText:e.target.value}})} className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 text-sm text-white focus:border-lime-400/40 focus:outline-none" />
          </div>
        </div>
        <div className="mt-5 flex justify-end">
          <button onClick={async ()=>{ await save(state,{area:"Theme Manager", message:`Saved theme settings (active: ${state.theme.activeTheme}).`, kind:"settings"}); setNotice("Theme settings saved."); }} disabled={saving} className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-black hover:bg-neutral-200 disabled:opacity-50">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save theme settings
          </button>
        </div>
      </div>
    </div>
  );
}
