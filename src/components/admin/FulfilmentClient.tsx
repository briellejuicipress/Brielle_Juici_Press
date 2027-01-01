"use client";
import { useState } from "react";
import { Loader2, Plus, Save, Trash2, Truck, PackageCheck, AlertTriangle } from "lucide-react";
import { useAdminState } from "./use-admin-state";

const card = "rounded-2xl border border-white/10 bg-[#0b0b0b] p-5";
const input = "h-10 w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 text-sm text-white placeholder:text-neutral-500 focus:border-lime-400/40 focus:outline-none";
const label = "mb-1.5 block text-xs font-medium text-neutral-300";
const btn = "inline-flex min-h-[40px] items-center gap-2 rounded-full border border-white/15 px-4 text-xs font-semibold text-white hover:bg-white/5";
const primary = "inline-flex min-h-[42px] items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-black hover:bg-neutral-200 disabled:opacity-50";
function id() { return `ful-${Date.now()}-${Math.random().toString(36).slice(2,7)}`; }

type FulfilmentTask = { id: string; title: string; status: "pending" | "in_progress" | "done"; dueDate: string; notes: string };

export function FulfilmentClient() {
  const { state, setState, loading, saving, error, save } = useAdminState();
  const [notice, setNotice] = useState<string | null>(null);
  const [filter, setFilter] = useState("all");
  const tasks = ((state as any).fulfilmentTasks ?? []) as FulfilmentTask[];
  const setTasks = (next: FulfilmentTask[]) => setState({ ...state, ...({ fulfilmentTasks: next } as any) });
  if (loading) return <div className="text-sm text-neutral-400">Loading fulfilment...</div>;

  const filtered = tasks.filter((t) => filter === "all" || t.status === filter);
  const lowStock = state.inventory.filter((i) => i.status === "low_stock" || i.status === "out_of_stock");
  const pendingOrders = state.orders.filter((o) => o.status === "new" || o.status === "confirmed" || o.status === "preparing");

  return (
    <div className="space-y-6">
      {error && <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}
      {notice && <div className="rounded-xl border border-lime-400/30 bg-lime-400/10 px-4 py-3 text-sm text-lime-200">{notice}</div>}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className={card}><div className="flex items-center gap-2 text-amber-300"><AlertTriangle className="h-4 w-4" /><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500">Stock alerts</p></div><p className="mt-2 text-2xl font-bold text-white">{lowStock.length}</p><p className="mt-1 text-xs text-neutral-400">Low/out-of-stock items</p></div>
        <div className={card}><div className="flex items-center gap-2 text-lime-300"><PackageCheck className="h-4 w-4" /><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500">Orders to fulfil</p></div><p className="mt-2 text-2xl font-bold text-white">{pendingOrders.length}</p><p className="mt-1 text-xs text-neutral-400">New, confirmed, or preparing</p></div>
        <div className={card}><div className="flex items-center gap-2 text-neutral-300"><Truck className="h-4 w-4" /><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500">Fulfilment tasks</p></div><p className="mt-2 text-2xl font-bold text-white">{tasks.filter(t=>t.status!=="done").length}</p><p className="mt-1 text-xs text-neutral-400">Open tasks</p></div>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <div className={card}>
          <div className="flex items-center justify-between gap-3">
            <div><h2 className="text-sm font-semibold text-white">Stock alerts</h2><p className="mt-1 text-xs text-neutral-400">Items needing attention from Inventory.</p></div>
            <a href="/admin/operations/inventory-fulfilment#inventory" className="text-xs font-semibold text-lime-300 hover:text-lime-200">Manage inventory</a>
          </div>
          <div className="mt-4 space-y-2">
            {lowStock.length === 0 ? <p className="rounded-xl border border-dashed border-white/15 p-6 text-center text-sm text-neutral-500">No stock alerts right now.</p> : lowStock.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-white/[0.02] px-4 py-3">
                <div><p className="text-sm font-medium text-white">{item.name}</p><p className="text-[11px] text-neutral-500">{item.stockLevel} {item.unit} remaining · reorder at {item.reorderPoint}</p></div>
                <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold capitalize ${item.status === "out_of_stock" ? "bg-red-400/10 text-red-200" : "bg-amber-400/10 text-amber-200"}`}>{item.status.replace("_"," ")}</span>
              </div>
            ))}
          </div>
        </div>

        <div className={card}>
          <div className="flex items-center justify-between gap-3">
            <div><h2 className="text-sm font-semibold text-white">Orders needing fulfilment</h2><p className="mt-1 text-xs text-neutral-400">From Orders & Products (sample records may be present).</p></div>
            <a href="/admin/operations/orders-products" className="text-xs font-semibold text-lime-300 hover:text-lime-200">Open orders</a>
          </div>
          <div className="mt-4 space-y-2">
            {pendingOrders.length === 0 ? <p className="rounded-xl border border-dashed border-white/15 p-6 text-center text-sm text-neutral-500">No pending orders.</p> : pendingOrders.slice(0,6).map((o) => (
              <div key={o.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-white/[0.02] px-4 py-3">
                <div><p className="text-sm font-medium text-white">{o.customerName}</p><p className="text-[11px] text-neutral-500">{o.items}</p></div>
                <span className="rounded-full bg-white/[0.06] px-2.5 py-1 text-[10px] font-semibold capitalize text-neutral-200">{o.status}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className={card}>
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div><h2 className="text-sm font-semibold text-white">Fulfilment checklist</h2><p className="mt-1 text-xs text-neutral-400">Track prep, packaging, and delivery tasks.</p></div>
          <div className="flex gap-2">
            <select value={filter} onChange={(e)=>setFilter(e.target.value)} className={`${input} w-40`}><option value="all">All</option><option value="pending">Pending</option><option value="in_progress">In progress</option><option value="done">Done</option></select>
            <button onClick={() => setTasks([{ id:id(), title:"New fulfilment task", status:"pending", dueDate:new Date().toISOString().slice(0,10), notes:"" }, ...tasks])} className={btn}><Plus className="h-4 w-4" /> Add task</button>
          </div>
        </div>
        <div className="mt-5 space-y-3">
          {filtered.map((t) => (
            <div key={t.id} className="grid gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-4 md:grid-cols-[1fr_160px_160px_auto] md:items-end">
              <div><label className={label}>Task</label><input value={t.title} onChange={(e)=>setTasks(tasks.map(x=>x.id===t.id?{...x,title:e.target.value}:x))} className={input} /></div>
              <div><label className={label}>Due date</label><input type="date" value={t.dueDate} onChange={(e)=>setTasks(tasks.map(x=>x.id===t.id?{...x,dueDate:e.target.value}:x))} className={input} /></div>
              <div><label className={label}>Status</label><select value={t.status} onChange={(e)=>setTasks(tasks.map(x=>x.id===t.id?{...x,status:e.target.value as any}:x))} className={input}><option value="pending">Pending</option><option value="in_progress">In progress</option><option value="done">Done</option></select></div>
              <button onClick={()=>setTasks(tasks.filter(x=>x.id!==t.id))} className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-red-500/20 px-3 text-xs font-semibold text-red-300 hover:bg-red-500/10"><Trash2 className="h-4 w-4" /> Remove</button>
              <div className="md:col-span-4"><label className={label}>Notes</label><input value={t.notes} onChange={(e)=>setTasks(tasks.map(x=>x.id===t.id?{...x,notes:e.target.value}:x))} className={input} /></div>
            </div>
          ))}
          {filtered.length === 0 && <div className="rounded-xl border border-dashed border-white/15 p-8 text-center text-sm text-neutral-500">No fulfilment tasks. Add one to track prep and delivery work.</div>}
        </div>
        <div className="mt-5 flex justify-end"><button onClick={async ()=>{ await save(state as any,{area:"Inventory & Fulfilment", message:"Saved fulfilment checklist.", kind:"operations"}); setNotice("Fulfilment saved."); }} disabled={saving} className={primary}>{saving?<Loader2 className="h-4 w-4 animate-spin"/>:<Save className="h-4 w-4" />} Save fulfilment</button></div>
      </div>
    </div>
  );
}
