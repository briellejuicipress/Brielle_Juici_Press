'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpRight,
  BadgePercent,
  Bot,
  CalendarClock,
  CheckCircle2,
  Compass,
  Cpu,
  FileText,
  Flag,
  Gem,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Loader2,
  Palette,
  Play,
  Share2,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { AdminPageShell } from '@/components/layout/AdminPageShell';
import { AdminErrorBanner } from '@/components/analytics/AdminChartPrimitives';
import { SchemaUnavailableBanner } from '@/components/admin/experience/SchemaUnavailableBanner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AdminReauthDialog } from '@/components/auth/AdminReauthDialog';
import {
  WORKFLOW_STATUS_CLASSES,
  WORKFLOW_STATUS_LABELS,
} from '@/components/admin/experience/WorkflowToolbar';
import type {
  CampaignConflictItem,
  ExperienceAuditRecord,
  ExperienceAutomationAlertRecord,
  ExperienceAutomationJobRecord,
  ExperienceAutomationRunRecord,
  ExperienceBrandSettingsRecord,
  ExperienceCampaignRecord,
  ExperienceGovernancePersona,
  ExperiencePageRecord,
  ExperienceRoleAssignmentRecord,
  ExperienceSocialPostRecord,
  ExperienceThemeRecord,
} from '@/lib/experience/types';

type OrchestratorTabId = 'overview' | 'orchestrator' | 'automation' | 'governance';

interface OverviewPayload {
  schemaReady?: boolean;
  pages?: ExperiencePageRecord[];
  themes?: ExperienceThemeRecord[];
  campaigns?: ExperienceCampaignRecord[];
  socialPosts?: ExperienceSocialPostRecord[];
  socialAccountsCount?: number;
  mediaCount?: number;
  templatesCount?: number;
  brand?: ExperienceBrandSettingsRecord;
  recentAuditLogs?: ExperienceAuditRecord[];
  conflicts?: CampaignConflictItem[];
  automation?: {
    jobs: ExperienceAutomationJobRecord[];
    latestRun: ExperienceAutomationRunRecord | null;
    unresolvedAlertsCount: number;
  };
}

interface AutomationPayload {
  jobs: ExperienceAutomationJobRecord[];
  runs: ExperienceAutomationRunRecord[];
  alerts: ExperienceAutomationAlertRecord[];
  conflicts: CampaignConflictItem[];
  orchestration: {
    winningCampaignId: string | null;
    winningCampaignTitle: string | null;
    heroOverride: { enabled?: boolean; headlineLine1?: string; ctaLabel?: string } | null;
    landingPromo: { enabled?: boolean; badgeText?: string; headline?: string } | null;
    featuredProductSlugs: string[];
    rankedCount: number;
  };
}

interface RolesPayload {
  matrix: Array<{
    persona: ExperienceGovernancePersona;
    label: string;
    mappedAppRole: string;
    description: string;
    capabilities: string[];
  }>;
  assignments: ExperienceRoleAssignmentRecord[];
  teamAccounts: Array<{
    userId: string;
    email: string;
    fullName: string;
    roles: string[];
  }>;
}

const INTEGRATED_STUDIOS = [
  {
    href: '/admin/experience/landing',
    title: 'Landing Page Studio',
    description: 'Welcome lockup, bottle showcase, GET STARTED CTA, and collapsed social/email dock.',
    icon: Sparkles,
  },
  {
    href: '/admin/experience/homepage',
    title: 'Homepage Studio',
    description: 'Reorder storefront hero, marquee, product grid, promotional banners, and closing CTA.',
    icon: LayoutTemplate,
  },
  {
    href: '/admin/experience/pages',
    title: 'Page Manager',
    description: 'Custom routes, structured section sequencing, and per-page SEO metadata.',
    icon: FileText,
  },
  {
    href: '/admin/experience/media',
    title: 'Motion & Media Library',
    description: 'GSAP presets, 3D WebGL switches, responsive video loops, SVG/PNG/WebP assets.',
    icon: ImageIcon,
  },
  {
    href: '/admin/experience/ads',
    title: 'Advertisement Manager',
    description: 'Homepage Publicity switch, multi-channel promos, AI copy, and cap-guarded ads.',
    icon: BadgePercent,
  },
  {
    href: '/admin/experience/social',
    title: 'Social Media Manager',
    description: 'Multi-platform studio, OAuth verification, scheduling, AI captions, and telemetry.',
    icon: Share2,
  },
  {
    href: '/admin/experience/themes',
    title: 'Theme Manager',
    description: 'Holiday/seasonal palettes, priority tiers, preview comparison, and instant rollback.',
    icon: Palette,
  },
  {
    href: '/admin/experience/brand',
    title: 'Brand Studio',
    description: 'Single-source logos, WCAG AA color tokens, typography, components, and versions.',
    icon: Gem,
  },
  {
    href: '/admin/experience/templates',
    title: 'Template Library',
    description: 'Launch and reuse curated BRIELLE section blueprints across campaigns and drops.',
    icon: Layers,
  },
  {
    href: '/admin/experience/calendar',
    title: 'Publishing Calendar',
    description: 'Accra-timezone timeline across scheduled launches, recurring campaigns, and expiry.',
    icon: CalendarClock,
  },
  {
    href: '/admin/experience/campaigns',
    title: 'Visual Campaigns',
    description: 'Coordinated multi-placement campaigns syncing hero, promos, theme, and SKUs.',
    icon: Flag,
  },
] as const;

export function ExperienceOrchestratorWorkspace() {
  const [activeTab, setActiveTab] = React.useState<OrchestratorTabId>('overview');
  const [overview, setOverview] = React.useState<OverviewPayload | null>(null);
  const [autoState, setAutoState] = React.useState<AutomationPayload | null>(null);
  const [rolesState, setRolesState] = React.useState<RolesPayload | null>(null);

  const [loading, setLoading] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [reloadTick, setReloadTick] = React.useState(0);

  // Role assignment form state
  const [assignUserId, setAssignUserId] = React.useState('');
  const [assignPersona, setAssignPersona] =
    React.useState<ExperienceGovernancePersona>('content_editor');
  const [assignNotes, setAssignNotes] = React.useState('');

  // Reauth handling
  const [reauthOpen, setReauthOpen] = React.useState(false);
  const [reauthLabel, setReauthLabel] = React.useState('execute privileged governance command');
  const pendingReauthRef = React.useRef<(() => Promise<void>) | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch('/api/admin/experience/overview', { cache: 'no-store' }).then(async (r) => {
        if (!r.ok) throw new Error('Unable to load Experience overview.');
        return (await r.json()) as OverviewPayload;
      }),
      fetch('/api/admin/experience/automation', { cache: 'no-store' }).then(async (r) =>
        r.ok ? ((await r.json()) as AutomationPayload) : null
      ),
      fetch('/api/admin/experience/roles', { cache: 'no-store' }).then(async (r) =>
        r.ok ? ((await r.json()) as RolesPayload) : null
      ),
    ])
      .then(([ov, auto, roles]) => {
        if (cancelled) return;
        setOverview(ov);
        if (auto) setAutoState(auto);
        if (roles) {
          setRolesState(roles);
          if (!assignUserId && roles.teamAccounts.length > 0) {
            setAssignUserId(roles.teamAccounts[0].userId);
          }
        }
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to synchronize orchestration engine.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadTick, assignUserId]);

  const refreshAll = React.useCallback(() => {
    setLoading(true);
    setReloadTick((t) => t + 1);
  }, []);

  const postAutomationCommand = async (
    payload: Record<string, unknown>,
    reauthActionLabel: string
  ): Promise<void> => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/experience/automation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = (await res.json().catch(() => ({}))) as {
        error?: string;
        code?: string;
        run?: ExperienceAutomationRunRecord;
      };

      if (res.status === 403 && body.code === 'REAUTH_REQUIRED') {
        pendingReauthRef.current = async () => {
          await postAutomationCommand(payload, reauthActionLabel);
        };
        setReauthLabel(reauthActionLabel);
        setReauthOpen(true);
        return;
      }

      if (!res.ok) {
        setError(body.error ?? 'Automation command failed.');
        return;
      }

      setNotice(
        body.run
          ? `Automation cycle finished (${body.run.status}): ${body.run.tasksExecuted.length} task(s), ${body.run.socialDispatched} social dispatched, ${body.run.failuresCount} failure(s).`
          : 'Automation configuration updated cleanly.'
      );
      refreshAll();
    } finally {
      setBusy(false);
    }
  };

  const savePersonaAssignment = async (e?: React.FormEvent): Promise<void> => {
    if (e) e.preventDefault();
    if (!assignUserId) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/experience/roles', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: assignUserId,
          persona: assignPersona,
          notes: assignNotes,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; code?: string };

      if (res.status === 403 && body.code === 'REAUTH_REQUIRED') {
        pendingReauthRef.current = async () => {
          await savePersonaAssignment();
        };
        setReauthLabel('update Experience governance role assignment');
        setReauthOpen(true);
        return;
      }

      if (!res.ok) {
        setError(body.error ?? 'Failed to save governance persona.');
        return;
      }
      setAssignNotes('');
      setNotice('Governance persona saved and audited.');
      refreshAll();
    } finally {
      setBusy(false);
    }
  };

  const pages = overview?.pages ?? [];
  const themes = overview?.themes ?? [];
  const campaigns = overview?.campaigns ?? [];
  const logs = overview?.recentAuditLogs ?? [];
  const conflicts = autoState?.conflicts ?? overview?.conflicts ?? [];
  const unresolvedAlerts = (autoState?.alerts ?? []).filter((a) => !a.isResolved);

  const activeTheme = themes.find((t) => t.isActive) ?? themes[0];
  const pendingApproval = [
    ...pages.filter((p) => p.status === 'preview' || p.status === 'approved'),
    ...campaigns.filter((c) => c.status === 'preview' || c.status === 'approved'),
  ];

  const filteredStudios = searchQuery.trim()
    ? INTEGRATED_STUDIOS.filter((s) =>
        `${s.title} ${s.description}`.toLowerCase().includes(searchQuery.trim().toLowerCase())
      )
    : INTEGRATED_STUDIOS;

  return (
    <AdminPageShell
      placeholder="Search studios, campaigns, or governance..."
      onSearch={setSearchQuery}
    >
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-7xl space-y-6">
          {/* Top Command Header */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#84cc16]/30 bg-[#84cc16]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#d9f99d]">
                <Compass className="h-3 w-3" />
                Unified Experience Automation &amp; Publishing Engine
              </div>
              <h1 className="mt-2 font-serif text-2xl font-bold text-white sm:text-3xl">
                Experience Control &amp; Orchestration Center
              </h1>
              <p className="mt-1 max-w-3xl text-xs text-neutral-400 sm:text-sm">
                Coordinated governance connecting Landing Page, Homepage, Pages, Motion &amp; Media, Ads, Social, Themes, Brand Studio, Templates, and server-side Automation.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() =>
                  void postAutomationCommand(
                    { action: 'run_now' },
                    'run server-side experience automation cycle'
                  )
                }
                className="min-h-[40px] border-[#84cc16]/40 bg-[#84cc16]/10 text-xs font-semibold text-[#d9f99d] hover:bg-[#84cc16]/20"
              >
                <Play className="mr-1.5 h-3.5 w-3.5" />
                Run Automation Cycle
              </Button>
              <Link
                href="/admin/experience/campaigns"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#84cc16] px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-[#041106] transition hover:bg-[#a3e635]"
              >
                <span>Campaign Orchestrator</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <AdminErrorBanner message={error} onRetry={refreshAll} />

          <SchemaUnavailableBanner
            visible={Boolean(overview && overview.schemaReady === false)}
            moduleName="Experience Control & Orchestration"
          />

          {notice && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-100">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                {notice}
              </span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="text-[11px] font-semibold text-emerald-200 underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {unresolvedAlerts.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-100">
              <span className="flex items-center gap-2 font-medium">
                <AlertTriangle className="h-4 w-4 text-amber-300" />
                {unresolvedAlerts.length} unresolved automation / conflict alert(s) require owner review.
              </span>
              <button
                type="button"
                onClick={() => setActiveTab('automation')}
                className="font-bold text-amber-200 underline"
              >
                Inspect Alerts
              </button>
            </div>
          )}

          {/* Unified Navigation Tabs */}
          <div
            role="tablist"
            aria-label="Experience Engine Subsystems"
            className="flex flex-wrap gap-1.5 rounded-2xl border border-white/10 bg-[#0b0b0d] p-2"
          >
            {(
              [
                { id: 'overview', label: 'Overview & All 10+ Studios', icon: Compass },
                { id: 'orchestrator', label: `Campaign Orchestrator (${campaigns.length})`, icon: Layers },
                {
                  id: 'automation',
                  label: `Automation & Alerts (${unresolvedAlerts.length})`,
                  icon: Bot,
                },
                { id: 'governance', label: 'Roles & Approval Matrix', icon: Users },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={activeTab === id}
                onClick={() => setActiveTab(id)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold transition ${
                  activeTab === id
                    ? 'bg-[#84cc16] text-[#041106]'
                    : 'text-neutral-300 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="flex items-center justify-center rounded-2xl border border-white/10 bg-[#0b0b0d] py-16 text-xs text-neutral-400">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Synchronizing unified Experience Automation Engine...
            </div>
          ) : (
            <>
              {/* TAB 1: OVERVIEW & STUDIOS */}
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                    <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                        Published Pages
                      </p>
                      <p className="mt-1 font-mono text-2xl font-bold text-white">
                        {pages.filter((p) => p.status === 'published').length}
                      </p>
                      <p className="mt-1 text-[11px] text-neutral-500">
                        {pages.length} tracked routes
                      </p>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                        Active Theme &amp; Hero Winner
                      </p>
                      <p className="mt-1 truncate text-sm font-bold text-[#a3e635]">
                        {activeTheme?.name ?? 'Default Emerald'}
                      </p>
                      <p className="mt-1 truncate text-[11px] text-neutral-500">
                        {autoState?.orchestration.winningCampaignTitle
                          ? `Campaign: ${autoState.orchestration.winningCampaignTitle}`
                          : 'Default storefront hero'}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                        Campaigns &amp; Socials
                      </p>
                      <p className="mt-1 font-mono text-2xl font-bold text-white">
                        {campaigns.filter((c) => c.status === 'published').length} /{' '}
                        {(overview?.socialPosts ?? []).filter((p) => p.status === 'scheduled' || p.status === 'published').length}
                      </p>
                      <p className="mt-1 text-[11px] text-neutral-500">
                        {campaigns.filter((c) => c.status === 'scheduled').length} scheduled · {conflicts.length} conflict(s)
                      </p>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                        Server Automation (Accra)
                      </p>
                      <p className="mt-1 font-mono text-sm font-bold text-white">
                        {overview?.automation?.latestRun?.status?.toUpperCase() ?? 'READY'}
                      </p>
                      <p className="mt-1 text-[11px] text-neutral-500">
                        Cron `*/5 * * * *` · {overview?.mediaCount ?? 0} assets · {overview?.templatesCount ?? 0} templates
                      </p>
                    </div>
                  </div>

                  {/* Studios Directory */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {filteredStudios.map(({ href, title, description, icon: Icon }) => (
                      <Link
                        key={href}
                        href={href}
                        className="group flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0b0b0d] p-4 transition hover:border-[#84cc16]/45 hover:bg-[#0e1510]"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#84cc16]/25 bg-[#84cc16]/10 text-[#a3e635]">
                            <Icon className="h-4 w-4" />
                          </div>
                          <ArrowUpRight className="h-4 w-4 text-neutral-500 transition group-hover:text-white" />
                        </div>
                        <div className="mt-3">
                          <h2 className="text-sm font-bold text-white">{title}</h2>
                          <p className="mt-1 text-xs leading-relaxed text-neutral-400">
                            {description}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>

                  {/* Approval Queue + Audit Trail */}
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                    <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-4">
                      <div className="mb-3 flex items-center justify-between">
                        <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neutral-300">
                          <CheckCircle2 className="h-4 w-4 text-[#a3e635]" />
                          Editorial Approval &amp; Launch Queue
                        </h2>
                        <span className="font-mono text-xs text-neutral-400">
                          {pendingApproval.length}
                        </span>
                      </div>
                      {pendingApproval.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-white/10 p-6 text-center text-xs text-neutral-500">
                          All pages and campaigns are either published or safely in draft.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {pendingApproval.map((item) => (
                            <div
                              key={item.id}
                              className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#060608] p-3"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold text-white">
                                  {item.title}
                                </p>
                                <p className="text-[11px] text-neutral-400">
                                  {'routePath' in item
                                    ? `Route ${item.routePath}`
                                    : item.kind.replace(/_/g, ' ')}{' '}
                                  {item.reviewStage ? `· Stage: ${item.reviewStage}` : ''}
                                </p>
                              </div>
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${WORKFLOW_STATUS_CLASSES[item.status]}`}
                              >
                                {WORKFLOW_STATUS_LABELS[item.status]}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-4">
                      <div className="mb-3 flex items-center justify-between">
                        <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-300">
                          Recent Governance Audit Log
                        </h2>
                        <span className="font-mono text-xs text-neutral-500">
                          {logs.length} events
                        </span>
                      </div>
                      {logs.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-white/10 p-6 text-center text-xs text-neutral-500">
                          Workflow, automation, and rollback audit events appear here.
                        </p>
                      ) : (
                        <div className="max-h-[280px] space-y-2 overflow-y-auto pr-1">
                          {logs.map((entry) => (
                            <div
                              key={entry.id}
                              className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#060608] px-3 py-2 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-white">
                                  {entry.entityType}.{entry.action}
                                </p>
                                <p className="text-[10px] text-neutral-500">
                                  {entry.fromStatus ? `${entry.fromStatus} -> ` : ''}
                                  {entry.toStatus ?? 'recorded'}
                                </p>
                              </div>
                              <span className="shrink-0 font-mono text-[10px] text-neutral-500">
                                {new Date(entry.createdAt).toLocaleString()}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: CENTRAL CAMPAIGN ORCHESTRATOR */}
              {activeTab === 'orchestrator' && (
                <div className="space-y-6">
                  {conflicts.length > 0 && (
                    <div className="space-y-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4">
                      <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-200">
                        <AlertTriangle className="h-4 w-4" />
                        Priority Conflict Resolution Active ({conflicts.length})
                      </h2>
                      <div className="space-y-1.5">
                        {conflicts.map((c, idx) => (
                          <p key={`${c.slot}-${idx}`} className="text-xs text-amber-100">
                            <strong>[{c.slot}]</strong> {c.reason}
                          </p>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-sm font-bold text-white">
                          Unified Multi-Placement Campaigns
                        </h2>
                        <p className="text-xs text-neutral-400">
                          Each campaign coordinates Hero overrides, Landing promos, featured SKUs, banners, video overlays, social posts, and seasonal themes.
                        </p>
                      </div>
                      <Link
                        href="/admin/experience/campaigns"
                        className="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10"
                      >
                        Edit in Campaign Studio →
                      </Link>
                    </div>

                    <div className="space-y-3">
                      {campaigns.map((camp) => {
                        const isWinner =
                          autoState?.orchestration.winningCampaignId === camp.id;
                        const cp = camp.coordinatedPlacements;
                        return (
                          <div
                            key={camp.id}
                            className={`rounded-xl border p-4 ${
                              isWinner
                                ? 'border-[#84cc16]/60 bg-[#0c1a10]'
                                : 'border-white/10 bg-[#050508]'
                            }`}
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-bold text-white">
                                    {camp.title}
                                  </span>
                                  {isWinner && (
                                    <span className="rounded-full bg-[#84cc16] px-2 py-0.5 text-[10px] font-extrabold text-[#041106]">
                                      ACTIVE HERO WINNER
                                    </span>
                                  )}
                                  <span
                                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${WORKFLOW_STATUS_CLASSES[camp.status]}`}
                                  >
                                    {WORKFLOW_STATUS_LABELS[camp.status]}
                                  </span>
                                  <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 font-mono text-[10px] text-neutral-300">
                                    Priority {camp.priority} · {camp.conflictResolution ?? 'priority_wins'}
                                  </span>
                                  {camp.recurrenceRule && camp.recurrenceRule !== 'none' && (
                                    <span className="rounded-full border border-sky-400/35 bg-sky-500/15 px-2 py-0.5 text-[10px] text-sky-200">
                                      Repeats {camp.recurrenceRule} ({camp.timezone ?? 'Africa/Accra'})
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-neutral-400">{camp.headline}</p>
                              </div>

                              <div className="text-right text-[11px] text-neutral-400">
                                {camp.scheduledPublishAt && (
                                  <p>Start: {new Date(camp.scheduledPublishAt).toLocaleString()}</p>
                                )}
                                {camp.expiresAt && (
                                  <p>End: {new Date(camp.expiresAt).toLocaleString()}</p>
                                )}
                              </div>
                            </div>

                            <div className="mt-3 flex flex-wrap gap-1.5 text-[10px]">
                              {cp?.heroOverride?.enabled && (
                                <span className="rounded border border-[#84cc16]/30 bg-[#84cc16]/10 px-2 py-0.5 text-[#d9f99d]">
                                  Hero Override
                                </span>
                              )}
                              {cp?.landingPromo?.enabled && (
                                <span className="rounded border border-[#84cc16]/30 bg-[#84cc16]/10 px-2 py-0.5 text-[#d9f99d]">
                                  Landing Promo
                                </span>
                              )}
                              {camp.featuredProductSlugs.length > 0 && (
                                <span className="rounded border border-white/15 bg-white/5 px-2 py-0.5 text-neutral-200">
                                  {camp.featuredProductSlugs.length} Featured SKU(s)
                                </span>
                              )}
                              {camp.themeId && (
                                <span className="rounded border border-purple-400/30 bg-purple-500/15 px-2 py-0.5 text-purple-200">
                                  Linked Theme
                                </span>
                              )}
                              {(camp.publicationChannels ?? []).map((ch) => (
                                <span
                                  key={ch}
                                  className="rounded border border-white/10 bg-white/[0.03] px-2 py-0.5 text-neutral-300"
                                >
                                  {ch}
                                </span>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: BACKGROUND AUTOMATION & ALERTS */}
              {activeTab === 'automation' && (
                <div className="space-y-6">
                  <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                          <Cpu className="h-4 w-4 text-[#a3e635]" />
                          Server-Side Background Automation Tasks
                        </h2>
                        <p className="text-xs text-neutral-400">
                          Executed server-side on Vercel Schedules (`*/5 * * * * · Africa/Accra`) with cryptographic `CRON_SECRET` verification — independent of open browser tabs.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="lime"
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          void postAutomationCommand(
                            { action: 'run_now' },
                            'trigger full experience automation cycle'
                          )
                        }
                      >
                        <Play className="mr-1.5 h-3.5 w-3.5" />
                        Trigger Cycle Now
                      </Button>
                    </div>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {(autoState?.jobs ?? []).map((job) => (
                        <div
                          key={job.jobKey}
                          className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-[#050508] p-3.5"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-white">
                                {job.displayName}
                              </span>
                              <span className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-neutral-300">
                                {job.cadenceCron}
                              </span>
                            </div>
                            <p className="text-[11px] text-neutral-400">{job.description}</p>
                            <p className="text-[10px] text-neutral-500">
                              Last: {job.lastRunAt ? new Date(job.lastRunAt).toLocaleString() : 'Never'} ·{' '}
                              {job.lastSummary || job.lastStatus}
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void postAutomationCommand(
                                {
                                  action: 'toggle_job',
                                  jobKey: job.jobKey,
                                  isEnabled: !job.isEnabled,
                                },
                                `${job.isEnabled ? 'disable' : 'enable'} ${job.displayName}`
                              )
                            }
                            className={`min-h-[34px] shrink-0 rounded-lg border px-2.5 text-[11px] font-bold transition ${
                              job.isEnabled
                                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                                : 'border-white/15 bg-white/5 text-neutral-400'
                            }`}
                          >
                            {job.isEnabled ? 'Enabled' : 'Paused'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Failed Task & Conflict Alerts */}
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                    <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-4 space-y-3">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-300">
                        Failed Task &amp; Conflict Notifications ({(autoState?.alerts ?? []).length})
                      </h3>
                      {(autoState?.alerts ?? []).length === 0 ? (
                        <p className="rounded-xl border border-dashed border-white/10 p-6 text-center text-xs text-neutral-500">
                          Zero failed background tasks or unresolved conflicts detected.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {(autoState?.alerts ?? []).map((alert) => (
                            <div
                              key={alert.id}
                              className={`flex items-start justify-between gap-2 rounded-xl border p-3 text-xs ${
                                alert.isResolved
                                  ? 'border-white/10 bg-[#050508] opacity-60'
                                  : 'border-amber-500/35 bg-amber-500/10'
                              }`}
                            >
                              <div className="space-y-0.5">
                                <p className="font-bold text-white">{alert.title}</p>
                                <p className="text-[11px] text-neutral-300">{alert.message}</p>
                                <p className="text-[10px] text-neutral-500">
                                  {new Date(alert.createdAt).toLocaleString()}
                                </p>
                              </div>
                              {!alert.isResolved && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={busy}
                                  onClick={() =>
                                    void postAutomationCommand(
                                      { action: 'resolve_alert', alertId: alert.id },
                                      'resolve automation alert'
                                    )
                                  }
                                  className="shrink-0 border-white/20 bg-black/40 text-[10px] text-white"
                                >
                                  Resolve
                                </Button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-4 space-y-3">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-300">
                        Execution History Ledger ({(autoState?.runs ?? []).length})
                      </h3>
                      {(autoState?.runs ?? []).length === 0 ? (
                        <p className="rounded-xl border border-dashed border-white/10 p-6 text-center text-xs text-neutral-500">
                          No automation cycles recorded yet. Click Trigger Cycle Now above.
                        </p>
                      ) : (
                        <div className="max-h-[300px] space-y-2 overflow-y-auto pr-1">
                          {(autoState?.runs ?? []).map((run) => (
                            <div
                              key={run.id}
                              className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#050508] px-3 py-2 text-xs"
                            >
                              <div>
                                <p className="font-semibold text-white">
                                  {run.triggerSource.toUpperCase()} · {run.status}
                                </p>
                                <p className="text-[10px] text-neutral-400">
                                  Published: {run.itemsPublished} · Expired: {run.itemsExpired} · Social:{' '}
                                  {run.socialDispatched} · Failures: {run.failuresCount}
                                </p>
                              </div>
                              <span className="font-mono text-[10px] text-neutral-500">
                                {new Date(run.startedAt).toLocaleString()}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: ROLES & APPROVAL GOVERNANCE */}
              {activeTab === 'governance' && (
                <div className="space-y-6">
                  <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-5 space-y-4">
                    <div>
                      <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                        <ShieldCheck className="h-4 w-4 text-[#a3e635]" />
                        RBAC Governance Matrix (Adapted to Existing BRIELLE AppRoles)
                      </h2>
                      <p className="text-xs text-neutral-400">
                        Global brand publishing, homepage launches, external ad spending, financial ledgers, and role management remain strictly Owner-gated (`super_admin` + AAL2 MFA + reauth).
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                      {(rolesState?.matrix ?? []).map((roleDef) => (
                        <div
                          key={roleDef.persona}
                          className="rounded-xl border border-white/10 bg-[#050508] p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-white">{roleDef.label}</span>
                            <span className="rounded border border-[#84cc16]/30 bg-[#84cc16]/10 px-2 py-0.5 font-mono text-[10px] text-[#d9f99d]">
                              AppRole: {roleDef.mappedAppRole}
                            </span>
                          </div>
                          <p className="text-[11px] leading-relaxed text-neutral-400">
                            {roleDef.description}
                          </p>
                          <div className="flex flex-wrap gap-1 pt-1">
                            {roleDef.capabilities.slice(0, 6).map((cap) => (
                              <span
                                key={cap}
                                className="rounded border border-white/10 bg-white/[0.03] px-1.5 py-0.5 font-mono text-[9px] text-neutral-300"
                              >
                                {cap}
                              </span>
                            ))}
                            {roleDef.capabilities.length > 6 && (
                              <span className="text-[10px] text-[#a3e635]">
                                +{roleDef.capabilities.length - 6} more
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Assign Scoped Experience Persona */}
                  <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-5 space-y-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-300">
                      Scoped Persona Assignments ({(rolesState?.assignments ?? []).length})
                    </h3>

                    <form
                      onSubmit={(e) => void savePersonaAssignment(e)}
                      className="grid grid-cols-1 gap-3 sm:grid-cols-4"
                    >
                      <select
                        value={assignUserId}
                        onChange={(e) => setAssignUserId(e.target.value)}
                        aria-label="Select team member"
                        className="flex h-9 rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
                      >
                        {(rolesState?.teamAccounts ?? []).map((acct) => (
                          <option key={acct.userId} value={acct.userId}>
                            {acct.fullName || acct.email} ({acct.roles.join(',')})
                          </option>
                        ))}
                      </select>

                      <select
                        value={assignPersona}
                        onChange={(e) =>
                          setAssignPersona(e.target.value as ExperienceGovernancePersona)
                        }
                        aria-label="Select governance persona"
                        className="flex h-9 rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
                      >
                        <option value="viewer">Viewer (Read-Only)</option>
                        <option value="designer">Designer</option>
                        <option value="content_editor">Content Editor</option>
                        <option value="marketing_manager">Marketing Manager</option>
                        <option value="owner">Owner (Single-Owner Locked)</option>
                      </select>

                      <Input
                        value={assignNotes}
                        onChange={(e) => setAssignNotes(e.target.value)}
                        placeholder="Governance note..."
                        className="h-9 border-white/15 bg-[#050508] text-xs text-white"
                      />

                      <Button type="submit" variant="lime" size="sm" disabled={busy || !assignUserId}>
                        Assign Persona
                      </Button>
                    </form>

                    {(rolesState?.assignments ?? []).length > 0 && (
                      <div className="space-y-2 pt-2">
                        {(rolesState?.assignments ?? []).map((a) => (
                          <div
                            key={a.userId}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#050508] px-3 py-2 text-xs"
                          >
                            <div>
                              <span className="font-semibold text-white">
                                {a.fullName || a.email || a.userId}
                              </span>
                              <span className="ml-2 font-mono text-[10px] text-neutral-400">
                                ({a.appRole})
                              </span>
                              {a.notes && (
                                <p className="text-[11px] text-neutral-400">{a.notes}</p>
                              )}
                            </div>
                            <span className="rounded-full border border-[#84cc16]/35 bg-[#84cc16]/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#d9f99d]">
                              {a.persona.replace(/_/g, ' ')}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <AdminReauthDialog
        open={reauthOpen}
        onOpenChange={setReauthOpen}
        actionLabel={reauthLabel}
        onVerified={async () => {
          const fn = pendingReauthRef.current;
          pendingReauthRef.current = null;
          if (fn) await fn();
        }}
      />
    </AdminPageShell>
  );
}
