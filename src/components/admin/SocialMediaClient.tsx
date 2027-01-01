"use client";
import { useMemo, useState } from "react";
import { Copy, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { useAdminState } from "./use-admin-state";

const card = "rounded-2xl border border-white/10 bg-[#0b0b0b] p-5";
const input = "h-10 w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 text-sm text-white placeholder:text-neutral-500 focus:border-lime-400/40 focus:outline-none";
const label = "mb-1.5 block text-xs font-medium text-neutral-300";
const btn = "inline-flex min-h-[40px] items-center gap-2 rounded-full border border-white/15 px-4 text-xs font-semibold text-white hover:bg-white/5";
const primary = "inline-flex min-h-[42px] items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-black hover:bg-neutral-200 disabled:opacity-50";

function id(prefix: string) { return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2,7)}`; }

export function SocialMediaClient() {
  const { state, setState, loading, saving, error, save } = useAdminState();
  const [notice, setNotice] = useState<string | null>(null);
  if (loading) return <div className="text-sm text-neutral-400">Loading social settings...</div>;
  const s = state.social;
  const setSocial = (patch: Partial<typeof s>) => setState({ ...state, social: { ...s, ...patch } });
  const profiles = s.profiles;
  const updateProfile = (pid: string, patch: any) => setSocial({ profiles: profiles.map((p) => p.id === pid ? { ...p, ...patch } : p) });
  const addProfile = () => setSocial({ profiles: [...profiles, { id: id("social"), platform: "instagram", handle: "", url: "https://", active: true }] });
  const removeProfile = (pid: string) => setSocial({ profiles: profiles.filter((p) => p.id !== pid) });

  return (
    <div className="space-y-6">
      {error && <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}
      {notice && <div className="rounded-xl border border-lime-400/30 bg-lime-400/10 px-4 py-3 text-sm text-lime-200">{notice}</div>}
      <div className={card}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><h2 className="text-sm font-semibold text-white">Social profiles</h2><p className="mt-1 text-xs text-neutral-400">Manage the social channels customers can find. Saved profiles are kept in the admin console for consistent messaging and planning.</p></div>
          <button onClick={addProfile} className={btn}><Plus className="h-4 w-4" /> Add profile</button>
        </div>
        <div className="mt-5 space-y-3">
          {profiles.map((p) => (
            <div key={p.id} className="grid gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-4 md:grid-cols-[160px_1fr_1fr_auto] md:items-end">
              <div>
                <label className={label}>Platform</label>
                <select value={p.platform} onChange={(e)=>updateProfile(p.id,{platform:e.target.value})} className={input}>
                  {["instagram","facebook","tiktok","x","youtube","whatsapp"].map((v)=><option key={v} value={v}>{v}</option>)}
                </select>
              </div>
              <div><label className={label}>Handle / label</label><input value={p.handle} onChange={(e)=>updateProfile(p.id,{handle:e.target.value})} className={input} placeholder="@briellejuicipress" /></div>
              <div><label className={label}>Profile URL</label><input value={p.url} onChange={(e)=>updateProfile(p.id,{url:e.target.value})} className={input} placeholder="https://..." /></div>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-xs text-neutral-300"><input type="checkbox" checked={p.active} onChange={(e)=>updateProfile(p.id,{active:e.target.checked})} className="accent-lime-400" /> Active</label>
                <button onClick={()=>removeProfile(p.id)} className="rounded-xl border border-red-500/20 p-2.5 text-red-300 hover:bg-red-500/10" aria-label="Remove"><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          ))}
          {profiles.length === 0 && <div className="rounded-xl border border-dashed border-white/15 p-8 text-center text-sm text-neutral-500">No social profiles yet. Add one to get started.</div>}
        </div>
      </div>

      <div className={card}>
        <h2 className="text-sm font-semibold text-white">Messaging defaults</h2>
        <p className="mt-1 text-xs text-neutral-400">Default WhatsApp message used when planning campaigns and customer replies.</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="md:col-span-2"><label className={label}>Default WhatsApp message</label><textarea value={s.whatsappDefaultMessage} onChange={(e)=>setSocial({whatsappDefaultMessage:e.target.value})} className={`${input} min-h-[90px] py-2.5`} /></div>
          <div><label className={label}>Instagram URL</label><input value={s.instagramUrl} onChange={(e)=>setSocial({instagramUrl:e.target.value})} className={input} /></div>
          <div><label className={label}>Facebook URL</label><input value={s.facebookUrl} onChange={(e)=>setSocial({facebookUrl:e.target.value})} className={input} /></div>
          <div><label className={label}>TikTok URL</label><input value={s.tiktokUrl} onChange={(e)=>setSocial({tiktokUrl:e.target.value})} className={input} /></div>
          <div><label className={label}>X (Twitter) URL</label><input value={s.xUrl} onChange={(e)=>setSocial({xUrl:e.target.value})} className={input} /></div>
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <button onClick={async ()=>{ await navigator.clipboard.writeText(s.whatsappDefaultMessage); setNotice("Default WhatsApp message copied."); }} className={btn}><Copy className="h-4 w-4" /> Copy WhatsApp message</button>
          <button onClick={async ()=>{ await save(state,{area:"Social Media Manager", message:"Updated social profiles and messaging defaults.", kind:"content"}); setNotice("Social settings saved."); }} disabled={saving} className={primary}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save social settings
          </button>
        </div>
      </div>
    </div>
  );
}
