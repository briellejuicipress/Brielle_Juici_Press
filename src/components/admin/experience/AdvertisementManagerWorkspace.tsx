'use client';

import * as React from 'react';
import Image from 'next/image';
import {
  BarChart3,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  Megaphone,
  PauseCircle,
  PlayCircle,
  Plus,
  Rocket,
  Sparkles,
  Unplug,
} from 'lucide-react';
import { AdminPageShell } from '@/components/layout/AdminPageShell';
import { AdminErrorBanner } from '@/components/analytics/AdminChartPrimitives';
import { AdminReauthDialog } from '@/components/auth/AdminReauthDialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { DEFAULT_PUBLICITY_SETTINGS } from '@/lib/experience/defaults';
import type {
  ExperienceAdIntegrationStatusDto,
  ExperienceAdMetricSummary,
  ExperienceCampaignKind,
  ExperienceCampaignObjective,
  ExperienceCampaignRecord,
  ExperienceHomepagePublicitySettings,
  ExperienceMediaAssetRecord,
  ExternalAdPlatform,
} from '@/lib/experience/types';
import { HomepagePublicityPanel } from './HomepagePublicityPanel';
import { AiCampaignAssistantPanel } from './AiCampaignAssistantPanel';
import { ExternalAdIntegrationsPanel } from './ExternalAdIntegrationsPanel';
import { WorkflowToolbar, WORKFLOW_STATUS_CLASSES, WORKFLOW_STATUS_LABELS } from './WorkflowToolbar';
import { MediaAssetPickerDialog } from './MediaAssetPickerDialog';
import { SchemaUnavailableBanner } from './SchemaUnavailableBanner';

interface AdsApiResponse {
  campaigns?: ExperienceCampaignRecord[];
  countsByStatus?: {
    draft: number;
    review: number;
    approved: number;
    scheduled: number;
    active: number;
    paused: number;
    completed: number;
    archived: number;
  };
  publicitySettings?: ExperienceHomepagePublicitySettings;
  metrics?: ExperienceAdMetricSummary[];
  integrations?: ExperienceAdIntegrationStatusDto[];
  creatives?: ExperienceMediaAssetRecord[];
  products?: Array<{
    id: string;
    name: string;
    slug: string;
    category: string;
    price: number;
    image: string;
    isBestSeller: boolean;
  }>;
  schemaReady?: boolean;
}

const CHANNEL_OPTIONS = [
  { id: 'website_homepage', label: 'Website Homepage Publicity (GH₵ 0)' },
  { id: 'website_menu', label: 'Website Menu & Banner (GH₵ 0)' },
  { id: 'meta_ads', label: 'Meta Ads (Requires OAuth & Budget Cap)' },
  { id: 'google_ads', label: 'Google Ads (Requires OAuth & Budget Cap)' },
  { id: 'tiktok_ads', label: 'TikTok Ads (Requires OAuth & Budget Cap)' },
  { id: 'instagram', label: 'Instagram Content' },
  { id: 'facebook', label: 'Facebook Content' },
] as const;

const CREATIVE_CATEGORY_TEMPLATES: ReadonlyArray<{
  category: ExperienceMediaAssetRecord['category'];
  label: string;
  placement: string;
  kind: ExperienceCampaignKind;
}> = [
  { category: 'ad_banner', label: 'Campaign Banner', placement: 'top_bar', kind: 'promo_banner' },
  { category: 'promo_card', label: 'Promotional Card', placement: 'home_mid', kind: 'advertisement' },
  { category: 'product', label: 'Product Advertisement', placement: 'menu_banner', kind: 'advertisement' },
  { category: 'video_ad', label: 'Video Advertisement', placement: 'home_hero', kind: 'visual_campaign' },
  { category: 'social', label: 'Social Media Creative', placement: 'home_mid', kind: 'social_post' },
  { category: 'seasonal', label: 'Seasonal Campaign Art', placement: 'home_hero', kind: 'visual_campaign' },
];

export function AdvertisementManagerWorkspace() {
  const [tab, setTab] = React.useState<'dashboard' | 'builder' | 'creatives' | 'integrations'>('dashboard');
  const [data, setData] = React.useState<AdsApiResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [reloadTick, setReloadTick] = React.useState(0);

  const pendingSelectIdRef = React.useRef<string | null>(null);
  const [draft, setDraft] = React.useState<ExperienceCampaignRecord | null>(null);
  const [hasUnsaved, setHasUnsaved] = React.useState(false);
  const [mediaDialog, setMediaDialog] = React.useState<{ open: boolean; accept: 'image' | 'video' }>({
    open: false,
    accept: 'image',
  });
  const [creativeFilter, setCreativeFilter] = React.useState<string>('all');

  // External Paid Launch / Budget / Pause modal state
  const [launchState, setLaunchState] = React.useState<{
    campaign: ExperienceCampaignRecord;
    platform: ExternalAdPlatform;
    action: 'launch' | 'increase_budget' | 'pause_paid' | 'modify_paid';
    dailyBudget: number;
  } | null>(null);
  const [launching, setLaunching] = React.useState(false);
  const [reauthOpen, setReauthOpen] = React.useState(false);
  const pendingLaunchRef = React.useRef<(() => Promise<void>) | null>(null);

  const refresh = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    setReloadTick((t) => t + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/experience/ads', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) throw new Error('Failed to load advertisement & publicity console.');
        return (await res.json()) as AdsApiResponse;
      })
      .then((payload) => {
        if (cancelled) return;
        setData(payload);
        const list = payload.campaigns ?? [];
        setDraft((prev) => {
          const targetId = pendingSelectIdRef.current ?? prev?.id;
          pendingSelectIdRef.current = null;
          return (targetId && list.find((c) => c.id === targetId)) || list[0] || null;
        });
        setHasUnsaved(false);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load console.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const campaigns = data?.campaigns ?? [];
  const publicitySettings = data?.publicitySettings ?? DEFAULT_PUBLICITY_SETTINGS;
  const metrics = data?.metrics ?? [];
  const integrations = data?.integrations ?? [];
  const creatives = data?.creatives ?? [];
  const products = data?.products ?? [];
  const counts = data?.countsByStatus ?? {
    draft: 0,
    review: 0,
    approved: 0,
    scheduled: 0,
    active: 0,
    paused: 0,
    completed: 0,
    archived: 0,
  };

  // Honest aggregate metrics (strictly from real recorded metrics rows — zero fabricated values)
  const websiteMetrics = metrics.filter((m) => m.source === 'website_telemetry');
  const externalMetrics = metrics.filter((m) => m.source !== 'website_telemetry');
  const hasConnectedExternal = integrations.some((i) => i.connectionStatus === 'connected');

  const totalImpressions = metrics.reduce((acc, m) => acc + (m.impressions ?? 0), 0);
  const totalClicks = metrics.reduce((acc, m) => acc + (m.clicks ?? 0), 0);
  const totalReach = metrics.some((m) => m.reach !== null)
    ? metrics.reduce((acc, m) => acc + (m.reach ?? 0), 0)
    : null;
  const totalConversions = metrics.some((m) => m.conversions !== null)
    ? metrics.reduce((acc, m) => acc + (m.conversions ?? 0), 0)
    : null;
  const externalSpendTotal =
    externalMetrics.length > 0
      ? externalMetrics.reduce((acc, m) => acc + (m.spendAmount ?? 0), 0)
      : null;
  const computedCtr =
    totalImpressions > 0 ? `${((totalClicks / totalImpressions) * 100).toFixed(2)}%` : '—';

  const createNewCampaign = async (prefill?: Partial<ExperienceCampaignRecord>) => {
    setSaving(true);
    setError(null);
    try {
      const suffix = Date.now().toString().slice(-5);
      const res = await fetch('/api/admin/experience/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: `campaign-${suffix}`,
          kind: prefill?.kind ?? 'advertisement',
          title: prefill?.title ?? `Promotional Campaign ${suffix}`,
          objective: prefill?.objective ?? 'sales_conversion',
          placement: prefill?.placement ?? 'home_mid',
          eyebrow: prefill?.eyebrow ?? 'BRIELLE Spotlight',
          headline: prefill?.headline ?? 'Pure Cold-Pressed Freshness Across Accra',
          subheadline:
            prefill?.subheadline ?? '100% real Ghanaian fruit juice pressed daily with zero added sugar.',
          body: prefill?.body ?? '',
          ctaLabel: prefill?.ctaLabel ?? 'Order Fresh Now',
          ctaHref: prefill?.landingPath ?? prefill?.ctaHref ?? '/menu',
          landingPath: prefill?.landingPath ?? '/menu',
          imageUrl: prefill?.imageUrl ?? '/images/hero-bottles.png',
          videoUrl: prefill?.videoUrl ?? null,
          imageAlt: prefill?.imageAlt ?? 'BRIELLE cold-pressed fresh fruit bottles',
          publicationChannels: prefill?.publicationChannels ?? ['website_homepage'],
          showOnHomepage: true,
          budgetAmount: 0,
          spendingCapAmount: 0,
          isHighImpact: false,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        campaign?: ExperienceCampaignRecord;
        error?: string;
      };
      if (!res.ok || !body.campaign) {
        setError(body.error ?? 'Failed to create campaign draft.');
        return;
      }
      pendingSelectIdRef.current = body.campaign.id;
      setDraft(body.campaign);
      setTab('builder');
      await refresh();
    } finally {
      setSaving(false);
    }
  };

  const saveDraft = async (): Promise<boolean> => {
    if (!draft) return false;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/experience/campaigns/${draft.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: draft.kind,
          title: draft.title,
          objective: draft.objective,
          placement: draft.placement,
          eyebrow: draft.eyebrow,
          headline: draft.headline,
          subheadline: draft.subheadline,
          body: draft.body,
          ctaLabel: draft.ctaLabel,
          ctaHref: draft.landingPath || draft.ctaHref,
          landingPath: draft.landingPath || draft.ctaHref,
          imageUrl: draft.imageUrl,
          videoUrl: draft.videoUrl,
          imageAlt: draft.imageAlt,
          socialChannels: draft.socialChannels,
          hashtags: draft.hashtags,
          publicationChannels: draft.publicationChannels,
          targetAudience: draft.targetAudience,
          budgetAmount: draft.budgetAmount,
          budgetCurrency: draft.budgetCurrency,
          spendingCapAmount: draft.spendingCapAmount,
          showOnHomepage: draft.showOnHomepage,
          featuredProductSlugs: draft.featuredProductSlugs,
          aiVariants: draft.aiVariants,
          scheduledPublishAt: draft.scheduledPublishAt,
          expiresAt: draft.expiresAt,
          isHighImpact: draft.isHighImpact,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(body.error ?? 'Failed to save campaign draft.');
        return false;
      }
      setHasUnsaved(false);
      await refresh();
      return true;
    } finally {
      setSaving(false);
    }
  };

  const quickWorkflowTransition = async (
    campaign: ExperienceCampaignRecord,
    action: 'pause' | 'publish' | 'complete' | 'submit_preview' | 'approve'
  ) => {
    setError(null);
    const res = await fetch('/api/admin/experience/workflow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        entityType: 'campaign',
        entityId: campaign.id,
        action,
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
    if (res.status === 403 && body.code === 'REAUTH_REQUIRED') {
      pendingLaunchRef.current = async () => {
        await quickWorkflowTransition(campaign, action);
      };
      setReauthOpen(true);
      return;
    }
    if (!res.ok) {
      setError(body.error ?? 'Unable to update campaign status.');
      return;
    }
    await refresh();
  };

  const executePaidLaunch = async () => {
    if (!launchState) return;
    setLaunching(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/experience/ads/launch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          campaignId: launchState.campaign.id,
          platform: launchState.platform,
          action: launchState.action,
          dailyBudget: launchState.dailyBudget,
          confirmPaidLaunch: true,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
      if (res.status === 403 && body.code === 'REAUTH_REQUIRED') {
        pendingLaunchRef.current = async () => {
          await executePaidLaunch();
        };
        setReauthOpen(true);
        return;
      }
      if (!res.ok) {
        setError(body.error ?? 'External campaign launch blocked.');
        return;
      }
      setLaunchState(null);
      await refresh();
    } finally {
      setLaunching(false);
    }
  };

  const filteredCampaigns = campaigns.filter((c) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    return `${c.title} ${c.headline} ${c.objective} ${c.status}`.toLowerCase().includes(q);
  });

  const filteredCreatives = creatives.filter((asset) => {
    if (creativeFilter !== 'all' && asset.category !== creativeFilter) return false;
    if (!searchQuery.trim()) return true;
    return `${asset.title} ${asset.altText} ${asset.category}`
      .toLowerCase()
      .includes(searchQuery.trim().toLowerCase());
  });

  return (
    <AdminPageShell
      placeholder="Search campaigns, headlines, or creatives..."
      onSearch={setSearchQuery}
    >
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-7xl space-y-6">
          {/* Header & Primary Navigation Tabs */}
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#84cc16]/30 bg-[#84cc16]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#d9f99d]">
                <Megaphone className="h-3 w-3" />
                Experience Management
              </div>
              <h1 className="mt-2 font-serif text-2xl font-bold text-white sm:text-3xl">
                Advertisement &amp; Promotional Campaign Manager
              </h1>
              <p className="mt-1 max-w-2xl text-xs text-neutral-400 sm:text-sm">
                Govern Homepage Publicity ON/OFF controls, AI-assisted promotional copy, multi-stage campaign approvals, and OAuth-connected Meta, Google &amp; TikTok ad channels.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="lime"
                size="sm"
                disabled={saving}
                onClick={() => void createNewCampaign()}
              >
                <Plus className="mr-1.5 h-4 w-4" />
                New Ad Campaign
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 rounded-2xl border border-white/10 bg-[#0b0b0d] p-1.5">
            {[
              { id: 'dashboard', label: 'Advertisement Dashboard', icon: BarChart3 },
              { id: 'builder', label: 'Campaign Builder & AI Studio', icon: Sparkles },
              { id: 'creatives', label: `Ad Creative Library (${creatives.length})`, icon: Layers },
              { id: 'integrations', label: 'External Ad Platforms', icon: Unplug },
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id as typeof tab)}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition ${
                    active
                      ? 'bg-[#84cc16] text-[#041106]'
                      : 'text-neutral-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <AdminErrorBanner message={error} onRetry={refresh} />

          <SchemaUnavailableBanner
            visible={!loading && data?.schemaReady === false}
            moduleName="Advertisement Manager"
            migrationHint="0028 & 0031"
          />

          {/* Always-accessible Homepage Publicity Master Control */}
          <HomepagePublicityPanel
            settings={publicitySettings}
            campaigns={campaigns}
            onUpdated={refresh}
            onError={setError}
          />

          {loading ? (
            <div className="flex items-center justify-center rounded-2xl border border-white/10 bg-[#0b0b0d] py-16 text-xs text-neutral-400">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading campaign telemetry and studio workspace...
            </div>
          ) : tab === 'dashboard' ? (
            <div className="space-y-6">
              {/* Lifecycle Status Strip */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
                {[
                  { label: 'Active Live', val: counts.active, tone: 'text-[#a3e635]' },
                  { label: 'Drafts', val: counts.draft, tone: 'text-neutral-200' },
                  { label: 'In Review', val: counts.review, tone: 'text-sky-300' },
                  { label: 'Approved', val: counts.approved, tone: 'text-emerald-300' },
                  { label: 'Scheduled', val: counts.scheduled, tone: 'text-amber-300' },
                  { label: 'Paused', val: counts.paused, tone: 'text-orange-300' },
                  { label: 'Completed', val: counts.completed, tone: 'text-purple-300' },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-3.5"
                  >
                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                      {stat.label}
                    </p>
                    <p className={`mt-1 text-2xl font-black ${stat.tone}`}>{stat.val}</p>
                  </div>
                ))}
              </div>

              {/* Honest Connected Performance Metrics */}
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
                {[
                  {
                    label: 'Campaign Reach',
                    value: totalReach !== null ? totalReach.toLocaleString() : 'Unavailable',
                    sub: hasConnectedExternal ? 'Synced API reach' : 'Connect OAuth ad accounts',
                  },
                  {
                    label: 'Verified Impressions',
                    value: websiteMetrics.length > 0 || externalMetrics.length > 0
                      ? totalImpressions.toLocaleString()
                      : '0',
                    sub: `${websiteMetrics.length} website telemetry records`,
                  },
                  {
                    label: 'Click-Through Rate',
                    value: computedCtr,
                    sub: `${totalClicks} verified clicks`,
                  },
                  {
                    label: 'Conversions',
                    value: totalConversions !== null ? totalConversions.toLocaleString() : 'Unavailable',
                    sub: externalMetrics.length > 0 ? 'API attributed' : 'Requires conversion sync',
                  },
                  {
                    label: 'External Ad Spend',
                    value:
                      externalSpendTotal !== null
                        ? `GH₵ ${externalSpendTotal.toFixed(2)}`
                        : 'GH₵ 0.00',
                    sub: hasConnectedExternal ? 'Connected ad accounts' : 'Website Publicity is GH₵ 0',
                  },
                  {
                    label: 'Connected Platforms',
                    value: `${integrations.filter((i) => i.connectionStatus === 'connected').length} / 3`,
                    sub: 'Meta, Google & TikTok Ads',
                  },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-3.5"
                  >
                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                      {kpi.label}
                    </p>
                    <p className="mt-1 text-lg font-extrabold text-white">{kpi.value}</p>
                    <p className="mt-0.5 text-[10px] text-neutral-500">{kpi.sub}</p>
                  </div>
                ))}
              </div>

              {/* Campaign Operations Table */}
              <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0b0b0d]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-white">
                    Promotional Campaigns ({filteredCampaigns.length})
                  </h2>
                  <span className="text-[11px] text-neutral-400">
                    Website Publicity vs Paid External Ads tracked distinctly
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[780px] text-left text-xs">
                    <thead className="border-b border-white/10 bg-[#07080a] text-[10px] uppercase tracking-wider text-neutral-400">
                      <tr>
                        <th className="px-4 py-2.5">Campaign &amp; Headline</th>
                        <th className="px-4 py-2.5">Channels</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="px-4 py-2.5">Budget / Cap</th>
                        <th className="px-4 py-2.5">Telemetry</th>
                        <th className="px-4 py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {filteredCampaigns.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-10 text-center text-neutral-400">
                            No promotional campaigns yet. Click <strong>New Ad Campaign</strong> to build one.
                          </td>
                        </tr>
                      ) : (
                        filteredCampaigns.map((camp) => {
                          const cMetrics = metrics.filter((m) => m.campaignId === camp.id);
                          const imp = cMetrics.reduce((s, m) => s + (m.impressions ?? 0), 0);
                          const clk = cMetrics.reduce((s, m) => s + (m.clicks ?? 0), 0);
                          const hasPaidChannel = camp.publicationChannels.some((ch) =>
                            ['meta_ads', 'google_ads', 'tiktok_ads'].includes(ch)
                          );
                          return (
                            <tr key={camp.id} className="hover:bg-white/[0.02]">
                              <td className="px-4 py-3">
                                <p className="font-bold text-white">{camp.title}</p>
                                <p className="text-[11px] text-neutral-400">{camp.headline}</p>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex flex-wrap gap-1">
                                  <span className="rounded bg-[#84cc16]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#d9f99d]">
                                    Website
                                  </span>
                                  {hasPaidChannel && (
                                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
                                      External Ad
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${WORKFLOW_STATUS_CLASSES[camp.status]}`}
                                >
                                  {WORKFLOW_STATUS_LABELS[camp.status]}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-neutral-300">
                                {camp.budgetAmount > 0
                                  ? `${camp.budgetCurrency} ${camp.budgetAmount.toFixed(2)}`
                                  : 'Website Only (GH₵ 0)'}
                              </td>
                              <td className="px-4 py-3 text-[11px] text-neutral-300">
                                {imp > 0 ? `${imp} impr · ${clk} clicks` : 'No telemetry yet'}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                      setDraft(camp);
                                      setHasUnsaved(false);
                                      setTab('builder');
                                    }}
                                    className="h-7 border-white/15 bg-white/5 px-2.5 text-[11px] text-white"
                                  >
                                    Edit
                                  </Button>
                                  {camp.status === 'published' && (
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => void quickWorkflowTransition(camp, 'pause')}
                                      className="h-7 px-2 text-[11px] text-orange-300"
                                    >
                                      <PauseCircle className="mr-1 h-3.5 w-3.5" />
                                      Pause
                                    </Button>
                                  )}
                                  {camp.status === 'paused' && (
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => void quickWorkflowTransition(camp, 'publish')}
                                      className="h-7 px-2 text-[11px] text-[#a3e635]"
                                    >
                                      <PlayCircle className="mr-1 h-3.5 w-3.5" />
                                      Resume
                                    </Button>
                                  )}
                                  {hasPaidChannel && (
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      onClick={() =>
                                        setLaunchState({
                                          campaign: camp,
                                          platform: 'meta_ads',
                                          action: 'launch',
                                          dailyBudget: camp.budgetAmount > 0 ? camp.budgetAmount : 50,
                                        })
                                      }
                                      className="h-7 border-amber-400/35 bg-amber-500/10 px-2 text-[11px] text-amber-200"
                                    >
                                      <Rocket className="mr-1 h-3 w-3" />
                                      Manage Paid Ad
                                    </Button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : tab === 'builder' ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left Sidebar: Campaign Selection */}
              <div className="space-y-2 lg:col-span-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                  Select Campaign Draft ({campaigns.length})
                </p>
                <div className="max-h-[620px] space-y-2 overflow-y-auto pr-1">
                  {campaigns.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setDraft(item);
                        setHasUnsaved(false);
                      }}
                      className={`w-full rounded-xl border p-3 text-left transition ${
                        draft?.id === item.id
                          ? 'border-[#84cc16]/60 bg-[#84cc16]/12'
                          : 'border-white/10 bg-[#0b0b0d] hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-bold text-white">{item.title}</span>
                        <span
                          className={`rounded-full border px-1.5 py-0.5 text-[9px] font-semibold ${WORKFLOW_STATUS_CLASSES[item.status]}`}
                        >
                          {WORKFLOW_STATUS_LABELS[item.status]}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-[11px] text-neutral-400">{item.headline}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Right Column: Full Campaign Builder + Workflow + AI Studio */}
              {draft ? (
                <div className="space-y-5 lg:col-span-9">
                  <WorkflowToolbar
                    entityType="campaign"
                    entityId={draft.id}
                    entityTitle={draft.title}
                    status={draft.status}
                    version={draft.currentVersion}
                    highImpact={draft.isHighImpact || draft.kind === 'visual_campaign'}
                    hasUnsavedChanges={hasUnsaved}
                    saving={saving}
                    scheduledPublishAt={draft.scheduledPublishAt}
                    expiresAt={draft.expiresAt}
                    onSaveDraft={saveDraft}
                    onWorkflowUpdated={refresh}
                    onError={setError}
                  />

                  <AiCampaignAssistantPanel
                    products={products}
                    activeCampaignId={draft.id}
                    objective={draft.objective}
                    onError={setError}
                    onApplyToDraft={(patch) => {
                      setDraft((prev) =>
                        prev
                          ? {
                              ...prev,
                              ...(patch.title ? { title: patch.title } : {}),
                              ...(patch.eyebrow ? { eyebrow: patch.eyebrow } : {}),
                              ...(patch.headline ? { headline: patch.headline } : {}),
                              ...(patch.subheadline ? { subheadline: patch.subheadline } : {}),
                              ...(patch.body ? { body: patch.body } : {}),
                              ...(patch.ctaLabel ? { ctaLabel: patch.ctaLabel } : {}),
                              ...(patch.landingPath ? { landingPath: patch.landingPath, ctaHref: patch.landingPath } : {}),
                              ...(patch.hashtags ? { hashtags: patch.hashtags } : {}),
                              ...(patch.aiVariants ? { aiVariants: patch.aiVariants } : {}),
                            }
                          : null
                      );
                      setHasUnsaved(true);
                    }}
                  />

                  {/* Builder Fields */}
                  <div className="grid grid-cols-1 gap-4 rounded-2xl border border-white/10 bg-[#0b0b0d] p-4 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label className="text-xs text-neutral-300">Campaign Name</Label>
                      <Input
                        value={draft.title}
                        onChange={(e) => {
                          setDraft({ ...draft, title: e.target.value });
                          setHasUnsaved(true);
                        }}
                        className="border-white/15 bg-[#050508] text-xs text-white"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs text-neutral-300">Campaign Objective</Label>
                      <select
                        value={draft.objective}
                        onChange={(e) => {
                          setDraft({
                            ...draft,
                            objective: e.target.value as ExperienceCampaignObjective,
                          });
                          setHasUnsaved(true);
                        }}
                        className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
                      >
                        <option value="sales_conversion">Sales Conversion</option>
                        <option value="brand_awareness">Brand Awareness</option>
                        <option value="product_launch">Product Launch</option>
                        <option value="festive_gifting">Festive Gifting</option>
                        <option value="retention">Customer Retention</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs text-neutral-300">Promotion Format / Kind</Label>
                      <select
                        value={draft.kind}
                        onChange={(e) => {
                          setDraft({
                            ...draft,
                            kind: e.target.value as ExperienceCampaignKind,
                          });
                          setHasUnsaved(true);
                        }}
                        className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
                      >
                        <option value="promo_banner">Promotional Banner / Limited-Time Announcement</option>
                        <option value="visual_campaign">Hero Campaign / Spotlight</option>
                        <option value="advertisement">Promotional Card &amp; Featured Product Offer</option>
                        <option value="social_post">Social Cross-Promo</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs text-neutral-300">Website Placement Slot</Label>
                      <select
                        value={draft.placement}
                        onChange={(e) => {
                          setDraft({
                            ...draft,
                            placement: e.target.value,
                          });
                          setHasUnsaved(true);
                        }}
                        className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
                      >
                        <option value="top_bar">Top Announcement Bar</option>
                        <option value="home_hero">Homepage Hero Spotlight</option>
                        <option value="home_mid">Homepage Mid Promotional Strip / Card</option>
                        <option value="menu_banner">Catalog Showcase Banner</option>
                        <option value="floating_toast">Subtle Promo Toast Notice</option>
                      </select>
                    </div>

                    <div className="space-y-1 sm:col-span-2">
                      <Label className="text-xs text-neutral-300">Badge / Announcement Eyebrow</Label>
                      <Input
                        value={draft.eyebrow}
                        onChange={(e) => {
                          setDraft({ ...draft, eyebrow: e.target.value });
                          setHasUnsaved(true);
                        }}
                        placeholder="e.g. Limited-Time Offer · Accra Chilled Delivery"
                        className="border-white/15 bg-[#050508] text-xs text-white"
                      />
                    </div>

                    <div className="space-y-1 sm:col-span-2">
                      <Label className="text-xs text-neutral-300">Headline</Label>
                      <Input
                        value={draft.headline}
                        onChange={(e) => {
                          setDraft({ ...draft, headline: e.target.value });
                          setHasUnsaved(true);
                        }}
                        className="border-white/15 bg-[#050508] text-xs text-white"
                      />
                    </div>

                    <div className="space-y-1 sm:col-span-2">
                      <Label className="text-xs text-neutral-300">Campaign Description / Offer</Label>
                      <Textarea
                        rows={2}
                        value={draft.body || draft.subheadline}
                        onChange={(e) => {
                          setDraft({ ...draft, body: e.target.value, subheadline: e.target.value });
                          setHasUnsaved(true);
                        }}
                        className="border-white/15 bg-[#050508] text-xs text-white"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs text-neutral-300">Promotional CTA Text</Label>
                      <Input
                        value={draft.ctaLabel}
                        onChange={(e) => {
                          setDraft({ ...draft, ctaLabel: e.target.value });
                          setHasUnsaved(true);
                        }}
                        className="border-white/15 bg-[#050508] text-xs text-white"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs text-neutral-300">Campaign Landing Page</Label>
                      <Input
                        value={draft.landingPath}
                        onChange={(e) => {
                          setDraft({ ...draft, landingPath: e.target.value, ctaHref: e.target.value });
                          setHasUnsaved(true);
                        }}
                        className="border-white/15 bg-[#050508] text-xs text-white"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs text-neutral-300">Campaign Imagery</Label>
                      <div className="flex gap-1.5">
                        <Input
                          value={draft.imageUrl ?? ''}
                          onChange={(e) => {
                            setDraft({ ...draft, imageUrl: e.target.value || null });
                            setHasUnsaved(true);
                          }}
                          className="flex-1 border-white/15 bg-[#050508] text-xs text-white"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setMediaDialog({ open: true, accept: 'image' })}
                          className="border-white/15 bg-white/5 text-xs text-white"
                        >
                          <ImageIcon className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs text-neutral-300">Campaign Video (.mp4/.webm)</Label>
                      <div className="flex gap-1.5">
                        <Input
                          value={draft.videoUrl ?? ''}
                          onChange={(e) => {
                            setDraft({ ...draft, videoUrl: e.target.value || null });
                            setHasUnsaved(true);
                          }}
                          placeholder="Optional video creative"
                          className="flex-1 border-white/15 bg-[#050508] text-xs text-white"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setMediaDialog({ open: true, accept: 'video' })}
                          className="border-white/15 bg-white/5 text-xs text-white"
                        >
                          <Film className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs text-neutral-300">Start Date</Label>
                      <Input
                        type="datetime-local"
                        value={draft.scheduledPublishAt ? draft.scheduledPublishAt.slice(0, 16) : ''}
                        onChange={(e) => {
                          setDraft({
                            ...draft,
                            scheduledPublishAt: e.target.value
                              ? new Date(e.target.value).toISOString()
                              : null,
                          });
                          setHasUnsaved(true);
                        }}
                        className="border-white/15 bg-[#050508] text-xs text-white"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs text-neutral-300">End Date</Label>
                      <Input
                        type="datetime-local"
                        value={draft.expiresAt ? draft.expiresAt.slice(0, 16) : ''}
                        onChange={(e) => {
                          setDraft({
                            ...draft,
                            expiresAt: e.target.value ? new Date(e.target.value).toISOString() : null,
                          });
                          setHasUnsaved(true);
                        }}
                        className="border-white/15 bg-[#050508] text-xs text-white"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs text-neutral-300">
                        Paid Ad Budget ({draft.budgetCurrency}) — Website is GH₵ 0
                      </Label>
                      <Input
                        type="number"
                        min={0}
                        value={draft.budgetAmount}
                        onChange={(e) => {
                          setDraft({
                            ...draft,
                            budgetAmount: Math.max(0, Number(e.target.value) || 0),
                          });
                          setHasUnsaved(true);
                        }}
                        className="border-white/15 bg-[#050508] text-xs text-white"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs text-neutral-300">
                        Target Audience Segments
                      </Label>
                      <Input
                        value={(draft.targetAudience.segments ?? []).join(', ')}
                        onChange={(e) => {
                          setDraft({
                            ...draft,
                            targetAudience: {
                              ...draft.targetAudience,
                              segments: e.target.value
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean),
                            },
                          });
                          setHasUnsaved(true);
                        }}
                        placeholder="Accra Wellness Buyers, Corporate Gifting"
                        className="border-white/15 bg-[#050508] text-xs text-white"
                      />
                    </div>

                    {products.length > 0 && (
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label className="text-xs text-neutral-300">
                          Featured Products Highlighted on Homepage / Campaign Landing ({draft.featuredProductSlugs.length} selected)
                        </Label>
                        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                          {products.map((prod) => {
                            const selected = draft.featuredProductSlugs.includes(prod.slug);
                            return (
                              <label
                                key={prod.slug}
                                className="flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-[#050508] px-2.5 py-2 text-[11px] text-neutral-200"
                              >
                                <input
                                  type="checkbox"
                                  checked={selected}
                                  onChange={() => {
                                    const nextSlugs = selected
                                      ? draft.featuredProductSlugs.filter((s) => s !== prod.slug)
                                      : [...draft.featuredProductSlugs, prod.slug].slice(0, 12);
                                    setDraft({ ...draft, featuredProductSlugs: nextSlugs });
                                    setHasUnsaved(true);
                                  }}
                                  className="h-3.5 w-3.5 accent-[#84cc16]"
                                />
                                <span className="truncate">
                                  {prod.name} (GH₵ {prod.price.toFixed(0)})
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="space-y-1.5 sm:col-span-2">
                      <Label className="text-xs text-neutral-300">Publication Channels</Label>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {CHANNEL_OPTIONS.map((ch) => {
                          const checked = draft.publicationChannels.includes(ch.id);
                          return (
                            <label
                              key={ch.id}
                              className="flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-[#050508] px-2.5 py-2 text-[11px] text-neutral-200"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  const next = checked
                                    ? draft.publicationChannels.filter((x) => x !== ch.id)
                                    : [...draft.publicationChannels, ch.id];
                                  setDraft({ ...draft, publicationChannels: next });
                                  setHasUnsaved(true);
                                }}
                                className="h-3.5 w-3.5 accent-[#84cc16]"
                              />
                              <span>{ch.label}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    <label className="flex items-center gap-2 text-xs text-neutral-200 sm:col-span-2">
                      <input
                        type="checkbox"
                        checked={draft.showOnHomepage}
                        onChange={(e) => {
                          setDraft({ ...draft, showOnHomepage: e.target.checked });
                          setHasUnsaved(true);
                        }}
                        className="h-4 w-4 accent-[#84cc16]"
                      />
                      Display on BRIELLE Homepage when Homepage Publicity is ON
                    </label>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-white/15 bg-[#0b0b0d] p-12 text-center text-xs text-neutral-400 lg:col-span-9">
                  Create or select a promotional campaign on the left to open the Campaign Builder.
                </div>
              )}
            </div>
          ) : tab === 'creatives' ? (
            <div className="space-y-5">
              {/* Quick Reusable Templates */}
              <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-4 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#a3e635]">
                  Reusable Campaign Creative Templates
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {CREATIVE_CATEGORY_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.category}
                      type="button"
                      onClick={() =>
                        void createNewCampaign({
                          kind: tpl.kind,
                          placement: tpl.placement,
                          title: `${tpl.label} Draft`,
                        })
                      }
                      className="rounded-xl border border-white/10 bg-[#060807] p-3 text-left transition hover:border-[#84cc16]/50"
                    >
                      <p className="text-xs font-bold text-white">{tpl.label}</p>
                      <p className="mt-0.5 text-[11px] text-neutral-400">
                        Start a structured {tpl.kind.replace(/_/g, ' ')} on slot `{tpl.placement}`
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {['all', 'ad_banner', 'promo_card', 'product', 'video_ad', 'social', 'seasonal'].map(
                  (cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCreativeFilter(cat)}
                      className={`min-h-[34px] rounded-full border px-3 text-xs font-semibold capitalize transition ${
                        creativeFilter === cat
                          ? 'border-[#84cc16]/50 bg-[#84cc16]/15 text-[#d9f99d]'
                          : 'border-white/10 bg-[#0b0b0d] text-neutral-400 hover:text-white'
                      }`}
                    >
                      {cat.replace(/_/g, ' ')}
                    </button>
                  )
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredCreatives.map((asset) => (
                  <div
                    key={asset.id}
                    className="overflow-hidden rounded-2xl border border-white/10 bg-[#0b0b0d]"
                  >
                    <div className="relative aspect-[16/10] w-full bg-black/50">
                      {asset.mediaKind === 'video' ? (
                        <div className="flex h-full items-center justify-center text-xs text-neutral-300">
                          <Film className="mr-1.5 h-4 w-4 text-[#a3e635]" />
                          Video Creative
                        </div>
                      ) : (
                        <Image
                          src={asset.publicUrl}
                          alt={asset.altText || asset.title}
                          fill
                          unoptimized
                          sizes="(max-width: 640px) 100vw, 360px"
                          className="object-cover"
                        />
                      )}
                    </div>
                    <div className="space-y-2 p-3.5">
                      <p className="truncate text-xs font-bold text-white">{asset.title}</p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          void createNewCampaign({
                            title: `${asset.title} Campaign`,
                            imageUrl: asset.mediaKind === 'image' ? asset.publicUrl : '/images/hero-bottles.png',
                            videoUrl: asset.mediaKind === 'video' ? asset.publicUrl : null,
                            imageAlt: asset.altText || asset.title,
                          })
                        }
                        className="w-full border-white/15 bg-white/5 text-[11px] text-white"
                      >
                        Use Creative in New Campaign
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <ExternalAdIntegrationsPanel
              integrations={integrations}
              onRefresh={refresh}
              onError={setError}
            />
          )}
        </div>
      </div>

      <MediaAssetPickerDialog
        open={mediaDialog.open}
        onOpenChange={(open) => setMediaDialog((s) => ({ ...s, open }))}
        acceptKind={mediaDialog.accept}
        onSelect={({ url, alt }) => {
          if (!draft) return;
          if (mediaDialog.accept === 'video') {
            setDraft({ ...draft, videoUrl: url });
          } else {
            setDraft({ ...draft, imageUrl: url, imageAlt: alt });
          }
          setHasUnsaved(true);
        }}
      />

      <Dialog
        open={Boolean(launchState)}
        onOpenChange={(open) => {
          if (!open) setLaunchState(null);
        }}
      >
        <DialogContent className="border-white/15 bg-[#101014] text-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-white">
              Authorize External Paid Ad Action
            </DialogTitle>
            <DialogDescription className="text-xs text-neutral-400">
              Paid actions require an OAuth-connected platform, approved campaign status, spending cap checks, and explicit owner verification.
            </DialogDescription>
          </DialogHeader>
          {launchState && (
            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <Label className="text-xs text-neutral-300">Ad Platform Account</Label>
                <select
                  value={launchState.platform}
                  onChange={(e) =>
                    setLaunchState({
                      ...launchState,
                      platform: e.target.value as ExternalAdPlatform,
                    })
                  }
                  className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
                >
                  <option value="meta_ads">Meta Ads (Facebook / Instagram)</option>
                  <option value="google_ads">Google Ads</option>
                  <option value="tiktok_ads">TikTok Ads</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-neutral-300">Paid Control Action</Label>
                <select
                  value={launchState.action}
                  onChange={(e) =>
                    setLaunchState({
                      ...launchState,
                      action: e.target.value as
                        | 'launch'
                        | 'increase_budget'
                        | 'pause_paid'
                        | 'modify_paid',
                    })
                  }
                  className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
                >
                  <option value="launch">Launch External Campaign</option>
                  <option value="increase_budget">Increase Daily Spend Budget</option>
                  <option value="pause_paid">Pause Paid Platform Campaign</option>
                  <option value="modify_paid">Modify Paid Campaign Budget / Bid</option>
                </select>
              </div>
              {launchState.action !== 'pause_paid' && (
                <div className="space-y-1">
                  <Label className="text-xs text-neutral-300">
                    Authorized Daily Budget ({launchState.campaign.budgetCurrency})
                  </Label>
                  <Input
                    type="number"
                    min={1}
                    value={launchState.dailyBudget}
                    onChange={(e) =>
                      setLaunchState({
                        ...launchState,
                        dailyBudget: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="border-white/15 bg-[#050508] text-xs text-white"
                  />
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setLaunchState(null)}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="lime"
                  disabled={launching}
                  onClick={() => void executePaidLaunch()}
                >
                  {launching && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                  Confirm Authorized Action
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AdminReauthDialog
        open={reauthOpen}
        onOpenChange={setReauthOpen}
        actionLabel="authorize this paid advertising action"
        onVerified={async () => {
          const fn = pendingLaunchRef.current;
          pendingLaunchRef.current = null;
          if (fn) await fn();
        }}
      />
    </AdminPageShell>
  );
}
