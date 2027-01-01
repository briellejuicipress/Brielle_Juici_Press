"use client";
import { useState } from "react";
import { Loader2, Plus, Save, Trash2 } from "lucide-react";
import { useAdminState } from "./use-admin-state";

const card = "rounded-2xl border border-white/10 bg-[#0b0b0b] p-5";
const input = "h-10 w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 text-sm text-white placeholder:text-neutral-500 focus:border-lime-400/40 focus:outline-none";
const label = "mb-1.5 block text-xs font-medium text-neutral-300";
const btn = "inline-flex min-h-[40px] items-center gap-2 rounded-full border border-white/15 px-4 text-xs font-semibold text-white hover:bg-white/5";
const primary = "inline-flex min-h-[42px] items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-black hover:bg-neutral-200 disabled:opacity-50";
function id() { return `apr-${Date.now()}-${Math.random().toString(36).slice(2,7)}`; }

export function ApprovalsClient() {
  const { state, setState, loading, saving, error, save } = useAdminState();
  const [notice, setNotice] = useState<string | null>(null);
  if (loading) return <div className="text-sm text-neutral-400">Loading approvals...</div>;
  const items = state.approvals ?? [];
  const setItems = (next: any[]) => setState({ ...state, approvals: next } as any);
  return (
    <div className={card}>
      {error && <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}
      {notice && <div className="mb-4 rounded-xl border border-lime-400/30 bg-lime-400/10 px-4 py-3 text-sm text-lime-200">{notice}</div>}
      <div className="flex items-center justify-between gap-3">
        <div><h2 className="text-sm font-semibold text-white">Publishing approvals</h2><p className="mt-1 text-xs text-neutral-400">Track content that needs owner review before publishing.</p></div>
        <button onClick={() => setItems([{ id:id(), createdAt:new Date().toISOString(), title:"New approval item", page:"Home", status:"pending", notes:"" }, ...items])} className={btn}><Plus className="h-4 w-4" /> Add</button>
      </div>
      <div className="mt-5 space-y-3">
        {items.map((a: any) => (
          <div key={a.id} className="grid gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-4 md:grid-cols-4">
            <div className="md:col-span-2"><label className={label}>Title</label><input value={a.title} onChange={(e)=>setItems(items.map((x:any)=>x.id===a.id?{...x,title:e.target.value}:x))} className={input} /></div>
            <div><label className={label}>Page/area</label><input value={a.page} onChange={(e)=>setItems(items.map((x:any)=>x.id===a.id?{...x,page:e.target.value}:x))} className={input} /></div>
            <div><label className={label}>Status</label><select value={a.status} onChange={(e)=>setItems(items.map((x:any)=>x.id===a.id?{...x,status:e.target.value}:x))} className={input}><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select></div>
            <div className="md:col-span-3"><label className={label}>Notes</label><input value={a.notes} onChange={(e)=>setItems(items.map((x:any)=>x.id===a.id?{...x,notes:e.target.value}:x))} className={input} /></div>
            <div className="flex items-end"><button onClick={()=>setItems(items.filter((x:any)=>x.id!==a.id))} className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-red-500/20 px-3 text-xs font-semibold text-red-300 hover:bg-red-500/10"><Trash2 className="h-4 w-4" /> Remove</button></div>
          </div>
        ))}
        {items.length === 0 && <div className="rounded-xl border border-dashed border-white/15 p-8 text-center text-sm text-neutral-500">No approval items.</div>}
      </div>
      <div className="mt-5 flex justify-end"><button onClick={async ()=>{ await save(state as any,{area:"Publishing", message:"Updated publishing approvals.", kind:"operations"}); setNotice("Approvals saved."); }} disabled={saving} className={primary}>{saving?<Loader2 className="h-4 w-4 animate-spin"/>:<Save className="h-4 w-4" />} Save approvals</button></div>
    </div>
  );
}
