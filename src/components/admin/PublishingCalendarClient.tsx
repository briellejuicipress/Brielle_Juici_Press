"use client";
import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { useAdminState } from "./use-admin-state";
import type { AdminCalendarItem } from "@/lib/admin-state";

const card = "rounded-2xl border border-white/10 bg-[#0b0b0b] p-5";
const input = "h-10 w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 text-sm text-white placeholder:text-neutral-500 focus:border-lime-400/40 focus:outline-none";
const label = "mb-1.5 block text-xs font-medium text-neutral-300";
const btn = "inline-flex min-h-[40px] items-center gap-2 rounded-full border border-white/15 px-4 text-xs font-semibold text-white hover:bg-white/5";
const primary = "inline-flex min-h-[42px] items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-black hover:bg-neutral-200 disabled:opacity-50";
function id() { return `cal-${Date.now()}-${Math.random().toString(36).slice(2,7)}`; }

const empty: AdminCalendarItem = { id:"", title:"", date:new Date().toISOString().slice(0,10), channel:"website", status:"planned", owner:"Owner", notes:"" };

export function PublishingCalendarClient() {
  const { state, setState, loading, saving, error, save } = useAdminState();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [channel, setChannel] = useState("all");
  const [monthOffset, setMonthOffset] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [draft, setDraft] = useState<AdminCalendarItem>({ ...empty, id:id() });

  const now = new Date();
  const viewDate = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const monthLabel = viewDate.toLocaleString("en-US", { month: "long", year: "numeric" });
  const monthKey = `${viewDate.getFullYear()}-${String(viewDate.getMonth()+1).padStart(2,"0")}`;

  const filtered = useMemo(() => state.calendar
    .filter((i) => (status==="all" || i.status===status) && (channel==="all" || i.channel===channel) && `${i.title} ${i.notes} ${i.owner} ${i.channel} ${i.status}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a,b)=>a.date.localeCompare(b.date)), [state.calendar, q, status, channel]);

  const monthItems = filtered.filter((i) => i.date.startsWith(monthKey));

  if (loading) return <div className="text-sm text-neutral-400">Loading calendar...</div>;

  const upsert = (item: AdminCalendarItem) => {
    const exists = state.calendar.some((c) => c.id === item.id);
    setState({ ...state, calendar: exists ? state.calendar.map((c) => c.id === item.id ? item : c) : [...state.calendar, item] });
  };
  const remove = (cid: string) => setState({ ...state, calendar: state.calendar.filter((c) => c.id !== cid) });

  return (
    <div className="space-y-6">
      {error && <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}
      {notice && <div className="rounded-xl border border-lime-400/30 bg-lime-400/10 px-4 py-3 text-sm text-lime-200">{notice}</div>}

      <div className="grid gap-4 sm:grid-cols-4">
        {[
          ["Planned", state.calendar.filter(i=>i.status==="planned").length],
          ["In progress", state.calendar.filter(i=>i.status==="in_progress").length],
          ["Ready", state.calendar.filter(i=>i.status==="ready").length],
          ["Published", state.calendar.filter(i=>i.status==="published").length],
        ].map(([labelText,val]) => (
          <div key={String(labelText)} className={card}><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500">{labelText}</p><p className="mt-2 text-2xl font-bold text-white">{val}</p></div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[360px_1fr]">
        <div className={card}>
          <div className="flex items-center justify-between gap-3">
            <div><h2 className="text-sm font-semibold text-white">{monthLabel}</h2><p className="mt-1 text-xs text-neutral-400">Items scheduled this month.</p></div>
            <div className="flex gap-1">
              <button onClick={()=>setMonthOffset((v)=>v-1)} className="rounded-lg border border-white/10 p-2 text-neutral-300 hover:bg-white/5"><ChevronLeft className="h-4 w-4" /></button>
              <button onClick={()=>setMonthOffset((v)=>v+1)} className="rounded-lg border border-white/10 p-2 text-neutral-300 hover:bg-white/5"><ChevronRight className="h-4 w-4" /></button>
            </div>
          </div>
          <div className="mt-4 space-y-2">
            {monthItems.length === 0 ? <div className="rounded-xl border border-dashed border-white/15 p-6 text-center text-sm text-neutral-500">No items in {monthLabel}.</div> : monthItems.map((item) => (
              <div key={item.id} className="rounded-xl border border-white/8 bg-white/[0.02] p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium text-white">{item.title || "Untitled"}</p>
                  <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold capitalize text-neutral-300">{item.status.replace("_"," ")}</span>
                </div>
                <p className="mt-1 text-[11px] text-neutral-500">{item.date} · {item.channel}</p>
              </div>
            ))}
          </div>
        </div>

        <div className={card}>
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div><h2 className="text-sm font-semibold text-white">Content schedule</h2><p className="mt-1 text-xs text-neutral-400">Plan website and social publishing. Sample items are included and can be replaced.</p></div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input value={q} onChange={(e)=>setQ(e.target.value)} placeholder="Search schedule..." className={`${input} sm:w-52`} />
              <select value={channel} onChange={(e)=>setChannel(e.target.value)} className={`${input} sm:w-36`}><option value="all">All channels</option><option value="website">Website</option><option value="instagram">Instagram</option><option value="facebook">Facebook</option><option value="tiktok">TikTok</option><option value="whatsapp">WhatsApp</option><option value="email">Email</option></select>
              <select value={status} onChange={(e)=>setStatus(e.target.value)} className={`${input} sm:w-36`}><option value="all">All statuses</option><option value="planned">Planned</option><option value="in_progress">In progress</option><option value="ready">Ready</option><option value="published">Published</option></select>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            {filtered.map((item) => (
              <div key={item.id} className="grid gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-4 md:grid-cols-2 xl:grid-cols-6">
                <div className="xl:col-span-2"><label className={label}>Title</label><input value={item.title} onChange={(e)=>upsert({...item,title:e.target.value})} className={input} /></div>
                <div><label className={label}>Date</label><input type="date" value={item.date} onChange={(e)=>upsert({...item,date:e.target.value})} className={input} /></div>
                <div><label className={label}>Channel</label><select value={item.channel} onChange={(e)=>upsert({...item,channel:e.target.value as any})} className={input}><option value="website">Website</option><option value="instagram">Instagram</option><option value="facebook">Facebook</option><option value="tiktok">TikTok</option><option value="whatsapp">WhatsApp</option><option value="email">Email</option></select></div>
                <div><label className={label}>Status</label><select value={item.status} onChange={(e)=>upsert({...item,status:e.target.value as any})} className={input}><option value="planned">Planned</option><option value="in_progress">In progress</option><option value="ready">Ready</option><option value="published">Published</option></select></div>
                <div><label className={label}>Owner</label><input value={item.owner} onChange={(e)=>upsert({...item,owner:e.target.value})} className={input} /></div>
                <div className="md:col-span-2 xl:col-span-5"><label className={label}>Notes</label><input value={item.notes} onChange={(e)=>upsert({...item,notes:e.target.value})} className={input} /></div>
                <div className="flex items-end"><button onClick={()=>remove(item.id)} className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-red-500/20 px-3 text-xs font-semibold text-red-300 hover:bg-red-500/10"><Trash2 className="h-4 w-4" /> Remove</button></div>
              </div>
            ))}
            {filtered.length === 0 && <div className="rounded-xl border border-dashed border-white/15 p-10 text-center"><CalendarDays className="mx-auto h-6 w-6 text-neutral-600" /><p className="mt-3 text-sm font-medium text-white">No scheduled items found</p><p className="mt-1 text-xs text-neutral-500">Add a content item or clear your filters.</p></div>}
          </div>
        </div>
      </div>

      <div className={card}>
        <h3 className="text-sm font-semibold text-white">Add schedule item</h3>
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <div className="xl:col-span-2"><label className={label}>Title</label><input value={draft.title} onChange={(e)=>setDraft({...draft,title:e.target.value})} className={input} placeholder="Publish new promo banner" /></div>
          <div><label className={label}>Date</label><input type="date" value={draft.date} onChange={(e)=>setDraft({...draft,date:e.target.value})} className={input} /></div>
          <div><label className={label}>Channel</label><select value={draft.channel} onChange={(e)=>setDraft({...draft,channel:e.target.value as any})} className={input}><option value="website">Website</option><option value="instagram">Instagram</option><option value="facebook">Facebook</option><option value="tiktok">TikTok</option><option value="whatsapp">WhatsApp</option><option value="email">Email</option></select></div>
          <div><label className={label}>Status</label><select value={draft.status} onChange={(e)=>setDraft({...draft,status:e.target.value as any})} className={input}><option value="planned">Planned</option><option value="in_progress">In progress</option><option value="ready">Ready</option><option value="published">Published</option></select></div>
          <div className="md:col-span-2 xl:col-span-5"><label className={label}>Notes</label><input value={draft.notes} onChange={(e)=>setDraft({...draft,notes:e.target.value})} className={input} /></div>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <button onClick={() => { if (!draft.title.trim() || !draft.date) { setNotice("Title and date are required."); return; } upsert({ ...draft, id:id() }); setDraft({ ...empty, id:id() }); setNotice("Schedule item added. Click Save calendar to persist."); }} className={btn}><Plus className="h-4 w-4" /> Add item</button>
          <button onClick={async ()=>{ await save(state,{area:"Publishing Calendar", message:"Saved publishing calendar changes.", kind:"operations"}); setNotice("Calendar saved."); }} disabled={saving} className={primary}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save calendar</button>
        </div>
      </div>
    </div>
  );
}
