"use client";
import { useMemo, useState } from "react";
import { Loader2, Plus, Save, Search, Trash2 } from "lucide-react";
import { useAdminState } from "./use-admin-state";
import type { AdminInventoryItem } from "@/lib/admin-state";

const card = "rounded-2xl border border-white/10 bg-[#0b0b0b] p-5";
const input = "h-10 w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 text-sm text-white placeholder:text-neutral-500 focus:border-lime-400/40 focus:outline-none";
const label = "mb-1.5 block text-xs font-medium text-neutral-300";
const btn = "inline-flex min-h-[40px] items-center gap-2 rounded-full border border-white/15 px-4 text-xs font-semibold text-white hover:bg-white/5";
const primary = "inline-flex min-h-[42px] items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-black hover:bg-neutral-200 disabled:opacity-50";
function id() { return `inv-${Date.now()}-${Math.random().toString(36).slice(2,7)}`; }
const empty: AdminInventoryItem = { id:"", name:"", category:"finished_product", stockLevel:0, unit:"units", reorderPoint:0, status:"in_stock", notes:"" };

function computedStatus(item: AdminInventoryItem): AdminInventoryItem["status"] {
  if (item.stockLevel <= 0) return "out_of_stock";
  if (item.stockLevel <= item.reorderPoint) return "low_stock";
  return "in_stock";
}

export function InventoryClient() {
  const { state, setState, loading, saving, error, save } = useAdminState();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [notice, setNotice] = useState<string | null>(null);
  const [draft, setDraft] = useState<AdminInventoryItem>({ ...empty, id:id() });
  if (loading) return <div className="text-sm text-neutral-400">Loading inventory...</div>;
  const filtered = useMemo(() => state.inventory.filter((i) => (status==="all" || i.status===status) && `${i.name} ${i.category} ${i.status} ${i.notes}`.toLowerCase().includes(q.toLowerCase())), [state.inventory,q,status]);
  const upsert = (item: AdminInventoryItem) => { const next = { ...item, status: computedStatus(item) }; const exists = state.inventory.some((i)=>i.id===next.id); setState({ ...state, inventory: exists ? state.inventory.map((i)=>i.id===next.id?next:i) : [...state.inventory,next] }); };
  const remove = (iid: string) => setState({ ...state, inventory: state.inventory.filter((i)=>i.id!==iid) });

  return (
    <div className="space-y-6">
      {error && <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}
      {notice && <div className="rounded-xl border border-lime-400/30 bg-lime-400/10 px-4 py-3 text-sm text-lime-200">{notice}</div>}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className={card}><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500">In stock</p><p className="mt-2 text-2xl font-bold text-lime-300">{state.inventory.filter(i=>i.status==="in_stock").length}</p></div>
        <div className={card}><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500">Low stock</p><p className="mt-2 text-2xl font-bold text-amber-300">{state.inventory.filter(i=>i.status==="low_stock").length}</p></div>
        <div className={card}><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500">Out of stock</p><p className="mt-2 text-2xl font-bold text-red-300">{state.inventory.filter(i=>i.status==="out_of_stock").length}</p></div>
      </div>

      <div className={card}>
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div><h2 className="text-sm font-semibold text-white">Inventory items</h2><p className="mt-1 text-xs text-neutral-400">Track ingredients, packaging, and finished products. Status updates automatically from stock and reorder point.</p></div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" /><input value={q} onChange={(e)=>setQ(e.target.value)} placeholder="Search inventory..." className={`${input} pl-9 sm:w-56`} /></div>
            <select value={status} onChange={(e)=>setStatus(e.target.value)} className={`${input} sm:w-40`}><option value="all">All statuses</option><option value="in_stock">In stock</option><option value="low_stock">Low stock</option><option value="out_of_stock">Out of stock</option></select>
          </div>
        </div>
        <div className="mt-5 space-y-3">
          {filtered.map((item) => (
            <div key={item.id} className="grid gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-4 md:grid-cols-2 xl:grid-cols-7">
              <div className="xl:col-span-2"><label className={label}>Item</label><input value={item.name} onChange={(e)=>upsert({...item,name:e.target.value})} className={input} /></div>
              <div><label className={label}>Category</label><select value={item.category} onChange={(e)=>upsert({...item,category:e.target.value as any})} className={input}><option value="ingredient">Ingredient</option><option value="packaging">Packaging</option><option value="finished_product">Finished product</option><option value="supply">Supply</option></select></div>
              <div><label className={label}>Stock</label><input type="number" min={0} value={item.stockLevel} onChange={(e)=>upsert({...item,stockLevel:Number(e.target.value||0)})} className={input} /></div>
              <div><label className={label}>Unit</label><input value={item.unit} onChange={(e)=>upsert({...item,unit:e.target.value})} className={input} /></div>
              <div><label className={label}>Reorder point</label><input type="number" min={0} value={item.reorderPoint} onChange={(e)=>upsert({...item,reorderPoint:Number(e.target.value||0)})} className={input} /></div>
              <div><label className={label}>Status</label><div className={`flex h-10 items-center rounded-xl border px-3 text-xs font-semibold capitalize ${item.status==="in_stock"?"border-lime-400/20 bg-lime-400/10 text-lime-200":item.status==="low_stock"?"border-amber-400/20 bg-amber-400/10 text-amber-200":"border-red-400/20 bg-red-400/10 text-red-200"}`}>{item.status.replace("_"," ")}</div></div>
              <div className="md:col-span-2 xl:col-span-6"><label className={label}>Notes</label><input value={item.notes} onChange={(e)=>upsert({...item,notes:e.target.value})} className={input} /></div>
              <div className="flex items-end"><button onClick={()=>remove(item.id)} className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-red-500/20 px-3 text-xs font-semibold text-red-300 hover:bg-red-500/10"><Trash2 className="h-4 w-4" /> Remove</button></div>
            </div>
          ))}
          {filtered.length === 0 && <div className="rounded-xl border border-dashed border-white/15 p-10 text-center text-sm text-neutral-500">No inventory items found.</div>}
        </div>
      </div>

      <div className={card}>
        <h3 className="text-sm font-semibold text-white">Add inventory item</h3>
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-6">
          <div className="xl:col-span-2"><label className={label}>Item name</label><input value={draft.name} onChange={(e)=>setDraft({...draft,name:e.target.value})} className={input} placeholder="Pineapple" /></div>
          <div><label className={label}>Category</label><select value={draft.category} onChange={(e)=>setDraft({...draft,category:e.target.value as any})} className={input}><option value="ingredient">Ingredient</option><option value="packaging">Packaging</option><option value="finished_product">Finished product</option><option value="supply">Supply</option></select></div>
          <div><label className={label}>Stock</label><input type="number" min={0} value={draft.stockLevel} onChange={(e)=>setDraft({...draft,stockLevel:Number(e.target.value||0)})} className={input} /></div>
          <div><label className={label}>Unit</label><input value={draft.unit} onChange={(e)=>setDraft({...draft,unit:e.target.value})} className={input} /></div>
          <div><label className={label}>Reorder point</label><input type="number" min={0} value={draft.reorderPoint} onChange={(e)=>setDraft({...draft,reorderPoint:Number(e.target.value||0)})} className={input} /></div>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <button onClick={() => { if (!draft.name.trim()) { setNotice("Item name is required."); return; } upsert({ ...draft, id:id() }); setDraft({ ...empty, id:id() }); setNotice("Item added. Click Save inventory to persist."); }} className={btn}><Plus className="h-4 w-4" /> Add item</button>
          <button onClick={async ()=>{ await save(state,{area:"Inventory & Fulfilment", message:"Saved inventory changes.", kind:"operations"}); setNotice("Inventory saved."); }} disabled={saving} className={primary}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save inventory</button>
        </div>
      </div>
    </div>
  );
}
