"use client";
import { useState } from "react";
import { CheckCircle2, Copy, ExternalLink, KeyRound, Loader2, LogOut, Save, ShieldCheck, TriangleAlert } from "lucide-react";
import { useAdminState } from "./use-admin-state";

const card = "rounded-2xl border border-white/10 bg-[#0b0b0b] p-5";
const input = "h-10 w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 text-sm text-white placeholder:text-neutral-500 focus:border-lime-400/40 focus:outline-none";
const label = "mb-1.5 block text-xs font-medium text-neutral-300";
const primary = "inline-flex min-h-[42px] items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-black hover:bg-neutral-200 disabled:opacity-50";

export function SettingsSecurityClient({ siteUrl, storeConfigured, imagesConfigured, contentUpdatedAt }: { siteUrl: string; storeConfigured: boolean; imagesConfigured: boolean; contentUpdatedAt: string }) {
  const { state, setState, loading, saving, error, save } = useAdminState();
  const [notice, setNotice] = useState<string | null>(null);
  const [confirm, setConfirm] = useState("");
  if (loading) return <div className="text-sm text-neutral-400">Loading settings...</div>;
  const a = (state as any).analytics || { gaMeasurementId:"", searchConsoleProperty:"", monthlyVisitorsNote:"", monthlyOrdersNote:"", topChannelNote:"" };
  const setA = (patch: any) => setState({ ...state, ...( { analytics: { ...a, ...patch } } as any) });

  const envRows = [
    { name: "ADMIN_SESSION_SECRET", ok: true, note: "Server auth configured (required)." },
    { name: "ADMIN_PASSWORD_HASH", ok: true, note: "Server auth configured (required)." },
    { name: "ADMIN_TOTP_SECRET", ok: true, note: "Server auth configured (required)." },
    { name: "ADMIN_OWNER_EMAIL", ok: true, note: "Server auth configured (required)." },
    { name: "CONTENT_BLOB_READ_WRITE_TOKEN", ok: storeConfigured, note: storeConfigured ? "Connected for content publishing/snapshots." : "Missing - publishing disabled." },
    { name: "BLOB_READ_WRITE_TOKEN", ok: imagesConfigured, note: imagesConfigured ? "Connected for image uploads." : "Missing - image uploads disabled." },
  ];

  return (
    <div className="space-y-6">
      {error && <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}
      {notice && <div className="rounded-xl border border-lime-400/30 bg-lime-400/10 px-4 py-3 text-sm text-lime-200">{notice}</div>}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className={card}><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500">Owner access</p><p className="mt-2 text-xl font-bold text-lime-300">Protected</p><p className="mt-1 text-xs text-neutral-400">Password + TOTP MFA, single owner only.</p></div>
        <div className={card}><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500">Publishing</p><p className={`mt-2 text-xl font-bold ${storeConfigured ? "text-lime-300" : "text-amber-300"}`}>{storeConfigured ? "Connected" : "Setup needed"}</p><p className="mt-1 text-xs text-neutral-400">Last content publish: {new Date(contentUpdatedAt).toLocaleString("en-GH")}</p></div>
        <div className={card}><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500">Public website</p><p className="mt-2 text-xl font-bold text-white">5 pages</p><p className="mt-1 text-xs text-neutral-400">Admin console is isolated from public navigation.</p></div>
      </div>

      <div className={card}>
        <div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-lime-300" /><h2 className="text-sm font-semibold text-white">Security & access</h2></div>
        <p className="mt-1 text-xs text-neutral-400">Owner-only access. No customer accounts, no public admin registration, and no payment data is handled by this console.</p>
        <div className="mt-4 space-y-3">
          {[
            "Admin routes require an authenticated owner session (password + TOTP).",
            "Admin pages and APIs are marked noindex/nofollow and no-store.",
            "State-changing admin API requests enforce same-origin checks.",
            "Secrets are server-only environment variables and are never exposed to the browser.",
          ].map((t) => (
            <div key={t} className="flex items-start gap-3 rounded-xl border border-white/8 bg-white/[0.02] px-4 py-3 text-sm text-neutral-300"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-lime-300" /><span>{t}</span></div>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <button onClick={async ()=>{ await fetch('/api/admin/auth/logout', {method:'POST'}); window.location.href='/admin/login?reason=signed_out'; }} className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-white/15 px-4 text-xs font-semibold text-white hover:bg-white/5"><LogOut className="h-4 w-4" /> Sign out</button>
          <a href="/admin/login" className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-white/15 px-4 text-xs font-semibold text-white hover:bg-white/5"><KeyRound className="h-4 w-4" /> Open login page</a>
        </div>
      </div>

      <div className={card}>
        <h2 className="text-sm font-semibold text-white">Environment / storage status</h2>
        <p className="mt-1 text-xs text-neutral-400">Status indicators only. Secret values are never shown.</p>
        <div className="mt-4 divide-y divide-white/8 rounded-xl border border-white/10">
          {envRows.map((row) => (
            <div key={row.name} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3"><span className={`h-2 w-2 rounded-full ${row.ok ? "bg-lime-400" : "bg-amber-400"}`} /><code className="text-xs text-neutral-200">{row.name}</code></div>
              <div className="flex items-center gap-3"><span className="text-xs text-neutral-500">{row.note}</span><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${row.ok ? "bg-lime-400/10 text-lime-200" : "bg-amber-400/10 text-amber-200"}`}>{row.ok ? "Configured" : "Action needed"}</span></div>
            </div>
          ))}
        </div>
      </div>

      <div className={card}>
        <h2 className="text-sm font-semibold text-white">Site settings</h2>
        <p className="mt-1 text-xs text-neutral-400">Operational settings and references used by the owner.</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div><label className={label}>Canonical site URL</label><input value={siteUrl} readOnly className={`${input} opacity-70`} /></div>
          <div><label className={label}>Search Console property</label><input value={a.searchConsoleProperty || ""} onChange={(e)=>setA({searchConsoleProperty:e.target.value})} className={input} /></div>
          <div><label className={label}>GA4 Measurement ID (reference)</label><input value={a.gaMeasurementId || ""} onChange={(e)=>setA({gaMeasurementId:e.target.value})} className={input} placeholder="G-XXXXXXXXXX" /></div>
          <div className="flex items-end"><button onClick={async ()=>{ await save(state as any,{area:"Settings & Security", message:"Updated admin settings.", kind:"settings"}); setNotice("Settings saved."); }} disabled={saving} className={primary}>{saving?<Loader2 className="h-4 w-4 animate-spin"/>:<Save className="h-4 w-4" />} Save settings</button></div>
        </div>
      </div>

      <div className={card}>
        <h2 className="text-sm font-semibold text-white">Danger zone / recovery</h2>
        <p className="mt-1 text-xs text-neutral-400">Use History & Backup to restore snapshots or reset content. This is protected by confirmation prompts.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <a href="/admin/experience/page-manager" className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-white/15 px-4 text-xs font-semibold text-white hover:bg-white/5">Open Page Manager / History</a>
          <a href={siteUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-white/15 px-4 text-xs font-semibold text-white hover:bg-white/5">View live site <ExternalLink className="h-3.5 w-3.5" /></a>
        </div>
        <div className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/5 p-4">
          <div className="flex items-start gap-3"><TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" /><div><p className="text-sm font-medium text-amber-100">Reset/restore actions are available in History & Backup</p><p className="mt-1 text-xs text-amber-100/80">Those actions create/restore snapshots and require confirmation before applying.</p></div></div>
        </div>
      </div>
    </div>
  );
}
