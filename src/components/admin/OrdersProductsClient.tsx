"use client";
import { useMemo, useState } from "react";
import { Loader2, Plus, Save, Search, Trash2 } from "lucide-react";
import { useAdminState } from "./use-admin-state";
import type { AdminOrder } from "@/lib/admin-state";
import type { SiteContent } from "@/lib/content-schema";
import type { ContentHistoryEntry } from "@/lib/content-store";
import { ContentManager } from "./ContentManager";

const card = "rounded-2xl border border-white/10 bg-[#0b0b0b] p-5";
const input = "h-10 w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 text-sm text-white placeholder:text-neutral-500 focus:border-lime-400/40 focus:outline-none";
const label = "mb-1.5 block text-xs font-medium text-neutral-300";
const btn = "inline-flex min-h-[40px] items-center gap-2 rounded-full border border-white/15 px-4 text-xs font-semibold text-white hover:bg-white/5";
const primary = "inline-flex min-h-[42px] items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-black hover:bg-neutral-200 disabled:opacity-50";
function id() { return `ord-${Date.now()}-${Math.random().toString(36).slice(2,7)}`; }

const empty: AdminOrder = { id:"", createdAt:new Date().toISOString(), customerName:"", phone:"", channel:"whatsapp", items:"", totalGhs:0, status:"new", fulfilment:"delivery", notes:"" };

export function OrdersProductsClient({ initialContent, initialHistory, storeConfigured, imagesConfigured, siteUrl }: { initialContent: SiteContent; initialHistory: ContentHistoryEntry[]; storeConfigured: boolean; imagesConfigured: boolean; siteUrl: string; }) {
  const { state, setState, loading, saving, error, save } = useAdminState();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [notice, setNotice] = useState<string | null>(null);
  const [draft, setDraft] = useState<AdminOrder>({ ...empty, id:id() });
  const [tab, setTab] = useState<"orders"|"products">("orders");

  const filtered = useMemo(() => state.orders.filter((o) => (status==="all" || o.status===status) && `${o.customerName} ${o.phone} ${o.items} ${o.channel} ${o.status}`.toLowerCase().includes(q.toLowerCase())), [state.orders, q, status]);
  const upsert = (order: AdminOrder) => { const exists = state.orders.some((o)=>o.id===order.id); setState({ ...state, orders: exists ? state.orders.map((o)=>o.id===order.id?order:o) : [order, ...state.orders] }); };
  const remove = (oid: string) => setState({ ...state, orders: state.orders.filter((o)=>o.id!==oid) });

  return (
    <div className="space-y-6">
      <div className="flex gap-2">
        {(["orders","products"] as const).map((t) => (
          <button key={t} onClick={()=>setTab(t)} className={`rounded-full px-4 py-2 text-sm font-semibold ${tab===t ? "bg-white text-black" : "border border-white/15 text-neutral-300 hover:bg-white/5"}`}>{t === "orders" ? "Order enquiries" : "Product catalogue"}</button>
        ))}
      </div>

      {tab === "products" ? (
        <ContentManager initialContent={initialContent} initialHistory={initialHistory} storeConfigured={storeConfigured} imagesConfigured={imagesConfigured} siteUrl={siteUrl} initialTab="products" allowedTabs={["products"]} />
      ) : (
        <div className="space-y-6">
          {error && <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}
          {notice && <div className="rounded-xl border border-lime-400/30 bg-lime-400/10 px-4 py-3 text-sm text-lime-200">{notice}</div>}
          <div className="grid gap-4 sm:grid-cols-4">
            {[ ["New", state.orders.filter(o=>o.status==="new").length], ["Confirmed", state.orders.filter(o=>o.status==="confirmed").length], ["Preparing", state.orders.filter(o=>o.status==="preparing").length], ["Fulfilled", state.orders.filter(o=>o.status==="fulfilled").length] ].map(([l,v]) => (
              <div key={String(l)} className={card}><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500">{l}</p><p className="mt-2 text-2xl font-bold text-white">{v}</p></div>
            ))}
          </div>
          <div className={card}>
            <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
              <div><h2 className="text-sm font-semibold text-white">WhatsApp & direct order enquiries</h2><p className="mt-1 text-xs text-neutral-400">Track customer enquiries and order status. Sample records are labelled and can be replaced with real orders.</p></div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" /><input value={q} onChange={(e)=>setQ(e.target.value)} placeholder="Search orders..." className={`${input} pl-9 sm:w-56`} /></div>
                <select value={status} onChange={(e)=>setStatus(e.target.value)} className={`${input} sm:w-40`}><option value="all">All statuses</option><option value="new">New</option><option value="confirmed">Confirmed</option><option value="preparing">Preparing</option><option value="fulfilled">Fulfilled</option><option value="cancelled">Cancelled</option></select>
              </div>
            </div>
            <div className="mt-5 space-y-3">
              {loading ? <p className="text-sm text-neutral-400">Loading...</p> : filtered.map((o) => (
                <div key={o.id} className="grid gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-4 md:grid-cols-2 xl:grid-cols-6">
                  <div><label className={label}>Customer</label><input value={o.customerName} onChange={(e)=>upsert({...o,customerName:e.target.value})} className={input} /></div>
                  <div><label className={label}>Phone</label><input value={o.phone} onChange={(e)=>upsert({...o,phone:e.target.value})} className={input} /></div>
                  <div><label className={label}>Channel</label><select value={o.channel} onChange={(e)=>upsert({...o,channel:e.target.value as any})} className={input}><option value="whatsapp">WhatsApp</option><option value="phone">Phone</option><option value="email">Email</option><option value="instagram">Instagram</option><option value="walk_in">Walk-in</option></select></div>
                  <div><label className={label}>Status</label><select value={o.status} onChange={(e)=>upsert({...o,status:e.target.value as any})} className={input}><option value="new">New</option><option value="confirmed">Confirmed</option><option value="preparing">Preparing</option><option value="fulfilled">Fulfilled</option><option value="cancelled">Cancelled</option></select></div>
                  <div><label className={label}>Fulfilment</label><select value={o.fulfilment} onChange={(e)=>upsert({...o,fulfilment:e.target.value as any})} className={input}><option value="delivery">Delivery</option><option value="pickup">Pickup</option></select></div>
                  <div><label className={label}>Total (GHS)</label><input type="number" min={0} value={o.totalGhs} onChange={(e)=>upsert({...o,totalGhs:Number(e.target.value||0)})} className={input} /></div>
                  <div className="md:col-span-2 xl:col-span-4"><label className={label}>Items</label><input value={o.items} onChange={(e)=>upsert({...o,items:e.target.value})} className={input} /></div>
                  <div className="md:col-span-2 xl:col-span-2"><label className={label}>Notes</label><input value={o.notes} onChange={(e)=>upsert({...o,notes:e.target.value})} className={input} /></div>
                  <div className="xl:col-span-6 flex justify-end"><button onClick={()=>remove(o.id)} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/10"><Trash2 className="h-4 w-4" /> Remove</button></div>
                </div>
              ))}
              {!loading && filtered.length === 0 && <div className="rounded-xl border border-dashed border-white/15 p-10 text-center text-sm text-neutral-500">No order enquiries found.</div>}
            </div>
          </div>

          <div className={card}>
            <h3 className="text-sm font-semibold text-white">Add order enquiry</h3>
            <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-6">
              <div><label className={label}>Customer</label><input value={draft.customerName} onChange={(e)=>setDraft({...draft,customerName:e.target.value})} className={input} /></div>
              <div><label className={label}>Phone</label><input value={draft.phone} onChange={(e)=>setDraft({...draft,phone:e.target.value})} className={input} /></div>
              <div><label className={label}>Channel</label><select value={draft.channel} onChange={(e)=>setDraft({...draft,channel:e.target.value as any})} className={input}><option value="whatsapp">WhatsApp</option><option value="phone">Phone</option><option value="email">Email</option><option value="instagram">Instagram</option><option value="walk_in">Walk-in</option></select></div>
              <div><label className={label}>Status</label><select value={draft.status} onChange={(e)=>setDraft({...draft,status:e.target.value as any})} className={input}><option value="new">New</option><option value="confirmed">Confirmed</option><option value="preparing">Preparing</option><option value="fulfilled">Fulfilled</option><option value="cancelled">Cancelled</option></select></div>
              <div><label className={label}>Fulfilment</label><select value={draft.fulfilment} onChange={(e)=>setDraft({...draft,fulfilment:e.target.value as any})} className={input}><option value="delivery">Delivery</option><option value="pickup">Pickup</option></select></div>
              <div><label className={label}>Total (GHS)</label><input type="number" min={0} value={draft.totalGhs} onChange={(e)=>setDraft({...draft,totalGhs:Number(e.target.value||0)})} className={input} /></div>
              <div className="md:col-span-2 xl:col-span-4"><label className={label}>Items</label><input value={draft.items} onChange={(e)=>setDraft({...draft,items:e.target.value})} className={input} placeholder="THE ROYAL BOX x1" /></div>
              <div className="md:col-span-2 xl:col-span-2"><label className={label}>Notes</label><input value={draft.notes} onChange={(e)=>setDraft({...draft,notes:e.target.value})} className={input} /></div>
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              <button onClick={() => { if (!draft.customerName.trim() || !draft.items.trim()) { setNotice("Customer name and items are required."); return; } upsert({ ...draft, id:id(), createdAt:new Date().toISOString() }); setDraft({ ...empty, id:id(), createdAt:new Date().toISOString() }); setNotice("Order enquiry added. Click Save orders to persist."); }} className={btn}><Plus className="h-4 w-4" /> Add enquiry</button>
              <button onClick={async ()=>{ await save(state,{area:"Orders & Products", message:"Saved order enquiries.", kind:"operations"}); setNotice("Orders saved."); }} disabled={saving} className={primary}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save orders</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
