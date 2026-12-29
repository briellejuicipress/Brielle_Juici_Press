'use client';

import * as React from 'react';
import Link from 'next/link';
import { AdminPageShell } from '@/components/layout/AdminPageShell';
import { AdminErrorBanner } from '@/components/analytics/AdminChartPrimitives';
import { AdminReauthDialog } from '@/components/auth/AdminReauthDialog';
import { SchemaUnavailableBanner } from '@/components/admin/experience/SchemaUnavailableBanner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe,
  History,
  List,
  Loader2,
  Play,
  Repeat,
  XCircle,
} from 'lucide-react';
import type {
  CampaignConflictItem,
  ExperienceAuditRecord,
  ExperienceAutomationRunRecord,
  ExperienceCampaignRecord,
  ExperienceHomepagePublicitySettings,
  ExperienceMediaAssetRecord,
  ExperiencePageRecord,
  ExperienceSocialPostRecord,
  ExperienceThemeRecord,
  ExperienceVersionStatus,
} from '@/lib/experience/types';
import {
  WORKFLOW_STATUS_CLASSES,
  WORKFLOW_STATUS_LABELS,
} from '@/components/admin/experience/WorkflowToolbar';

interface CalendarItem {
  id: string;
  entityType: 'page' | 'theme' | 'campaign' | 'social_post' | 'media';
  kindLabel: string;
  title: string;
  status: ExperienceVersionStatus;
  scheduledPublishAt: string | null;
  expiresAt: string | null;
  publishedAt: string | null;
  timezone?: string;
  recurrenceRule?: string;
  hasConflict?: boolean;
  href: string;
}

export default function PublishingCalendarView() {
  const [items, setItems] = React.useState<CalendarItem[]>([]);
  const [publicity, setPublicity] =
    React.useState<ExperienceHomepagePublicitySettings | null>(null);
  const [latestRun, setLatestRun] = React.useState<ExperienceAutomationRunRecord | null>(null);
  const [auditLogs, setAuditLogs] = React.useState<ExperienceAuditRecord[]>([]);
  const [conflicts, setConflicts] = React.useState<CampaignConflictItem[]>([]);
  const [unresolvedAlerts, setUnresolvedAlerts] = React.useState(0);
  const [schemaReady, setSchemaReady] = React.useState(true);
  const [viewMode, setViewMode] = React.useState<'timeline' | 'month' | 'history'>('timeline');
  const [cursorDate, setCursorDate] = React.useState(() => new Date());
  const [filter, setFilter] = React.useState<
    | 'all'
    | 'drafts'
    | 'scheduled'
    | 'recurring'
    | 'media'
    | 'announcements'
    | 'conflicts'
    | 'expiring'
    | 'published'
  >('all');
  const [loading, setLoading] = React.useState(true);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [runningCron, setRunningCron] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [reloadTick, setReloadTick] = React.useState(0);

  // Schedule / Reschedule Modal state
  const [scheduleTarget, setScheduleTarget] = React.useState<CalendarItem | null>(null);
  const [scheduleLaunchInput, setScheduleLaunchInput] = React.useState('');
  const [scheduleExpiryInput, setScheduleExpiryInput] = React.useState('');
  const [reauthOpen, setReauthOpen] = React.useState(false);
  const pendingAuthActionRef = React.useRef<(() => Promise<void>) | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/experience/overview', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) throw new Error('Unable to load publishing schedule');
        return (await res.json()) as {
          schemaReady?: boolean;
          pages?: ExperiencePageRecord[];
          themes?: ExperienceThemeRecord[];
          campaigns?: ExperienceCampaignRecord[];
          socialPosts?: ExperienceSocialPostRecord[];
          scheduledMedia?: ExperienceMediaAssetRecord[];
          publicitySettings?: ExperienceHomepagePublicitySettings;
          recentAuditLogs?: ExperienceAuditRecord[];
          conflicts?: CampaignConflictItem[];
          automation?: {
            latestRun?: ExperienceAutomationRunRecord | null;
            unresolvedAlertsCount?: number;
          };
        };
      })
      .then((body) => {
        if (cancelled) return;
        setSchemaReady(body.schemaReady !== false);
        const conflictList = Array.isArray(body.conflicts) ? body.conflicts : [];
        const conflictIds = new Set(
          conflictList.flatMap((c) => [c.winnerCampaignId, c.supersededCampaignId])
        );
        setConflicts(conflictList);
        setPublicity(body.publicitySettings ?? null);
        setLatestRun(body.automation?.latestRun ?? null);
        setAuditLogs(Array.isArray(body.recentAuditLogs) ? body.recentAuditLogs : []);
        setUnresolvedAlerts(body.automation?.unresolvedAlertsCount ?? 0);

        const rows: CalendarItem[] = [
          ...(body.pages ?? []).map((p) => ({
            id: p.id,
            entityType: 'page' as const,
            kindLabel: `Website Update (${p.routePath})`,
            title: p.title,
            status: p.status,
            scheduledPublishAt: p.scheduledPublishAt,
            expiresAt: p.expiresAt,
            publishedAt: p.publishedAt,
            timezone: 'Africa/Accra',
            href: p.routePath === '/' ? '/admin/experience/landing' : '/admin/experience/pages',
          })),
          ...(body.themes ?? []).map((t) => ({
            id: t.id,
            entityType: 'theme' as const,
            kindLabel: 'Seasonal Theme',
            title: t.name,
            status: t.status,
            scheduledPublishAt: t.scheduledPublishAt,
            expiresAt: t.expiresAt,
            publishedAt: t.publishedAt,
            timezone: t.timezone || 'Africa/Accra',
            hasConflict: conflictIds.has(t.id),
            href: '/admin/experience/themes',
          })),
          ...(body.campaigns ?? []).map((c) => ({
            id: c.id,
            entityType: 'campaign' as const,
            kindLabel:
              c.kind === 'promo_banner'
                ? 'Announcement / Banner'
                : c.kind.replace(/_/g, ' '),
            title: c.title,
            status: c.status,
            scheduledPublishAt: c.scheduledPublishAt,
            expiresAt: c.expiresAt,
            publishedAt: c.publishedAt,
            timezone: c.timezone || 'Africa/Accra',
            recurrenceRule: c.recurrenceRule || 'none',
            hasConflict: conflictIds.has(c.id),
            href:
              c.kind === 'visual_campaign'
                ? '/admin/experience/campaigns'
                : c.kind === 'social_post'
                  ? '/admin/experience/social'
                  : '/admin/experience/ads',
          })),
          ...(body.socialPosts ?? []).map((s) => ({
            id: s.id,
            entityType: 'social_post' as const,
            kindLabel: `Social (${s.targetPlatforms.join(', ')})`,
            title: s.title,
            status: s.status,
            scheduledPublishAt: s.scheduledAt,
            expiresAt: null,
            publishedAt: s.publishedAt,
            timezone: s.timezone || 'Africa/Accra',
            href: '/admin/experience/social',
          })),
          ...(body.scheduledMedia ?? []).map((m) => ({
            id: m.id,
            entityType: 'media' as const,
            kindLabel: `Scheduled Media (${m.category})`,
            title: m.title,
            status: 'scheduled' as const,
            scheduledPublishAt: m.scheduledStartAt,
            expiresAt: m.scheduledEndAt,
            publishedAt: null,
            timezone: 'Africa/Accra',
            href: '/admin/experience/media',
          })),
        ];
        setItems(rows);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load calendar.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const loadCalendar = React.useCallback(async () => {
    setError(null);
    setReloadTick((t) => t + 1);
  }, []);

  const runItemWorkflow = async (
    item: CalendarItem,
    action: 'approve' | 'schedule' | 'request_changes',
    scheduledAtIso?: string | null,
    expiresAtIso?: string | null
  ) => {
    if (item.entityType === 'media') return;
    setBusyId(item.id);
    setError(null);
    setNotice(null);
    try {
      const res =
        item.entityType === 'social_post'
          ? await fetch(`/api/admin/experience/social/${item.id}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action,
                ...(scheduledAtIso ? { scheduledAt: scheduledAtIso } : {}),
                timezone: item.timezone || 'Africa/Accra',
              }),
            })
          : await fetch('/api/admin/experience/workflow', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                entityType: item.entityType,
                entityId: item.id,
                action,
                ...(scheduledAtIso ? { scheduledPublishAt: scheduledAtIso } : {}),
                ...(expiresAtIso !== undefined ? { expiresAt: expiresAtIso } : {}),
              }),
            });

      const body = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
      if (res.status === 403 && body.code === 'REAUTH_REQUIRED') {
        pendingAuthActionRef.current = async () => {
          await runItemWorkflow(item, action, scheduledAtIso, expiresAtIso);
        };
        setReauthOpen(true);
        return;
      }
      if (!res.ok) {
        setError(body.error ?? `Unable to run ${action} on "${item.title}".`);
        return;
      }
      setNotice(
        action === 'approve'
          ? `Approved "${item.title}". Ready to schedule or publish.`
          : action === 'schedule'
            ? `Updated server schedule for "${item.title}".`
            : `Cancelled schedule and returned "${item.title}" to Draft.`
      );
      setScheduleTarget(null);
      await loadCalendar();
    } finally {
      setBusyId(null);
    }
  };

  const runServerAutomationNow = async () => {
    setRunningCron(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/experience/automation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'run_now' }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        error?: string;
        code?: string;
        run?: ExperienceAutomationRunRecord;
      };
      if (res.status === 403 && body.code === 'REAUTH_REQUIRED') {
        pendingAuthActionRef.current = async () => {
          await runServerAutomationNow();
        };
        setReauthOpen(true);
        return;
      }
      if (!res.ok) {
        setError(body.error ?? 'Failed to execute automation scheduler.');
        return;
      }
      setNotice('Server-side automation cycle completed and overdue schedules processed.');
      await loadCalendar();
    } finally {
      setRunningCron(false);
    }
  };

  const visible = items.filter((item) => {
    if (filter === 'drafts') {
      return item.status === 'draft' || item.status === 'preview' || item.status === 'approved' || item.status === 'in_review';
    }
    if (filter === 'scheduled') return item.status === 'scheduled';
    if (filter === 'recurring') return Boolean(item.recurrenceRule && item.recurrenceRule !== 'none');
    if (filter === 'media') return item.entityType === 'media';
    if (filter === 'announcements') return item.kindLabel.toLowerCase().includes('announcement');
    if (filter === 'conflicts') return Boolean(item.hasConflict);
    if (filter === 'expiring') return Boolean(item.expiresAt);
    if (filter === 'published') return item.status === 'published';
    return true;
  });

  // Monthly calendar grid computation
  const year = cursorDate.getFullYear();
  const month = cursorDate.getMonth();
  const firstDayOffset = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthLabel = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(cursorDate);

  const itemsForDay = (dayNum: number) =>
    visible.filter((item) => {
      const targetIso = item.scheduledPublishAt || item.publishedAt || item.expiresAt;
      if (!targetIso) return false;
      const dt = new Date(targetIso);
      return dt.getFullYear() === year && dt.getMonth() === month && dt.getDate() === dayNum;
    });

  return (
    <AdminPageShell placeholder="Filter publishing schedule...">
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-6xl space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#84cc16]/30 bg-[#84cc16]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#d9f99d]">
                <CalendarClock className="h-3 w-3" />
                Server-Side Publishing Scheduler
              </div>
              <h1 className="mt-2 font-serif text-2xl font-bold text-white sm:text-3xl">
                Publishing Calendar &amp; Release History
              </h1>
              <p className="mt-1 max-w-2xl text-xs text-neutral-400 sm:text-sm">
                Unified release schedule for Website Updates, Campaigns, Homepage Publicity, Seasonal Themes, Social Posts, Scheduled Media, and Promotional Announcements — executed automatically server-side via cron (`*/5 * * * * Africa/Accra`).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-xl border border-white/15 bg-[#0b0b0d] p-1">
                <button
                  type="button"
                  onClick={() => setViewMode('timeline')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                    viewMode === 'timeline' ? 'bg-[#84cc16] text-[#041106]' : 'text-neutral-300'
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                  Timeline
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('month')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                    viewMode === 'month' ? 'bg-[#84cc16] text-[#041106]' : 'text-neutral-300'
                  }`}
                >
                  <CalendarDays className="h-3.5 w-3.5" />
                  Month Grid
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('history')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                    viewMode === 'history' ? 'bg-[#84cc16] text-[#041106]' : 'text-neutral-300'
                  }`}
                >
                  <History className="h-3.5 w-3.5" />
                  History ({auditLogs.length})
                </button>
              </div>

              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={runningCron}
                onClick={() => void runServerAutomationNow()}
                className="h-9 border-[#84cc16]/40 bg-[#84cc16]/10 text-xs text-[#d9f99d]"
              >
                {runningCron ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="mr-1.5 h-3.5 w-3.5" />
                )}
                Run Server Sync Now
              </Button>
            </div>
          </div>

          <AdminErrorBanner message={error} onRetry={loadCalendar} />

          {notice && (
            <div className="rounded-xl border border-[#84cc16]/40 bg-[#84cc16]/10 px-4 py-2.5 text-xs text-[#d9f99d]">
              {notice}
            </div>
          )}

          <SchemaUnavailableBanner
            visible={!loading && !schemaReady}
            moduleName="Publishing Calendar"
          />

          {/* Homepage Publicity + Server Cron Status Strip */}
          {publicity && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0b0b0d] p-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-white">
                    <Globe className="h-3.5 w-3.5 text-[#a3e635]" />
                    Homepage Publicity Master Switch:
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                        publicity.homepagePublicityEnabled
                          ? 'bg-[#84cc16]/20 text-[#d9f99d]'
                          : 'bg-neutral-800 text-neutral-400'
                      }`}
                    >
                      {publicity.homepagePublicityEnabled ? 'ON' : 'OFF'}
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-400">
                    Banners: {publicity.showPromoBanners ? 'Shown' : 'Hidden'} · Hero Override:{' '}
                    {publicity.showCampaignHero ? 'Shown' : 'Hidden'} · Featured SKUs:{' '}
                    {publicity.showCampaignFeaturedProducts ? 'Shown' : 'Hidden'}
                  </p>
                </div>
                <Link
                  href="/admin/experience/ads"
                  className="text-xs font-bold text-[#a3e635] hover:underline"
                >
                  Toggle in Ad Manager &rarr;
                </Link>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0b0b0d] p-4">
                <div className="space-y-1">
                  <p className="text-xs font-bold text-white">
                    Server-Side Cron Automation (`/api/cron/experience-automation`)
                  </p>
                  <p className="text-[11px] text-neutral-400">
                    {latestRun
                      ? `Last cycle (${latestRun.status}): ${new Date(latestRun.completedAt || latestRun.startedAt).toLocaleString()} · Published ${latestRun.itemsPublished}, Expired ${latestRun.itemsExpired}`
                      : 'Scheduled every 5 minutes (Africa/Accra) — runs reliably even when browser tabs are closed.'}
                  </p>
                </div>
                <Link
                  href="/admin/experience"
                  className="text-xs font-bold text-[#a3e635] hover:underline"
                >
                  Orchestrator &rarr;
                </Link>
              </div>
            </div>
          )}

          {(conflicts.length > 0 || unresolvedAlerts > 0) && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-amber-100">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-300" />
                <span>
                  {conflicts.length} schedule conflict(s) managed by Priority Rules ·{' '}
                  {unresolvedAlerts} automation alert(s)
                </span>
              </div>
              <Link href="/admin/experience" className="font-bold text-amber-200 underline">
                Open Orchestrator &rarr;
              </Link>
            </div>
          )}

          {viewMode !== 'history' && (
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['all', `All Releases (${items.length})`],
                  ['drafts', 'Drafts & Approvals'],
                  ['scheduled', 'Scheduled'],
                  ['published', 'Currently Live'],
                  ['announcements', 'Announcements & Banners'],
                  ['media', 'Scheduled Media'],
                  ['recurring', 'Recurring'],
                  ['conflicts', `Conflicts (${conflicts.length})`],
                  ['expiring', 'Has Auto-Expiry'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilter(id)}
                  className={`min-h-[32px] rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    filter === id
                      ? 'border-[#84cc16]/55 bg-[#84cc16]/15 text-[#d9f99d]'
                      : 'border-white/10 bg-[#0b0b0d] text-neutral-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center rounded-2xl border border-white/10 bg-[#0b0b0d] py-16 text-xs text-neutral-400">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading release schedule...
            </div>
          ) : viewMode === 'history' ? (
            <div className="space-y-2 rounded-2xl border border-white/10 bg-[#0b0b0d] p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-[#a3e635]">
                Auditable Publishing &amp; Schedule History
              </p>
              {auditLogs.length === 0 ? (
                <p className="py-8 text-center text-xs text-neutral-500">
                  No publishing audit history recorded yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#050806] px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <p className="font-bold uppercase text-white">
                          {log.entityType.replace(/_/g, ' ')} · {log.action.replace(/_/g, ' ')}
                        </p>
                        {log.fromStatus || log.toStatus ? (
                          <p className="text-[11px] text-neutral-400">
                            Transition: {log.fromStatus ?? '—'} &rarr; {log.toStatus ?? '—'}
                          </p>
                        ) : null}
                      </div>
                      <span className="text-[11px] text-neutral-500">
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : viewMode === 'month' ? (
            <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0b0b0d] p-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-lg font-bold text-white">{monthLabel}</h2>
                <div className="flex gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setCursorDate(new Date(year, month - 1, 1))}
                    className="h-8 w-8 p-0"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setCursorDate(new Date())}
                    className="h-8 px-2.5 text-xs"
                  >
                    Today
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setCursorDate(new Date(year, month + 1, 1))}
                    className="h-8 w-8 p-0"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div key={d} className="py-1">
                    {d}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {Array.from({ length: firstDayOffset }).map((_, idx) => (
                  <div key={`pad-${idx}`} className="min-h-[88px] rounded-xl bg-[#050508]/50" />
                ))}
                {Array.from({ length: daysInMonth }).map((_, idx) => {
                  const dayNum = idx + 1;
                  const dayItems = itemsForDay(dayNum);
                  return (
                    <div
                      key={dayNum}
                      className="min-h-[88px] space-y-1 rounded-xl border border-white/10 bg-[#050806] p-1.5"
                    >
                      <p className="text-[10px] font-bold text-neutral-400">{dayNum}</p>
                      {dayItems.slice(0, 3).map((di) => (
                        <button
                          key={di.id}
                          type="button"
                          onClick={() => {
                            if (di.entityType !== 'media') {
                              setScheduleTarget(di);
                              setScheduleLaunchInput(
                                di.scheduledPublishAt ? di.scheduledPublishAt.slice(0, 16) : ''
                              );
                              setScheduleExpiryInput(
                                di.expiresAt ? di.expiresAt.slice(0, 16) : ''
                              );
                            }
                          }}
                          className="block w-full truncate rounded border border-[#84cc16]/30 bg-[#84cc16]/10 px-1.5 py-0.5 text-left text-[9px] font-semibold text-[#d9f99d]"
                          title={`${di.kindLabel}: ${di.title}`}
                        >
                          {di.title}
                        </button>
                      ))}
                      {dayItems.length > 3 && (
                        <p className="text-[9px] text-neutral-500">+{dayItems.length - 3} more</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : visible.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 bg-[#0b0b0d] p-10 text-center text-xs text-neutral-400">
              No releases match the selected timeline filter.
            </div>
          ) : (
            <div className="space-y-2.5">
              {visible.map((item) => {
                const canApprove =
                  item.entityType !== 'media' &&
                  (item.status === 'draft' || item.status === 'preview' || item.status === 'in_review');
                const canScheduleOrReschedule =
                  item.entityType !== 'media' &&
                  (item.status === 'approved' || item.status === 'scheduled');
                const canCancelSchedule =
                  item.entityType !== 'media' && item.status === 'scheduled';

                return (
                  <div
                    key={`${item.entityType}-${item.id}`}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0b0b0d] p-4"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            (WORKFLOW_STATUS_CLASSES as Record<string, string>)[item.status] ??
                            WORKFLOW_STATUS_CLASSES.draft
                          }`}
                        >
                          {(WORKFLOW_STATUS_LABELS as Record<string, string>)[item.status] ??
                            item.status.replace(/_/g, ' ')}
                        </span>
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                          {item.kindLabel}
                        </span>
                        {item.timezone && (
                          <span className="rounded border border-white/10 bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10px] text-neutral-400">
                            {item.timezone}
                          </span>
                        )}
                        {item.recurrenceRule && item.recurrenceRule !== 'none' && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/30 bg-sky-500/10 px-2 py-0.5 text-[10px] text-sky-200">
                            <Repeat className="h-2.5 w-2.5" />
                            {item.recurrenceRule}
                          </span>
                        )}
                        {item.hasConflict && (
                          <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                            Priority Conflict
                          </span>
                        )}
                      </div>
                      <p className="truncate text-sm font-bold text-white">{item.title}</p>
                      <div className="flex flex-wrap items-center gap-4 text-[11px] text-neutral-400">
                        {item.scheduledPublishAt && (
                          <span className="inline-flex items-center gap-1 text-amber-200">
                            <Clock className="h-3 w-3" />
                            Launch: {new Date(item.scheduledPublishAt).toLocaleString()}
                          </span>
                        )}
                        {item.expiresAt && (
                          <span className="inline-flex items-center gap-1 text-sky-200">
                            Auto-Expires: {new Date(item.expiresAt).toLocaleString()}
                          </span>
                        )}
                        {item.publishedAt && (
                          <span>Published: {new Date(item.publishedAt).toLocaleDateString()}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {canApprove && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busyId === item.id}
                          onClick={() => void runItemWorkflow(item, 'approve')}
                          className="h-8 border-emerald-400/35 bg-emerald-500/10 px-2.5 text-[11px] text-emerald-200"
                        >
                          <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                          Approve
                        </Button>
                      )}
                      {canScheduleOrReschedule && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busyId === item.id}
                          onClick={() => {
                            setScheduleTarget(item);
                            setScheduleLaunchInput(
                              item.scheduledPublishAt
                                ? item.scheduledPublishAt.slice(0, 16)
                                : ''
                            );
                            setScheduleExpiryInput(item.expiresAt ? item.expiresAt.slice(0, 16) : '');
                          }}
                          className="h-8 border-amber-400/35 bg-amber-500/10 px-2.5 text-[11px] text-amber-200"
                        >
                          <Clock className="mr-1 h-3.5 w-3.5" />
                          {item.status === 'scheduled' ? 'Reschedule' : 'Schedule'}
                        </Button>
                      )}
                      {canCancelSchedule && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={busyId === item.id}
                          onClick={() => void runItemWorkflow(item, 'request_changes')}
                          className="h-8 px-2.5 text-[11px] text-rose-300"
                        >
                          <XCircle className="mr-1 h-3.5 w-3.5" />
                          Cancel
                        </Button>
                      )}
                      <Link
                        href={item.href}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-white transition hover:bg-white/10"
                      >
                        <span>Manage</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Schedule / Reschedule Modal */}
      <Dialog
        open={Boolean(scheduleTarget)}
        onOpenChange={(open) => {
          if (!open) setScheduleTarget(null);
        }}
      >
        <DialogContent className="border-white/15 bg-[#101014] text-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-white">
              Schedule / Reschedule &ldquo;{scheduleTarget?.title}&rdquo;
            </DialogTitle>
            <DialogDescription className="text-xs text-neutral-400">
              Server-side automation publishes approved entries cleanly on schedule (Africa/Accra).
            </DialogDescription>
          </DialogHeader>
          {scheduleTarget && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!scheduleLaunchInput) {
                  setError('Select a scheduled publish date and time.');
                  return;
                }
                const launchIso = new Date(scheduleLaunchInput).toISOString();
                const expiryIso = scheduleExpiryInput
                  ? new Date(scheduleExpiryInput).toISOString()
                  : null;
                void runItemWorkflow(scheduleTarget, 'schedule', launchIso, expiryIso);
              }}
              className="space-y-3 text-xs"
            >
              <div className="space-y-1">
                <Label className="text-xs text-neutral-300">Scheduled Publish Time</Label>
                <Input
                  type="datetime-local"
                  required
                  value={scheduleLaunchInput}
                  onChange={(e) => setScheduleLaunchInput(e.target.value)}
                  className="border-white/15 bg-[#050508] text-xs text-white"
                />
              </div>
              {scheduleTarget.entityType !== 'social_post' && (
                <div className="space-y-1">
                  <Label className="text-xs text-neutral-300">Auto-Expiry Time (Optional)</Label>
                  <Input
                    type="datetime-local"
                    value={scheduleExpiryInput}
                    onChange={(e) => setScheduleExpiryInput(e.target.value)}
                    className="border-white/15 bg-[#050508] text-xs text-white"
                  />
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setScheduleTarget(null)}>
                  Cancel
                </Button>
                <Button type="submit" variant="lime" disabled={busyId === scheduleTarget.id}>
                  Save Server Schedule
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <AdminReauthDialog
        open={reauthOpen}
        onOpenChange={setReauthOpen}
        actionLabel="execute this publishing schedule action"
        onVerified={async () => {
          const fn = pendingAuthActionRef.current;
          pendingAuthActionRef.current = null;
          if (fn) await fn();
        }}
      />
    </AdminPageShell>
  );
}
