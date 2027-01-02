"use client";

import {
  createContext,
  useContext,
  useRef,
  useState,
  type RefObject,
} from "react";
import {
  AlertCircle,
  ArrowUpRight,
  BookOpen,
  Building2,
  CheckCircle2,
  Clock,
  CloudUpload,
  Download,
  ExternalLink,
  History,
  Home,
  Image as ImageIcon,
  Loader2,
  Mail,
  Package,
  RotateCcw,
  Save,
  Search,
  Truck,
  Upload,
} from "lucide-react";
import {
  ACCENT_CLASSES,
  CONTENT_TOKENS_HELP,
  IMAGE_SLOTS,
  IMAGE_SLOT_LABELS,
  accentTones,
  buildWhatsAppUrl,
  formatGhs,
  pillarIcons,
  type ImageSlot,
  type SiteContent,
} from "@/lib/content-schema";
import type { ContentHistoryEntry } from "@/lib/content-store";
import {
  AddButton,
  Card,
  Grid,
  NumberField,
  RepeatableCard,
  SelectField,
  TextAreaField,
  TextField,
  ToggleField,
  clone,
  setByPath,
} from "@/app/admin/form-controls";

export type ContentTabId = "overview" | "business" | "home" | "about" | "products" | "delivery" | "contact" | "images" | "seo" | "history";

const TABS: { id: ContentTabId; label: string; description: string; icon: typeof Home }[] = [
  { id: "overview", label: "Overview", description: "Status and shortcuts", icon: Home },
  { id: "business", label: "Business Details", description: "Contact, hours, delivery", icon: Building2 },
  { id: "home", label: "Home Page", description: "Hero, banners, highlights", icon: Home },
  { id: "about", label: "About Page", description: "Story, metrics, craft", icon: BookOpen },
  { id: "products", label: "Products", description: "Boxes, blends, prices", icon: Package },
  { id: "delivery", label: "Ordering & Delivery", description: "Steps, rates, storage", icon: Truck },
  { id: "contact", label: "Contact & FAQs", description: "Cards and Q&A", icon: Mail },
  { id: "images", label: "Images", description: "Upload brand photos", icon: ImageIcon },
  { id: "seo", label: "SEO & Search", description: "Page titles and descriptions", icon: Search },
  { id: "history", label: "History & Backup", description: "Restore previous versions", icon: History },
];

const TOKEN_HINT = `Shortcuts you can use: ${CONTENT_TOKENS_HELP}`;


function SectionControls<T extends string>({ title, ids, labels, orderPath, sectionsPath, value, set }: { title:string; ids: readonly T[]; labels: Record<T,string>; orderPath:string; sectionsPath:string; value: any; set:(p:string,v:unknown)=>void }) {
  const order = ((value?.sectionOrder?.length ? value.sectionOrder : ids) as T[]).filter((id, i, arr) => ids.includes(id) && arr.indexOf(id)===i);
  for (const id of ids) if (!order.includes(id)) order.push(id);
  const sections = value?.sections ?? {};
  const move = (idx:number, dir:-1|1) => {
    const next=[...order]; const j=idx+dir; if(j<0||j>=next.length) return; const t=next[idx]; next[idx]=next[j]; next[j]=t; set(orderPath,next);
  };
  return (
    <Card title={title} description="Reorder or hide sections. Hidden sections stay saved and can be restored.">
      <div className="space-y-2">
        {order.map((id, idx) => {
          const enabled = sections?.[id]?.enabled !== false;
          return (
            <div key={String(id)} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
              <div className="flex items-center gap-3">
                <button type="button" onClick={()=>set(sectionsPath + "." + String(id) + ".enabled", !enabled)} className={"h-5 w-9 rounded-full transition " + (enabled?"bg-lime-400/80":"bg-white/15")} aria-label={"Toggle " + String(id)}><span className={"block h-4 w-4 rounded-full bg-white transition " + (enabled?"translate-x-4":"translate-x-0.5")} /></button>
                <span className={"text-sm " + (enabled?"text-neutral-100":"text-neutral-500")}>{labels[id]}</span>
                {!enabled && <span className="text-[10px] uppercase tracking-[0.14em] text-neutral-500">Hidden</span>}
              </div>
              <div className="flex items-center gap-1">
                <button type="button" onClick={()=>move(idx,-1)} className="rounded-md border border-white/10 px-2 py-1 text-xs text-neutral-300 hover:bg-white/5">Up</button>
                <button type="button" onClick={()=>move(idx,1)} className="rounded-md border border-white/10 px-2 py-1 text-xs text-neutral-300 hover:bg-white/5">Down</button>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
interface EditorContextValue { c: SiteContent; set: (path: string, value: unknown) => void; disabled: boolean; }
const EditorContext = createContext<EditorContextValue | null>(null);
function useEditor(): EditorContextValue { const value = useContext(EditorContext); if (!value) throw new Error("Editor context missing"); return value; }
function toList(value: string): string[] { return value.split(",").map((item) => item.trim()).filter(Boolean); }
function formatTimestamp(iso: string): string { const date = new Date(iso); if (Number.isNaN(date.getTime())) return "Not saved yet"; return date.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }); }

export function ContentManager({
  initialContent,
  initialHistory,
  storeConfigured,
  imagesConfigured,
  siteUrl,
  initialTab = "overview",
  allowedTabs,
}: {
  initialContent: SiteContent;
  initialHistory: ContentHistoryEntry[];
  storeConfigured: boolean;
  imagesConfigured: boolean;
  siteUrl: string;
  initialTab?: ContentTabId;
  allowedTabs?: ContentTabId[];
}) {
  const tabs = allowedTabs ? TABS.filter((t) => allowedTabs.includes(t.id)) : TABS;
  const [published, setPublished] = useState<SiteContent>(initialContent);
  const [draft, setDraft] = useState<SiteContent>(() => clone(initialContent));
  const [history, setHistory] = useState<ContentHistoryEntry[]>(initialHistory);
  const [tab, setTab] = useState<ContentTabId>(allowedTabs?.includes(initialTab) ? initialTab : (tabs[0]?.id ?? "overview"));
  const [saving, setSaving] = useState(false);
  const [uploadingSlot, setUploadingSlot] = useState<ImageSlot | null>(null);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [previewDevice, setPreviewDevice] = useState<"desktop"|"tablet"|"mobile">("desktop");
  const [previewMode, setPreviewMode] = useState<"draft"|"live">("live");
  const importRef = useRef<HTMLInputElement | null>(null);
  const dirty = JSON.stringify(draft) !== JSON.stringify(published);
  const activeTab = tabs.find((item) => item.id === tab) ?? tabs[0];

  const set = (path: string, value: unknown) => { setDraft((prev) => setByPath(prev, path, value)); setNotice(null); };
  const syncFromServer = (content: SiteContent, nextHistory?: ContentHistoryEntry[]) => { setPublished(content); setDraft(clone(content)); if (nextHistory) setHistory(nextHistory); };

  const saveDraft = async () => {
    setSaving(true); setNotice(null);
    try {
      const res = await fetch("/api/admin/content/draft", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(draft) });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; content?: SiteContent; error?: string };
      if (!res.ok || !body.ok || !body.content) throw new Error(body.error ?? "Unable to save draft.");
      setDraft(clone(body.content));
      setNotice({ type: "success", text: "Draft saved. Use Preview draft to review it on the real site before publishing." });
    } catch (error) { setNotice({ type: "error", text: error instanceof Error ? error.message : "Unable to save draft." }); }
    finally { setSaving(false); }
  };

  const publish = async () => {
    if (!window.confirm("Publish these changes to the live website now? A snapshot will be saved so you can restore it later.")) return;
    setSaving(true); setNotice(null);
    try {
      const res = await fetch("/api/admin/content", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(draft) });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; content?: SiteContent; history?: ContentHistoryEntry[]; error?: string };
      if (!res.ok || !body.ok || !body.content) throw new Error(body.error ?? "Unable to publish changes.");
      syncFromServer(body.content, body.history);
      setNotice({ type: "success", text: "Published. Your changes are live on the website now." });
    } catch (error) { setNotice({ type: "error", text: error instanceof Error ? error.message : "Unable to publish changes." }); }
    finally { setSaving(false); }
  };

  const setPreview = async (mode: "draft"|"live") => {
    await fetch("/api/admin/content/preview", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode }) }).catch(() => null);
    setPreviewMode(mode);
    window.open(siteUrl, "_blank", "noopener,noreferrer");
  };

  const discard = () => { setDraft(clone(published)); setNotice({ type: "success", text: "Unsaved edits discarded." }); };

  const uploadImage = async (slot: ImageSlot, file: File) => {
    setUploadingSlot(slot); setNotice(null);
    try {
      const form = new FormData(); form.set("slot", slot); form.set("file", file);
      const res = await fetch("/api/admin/content/image", { method: "POST", body: form });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; url?: string; error?: string };
      if (!res.ok || !body.ok || !body.url) throw new Error(body.error ?? "Image upload failed.");
      set(`images.${slot}`, body.url);
      setNotice({ type: "success", text: "Image uploaded. Click Publish changes to show it on the live website." });
    } catch (error) { setNotice({ type: "error", text: error instanceof Error ? error.message : "Image upload failed." }); }
    finally { setUploadingSlot(null); }
  };

  const restoreSnapshot = async (pathname: string) => {
    if (!window.confirm("Restore this saved version? Your current live content will be saved as a new version first.")) return;
    setSaving(true); setNotice(null);
    try {
      const res = await fetch("/api/admin/content/restore", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pathname }) });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; content?: SiteContent; history?: ContentHistoryEntry[]; error?: string };
      if (!res.ok || !body.ok || !body.content) throw new Error(body.error ?? "Unable to restore that version.");
      syncFromServer(body.content, body.history); setNotice({ type: "success", text: "That version is now live." });
    } catch (error) { setNotice({ type: "error", text: error instanceof Error ? error.message : "Restore failed." }); }
    finally { setSaving(false); }
  };

  const resetContent = async () => {
    if (!window.confirm("Reset the website to the original launch content? Your current content will be saved in History first.")) return;
    setSaving(true); setNotice(null);
    try {
      const res = await fetch("/api/admin/content/reset", { method: "POST" });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; content?: SiteContent; history?: ContentHistoryEntry[]; error?: string };
      if (!res.ok || !body.ok || !body.content) throw new Error(body.error ?? "Unable to reset content.");
      syncFromServer(body.content, body.history); setNotice({ type: "success", text: "Original website content restored." });
    } catch (error) { setNotice({ type: "error", text: error instanceof Error ? error.message : "Reset failed." }); }
    finally { setSaving(false); }
  };

  const downloadBackup = () => {
    const blob = new Blob([JSON.stringify(published, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob); const link = document.createElement("a");
    link.href = url; link.download = `website-content-${new Date().toISOString().slice(0, 10)}.json`; link.click(); URL.revokeObjectURL(url);
    setNotice({ type: "success", text: "Backup file downloaded." });
  };

  const importBackup = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as Partial<SiteContent>;
      if (parsed.version !== 1 || !parsed.brand || !parsed.products || !parsed.faqs) throw new Error("This does not look like a website content backup.");
      setDraft(clone(parsed as SiteContent));
      setNotice({ type: "success", text: "Backup loaded into the editor. Review, then click Publish changes." });
    } catch (error) { setNotice({ type: "error", text: error instanceof Error ? error.message : "Unable to read that backup file." }); }
  };

  const editorValue: EditorContextValue = { c: draft, set, disabled: !storeConfigured };

  return (
    <EditorContext.Provider value={editorValue}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0b0b0b] p-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-semibold ${dirty ? "border-amber-400/30 bg-amber-400/10 text-amber-200" : "border-lime-400/25 bg-lime-400/10 text-lime-200"}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${dirty ? "bg-amber-400" : "bg-lime-400"}`} />
              {dirty ? "Unsaved changes" : "All changes published"}
            </span>
            <span className="text-xs text-neutral-500">Last published: {formatTimestamp(published.updatedAt)}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => void setPreview("draft")} disabled={!storeConfigured || saving} className="min-h-[40px] rounded-full border border-white/15 px-4 text-xs font-semibold text-neutral-200 hover:bg-white/5 disabled:opacity-40">Preview draft</button>
            <button type="button" onClick={() => void saveDraft()} disabled={!storeConfigured || saving} className="min-h-[40px] rounded-full border border-lime-400/30 bg-lime-400/10 px-4 text-xs font-semibold text-lime-200 hover:bg-lime-400/15 disabled:opacity-40">{saving ? "Saving..." : "Save draft"}</button>
            {dirty && <button type="button" onClick={discard} disabled={saving} className="min-h-[40px] rounded-full border border-white/15 px-4 text-xs font-semibold text-neutral-200 hover:bg-white/5 disabled:opacity-40">Discard</button>}
            <button type="button" onClick={() => void publish()} disabled={!storeConfigured || saving} className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-white px-4 text-xs font-bold text-black hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-40">
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              {saving ? "Working..." : "Publish"}
            </button>
          </div>
        </div>

        {notice && (
          <div role="status" className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs ${notice.type === "success" ? "border-lime-400/30 bg-lime-400/10 text-lime-200" : "border-red-500/30 bg-red-500/10 text-red-200"}`}>
            {notice.type === "success" ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />}
            <span className="flex-1 leading-relaxed">{notice.text}</span>
            <button type="button" onClick={() => setNotice(null)} className="text-[11px] opacity-70 hover:opacity-100">Dismiss</button>
          </div>
        )}

      <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-lime-300/80">Visual preview</p>
            <p className="mt-1 text-xs text-neutral-400">Save a draft, then use Preview draft to open the real site in draft mode for this admin browser. Embedded frame below gives quick desktop/tablet/mobile sizing.</p>
          </div>
          <div className="flex items-center gap-2">
            {(["desktop","tablet","mobile"] as const).map((d) => (
              <button key={d} type="button" onClick={() => setPreviewDevice(d)} className={`min-h-[36px] rounded-full px-3 text-[11px] font-semibold uppercase tracking-[0.12em] ${previewDevice===d?"bg-white text-black":"border border-white/15 text-neutral-300 hover:bg-white/5"}`}>{d}</button>
            ))}
            <button type="button" onClick={() => void setPreview("live")} className="min-h-[36px] rounded-full border border-white/15 px-3 text-[11px] font-semibold text-neutral-300 hover:bg-white/5">Open live site</button>
          </div>
        </div>
        <div className="mt-4 overflow-auto rounded-xl border border-white/10 bg-black/40 p-3">
          <div className="mx-auto transition-all" style={{ maxWidth: previewDevice==="mobile" ? 390 : previewDevice==="tablet" ? 834 : 1280 }}>
            <div className="mb-2 flex items-center justify-between text-[11px] text-neutral-500"><span>Embedded frame ({previewDevice})</span><span>{siteUrl}</span></div>
            <iframe title="Site preview" src={siteUrl} className="h-[680px] w-full rounded-lg border border-white/10 bg-white" />
          </div>
        </div>
      </div>

        {(!storeConfigured || !imagesConfigured) && (
          <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-100">
            <p className="font-bold">Storage setup needed</p>
            <p className="mt-1">{!storeConfigured && <>Add <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[11px]">CONTENT_BLOB_READ_WRITE_TOKEN</code> for live publishing. </>}{!imagesConfigured && <>Add <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[11px]">BLOB_READ_WRITE_TOKEN</code> for image uploads.</>}</p>
          </div>
        )}

        <div className="flex flex-col gap-6 xl:flex-row">
          {tabs.length > 1 && (
            <aside className="xl:w-56 xl:shrink-0">
              <div className="flex gap-2 overflow-x-auto pb-1 xl:sticky xl:top-24 xl:flex-col xl:overflow-visible">
                {tabs.map((item) => {
                  const Icon = item.icon;
                  const active = item.id === tab;
                  return (
                    <button key={item.id} type="button" onClick={() => setTab(item.id)} className={`flex min-w-[150px] items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left transition-colors xl:min-w-0 ${active ? "border-lime-400/35 bg-lime-400/10 text-white" : "border-white/10 bg-[#0b0b0b] text-neutral-400 hover:border-white/20 hover:text-white"}`}>
                      <Icon className={`h-4 w-4 shrink-0 ${active ? "text-lime-300" : "text-neutral-500"}`} />
                      <span className="min-w-0"><span className="block text-xs font-semibold">{item.label}</span><span className="hidden text-[10px] text-neutral-500 xl:block">{item.description}</span></span>
                    </button>
                  );
                })}
              </div>
            </aside>
          )}

          <div className="min-w-0 flex-1 space-y-6">
            {activeTab && tabs.length > 1 && (
              <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-lime-400">Content editor</p>
                  <h2 className="mt-1 text-xl font-bold text-white">{activeTab.label}</h2>
                  <p className="mt-1 text-xs text-neutral-400">{activeTab.description}</p>
                </div>
                <a href={siteUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/15 px-4 text-xs font-semibold text-neutral-200 hover:bg-white/5 hover:text-white">View live site <ArrowUpRight className="h-3.5 w-3.5" /></a>
              </div>
            )}

            {tab === "overview" && <OverviewSection content={draft} history={history} siteUrl={siteUrl} storeConfigured={storeConfigured} dirty={dirty} />}
            {tab === "business" && <BusinessSection />}
            {tab === "home" && <HomeSection />}
            {tab === "about" && <AboutSection />}
            {tab === "products" && <ProductsSection />}
            {tab === "delivery" && <DeliverySection />}
            {tab === "contact" && <ContactSection />}
            {tab === "images" && <ImagesSection content={draft} uploadingSlot={uploadingSlot} storeConfigured={imagesConfigured} onUpload={uploadImage} />}
            {tab === "seo" && <SeoSection />}
            {tab === "history" && <HistorySection published={published} history={history} storeConfigured={storeConfigured} onRestore={restoreSnapshot} onReset={resetContent} onDownload={downloadBackup} onImport={importBackup} importRef={importRef} />}
          </div>
        </div>
      </div>
    </EditorContext.Provider>
  );
}

function OverviewSection({
  content,
  history,
  siteUrl,
  storeConfigured,
  dirty,
}: {
  content: SiteContent;
  history: ContentHistoryEntry[];
  siteUrl: string;
  storeConfigured: boolean;
  dirty: boolean;
}) {
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
            Publishing
          </p>
          <p className={`mt-2 text-lg font-bold ${storeConfigured ? "text-lime-300" : "text-amber-300"}`}>
            {storeConfigured ? "Instant updates" : "Not connected"}
          </p>
          <p className="mt-1 text-xs text-neutral-400">
            {storeConfigured
              ? "Changes go live immediately when you publish."
              : "Connect a Vercel Blob store to enable saving."}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
            Last Published
          </p>
          <p className="mt-2 text-lg font-bold">{formatTimestamp(content.updatedAt)}</p>
          <p className="mt-1 text-xs text-neutral-400">
            {dirty ? "You have newer unsaved edits." : "Live site matches your editor."}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
            Saved Versions
          </p>
          <p className="mt-2 text-lg font-bold">{history.length}</p>
          <p className="mt-1 text-xs text-neutral-400">
            Roll back anytime from History &amp; Backup.
          </p>
        </div>
      </div>

      <Card
        title="Your five public pages"
        description="Every word, price, phone number, and image on these pages is editable from the sidebar."
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {content.navigation.map((item) => (
            <a
              key={item.href}
              href={`${siteUrl}${item.href}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between rounded-xl border border-white/10 bg-[#050508] px-4 py-3.5 text-xs font-semibold text-neutral-200 transition-colors hover:border-lime-400/40 hover:text-white"
            >
              <span>{item.label}</span>
              <ExternalLink className="h-3.5 w-3.5 text-neutral-500" aria-hidden="true" />
            </a>
          ))}
        </div>
      </Card>

      <Card
        title="How to make a change"
        description="No coding or redeploying needed."
      >
        <ol className="grid gap-3 md:grid-cols-3">
          {[
            {
              step: "1",
              title: "Pick a section",
              body: "Use the menu on the left to find the text or setting you want to change.",
            },
            {
              step: "2",
              title: "Edit in plain language",
              body: "Type your new wording, price, or hours. Shortcuts like {phone} keep details in sync.",
            },
            {
              step: "3",
              title: "Click Publish changes",
              body: "Your update appears on the live website immediately. A saved version is kept automatically.",
            },
          ].map((item) => (
            <li key={item.step} className="rounded-xl border border-white/5 bg-[#050508] p-4">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-lime-400/15 text-xs font-bold text-lime-300">
                {item.step}
              </span>
              <h4 className="mt-3 text-sm font-bold">{item.title}</h4>
              <p className="mt-1 text-xs leading-relaxed text-neutral-400">{item.body}</p>
            </li>
          ))}
        </ol>
      </Card>

      <Card title="Order & contact shortcuts" description="What customers currently see.">
        <div className="grid gap-3 text-xs sm:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-[#050508] p-4">
            <p className="font-semibold text-neutral-300">WhatsApp ordering</p>
            <p className="mt-1 text-neutral-400">
              {buildWhatsAppUrl(content.contact.whatsappNumber).replace("https://wa.me/", "+")}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#050508] p-4">
            <p className="font-semibold text-neutral-300">Hours & delivery</p>
            <p className="mt-1 text-neutral-400">
              {content.hours.summary} ·{" "}
              {formatGhs(content.delivery.standardFeeGhs, content.delivery.currencySymbol)} standard,{" "}
              free over{" "}
              {formatGhs(content.delivery.freeThresholdGhs, content.delivery.currencySymbol)}
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}

function BusinessSection() {
  const { c, set } = useEditor();
  return (
    <div className="space-y-6">
      <Card title="Brand identity" description="Name, tagline, and description used across the site and search results.">
        <Grid>
          <TextField label="Full brand name" value={c.brand.brandName} onChange={(v) => set("brand.brandName", v)} />
          <TextField label="Short name (logo)" value={c.brand.shortName} onChange={(v) => set("brand.shortName", v)} />
          <TextField label="Logo sub-mark" value={c.brand.subMark} onChange={(v) => set("brand.subMark", v)} />
          <TextField label="Tagline" value={c.brand.tagline} onChange={(v) => set("brand.tagline", v)} />
          <TextAreaField
            label="Business description"
            value={c.brand.description}
            onChange={(v) => set("brand.description", v)}
            wide
            hint="Shown in search engine snippets and business listings."
          />
          <TextField label="Footer tagline" value={c.brand.footerLine} onChange={(v) => set("brand.footerLine", v)} wide />
        </Grid>
      </Card>

      <Card title="Phone, WhatsApp & email" description="Used for click-to-call, WhatsApp order links, and displayed contact details.">
        <Grid>
          <TextField label="Primary phone (display)" value={c.contact.primaryPhone} onChange={(v) => set("contact.primaryPhone", v)} />
          <TextField label="Secondary phone (display)" value={c.contact.secondaryPhone} onChange={(v) => set("contact.secondaryPhone", v)} />
          <TextField
            label="Primary phone with country code"
            value={c.contact.internationalPhone}
            onChange={(v) => set("contact.internationalPhone", v)}
            hint="Used for tel: links, e.g. +233593953835."
          />
          <TextField
            label="WhatsApp number (digits only)"
            value={c.contact.whatsappNumber}
            onChange={(v) => set("contact.whatsappNumber", v.replace(/\D/g, ""))}
            hint="Include country code without +, e.g. 233593953835."
          />
          <TextField
            label="Email address"
            value={c.contact.email}
            onChange={(v) => set("contact.email", v)}
            wide
          />
          <TextField label="Header WhatsApp button text" value={c.brand.whatsappHeaderLabel} onChange={(v) => set("brand.whatsappHeaderLabel", v)} />
          <TextField label="Floating WhatsApp button text" value={c.brand.whatsappFabLabel} onChange={(v) => set("brand.whatsappFabLabel", v)} />
        </Grid>
      </Card>

      <Card title="Location & opening hours" description="Shown on the Contact, Delivery, and About pages.">
        <Grid>
          <TextField label="Street / building" value={c.location.street} onChange={(v) => set("location.street", v)} />
          <TextField label="City" value={c.location.city} onChange={(v) => set("location.city", v)} />
          <TextField label="Region" value={c.location.region} onChange={(v) => set("location.region", v)} />
          <TextField label="Country" value={c.location.country} onChange={(v) => set("location.country", v)} />
          <TextField label="Country code" value={c.location.countryCode} onChange={(v) => set("location.countryCode", v)} />
          <TextField
            label="Full address (one line)"
            value={c.location.fullAddress}
            onChange={(v) => set("location.fullAddress", v)}
            wide
          />
          <TextField label="Opening days" value={c.hours.days} onChange={(v) => set("hours.days", v)} />
          <TextField label="Opening time" value={c.hours.time} onChange={(v) => set("hours.time", v)} />
          <TextField
            label="Hours summary"
            value={c.hours.summary}
            onChange={(v) => set("hours.summary", v)}
            wide
            hint={TOKEN_HINT}
          />
        </Grid>
      </Card>

      <Card title="Delivery pricing & coverage" description="Changing fees updates delivery copy automatically where {fee} and {threshold} shortcuts are used.">
        <Grid>
          <TextField label="Currency code" value={c.delivery.currency} onChange={(v) => set("delivery.currency", v)} />
          <TextField label="Currency symbol" value={c.delivery.currencySymbol} onChange={(v) => set("delivery.currencySymbol", v)} />
          <NumberField
            label="Standard delivery fee"
            value={c.delivery.standardFeeGhs}
            onChange={(v) => set("delivery.standardFeeGhs", v)}
            prefix={c.delivery.currencySymbol}
          />
          <NumberField
            label="Free delivery from"
            value={c.delivery.freeThresholdGhs}
            onChange={(v) => set("delivery.freeThresholdGhs", v)}
            prefix={c.delivery.currencySymbol}
          />
          <TextField
            label="Delivery coverage"
            value={c.delivery.coverage}
            onChange={(v) => set("delivery.coverage", v)}
            wide
          />
        </Grid>
      </Card>

      <Card title="Menu & footer labels" description="Navigation item wording (page addresses stay fixed).">
        <Grid>
          {c.navigation.map((item, idx) => (
            <TextField
              key={item.href}
              label={`Navigation label (${item.href})`}
              value={item.label}
              onChange={(v) => set(`navigation.${idx}.label`, v)}
            />
          ))}
        </Grid>
      </Card>
    </div>
  );
}

function HomeSection() {
  const { c, set } = useEditor();
  const home = c.home;
  return (
    <div className="space-y-6">
      <SectionControls title="Homepage section order & visibility" ids={["hero","marquee","boxes","blends","highlights","cta"] as const} labels={{hero:"Hero",marquee:"Marquee",boxes:"Curated boxes",blends:"Signature blends",highlights:"Highlights / brand intro",cta:"Closing CTA"}} orderPath="home.sectionOrder" sectionsPath="home.sections" value={home} set={set} />
      <Card title="Hero section" description="The first thing visitors see when they open the website.">
        <Grid>
          <TextField label="Tagline badge" value={c.brand.tagline} onChange={(v) => set("brand.tagline", v)} />
          <TextField label="First headline line" value={home.heroTitleLine1} onChange={(v) => set("home.heroTitleLine1", v)} />
          <TextField label="Second headline line (shiny)" value={home.heroTitleLine2} onChange={(v) => set("home.heroTitleLine2", v)} />
          <TextAreaField label="Hero description" value={home.heroDescription} onChange={(v) => set("home.heroDescription", v)} wide />
          <TextField label="Primary button text" value={home.primaryCtaLabel} onChange={(v) => set("home.primaryCtaLabel", v)} />
          <TextField label="Primary button link" value={home.primaryCtaHref} onChange={(v) => set("home.primaryCtaHref", v)} hint="Use /products, /contact, /delivery or a full https:// link." />
          <TextField label="Secondary button text" value={home.secondaryCtaLabel} onChange={(v) => set("home.secondaryCtaLabel", v)} />
          <TextField label="Secondary button link" value={home.secondaryCtaHref} onChange={(v) => set("home.secondaryCtaHref", v)} />
          <SelectField label="Hero background style" value={home.heroBackgroundStyle} options={[{value:"aurora",label:"Aurora (default)"},{value:"image",label:"Image focus"},{value:"video",label:"Video background"}]} onChange={(v) => set("home.heroBackgroundStyle", v)} />
          <TextField label="Hero video URL (optional)" value={home.heroVideoUrl} onChange={(v) => set("home.heroVideoUrl", v)} hint="Public MP4 URL. Leave empty when not using video." />
          <TextField label="Freshness badge title" value={home.freshnessLabel} onChange={(v) => set("home.freshnessLabel", v)} />
          <TextField label="Freshness badge text" value={home.freshnessValue} onChange={(v) => set("home.freshnessValue", v)} />
          <TextField label="Dispatch badge title" value={home.dispatchLabel} onChange={(v) => set("home.dispatchLabel", v)} />
          <TextField label="Dispatch badge text" value={home.dispatchValue} onChange={(v) => set("home.dispatchValue", v)} />
        </Grid>
        <div className="mt-5 space-y-3">
          <p className="text-xs font-semibold text-neutral-200">Three promise badges under the buttons</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {home.heroBadges.map((badge, idx) => (
              <div key={idx} className="space-y-2 rounded-xl border border-white/10 bg-[#050508] p-3">
                <TextField label="Top line" value={badge.value} onChange={(v) => set(`home.heroBadges.${idx}.value`, v)} />
                <TextField label="Bottom line" value={badge.label} onChange={(v) => set(`home.heroBadges.${idx}.label`, v)} />
              </div>
            ))}
          </div>
        </div>
      </Card>

      <Card
        title="Scrolling promise banner"
        description="Short phrases that scroll across the page. One phrase per line."
      >
        <TextAreaField
          label="Banner phrases"
          value={home.marqueeItems.join("\n")}
          onChange={(v) =>
            set(
              "home.marqueeItems",
              v.split("\n").map((s) => s.trim()).filter(Boolean)
            )
          }
          wide
          rows={6}
          hint={TOKEN_HINT}
        />
      </Card>

      <Card title="Promotional banner (top of Home page)" description="Optional banner above the hero. Use for a promotion or announcement.">
        <Grid>
          <ToggleField label="Show promotional banner" checked={home.promoBannerEnabled} onChange={(v)=>set("home.promoBannerEnabled", v)} />
          <TextField label="Banner eyebrow" value={home.promoBannerEyebrow} onChange={(v)=>set("home.promoBannerEyebrow", v)} />
          <TextField label="Banner text" value={home.promoBannerText} onChange={(v)=>set("home.promoBannerText", v)} wide />
          <TextField label="Banner button label" value={home.promoBannerCtaLabel} onChange={(v)=>set("home.promoBannerCtaLabel", v)} />
          <TextField label="Banner button link" value={home.promoBannerCtaHref} onChange={(v)=>set("home.promoBannerCtaHref", v)} />
        </Grid>
      </Card>

      <Card title="Boxes & blends section headings">
        <Grid>
          <TextField label="Boxes small heading" value={home.boxesEyebrow} onChange={(v) => set("home.boxesEyebrow", v)} />
          <TextField label="Boxes main heading" value={home.boxesHeading} onChange={(v) => set("home.boxesHeading", v)} />
          <TextField label="Boxes link text" value={home.boxesLinkLabel} onChange={(v) => set("home.boxesLinkLabel", v)} />
          <TextField label="Blends small heading" value={home.blendsEyebrow} onChange={(v) => set("home.blendsEyebrow", v)} />
          <TextField label="Blends main heading" value={home.blendsHeading} onChange={(v) => set("home.blendsHeading", v)} />
          <TextField label="Blends link text" value={home.blendsLinkLabel} onChange={(v) => set("home.blendsLinkLabel", v)} />
          <TextField label="Blend price prefix" value={home.blendPricePrefix} onChange={(v) => set("home.blendPricePrefix", v)} />
          <TextField label="Blend price suffix" value={home.blendPriceSuffix} onChange={(v) => set("home.blendPriceSuffix", v)} />
        </Grid>
      </Card>

      <Card title="Featured products on Home" description="Choose which boxes and blends appear on the Home page. Leave all unchecked to show everything.">
        <div className="space-y-3">
          <p className="text-xs font-semibold text-neutral-200">Curated boxes</p>
          <div className="flex flex-wrap gap-2">
            {c.products.curatedBoxes.map((box) => {
              const selected = home.featuredProductSlugs.includes(box.slug);
              return (
                <label key={box.slug} className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/15 bg-[#050508] px-3 py-1.5 text-xs text-neutral-200 hover:border-white/35">
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={() =>
                      set(
                        "home.featuredProductSlugs",
                        selected
                          ? home.featuredProductSlugs.filter((slug) => slug !== box.slug)
                          : [...home.featuredProductSlugs, box.slug]
                      )
                    }
                    className="h-3.5 w-3.5 accent-lime-400"
                  />
                  {box.name}
                </label>
              );
            })}
          </div>
          <p className="pt-2 text-xs font-semibold text-neutral-200">Signature blends</p>
          <div className="flex flex-wrap gap-2">
            {c.products.signatureBlends.map((blend) => {
              const selected = home.featuredProductSlugs.includes(blend.slug);
              return (
                <label key={blend.slug} className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/15 bg-[#050508] px-3 py-1.5 text-xs text-neutral-200 hover:border-white/35">
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={() =>
                      set(
                        "home.featuredProductSlugs",
                        selected
                          ? home.featuredProductSlugs.filter((slug) => slug !== blend.slug)
                          : [...home.featuredProductSlugs, blend.slug]
                      )
                    }
                    className="h-3.5 w-3.5 accent-lime-400"
                  />
                  {blend.code} · {blend.name}
                </label>
              );
            })}
          </div>
        </div>
      </Card>

      <Card title="Brand introduction section" description="A short brand/value block shown on the home page. Leave heading empty to hide it.">
        <Grid>
          <TextField label="Eyebrow" value={home.brandIntroEyebrow} onChange={(v)=>set("home.brandIntroEyebrow", v)} />
          <TextField label="Heading" value={home.brandIntroHeading} onChange={(v)=>set("home.brandIntroHeading", v)} />
          <TextAreaField label="Body" value={home.brandIntroBody} onChange={(v)=>set("home.brandIntroBody", v)} wide rows={3} />
          <TextField label="Featured sections heading" value={home.featuredSectionsHeading} onChange={(v)=>set("home.featuredSectionsHeading", v)} />
        </Grid>
      </Card>

      <Card
        title="Four highlight tiles"
        description="The four stat tiles near the bottom of the Home page."
        action={
          <AddButton
            label="Add tile"
            onClick={() =>
              set("home.highlights", [
                ...home.highlights,
                { value: "100%", title: "New highlight", subtitle: "Short supporting sentence." },
              ])
            }
          />
        }
      >
        <div className="space-y-3">
          {home.highlights.map((item, idx) => (
            <RepeatableCard
              key={idx}
              title={item.title || "New tile"}
              onRemove={() =>
                set("home.highlights", home.highlights.filter((_, i) => i !== idx))
              }
            >
              <TextField label="Big value" value={item.value} onChange={(v) => set(`home.highlights.${idx}.value`, v)} />
              <TextField label="Title" value={item.title} onChange={(v) => set(`home.highlights.${idx}.title`, v)} />
              <TextAreaField
                label="Description"
                value={item.subtitle}
                onChange={(v) => set(`home.highlights.${idx}.subtitle`, v)}
                wide
                rows={2}
              />
            </RepeatableCard>
          ))}
        </div>
      </Card>

      <Card title="Bottom call-to-action">
        <Grid>
          <TextField label="Small label" value={home.ctaEyebrow} onChange={(v) => set("home.ctaEyebrow", v)} />
          <TextField label="Heading first part" value={home.ctaHeadingLine1} onChange={(v) => set("home.ctaHeadingLine1", v)} />
          <TextField label="Heading highlighted part" value={home.ctaHeadingLine2} onChange={(v) => set("home.ctaHeadingLine2", v)} />
          <TextAreaField label="Description" value={home.ctaDescription} onChange={(v) => set("home.ctaDescription", v)} wide />
          <TextField label="WhatsApp button text" value={home.ctaPrimaryLabel} onChange={(v) => set("home.ctaPrimaryLabel", v)} />
          <TextField label="Products button text" value={home.ctaSecondaryLabel} onChange={(v) => set("home.ctaSecondaryLabel", v)} />
          <TextField label="Contact button text" value={home.ctaTertiaryLabel} onChange={(v) => set("home.ctaTertiaryLabel", v)} />
        </Grid>
      </Card>
    </div>
  );
}

function AboutSection() {
  const { c, set } = useEditor();
  const about = c.about;
  return (
    <div className="space-y-6">
      <SectionControls title="About page section order & visibility" ids={["story","metrics","process","commitments","cta"] as const} labels={{story:"Story & intro",metrics:"Metrics",process:"Process steps",commitments:"Core commitments",cta:"Bottom CTA"}} orderPath="about.sectionOrder" sectionsPath="about.sections" value={about} set={set} />
      <Card title="Story & philosophy" description={TOKEN_HINT}>
        <Grid>
          <TextField label="Small heading" value={about.eyebrow} onChange={(v) => set("about.eyebrow", v)} />
          <TextField label="Main heading first part" value={about.headingLine1} onChange={(v) => set("about.headingLine1", v)} />
          <TextField label="Main heading highlighted part" value={about.headingLine2} onChange={(v) => set("about.headingLine2", v)} />
          <TextAreaField label="Introduction" value={about.intro} onChange={(v) => set("about.intro", v)} wide />
          <TextField label="Business philosophy title" value={about.businessPhilosophyTitle} onChange={(v) => set("about.businessPhilosophyTitle", v)} />
          <TextAreaField label="Business philosophy text" value={about.businessPhilosophyBody} onChange={(v) => set("about.businessPhilosophyBody", v)} />
          <TextField label="Product philosophy title" value={about.productPhilosophyTitle} onChange={(v) => set("about.productPhilosophyTitle", v)} />
          <TextAreaField label="Product philosophy text" value={about.productPhilosophyBody} onChange={(v) => set("about.productPhilosophyBody", v)} />
        </Grid>
      </Card>

      <Card
        title="Brand milestones"
        description="Numbers shown in the four-column strip."
        action={
          <AddButton
            label="Add milestone"
            onClick={() =>
              set("about.metrics", [...about.metrics, { value: "100%", label: "New milestone" }])
            }
          />
        }
      >
        <div className="space-y-3">
          {about.metrics.map((item, idx) => (
            <RepeatableCard
              key={idx}
              title={item.label}
              onRemove={() => set("about.metrics", about.metrics.filter((_, i) => i !== idx))}
            >
              <TextField label="Number / value" value={item.value} onChange={(v) => set(`about.metrics.${idx}.value`, v)} />
              <TextField label="Label" value={item.label} onChange={(v) => set(`about.metrics.${idx}.label`, v)} />
            </RepeatableCard>
          ))}
        </div>
      </Card>

      <Card
        title="Pressing process steps"
        action={
          <AddButton
            label="Add step"
            onClick={() =>
              set("about.pressSteps", [
                ...about.pressSteps,
                { step: String(about.pressSteps.length + 1).padStart(2, "0"), title: "New step", description: "Describe this step." },
              ])
            }
          />
        }
      >
        <Grid>
          <TextField label="Section small heading" value={about.processEyebrow} onChange={(v) => set("about.processEyebrow", v)} />
          <TextField label="Section title" value={about.processHeading} onChange={(v) => set("about.processHeading", v)} wide />
        </Grid>
        <div className="mt-5 space-y-3">
          {about.pressSteps.map((item, idx) => (
            <RepeatableCard
              key={idx}
              title={`Step ${item.step}: ${item.title}`}
              onRemove={() => set("about.pressSteps", about.pressSteps.filter((_, i) => i !== idx))}
            >
              <TextField label="Step number" value={item.step} onChange={(v) => set(`about.pressSteps.${idx}.step`, v)} />
              <TextField label="Title" value={item.title} onChange={(v) => set(`about.pressSteps.${idx}.title`, v)} />
              <TextAreaField
                label="Description"
                value={item.description}
                onChange={(v) => set(`about.pressSteps.${idx}.description`, v)}
                wide
              />
            </RepeatableCard>
          ))}
        </div>
      </Card>

      <Card
        title="Core commitments"
        action={
          <AddButton
            label="Add commitment"
            onClick={() =>
              set("about.craftPillars", [
                ...about.craftPillars,
                { title: "New commitment", description: "Describe this commitment.", icon: "leaf" },
              ])
            }
          />
        }
      >
        <Grid>
          <TextField label="Section title" value={about.commitmentsHeading} onChange={(v) => set("about.commitmentsHeading", v)} />
          <TextField label="Section subtitle" value={about.commitmentsSubtitle} onChange={(v) => set("about.commitmentsSubtitle", v)} hint={TOKEN_HINT} />
        </Grid>
        <div className="mt-5 space-y-3">
          {about.craftPillars.map((item, idx) => (
            <RepeatableCard
              key={idx}
              title={item.title}
              onRemove={() => set("about.craftPillars", about.craftPillars.filter((_, i) => i !== idx))}
            >
              <TextField label="Title" value={item.title} onChange={(v) => set(`about.craftPillars.${idx}.title`, v)} />
              <SelectField
                label="Icon"
                value={item.icon}
                options={pillarIcons.map((icon) => ({ value: icon, label: icon }))}
                onChange={(v) => set(`about.craftPillars.${idx}.icon`, v)}
              />
              <TextAreaField
                label="Description"
                value={item.description}
                onChange={(v) => set(`about.craftPillars.${idx}.description`, v)}
                wide
              />
            </RepeatableCard>
          ))}
        </div>
      </Card>

      <Card title="Bottom call-to-action">
        <Grid>
          <TextField label="Heading" value={about.ctaHeading} onChange={(v) => set("about.ctaHeading", v)} wide />
          <TextAreaField label="Description" value={about.ctaDescription} onChange={(v) => set("about.ctaDescription", v)} wide />
          <TextField label="Primary button" value={about.ctaPrimaryLabel} onChange={(v) => set("about.ctaPrimaryLabel", v)} />
          <TextField label="Secondary button" value={about.ctaSecondaryLabel} onChange={(v) => set("about.ctaSecondaryLabel", v)} />
        </Grid>
      </Card>
    </div>
  );
}

function ProductsSection() {
  const { c, set } = useEditor();
  const products = c.products;
  return (
    <div className="space-y-6">
      <SectionControls title="Products page section order & visibility" ids={["intro","boxes","blends","trust"] as const} labels={{intro:"Intro",boxes:"Curated boxes",blends:"Signature blends",trust:"Trust strip"}} orderPath="products.sectionOrder" sectionsPath="products.sections" value={products} set={set} />
      <Card title="Products page intro & headings" description={TOKEN_HINT}>
        <Grid>
          <TextField label="Small heading" value={products.eyebrow} onChange={(v) => set("products.eyebrow", v)} />
          <TextField label="Title first part" value={products.headingLine1} onChange={(v) => set("products.headingLine1", v)} />
          <TextField label="Title highlighted part" value={products.headingLine2} onChange={(v) => set("products.headingLine2", v)} />
          <TextAreaField label="Intro paragraph" value={products.intro} onChange={(v) => set("products.intro", v)} wide />
          <TextField label="WhatsApp button text" value={products.whatsappCtaLabel} onChange={(v) => set("products.whatsappCtaLabel", v)} />
          <TextField label="Delivery link text" value={products.deliveryLinkLabel} onChange={(v) => set("products.deliveryLinkLabel", v)} />
          <TextField label="All offerings tab" value={products.allTabLabel} onChange={(v) => set("products.allTabLabel", v)} />
          <TextField label="Boxes tab" value={products.boxesTabLabel} onChange={(v) => set("products.boxesTabLabel", v)} />
          <TextField label="Blends tab" value={products.blendsTabLabel} onChange={(v) => set("products.blendsTabLabel", v)} />
          <TextField label="Boxes small heading" value={products.boxesEyebrow} onChange={(v) => set("products.boxesEyebrow", v)} />
          <TextField label="Boxes heading" value={products.boxesHeading} onChange={(v) => set("products.boxesHeading", v)} />
          <TextField label="Boxes note" value={products.boxesNote} onChange={(v) => set("products.boxesNote", v)} wide />
          <TextField label="Blends small heading" value={products.blendsEyebrow} onChange={(v) => set("products.blendsEyebrow", v)} />
          <TextField label="Blends heading" value={products.blendsHeading} onChange={(v) => set("products.blendsHeading", v)} />
          <TextField label="Wholesale link text" value={products.wholesaleLinkLabel} onChange={(v) => set("products.wholesaleLinkLabel", v)} />
          <TextField label="Blend price caption" value={products.blendPriceCaption} onChange={(v) => set("products.blendPriceCaption", v)} wide />
        </Grid>
      </Card>

      <Card
        title="Curated gift boxes"
        description="Prices, pack sizes, ingredients, and nutrition shown on Home, Products, and Delivery."
        action={
          <AddButton
            label="Add gift box"
            onClick={() =>
              set("products.curatedBoxes", [
                ...products.curatedBoxes,
                {
                  id: `box-${Date.now()}`,
                  slug: `new-box-${Date.now()}`,
                  name: "NEW GIFT BOX",
                  packSize: "24 x 350ml Bottles",
                  totalVolume: "8.4 Litres",
                  priceGhs: 599,
                  priceFormatted: formatGhs(599, c.delivery.currencySymbol),
                  badge: "New",
                  occasion: "Gifting & celebrations",
                  image: c.images.festiveBox,
                  imageAlt: "Curated cold-pressed juice gift box",
                  description: "Describe this gift box.",
                  ingredients: ["Pineapple", "Mint"],
                  nutrition: { calories: "115 kcal", carbs: "26 g", protein: "1 g", fat: "0 g" },
                },
              ])
            }
          />
        }
      >
        <div className="space-y-4">
          {products.curatedBoxes.map((box, idx) => (
            <RepeatableCard
              key={box.id}
              title={box.name}
              subtitle={`${box.packSize} · ${box.priceFormatted}`}
              onRemove={() =>
                set(
                  "products.curatedBoxes",
                  products.curatedBoxes.filter((_, i) => i !== idx)
                )
              }
            >
              <TextField label="Box name" value={box.name} onChange={(v) => set(`products.curatedBoxes.${idx}.name`, v)} />
              <TextField label="Badge" value={box.badge} onChange={(v) => set(`products.curatedBoxes.${idx}.badge`, v)} />
              <TextField label="Pack size" value={box.packSize} onChange={(v) => set(`products.curatedBoxes.${idx}.packSize`, v)} />
              <TextField label="Total volume" value={box.totalVolume} onChange={(v) => set(`products.curatedBoxes.${idx}.totalVolume`, v)} />
              <NumberField
                label="Price (number)"
                value={box.priceGhs}
                onChange={(v) => set(`products.curatedBoxes.${idx}.priceGhs`, v)}
                prefix={c.delivery.currencySymbol}
              />
              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-neutral-200">Display price</span>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={box.priceFormatted}
                    onChange={(e) => set(`products.curatedBoxes.${idx}.priceFormatted`, e.target.value)}
                    className="min-h-[42px] w-full rounded-xl border border-white/15 bg-[#050508] px-3.5 text-sm text-white focus:border-lime-400/60 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      set(
                        `products.curatedBoxes.${idx}.priceFormatted`,
                        formatGhs(box.priceGhs, c.delivery.currencySymbol)
                      )
                    }
                    className="shrink-0 rounded-xl border border-lime-400/30 px-3 text-[11px] font-semibold text-lime-300 hover:bg-lime-400/10"
                  >
                    Sync
                  </button>
                </div>
                <span className="block text-[11px] text-neutral-500">
                  Use Sync to match the display price to the number above.
                </span>
              </div>
              <TextField label="Best for / occasion" value={box.occasion} onChange={(v) => set(`products.curatedBoxes.${idx}.occasion`, v)} wide />
              <TextAreaField label="Description" value={box.description} onChange={(v) => set(`products.curatedBoxes.${idx}.description`, v)} wide />
              <TextField
                label="Image"
                value={box.image}
                onChange={(v) => set(`products.curatedBoxes.${idx}.image`, v)}
                hint="Use the Images section to upload a replacement photo, or paste a hosted image URL."
                wide
              />
              <TextField label="Image description (accessibility)" value={box.imageAlt} onChange={(v) => set(`products.curatedBoxes.${idx}.imageAlt`, v)} wide />
              <TextField
                label="Ingredients (comma separated)"
                value={box.ingredients.join(", ")}
                onChange={(v) => set(`products.curatedBoxes.${idx}.ingredients`, toList(v))}
                wide
              />
              <TextField label="Calories" value={box.nutrition.calories} onChange={(v) => set(`products.curatedBoxes.${idx}.nutrition.calories`, v)} />
              <TextField label="Carbs" value={box.nutrition.carbs} onChange={(v) => set(`products.curatedBoxes.${idx}.nutrition.carbs`, v)} />
              <TextField label="Protein" value={box.nutrition.protein} onChange={(v) => set(`products.curatedBoxes.${idx}.nutrition.protein`, v)} />
              <TextField label="Fat" value={box.nutrition.fat} onChange={(v) => set(`products.curatedBoxes.${idx}.nutrition.fat`, v)} />
            </RepeatableCard>
          ))}
        </div>
      </Card>

      <Card
        title="Signature juice blends"
        description="Flavours, sizes, tasting notes, and starting prices."
        action={
          <AddButton
            label="Add blend"
            onClick={() =>
              set("products.signatureBlends", [
                ...products.signatureBlends,
                {
                  code: "NB",
                  slug: `new-blend-${Date.now()}`,
                  name: "New Blend",
                  pairing: "Pineapple & Mint",
                  category: "Classic",
                  priceFromGhs: 20,
                  sizes: ["250ml", "350ml", "500ml"],
                  tastingNote: "Describe the flavour.",
                  accent: "lime",
                },
              ])
            }
          />
        }
      >
        <div className="space-y-4">
          {products.signatureBlends.map((blend, idx) => (
            <RepeatableCard
              key={`${blend.code}-${idx}`}
              title={`${blend.code} · ${blend.name}`}
              subtitle={`${blend.pairing} · from ${formatGhs(blend.priceFromGhs, c.delivery.currencySymbol)}`}
              onRemove={() =>
                set(
                  "products.signatureBlends",
                  products.signatureBlends.filter((_, i) => i !== idx)
                )
              }
            >
              <TextField label="Short code" value={blend.code} onChange={(v) => set(`products.signatureBlends.${idx}.code`, v)} />
              <TextField label="Blend name" value={blend.name} onChange={(v) => set(`products.signatureBlends.${idx}.name`, v)} />
              <TextField label="Fruit pairing" value={blend.pairing} onChange={(v) => set(`products.signatureBlends.${idx}.pairing`, v)} />
              <SelectField
                label="Category"
                value={blend.category}
                options={["Classic", "Tropical", "Detox", "Wellness"].map((item) => ({
                  value: item as typeof blend.category,
                  label: item,
                }))}
                onChange={(v) => set(`products.signatureBlends.${idx}.category`, v)}
              />
              <NumberField
                label="250ml starting price"
                value={blend.priceFromGhs}
                onChange={(v) => set(`products.signatureBlends.${idx}.priceFromGhs`, v)}
                prefix={c.delivery.currencySymbol}
              />
              <SelectField
                label="Accent colour"
                value={blend.accent}
                options={accentTones.map((tone) => ({ value: tone, label: tone }))}
                onChange={(v) => set(`products.signatureBlends.${idx}.accent`, v)}
              />
              <TextField
                label="Available sizes (comma separated)"
                value={blend.sizes.join(", ")}
                onChange={(v) => set(`products.signatureBlends.${idx}.sizes`, toList(v))}
              />
              <TextAreaField
                label="Tasting note"
                value={blend.tastingNote}
                onChange={(v) => set(`products.signatureBlends.${idx}.tastingNote`, v)}
                wide
              />
              <div className="sm:col-span-2">
                <span
                  className={`block rounded-xl bg-gradient-to-b ${ACCENT_CLASSES[blend.accent].gradient} border border-white/10 p-3 text-[11px] text-neutral-400`}
                >
                  Colour preview for this blend card
                </span>
              </div>
            </RepeatableCard>
          ))}
        </div>
      </Card>

      <Card title="Trust strip labels" description="Five short badges at the bottom of the Products page.">
        <div className="space-y-3">
          {products.trustStrip.map((item, idx) => (
            <div key={idx} className="grid gap-3 rounded-xl border border-white/10 bg-[#050508] p-3 sm:grid-cols-2">
              <TextField label="Top line" value={item.value} onChange={(v) => set(`products.trustStrip.${idx}.value`, v)} />
              <TextField label="Bottom line" value={item.label} onChange={(v) => set(`products.trustStrip.${idx}.label`, v)} />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function DeliverySection() {
  const { c, set } = useEditor();
  const delivery = c.deliveryPage;
  return (
    <div className="space-y-6">
      <SectionControls title="Delivery page section order & visibility" ids={["intro","steps","channels","rates","comparison","storage","faq","cta"] as const} labels={{intro:"Intro",steps:"How to order",channels:"Order channels",rates:"Hours & rates",comparison:"Menu comparison",storage:"Storage & freshness",faq:"FAQ",cta:"Bottom CTA"}} orderPath="deliveryPage.sectionOrder" sectionsPath="deliveryPage.sections" value={delivery} set={set} />
      <Card title="Page header" description={TOKEN_HINT}>
        <Grid>
          <TextField label="Small heading" value={delivery.eyebrow} onChange={(v) => set("deliveryPage.eyebrow", v)} />
          <TextField label="Heading first part" value={delivery.headingLine1} onChange={(v) => set("deliveryPage.headingLine1", v)} />
          <TextField label="Heading second part" value={delivery.headingLine2} onChange={(v) => set("deliveryPage.headingLine2", v)} />
          <TextAreaField label="Intro paragraph" value={delivery.intro} onChange={(v) => set("deliveryPage.intro", v)} wide />
          <TextField label="WhatsApp button text" value={delivery.whatsappCtaLabel} onChange={(v) => set("deliveryPage.whatsappCtaLabel", v)} />
          <TextField label="Call button prefix" value={delivery.callCtaLabel} onChange={(v) => set("deliveryPage.callCtaLabel", v)} hint="Phone number is added automatically." />
        </Grid>
      </Card>

      <Card
        title="How to order steps"
        action={
          <AddButton
            label="Add step"
            onClick={() =>
              set("deliveryPage.orderingSteps", [
                ...delivery.orderingSteps,
                { step: String(delivery.orderingSteps.length + 1).padStart(2, "0"), title: "New step", description: "Explain this step." },
              ])
            }
          />
        }
      >
        <Grid>
          <TextField label="Section small heading" value={delivery.orderStepsEyebrow} onChange={(v) => set("deliveryPage.orderStepsEyebrow", v)} />
          <TextField label="Section title" value={delivery.orderStepsHeading} onChange={(v) => set("deliveryPage.orderStepsHeading", v)} />
        </Grid>
        <div className="mt-5 space-y-3">
          {delivery.orderingSteps.map((item, idx) => (
            <RepeatableCard
              key={idx}
              title={`Step ${item.step}: ${item.title}`}
              onRemove={() =>
                set("deliveryPage.orderingSteps", delivery.orderingSteps.filter((_, i) => i !== idx))
              }
            >
              <TextField label="Step number" value={item.step} onChange={(v) => set(`delivery.orderingSteps.${idx}.step`, v)} />
              <TextField label="Title" value={item.title} onChange={(v) => set(`delivery.orderingSteps.${idx}.title`, v)} />
              <TextAreaField
                label="Description"
                value={item.description}
                onChange={(v) => set(`delivery.orderingSteps.${idx}.description`, v)}
                wide
                hint={TOKEN_HINT}
              />
            </RepeatableCard>
          ))}
        </div>
      </Card>

      <Card title="Ordering channel labels" description="The four quick-contact tiles under the ordering steps.">
        <Grid>
          <TextField label="WhatsApp tile title" value={delivery.whatsappChannelLabel} onChange={(v) => set("deliveryPage.whatsappChannelLabel", v)} />
          <TextField label="WhatsApp tile note" value={delivery.whatsappChannelNote} onChange={(v) => set("deliveryPage.whatsappChannelNote", v)} hint={TOKEN_HINT} />
          <TextField label="Phone tile title" value={delivery.phoneChannelLabel} onChange={(v) => set("deliveryPage.phoneChannelLabel", v)} />
          <TextField label="Email tile title" value={delivery.emailChannelLabel} onChange={(v) => set("deliveryPage.emailChannelLabel", v)} />
          <TextField label="Pickup tile title" value={delivery.pickupChannelLabel} onChange={(v) => set("deliveryPage.pickupChannelLabel", v)} />
          <TextField label="Pickup tile note" value={delivery.pickupChannelNote} onChange={(v) => set("deliveryPage.pickupChannelNote", v)} hint={TOKEN_HINT} />
        </Grid>
      </Card>

      <Card title="Dispatch & delivery rate cards" description={TOKEN_HINT}>
        <Grid>
          <TextField label="Hours card title" value={delivery.hoursCardTitle} onChange={(v) => set("deliveryPage.hoursCardTitle", v)} />
          <TextAreaField label="Hours card text" value={delivery.hoursCardBody} onChange={(v) => set("deliveryPage.hoursCardBody", v)} />
          <TextField label="Rates card title" value={delivery.ratesCardTitle} onChange={(v) => set("deliveryPage.ratesCardTitle", v)} />
          <TextAreaField label="Rates card text" value={delivery.ratesCardBody} onChange={(v) => set("deliveryPage.ratesCardBody", v)} />
        </Grid>
      </Card>

      <Card title="Wholesale comparison table" description="Gift box rows come automatically from the Products section.">
        <Grid>
          <TextField label="Section small heading" value={delivery.comparisonEyebrow} onChange={(v) => set("deliveryPage.comparisonEyebrow", v)} />
          <TextField label="Section title" value={delivery.comparisonHeading} onChange={(v) => set("deliveryPage.comparisonHeading", v)} />
          <TextField label="Quote link text" value={delivery.quoteLinkLabel} onChange={(v) => set("deliveryPage.quoteLinkLabel", v)} wide />
          <TextField label="Custom row name" value={delivery.customRowName} onChange={(v) => set("deliveryPage.customRowName", v)} />
          <TextField label="Custom row format" value={delivery.customRowFormat} onChange={(v) => set("deliveryPage.customRowFormat", v)} />
          <TextField label="Custom row best for" value={delivery.customRowSuitedFor} onChange={(v) => set("deliveryPage.customRowSuitedFor", v)} wide />
          <TextField label="Custom row price" value={delivery.customRowPrice} onChange={(v) => set("deliveryPage.customRowPrice", v)} hint={TOKEN_HINT} />
          <TextField label="Custom row button text" value={delivery.customRowActionLabel} onChange={(v) => set("deliveryPage.customRowActionLabel", v)} />
        </Grid>
      </Card>

      <Card
        title="Storage & serving tips"
        action={
          <AddButton
            label="Add tip"
            onClick={() =>
              set("deliveryPage.storageTips", [
                ...delivery.storageTips,
                { title: "New storage tip", description: "Explain how to keep the juice fresh." },
              ])
            }
          />
        }
      >
        <Grid>
          <TextField label="Section small heading" value={delivery.storageEyebrow} onChange={(v) => set("deliveryPage.storageEyebrow", v)} />
          <TextField label="Section title" value={delivery.storageHeading} onChange={(v) => set("deliveryPage.storageHeading", v)} wide />
        </Grid>
        <div className="mt-5 space-y-3">
          {delivery.storageTips.map((tip, idx) => (
            <RepeatableCard
              key={idx}
              title={tip.title}
              onRemove={() =>
                set("deliveryPage.storageTips", delivery.storageTips.filter((_, i) => i !== idx))
              }
            >
              <TextField label="Title" value={tip.title} onChange={(v) => set(`delivery.storageTips.${idx}.title`, v)} wide />
              <TextAreaField
                label="Description"
                value={tip.description}
                onChange={(v) => set(`delivery.storageTips.${idx}.description`, v)}
                wide
                hint={TOKEN_HINT}
              />
            </RepeatableCard>
          ))}
        </div>
      </Card>

      <Card title="FAQ & bottom CTA headings">
        <Grid>
          <TextField label="FAQ small heading" value={delivery.faqEyebrow} onChange={(v) => set("deliveryPage.faqEyebrow", v)} />
          <TextField label="FAQ section title" value={delivery.faqHeading} onChange={(v) => set("deliveryPage.faqHeading", v)} />
          <TextField label="Bottom CTA title" value={delivery.ctaHeading} onChange={(v) => set("deliveryPage.ctaHeading", v)} wide />
          <TextAreaField label="Bottom CTA text" value={delivery.ctaDescription} onChange={(v) => set("deliveryPage.ctaDescription", v)} wide />
          <TextField label="Contact button text" value={delivery.ctaPrimaryLabel} onChange={(v) => set("deliveryPage.ctaPrimaryLabel", v)} />
          <TextField label="Products button text" value={delivery.ctaSecondaryLabel} onChange={(v) => set("deliveryPage.ctaSecondaryLabel", v)} />
        </Grid>
        <p className="mt-4 text-[11px] text-neutral-500">
          To edit the actual questions and answers, use the Contact &amp; FAQs section. Tick
          “Show on Ordering &amp; Delivery page” for questions that should appear here.
        </p>
      </Card>
    </div>
  );
}

function ContactSection() {
  const { c, set } = useEditor();
  const contact = c.contactPage;
  return (
    <div className="space-y-6">
      <SectionControls title="Contact page section order & visibility" ids={["intro","details","faqs"] as const} labels={{intro:"Intro",details:"Contact details & map",faqs:"FAQs"}} orderPath="contactPage.sectionOrder" sectionsPath="contactPage.sections" value={contact} set={set} />
      <Card title="Contact page header & card titles" description={TOKEN_HINT}>
        <Grid>
          <TextField label="Small heading" value={contact.eyebrow} onChange={(v) => set("contactPage.eyebrow", v)} />
          <TextField label="Main heading" value={contact.heading} onChange={(v) => set("contactPage.heading", v)} />
          <TextAreaField label="Intro paragraph" value={contact.intro} onChange={(v) => set("contactPage.intro", v)} wide />
          <TextField label="Location card title" value={contact.locationCardTitle} onChange={(v) => set("contactPage.locationCardTitle", v)} />
          <TextField label="Phone card title" value={contact.phoneCardTitle} onChange={(v) => set("contactPage.phoneCardTitle", v)} />
          <TextField label="Email card title" value={contact.emailCardTitle} onChange={(v) => set("contactPage.emailCardTitle", v)} />
          <TextField label="Hours card title" value={contact.hoursCardTitle} onChange={(v) => set("contactPage.hoursCardTitle", v)} />
          <TextField label="Email note" value={contact.emailNote} onChange={(v) => set("contactPage.emailNote", v)} wide />
          <TextAreaField label="Hours note" value={contact.hoursNote} onChange={(v) => set("contactPage.hoursNote", v)} wide />
          <TextField label="FAQ small heading" value={contact.faqEyebrow} onChange={(v) => set("contactPage.faqEyebrow", v)} />
          <TextField label="FAQ section title" value={contact.faqHeading} onChange={(v) => set("contactPage.faqHeading", v)} />
        </Grid>
      </Card>

      <Card
        title="Frequently asked questions"
        description="All questions appear on the Contact page. Tick the box to also show a question on the Ordering & Delivery page."
        action={
          <AddButton
            label="Add question"
            onClick={() =>
              set("faqs", [
                ...c.faqs,
                { question: "New question?", answer: "Write the answer here.", showOnDeliveryPage: false },
              ])
            }
          />
        }
      >
        <div className="space-y-3">
          {c.faqs.map((faq, idx) => (
            <RepeatableCard
              key={idx}
              title={faq.question}
              onRemove={() => set("faqs", c.faqs.filter((_, i) => i !== idx))}
            >
              <TextAreaField
                label="Question"
                value={faq.question}
                onChange={(v) => set(`faqs.${idx}.question`, v)}
                wide
                rows={2}
                hint={TOKEN_HINT}
              />
              <TextAreaField
                label="Answer"
                value={faq.answer}
                onChange={(v) => set(`faqs.${idx}.answer`, v)}
                wide
                rows={4}
                hint={TOKEN_HINT}
              />
              <div className="sm:col-span-2">
                <ToggleField
                  label="Show on Ordering & Delivery page"
                  checked={faq.showOnDeliveryPage}
                  onChange={(v) => set(`faqs.${idx}.showOnDeliveryPage`, v)}
                />
              </div>
            </RepeatableCard>
          ))}
        </div>
      </Card>
    </div>
  );
}

function ImagesSection({
  content,
  uploadingSlot,
  storeConfigured,
  onUpload,
}: {
  content: SiteContent;
  uploadingSlot: ImageSlot | null;
  storeConfigured: boolean;
  onUpload: (slot: ImageSlot, file: File) => void;
}) {
  return (
    <Card
      title="Brand & product photos"
      description="Upload PNG, JPG, WEBP, or AVIF images up to 5 MB. Upload first, then click Publish changes so visitors see the new photos."
    >
      <div className="grid gap-4 md:grid-cols-2">
        {IMAGE_SLOTS.map((slot) => {
          const meta = IMAGE_SLOT_LABELS[slot];
          const busy = uploadingSlot === slot;
          const url = content.images[slot];
          return (
            <div key={slot} className="rounded-xl border border-white/10 bg-[#050508] p-4">
              <h4 className="text-sm font-bold text-white">{meta.title}</h4>
              <p className="mt-1 text-[11px] text-neutral-500">{meta.hint}</p>
              <div className="mt-3 flex h-40 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-black/50">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt={meta.title}
                  className="h-full w-full object-contain"
                />
              </div>
              <label
                className={`mt-3 inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full border border-white/20 px-4 text-xs font-semibold text-white transition-colors hover:bg-white/10 ${
                  !storeConfigured || busy ? "pointer-events-none opacity-40" : ""
                }`}
              >
                {busy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <CloudUpload className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {busy ? "Uploading..." : "Choose replacement image"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/avif"
                  className="sr-only"
                  disabled={!storeConfigured || busy}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onUpload(slot, file);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function SeoSection() {
  const { c, set } = useEditor();
  return (
    <div className="space-y-6">
      <Card title="Page titles (browser tab & search results)" description={TOKEN_HINT}>
        <Grid>
          <TextField label="Home title" value={c.seo.homeTitle} onChange={(v) => set("seo.homeTitle", v)} wide />
          <TextField label="About title" value={c.seo.aboutTitle} onChange={(v) => set("seo.aboutTitle", v)} />
          <TextField label="Products title" value={c.seo.productsTitle} onChange={(v) => set("seo.productsTitle", v)} />
          <TextField label="Ordering & Delivery title" value={c.seo.deliveryTitle} onChange={(v) => set("seo.deliveryTitle", v)} />
          <TextField label="Contact title" value={c.seo.contactTitle} onChange={(v) => set("seo.contactTitle", v)} wide />
        </Grid>
      </Card>
      <Card title="Search result descriptions" description="Keep each under about 160 characters for best results.">
        <Grid>
          <TextAreaField label="Home description" value={c.brand.description} onChange={(v) => set("brand.description", v)} wide />
          <TextAreaField label="About description" value={c.seo.aboutDescription} onChange={(v) => set("seo.aboutDescription", v)} wide />
          <TextAreaField label="Products description" value={c.seo.productsDescription} onChange={(v) => set("seo.productsDescription", v)} wide />
          <TextAreaField label="Ordering & Delivery description" value={c.seo.deliveryDescription} onChange={(v) => set("seo.deliveryDescription", v)} wide />
          <TextAreaField label="Contact description" value={c.seo.contactDescription} onChange={(v) => set("seo.contactDescription", v)} wide />
        </Grid>
      </Card>
    </div>
  );
}

function HistorySection({
  published,
  history,
  storeConfigured,
  onRestore,
  onReset,
  onDownload,
  onImport,
  importRef,
}: {
  published: SiteContent;
  history: ContentHistoryEntry[];
  storeConfigured: boolean;
  onRestore: (pathname: string) => void;
  onReset: () => void;
  onDownload: () => void;
  onImport: (file: File) => void;
  importRef: RefObject<HTMLInputElement | null>;
}) {
  return (
    <div className="space-y-6">
      <Card
        title="Backup & restore"
        description="Download a copy of your website content, import a saved backup, or reset to the original launch content."
      >
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onDownload}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-white/20 px-4 text-xs font-semibold text-white hover:bg-white/5"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download backup (JSON)
          </button>
          <label
            className={`inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-full border border-white/20 px-4 text-xs font-semibold text-white hover:bg-white/5 ${
              !storeConfigured ? "pointer-events-none opacity-40" : ""
            }`}
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Import backup (JSON)
            <input
              ref={importRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              disabled={!storeConfigured}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImport(file);
                e.target.value = "";
              }}
            />
          </label>
          <button
            type="button"
            onClick={onReset}
            disabled={!storeConfigured}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-red-500/30 px-4 text-xs font-semibold text-red-300 hover:bg-red-500/10 disabled:opacity-40"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Reset to original content
          </button>
        </div>
        <p className="mt-4 text-[11px] text-neutral-500">
          Current live version published: {formatTimestamp(published.updatedAt)}
        </p>
      </Card>

      <Card
        title="Saved versions"
        description="A snapshot is saved automatically every time you publish. Restoring creates another snapshot first, so you can always change your mind."
      >
        {history.length === 0 ? (
          <p className="rounded-xl border border-white/10 bg-[#050508] p-5 text-xs text-neutral-400">
            No saved versions yet. Publish a change to create your first snapshot.
          </p>
        ) : (
          <ul className="space-y-2">
            {history.map((entry, idx) => (
              <li
                key={entry.pathname}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#050508] px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <Clock className="h-4 w-4 text-neutral-500" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-semibold text-white">
                      {formatTimestamp(entry.uploadedAt)}
                      {idx === 0 && (
                        <span className="ml-2 rounded-full bg-lime-400/15 px-2 py-0.5 text-[10px] font-bold text-lime-300">
                          Latest snapshot
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-neutral-500">
                      Version before the publish at this time
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onRestore(entry.pathname)}
                  disabled={!storeConfigured}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-white/20 px-3.5 text-[11px] font-semibold text-neutral-200 hover:bg-white/5 disabled:opacity-40"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Restore
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
