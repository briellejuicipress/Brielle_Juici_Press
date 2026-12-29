'use client';

import * as React from 'react';
import {
  AlertCircle,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Copy,
  Film,
  Gem,
  Image as ImageIcon,
  Loader2,
  Plus,
  RotateCw,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { AdminPageShell } from '@/components/layout/AdminPageShell';
import { AdminErrorBanner } from '@/components/analytics/AdminChartPrimitives';
import { AdminReauthDialog } from '@/components/auth/AdminReauthDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { DEFAULT_BRAND_SETTINGS } from '@/lib/experience/defaults';
import {
  SOCIAL_FORMAT_LABELS,
  SOCIAL_PLATFORM_CAPABILITIES,
  SUPPORTED_TIMEZONES,
} from '@/lib/experience/social-capabilities';
import {
  SOCIAL_PLATFORMS,
  SOCIAL_POST_FORMATS,
  type ExperienceAuditRecord,
  type ExperienceBrandSettingsRecord,
  type ExperienceMediaAssetRecord,
  type ExperienceSocialAccountDto,
  type ExperienceSocialMetricSummary,
  type ExperienceSocialPostRecord,
  type ExperienceTemplateRecord,
  type ExperienceThemeRecord,
  type SocialPlatform,
  type SocialPostFormat,
  type SocialPostWorkflowAction,
} from '@/lib/experience/types';
import { MediaAssetPickerDialog } from './MediaAssetPickerDialog';
import { SocialAccountsSecurityPanel } from './SocialAccountsSecurityPanel';
import { SocialPlatformPreview } from './SocialPlatformPreview';
import { SocialContentCalendarPanel } from './SocialContentCalendarPanel';
import { AiSocialAssistantPanel } from './AiSocialAssistantPanel';
import { SchemaUnavailableBanner } from './SchemaUnavailableBanner';
import type { AiSocialCalendarSlot } from '@/lib/experience/ai-social-assistant';

interface SocialCenterApiResponse {
  posts?: ExperienceSocialPostRecord[];
  accounts?: ExperienceSocialAccountDto[];
  metrics?: ExperienceSocialMetricSummary[];
  campaigns?: Array<{
    id: string;
    slug: string;
    kind: string;
    title: string;
    headline: string;
    status: string;
    ctaLabel: string;
    ctaHref: string;
    imageUrl: string | null;
    videoUrl: string | null;
  }>;
  mediaAssets?: ExperienceMediaAssetRecord[];
  brand?: ExperienceBrandSettingsRecord;
  activeTheme?: ExperienceThemeRecord | null;
  templates?: ExperienceTemplateRecord[];
  products?: Array<{
    id: string;
    name: string;
    slug: string;
    category: string;
    price: number;
    image: string;
    isBestSeller: boolean;
  }>;
  auditLogs?: ExperienceAuditRecord[];
  countsByStatus?: {
    draft: number;
    inReview: number;
    approved: number;
    scheduled: number;
    published: number;
    failed: number;
    archived: number;
  };
  schemaReady?: boolean;
}

export function SocialMediaCenterWorkspace() {
  const [tab, setTab] = React.useState<'dashboard' | 'studio' | 'calendar' | 'ai' | 'accounts'>(
    'dashboard'
  );
  const [data, setData] = React.useState<SocialCenterApiResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [reloadTick, setReloadTick] = React.useState(0);

  const pendingSelectIdRef = React.useRef<string | null>(null);
  const oauthQueryCheckedRef = React.useRef(false);
  const [draft, setDraft] = React.useState<ExperienceSocialPostRecord | null>(null);
  const [hasUnsaved, setHasUnsaved] = React.useState(false);
  const [mediaPicker, setMediaPicker] = React.useState<{
    open: boolean;
    target: 'primary' | 'cover';
    accept: 'image' | 'video' | 'all';
  }>({ open: false, target: 'primary', accept: 'all' });

  const [reauthOpen, setReauthOpen] = React.useState(false);
  const [reauthLabel, setReauthLabel] = React.useState('publish social media content');
  const pendingReauthFnRef = React.useRef<(() => Promise<void>) | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/experience/social', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) throw new Error('Failed to load Social Media Management Center.');
        return (await res.json()) as SocialCenterApiResponse;
      })
      .then((payload) => {
        if (cancelled) return;
        setData(payload);
        const list = payload.posts ?? [];
        setDraft((prev) => {
          const wanted = pendingSelectIdRef.current ?? prev?.id;
          pendingSelectIdRef.current = null;
          return (wanted && list.find((p) => p.id === wanted)) || list[0] || null;
        });
        setHasUnsaved(false);

        if (!oauthQueryCheckedRef.current && typeof window !== 'undefined') {
          oauthQueryCheckedRef.current = true;
          const params = new URLSearchParams(window.location.search);
          const reqTab = params.get('tab');
          const connected = params.get('social_connected');
          const errParam = params.get('social_error');
          if (reqTab === 'accounts' || connected || errParam) {
            setTab('accounts');
          }
          if (connected) {
            setNotice(`OAuth authorization verified for ${connected.toUpperCase()}.`);
          }
          if (errParam) {
            setError(`OAuth connection returned: ${errParam.replace(/_/g, ' ')}`);
            return;
          }
        }
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load social console.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const refresh = React.useCallback(async () => {
    setReloadTick((t) => t + 1);
  }, []);

  const posts = data?.posts ?? [];
  const accounts = data?.accounts ?? [];
  const metrics = React.useMemo(() => data?.metrics ?? [], [data?.metrics]);
  const campaigns = data?.campaigns ?? [];
  const products = data?.products ?? [];
  const templates = data?.templates ?? [];
  const auditLogs = data?.auditLogs ?? [];
  const brand = data?.brand ?? DEFAULT_BRAND_SETTINGS;
  const activeTheme = data?.activeTheme ?? null;

  const counts = data?.countsByStatus ?? {
    draft: 0,
    inReview: 0,
    approved: 0,
    scheduled: 0,
    published: 0,
    failed: 0,
    archived: 0,
  };

  const connectedAccountsCount = accounts.filter(
    (a) => a.connectionStatus === 'connected' || a.connectionStatus === 'expiring_soon'
  ).length;

  const handleCreatePost = async (seed?: {
    title?: string;
    contentFormat?: SocialPostFormat;
    campaignId?: string | null;
    productSlug?: string | null;
    imageUrl?: string | null;
    ctaHref?: string;
    caption?: string;
  }) => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const suffix = Date.now().toString().slice(-5);
      const res = await fetch('/api/admin/experience/social', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: `social-post-${suffix}`,
          title: seed?.title || `BRIELLE Cold-Pressed Story ${suffix}`,
          contentFormat: seed?.contentFormat || 'image_post',
          caption:
            seed?.caption ||
            `${brand.tagline}\n\n100% cold-pressed harvest juice pressed fresh daily in Accra — zero added sugar, zero added water.`,
          hashtags: brand.brandVoiceGuidelines?.signatureHashtags ?? [
            '#BrielleJuiciPress',
            '#ColdPressedAccra',
          ],
          ctaLabel: 'Order Chilled',
          ctaUrl: seed?.ctaHref || '/menu',
          targetPlatforms: ['instagram', 'facebook'],
          mediaUrls: [seed?.imageUrl || '/images/hero-bottles.png'],
          coverImageUrl: seed?.imageUrl || '/images/hero-bottles.png',
          mediaKind:
            seed?.contentFormat === 'reel' ||
            seed?.contentFormat === 'video_post' ||
            seed?.contentFormat === 'short_video'
              ? 'video'
              : 'image',
          campaignId: seed?.campaignId ?? null,
          productSlug: seed?.productSlug ?? null,
          timezone: 'Africa/Accra',
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        post?: ExperienceSocialPostRecord;
        error?: string;
      };
      if (!res.ok || !body.post) {
        setError(body.error ?? 'Could not create social post draft.');
        return;
      }
      pendingSelectIdRef.current = body.post.id;
      setDraft(body.post);
      setHasUnsaved(false);
      setTab('studio');
      setNotice('Created new editable social draft.');
      await refresh();
    } finally {
      setSaving(false);
    }
  };

  const saveDraft = async (): Promise<boolean> => {
    if (!draft) return false;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/experience/social/${draft.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: draft.title,
          contentFormat: draft.contentFormat,
          caption: draft.caption,
          videoTitle: draft.videoTitle,
          videoDescription: draft.videoDescription,
          hashtags: draft.hashtags,
          ctaLabel: draft.ctaLabel,
          ctaUrl: draft.ctaUrl,
          targetPlatforms: draft.targetPlatforms,
          mediaAssetId: draft.mediaAssetId,
          mediaUrls: draft.mediaUrls,
          coverImageUrl: draft.coverImageUrl,
          mediaKind: draft.mediaKind,
          campaignId: draft.campaignId,
          productSlug: draft.productSlug,
          brandTemplateSlug: draft.brandTemplateSlug,
          platformOverrides: draft.platformOverrides,
          aiSuggestionsUsed: draft.aiSuggestionsUsed,
          scheduledAt: draft.scheduledAt,
          timezone: draft.timezone,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(body.error ?? 'Failed to save social post draft.');
        return false;
      }
      setHasUnsaved(false);
      setNotice('Saved social post draft and version snapshot.');
      await refresh();
      return true;
    } finally {
      setSaving(false);
    }
  };

  const runPostAction = async (
    post: ExperienceSocialPostRecord,
    action: SocialPostWorkflowAction,
    extra?: { scheduledAt?: string | null; timezone?: string; platforms?: SocialPlatform[] }
  ) => {
    if (hasUnsaved && action !== 'duplicate' && post.id === draft?.id) {
      const savedOk = await saveDraft();
      if (!savedOk) return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/experience/social/${post.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          scheduledAt: extra?.scheduledAt ?? post.scheduledAt,
          timezone: extra?.timezone ?? post.timezone,
          platforms: extra?.platforms,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        post?: ExperienceSocialPostRecord;
        error?: string;
        code?: string;
      };
      if (res.status === 403 && body.code === 'REAUTH_REQUIRED') {
        setReauthLabel(`${action.replace(/_/g, ' ')} "${post.title}"`);
        pendingReauthFnRef.current = async () => {
          await runPostAction(post, action, extra);
        };
        setReauthOpen(true);
        return;
      }
      if (!res.ok || !body.post) {
        setError(body.error ?? `Unable to run ${action.replace(/_/g, ' ')}.`);
        return;
      }
      if (action === 'duplicate') {
        pendingSelectIdRef.current = body.post.id;
        setDraft(body.post);
        setNotice(`Duplicated post as "${body.post.title}".`);
      } else if (body.post.status === 'failed' || body.post.status === 'partially_published') {
        setError(
          `Publish outcome: ${body.post.status.replace(/_/g, ' ')}. ${body.post.failureReason || ''}`
        );
      } else {
        setNotice(`Post status updated to ${body.post.status.replace(/_/g, ' ').toUpperCase()}.`);
      }
      await refresh();
    } finally {
      setSaving(false);
    }
  };

  const dispatchDue = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/experience/social', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'dispatch_due' }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        processed?: number;
        error?: string;
        code?: string;
      };
      if (res.status === 403 && body.code === 'REAUTH_REQUIRED') {
        setReauthLabel('dispatch due scheduled social posts');
        pendingReauthFnRef.current = dispatchDue;
        setReauthOpen(true);
        return;
      }
      if (!res.ok) {
        setError(body.error ?? 'Failed to dispatch scheduled posts.');
        return;
      }
      setNotice(`Processed ${body.processed ?? 0} due scheduled social post(s).`);
      await refresh();
    } finally {
      setSaving(false);
    }
  };

  const createWeeklyDrafts = async (slots: AiSocialCalendarSlot[]) => {
    setError(null);
    const res = await fetch('/api/admin/experience/social', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'create_weekly_drafts',
        slots,
        campaignId: draft?.campaignId ?? null,
        productSlug: draft?.productSlug ?? null,
      }),
    });
    const body = (await res.json().catch(() => ({}))) as {
      posts?: ExperienceSocialPostRecord[];
      error?: string;
    };
    if (!res.ok) {
      setError(body.error ?? 'Could not save weekly AI drafts.');
      return;
    }
    setNotice(
      `Saved ${body.posts?.length ?? slots.length} editable weekly drafts into your Content Calendar (Draft status only — approval required before launch).`
    );
    setTab('calendar');
    await refresh();
  };

  const toggleTargetPlatform = (platform: SocialPlatform) => {
    if (!draft) return;
    const exists = draft.targetPlatforms.includes(platform);
    const next = exists
      ? draft.targetPlatforms.filter((p) => p !== platform)
      : [...draft.targetPlatforms, platform];
    if (next.length === 0) return;
    setDraft({ ...draft, targetPlatforms: next });
    setHasUnsaved(true);
  };

  const verifiedEngagementTotals = React.useMemo(() => {
    return metrics.reduce(
      (acc, m) => ({
        impressions: acc.impressions + (m.impressions ?? 0),
        reach: acc.reach + (m.reach ?? 0),
        likes: acc.likes + (m.likes ?? 0),
        views: acc.views + (m.views ?? 0),
      }),
      { impressions: 0, reach: 0, likes: 0, views: 0 }
    );
  }, [metrics]);

  return (
    <AdminPageShell placeholder="Search social posts, handles, or hashtags...">
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-7xl space-y-6">
          {/* Page Header */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#84cc16]/30 bg-[#84cc16]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#d9f99d]">
                <Share2 className="h-3 w-3" />
                Unified Social Operations
              </div>
              <h1 className="mt-2 font-serif text-2xl font-bold text-white sm:text-3xl">
                Social Media Management Center
              </h1>
              <p className="mt-1 max-w-3xl text-xs text-neutral-400 sm:text-sm">
                Plan, compose, approve, schedule, and monitor BRIELLE social content across Instagram, Facebook, TikTok, YouTube, X, and Pinterest — synchronized with Brand Studio, Active Themes, and Advertisement Campaigns.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setTab('accounts')}
                className="border-white/15 bg-white/5 text-xs text-white"
              >
                <ShieldCheck className="mr-1.5 h-3.5 w-3.5 text-[#a3e635]" />
                Connected Accounts ({connectedAccountsCount}/6)
              </Button>
              <Button
                type="button"
                variant="lime"
                size="sm"
                disabled={saving}
                onClick={() => void handleCreatePost()}
              >
                <Plus className="mr-1.5 h-4 w-4" />
                Create Social Post
              </Button>
            </div>
          </div>

          {/* Sub-navigation Tabs */}
          <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
            {(
              [
                { id: 'dashboard', label: 'Social Dashboard', icon: BarChart3 },
                { id: 'studio', label: 'Content Creation Studio', icon: ImageIcon },
                { id: 'calendar', label: 'Visual Content Calendar', icon: CalendarDays },
                { id: 'ai', label: 'AI Social Assistant', icon: Sparkles },
                { id: 'accounts', label: 'Accounts & OAuth Security', icon: ShieldCheck },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
                    tab === item.id
                      ? 'border-[#84cc16]/60 bg-[#84cc16]/18 text-[#d9f99d]'
                      : 'border-white/10 bg-[#0b0b0d] text-neutral-400 hover:text-white'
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
            moduleName="Social Media Manager"
            migrationHint="0032"
          />

          {!loading && data?.schemaReady !== false && connectedAccountsCount === 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-100">
              <span>
                External social publishing APIs are currently unavailable (0/6 OAuth accounts connected). You can compose, schedule, and review posts in the database, or configure platform OAuth credentials under{' '}
                <strong>Accounts &amp; OAuth Security</strong>.
              </span>
              <button
                type="button"
                onClick={() => setTab('accounts')}
                className="font-bold text-amber-200 underline shrink-0"
              >
                Configure Accounts →
              </button>
            </div>
          )}

          {notice && (
            <div className="rounded-xl border border-[#84cc16]/40 bg-[#84cc16]/10 px-4 py-2.5 text-xs text-[#d9f99d]">
              {notice}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center rounded-2xl border border-white/10 bg-[#0b0b0d] py-16 text-xs text-neutral-400">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading Social Media Management Center...
            </div>
          ) : (
            <>
              {/* TAB 1: SOCIAL DASHBOARD */}
              {tab === 'dashboard' && (
                <div className="space-y-6">
                  {posts.some(
                    (p) => p.status === 'failed' || p.status === 'partially_published'
                  ) && (
                    <div className="space-y-2 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-100">
                      <div className="flex items-center gap-2 font-bold text-rose-200">
                        <AlertCircle className="h-4 w-4 text-rose-300" />
                        Failed Publishing Notifications — Attention Required
                      </div>
                      <div className="space-y-1.5">
                        {posts
                          .filter((p) => p.status === 'failed' || p.status === 'partially_published')
                          .slice(0, 4)
                          .map((failedPost) => (
                            <div
                              key={failedPost.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-400/25 bg-black/30 px-3 py-2"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-white">{failedPost.title}</p>
                                <p className="text-[11px] text-rose-200/80">
                                  {failedPost.failureReason ||
                                    'Publishing blocked or partial — review connected OAuth scopes and media.'}
                                </p>
                              </div>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setDraft(failedPost);
                                  setHasUnsaved(false);
                                  setTab('studio');
                                }}
                                className="h-7 border-rose-300/40 bg-black/40 text-[11px] text-rose-100"
                              >
                                Inspect &amp; Retry
                              </Button>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}

                  {/* Status Summary Cards */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                    {[
                      { label: 'Connected Accounts', value: `${connectedAccountsCount} / 6`, accent: connectedAccountsCount > 0 },
                      { label: 'Drafts & In Review', value: `${counts.draft + counts.inReview}` },
                      { label: 'Approved Ready', value: `${counts.approved}` },
                      { label: 'Scheduled Queue', value: `${counts.scheduled}` },
                      { label: 'Published Live', value: `${counts.published}`, accent: true },
                      { label: 'Failed / Attention', value: `${counts.failed}` },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-4"
                      >
                        <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                          {stat.label}
                        </p>
                        <p
                          className={`mt-1.5 text-2xl font-extrabold ${
                            stat.accent ? 'text-[#a3e635]' : 'text-white'
                          }`}
                        >
                          {stat.value}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Platform Status Overview + Engagement Metrics */}
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-4 lg:col-span-7 space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="text-sm font-bold text-white">
                          Connected Social Channels &amp; API Capabilities
                        </h2>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setTab('accounts')}
                          className="h-7 text-[11px] text-[#a3e635]"
                        >
                          Manage OAuth
                        </Button>
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {accounts.map((acc) => {
                          const ok =
                            acc.connectionStatus === 'connected' ||
                            acc.connectionStatus === 'expiring_soon';
                          return (
                            <div
                              key={acc.platform}
                              className="rounded-xl border border-white/10 bg-[#050806] p-3 space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-white">
                                  {acc.displayName}
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${
                                    ok
                                      ? 'bg-[#84cc16]/20 text-[#d9f99d]'
                                      : 'bg-amber-500/15 text-amber-200'
                                  }`}
                                >
                                  {acc.connectionStatus.replace(/_/g, ' ')}
                                </span>
                              </div>
                              <p className="text-[10px] text-neutral-400">
                                {acc.handle || acc.accountName || acc.capability.apiName}
                              </p>
                              <p className="text-[10px] text-neutral-500">
                                Scopes: {acc.grantedScopes.length}/{acc.requiredScopes.length} granted
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-4 lg:col-span-5 space-y-3">
                      <h2 className="text-sm font-bold text-white">
                        Verified Engagement Performance
                      </h2>
                      {metrics.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-white/15 bg-[#050508] p-4 text-xs text-neutral-400 space-y-2">
                          <p className="font-semibold text-neutral-200">
                            No Verified Engagement Metrics Available Yet
                          </p>
                          <p>
                            Metrics remain unavailable until an official OAuth account is connected and synced. BRIELLE never displays simulated followers, views, or likes.
                          </p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-2.5 text-xs">
                          <div className="rounded-xl border border-white/10 bg-[#050508] p-3">
                            <p className="text-[10px] text-neutral-400">Verified Reach</p>
                            <p className="mt-1 text-lg font-bold text-white">
                              {verifiedEngagementTotals.reach.toLocaleString()}
                            </p>
                          </div>
                          <div className="rounded-xl border border-white/10 bg-[#050508] p-3">
                            <p className="text-[10px] text-neutral-400">Verified Impressions</p>
                            <p className="mt-1 text-lg font-bold text-white">
                              {verifiedEngagementTotals.impressions.toLocaleString()}
                            </p>
                          </div>
                          <div className="rounded-xl border border-white/10 bg-[#050508] p-3">
                            <p className="text-[10px] text-neutral-400">Video Views</p>
                            <p className="mt-1 text-lg font-bold text-white">
                              {verifiedEngagementTotals.views.toLocaleString()}
                            </p>
                          </div>
                          <div className="rounded-xl border border-white/10 bg-[#050508] p-3">
                            <p className="text-[10px] text-neutral-400">Verified Likes</p>
                            <p className="mt-1 text-lg font-bold text-[#a3e635]">
                              {verifiedEngagementTotals.likes.toLocaleString()}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Campaign-Linked Social Posts & Security Audit Log */}
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-4 lg:col-span-7 space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="text-sm font-bold text-white">
                          Campaign-Linked &amp; Recent Social Queue
                        </h2>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setTab('calendar')}
                          className="h-7 border-white/15 bg-white/5 text-[11px] text-white"
                        >
                          Open Calendar
                        </Button>
                      </div>
                      {posts.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-white/15 p-6 text-center text-xs text-neutral-400">
                          No social posts created yet. Click <strong>Create Social Post</strong> or generate a 7-day plan in the AI Assistant.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {posts.slice(0, 8).map((p) => (
                            <div
                              key={p.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#050806] px-3 py-2.5 text-xs"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="truncate font-bold text-white">{p.title}</p>
                                <p className="text-[10px] text-neutral-400">
                                  {SOCIAL_FORMAT_LABELS[p.contentFormat]} · {p.targetPlatforms.join(', ')} ·{' '}
                                  <span className="uppercase text-neutral-300">{p.status.replace(/_/g, ' ')}</span>
                                </p>
                              </div>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setDraft(p);
                                  setHasUnsaved(false);
                                  setTab('studio');
                                }}
                                className="h-7 border-white/15 bg-white/5 text-[11px] text-white"
                              >
                                Edit
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-4 lg:col-span-5 space-y-3">
                      <h2 className="text-sm font-bold text-white">Recent Social Audit Log</h2>
                      {auditLogs.length === 0 ? (
                        <p className="text-xs text-neutral-500">No social security or workflow events recorded yet.</p>
                      ) : (
                        <div className="max-h-[260px] space-y-1.5 overflow-y-auto pr-1 text-[11px]">
                          {auditLogs.slice(0, 12).map((log) => (
                            <div
                              key={log.id}
                              className="rounded-lg border border-white/10 bg-[#050508] px-3 py-2"
                            >
                              <div className="flex items-center justify-between text-neutral-200">
                                <span className="font-semibold uppercase">
                                  {log.entityType.replace(/_/g, ' ')} · {log.action}
                                </span>
                                <span className="text-[10px] text-neutral-500">
                                  {new Date(log.createdAt).toLocaleTimeString()}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: CONTENT CREATION STUDIO */}
              {tab === 'studio' && (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  {/* Left Sidebar: Draft Queue + Brand Kit */}
                  <div className="space-y-4 lg:col-span-3">
                    <div className="space-y-2 rounded-2xl border border-white/10 bg-[#0b0b0d] p-3">
                      <div className="flex items-center justify-between">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                          Social Posts ({posts.length})
                        </p>
                        <Button
                          type="button"
                          size="sm"
                          variant="lime"
                          disabled={saving}
                          onClick={() => void handleCreatePost()}
                          className="h-7 px-2 text-[11px]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      <div className="max-h-[360px] space-y-1.5 overflow-y-auto pr-1">
                        {posts.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setDraft(item);
                              setHasUnsaved(false);
                            }}
                            className={`w-full rounded-xl border p-2.5 text-left transition ${
                              draft?.id === item.id
                                ? 'border-[#84cc16]/60 bg-[#84cc16]/12'
                                : 'border-white/10 bg-[#050806] hover:border-white/25'
                            }`}
                          >
                            <p className="truncate text-xs font-bold text-white">{item.title}</p>
                            <div className="mt-1 flex items-center justify-between text-[10px] text-neutral-400">
                              <span>{item.targetPlatforms.join(', ')}</span>
                              <span className="uppercase">{item.status.replace(/_/g, ' ')}</span>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Approved Brand Consistency Kit */}
                    <div className="rounded-2xl border border-[#84cc16]/25 bg-[#08100b] p-3.5 space-y-2.5 text-[11px]">
                      <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-[#a3e635]">
                        <Gem className="h-3.5 w-3.5" />
                        Brand Consistency Kit
                      </div>
                      <p className="text-neutral-300">
                        <strong className="text-white">{brand.wordmarkPrefix}</strong> · {brand.tagline}
                      </p>
                      <p className="text-[10px] text-neutral-400">
                        Voice: {brand.brandVoiceGuidelines?.tone}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          brand.brandVoiceGuidelines?.approvedColors ?? [
                            '#040805',
                            '#84cc16',
                            '#a3e635',
                          ]
                        ).map((hex) => (
                          <span
                            key={hex}
                            title={hex}
                            className="h-4 w-4 rounded-full border border-white/25"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                        {activeTheme && (
                          <span className="text-[10px] text-neutral-400">
                            Theme: {activeTheme.name}
                          </span>
                        )}
                      </div>
                      {templates.length > 0 && draft && (
                        <div className="space-y-1 border-t border-white/10 pt-2">
                          <p className="text-[10px] font-semibold text-neutral-400">
                            Apply Brand Template
                          </p>
                          <select
                            value={draft.brandTemplateSlug ?? ''}
                            onChange={(e) => {
                              const slug = e.target.value || null;
                              const tpl = templates.find((t) => t.slug === slug);
                              setDraft({
                                ...draft,
                                brandTemplateSlug: slug,
                                ...(tpl ? { title: `${tpl.name} Spotlight` } : {}),
                              });
                              setHasUnsaved(true);
                            }}
                            className="h-8 w-full rounded border border-white/15 bg-[#050508] px-2 text-[11px] text-white"
                          >
                            <option value="">None (Custom Composition)</option>
                            {templates.map((t) => (
                              <option key={t.id} value={t.slug}>
                                {t.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Center: Post Editor + Workflow Controls */}
                  {draft ? (
                    <div className="space-y-4 lg:col-span-5">
                      {/* Workflow Action Bar */}
                      <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="rounded-full border border-[#84cc16]/45 bg-[#84cc16]/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#d9f99d]">
                              {draft.status.replace(/_/g, ' ')}
                            </span>
                            <span className="text-[11px] text-neutral-400">
                              v{draft.currentVersion}
                            </span>
                            {hasUnsaved && (
                              <span className="text-[10px] font-semibold text-amber-300">
                                • Unsaved edits
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={saving}
                              onClick={() => void runPostAction(draft, 'duplicate')}
                              className="h-7 border-white/15 bg-white/5 px-2 text-[11px] text-white"
                            >
                              <Copy className="mr-1 h-3 w-3" />
                              Duplicate
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="lime"
                              disabled={saving}
                              onClick={() => void saveDraft()}
                              className="h-7 px-3 text-[11px] font-bold"
                            >
                              Save Draft
                            </Button>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2 border-t border-white/10 pt-3">
                          {draft.status === 'draft' && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={saving}
                              onClick={() => void runPostAction(draft, 'submit_review')}
                              className="h-8 border-sky-400/35 bg-sky-500/10 text-xs text-sky-200"
                            >
                              Submit for Review
                            </Button>
                          )}
                          {(draft.status === 'in_review' || draft.status === 'draft') && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={saving}
                              onClick={() => void runPostAction(draft, 'approve')}
                              className="h-8 border-emerald-400/35 bg-emerald-500/15 text-xs text-emerald-200"
                            >
                              <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                              Approve Post
                            </Button>
                          )}
                          {(draft.status === 'approved' ||
                            draft.status === 'scheduled' ||
                            draft.status === 'failed' ||
                            draft.status === 'partially_published') && (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={saving}
                                onClick={() => void runPostAction(draft, 'schedule')}
                                className="h-8 border-amber-400/35 bg-amber-500/10 text-xs text-amber-200"
                              >
                                Schedule Post
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="lime"
                                disabled={saving}
                                onClick={() =>
                                  void runPostAction(
                                    draft,
                                    draft.status === 'failed' ||
                                      draft.status === 'partially_published'
                                      ? 'retry'
                                      : 'publish_now'
                                  )
                                }
                                className="h-8 text-xs font-bold"
                              >
                                {draft.status === 'failed' ||
                                draft.status === 'partially_published' ? (
                                  <>
                                    <RotateCw className="mr-1 h-3.5 w-3.5" />
                                    Retry Publish Now
                                  </>
                                ) : (
                                  <>
                                    <Send className="mr-1 h-3.5 w-3.5" />
                                    Publish Now
                                  </>
                                )}
                              </Button>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Composer Fields */}
                      <div className="space-y-4 rounded-2xl border border-white/10 bg-[#0b0b0d] p-4">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div className="space-y-1">
                            <Label className="text-xs text-neutral-300">Post Title</Label>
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
                            <Label className="text-xs text-neutral-300">Content Format</Label>
                            <select
                              value={draft.contentFormat}
                              onChange={(e) => {
                                const contentFormat = e.target.value as SocialPostFormat;
                                const isVid =
                                  contentFormat === 'video_post' ||
                                  contentFormat === 'reel' ||
                                  contentFormat === 'short_video';
                                setDraft({
                                  ...draft,
                                  contentFormat,
                                  mediaKind: isVid ? 'video' : draft.mediaKind,
                                });
                                setHasUnsaved(true);
                              }}
                              className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
                            >
                              {SOCIAL_POST_FORMATS.map((fmt) => (
                                <option key={fmt} value={fmt}>
                                  {SOCIAL_FORMAT_LABELS[fmt]}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {/* Platform Multi-Select */}
                        <div className="space-y-1.5">
                          <Label className="text-xs text-neutral-300">Target Social Platforms</Label>
                          <div className="flex flex-wrap gap-1.5">
                            {SOCIAL_PLATFORMS.map((plat) => {
                              const selected = draft.targetPlatforms.includes(plat);
                              return (
                                <button
                                  key={plat}
                                  type="button"
                                  onClick={() => toggleTargetPlatform(plat)}
                                  className={`rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-wider transition ${
                                    selected
                                      ? 'border-[#84cc16]/60 bg-[#84cc16]/20 text-[#d9f99d]'
                                      : 'border-white/10 bg-[#050508] text-neutral-400 hover:text-white'
                                  }`}
                                >
                                  {SOCIAL_PLATFORM_CAPABILITIES[plat].displayName.split(' ')[0]}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Campaign & Product Links */}
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div className="space-y-1">
                            <Label className="text-xs text-neutral-300">
                              Link Advertisement Campaign
                            </Label>
                            <select
                              value={draft.campaignId ?? ''}
                              onChange={(e) => {
                                setDraft({
                                  ...draft,
                                  campaignId: e.target.value || null,
                                });
                                setHasUnsaved(true);
                              }}
                              className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-2.5 text-xs text-white"
                            >
                              <option value="">None (Standalone Post)</option>
                              {campaigns.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.title} ({c.kind.replace(/_/g, ' ')})
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs text-neutral-300">
                              Featured BRIELLE Product
                            </Label>
                            <select
                              value={draft.productSlug ?? ''}
                              onChange={(e) => {
                                const slug = e.target.value || null;
                                const prod = products.find((p) => p.slug === slug);
                                setDraft({
                                  ...draft,
                                  productSlug: slug,
                                  ...(prod
                                    ? {
                                        ctaUrl: `/catalog/${prod.slug}`,
                                        mediaUrls: [prod.image],
                                        coverImageUrl: prod.image,
                                      }
                                    : {}),
                                });
                                setHasUnsaved(true);
                              }}
                              className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-2.5 text-xs text-white"
                            >
                              <option value="">All Store Blends</option>
                              {products.map((p) => (
                                <option key={p.slug} value={p.slug}>
                                  {p.name} (GH₵ {p.price})
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {/* Media Asset + Upload */}
                        <div className="space-y-2">
                          <Label className="text-xs text-neutral-300">
                            Media Asset ({draft.mediaKind.toUpperCase()})
                          </Label>
                          <div className="flex flex-wrap items-center gap-2">
                            <Input
                              value={draft.mediaUrls[0] ?? ''}
                              onChange={(e) => {
                                setDraft({
                                  ...draft,
                                  mediaUrls: e.target.value ? [e.target.value] : [],
                                });
                                setHasUnsaved(true);
                              }}
                              placeholder="/images/hero-bottles.png or https://..."
                              className="flex-1 border-white/15 bg-[#050508] text-xs text-white"
                            />
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setMediaPicker({ open: true, target: 'primary', accept: 'all' })
                              }
                              className="border-white/15 bg-white/5 text-xs text-white"
                            >
                              <Film className="mr-1.5 h-3.5 w-3.5 text-[#a3e635]" />
                              Upload / Pick Media
                            </Button>
                          </div>
                        </div>

                        {/* Caption + Video Title + Hashtags */}
                        <div className="space-y-1">
                          <Label className="text-xs text-neutral-300">Caption</Label>
                          <Textarea
                            rows={4}
                            value={draft.caption}
                            onChange={(e) => {
                              setDraft({ ...draft, caption: e.target.value });
                              setHasUnsaved(true);
                            }}
                            className="border-white/15 bg-[#050508] text-xs text-white"
                          />
                        </div>

                        {(draft.mediaKind === 'video' ||
                          draft.targetPlatforms.includes('youtube') ||
                          draft.targetPlatforms.includes('pinterest')) && (
                          <div className="space-y-1">
                            <Label className="text-xs text-neutral-300">
                              Video / Pin Headline Title
                            </Label>
                            <Input
                              value={draft.videoTitle}
                              onChange={(e) => {
                                setDraft({ ...draft, videoTitle: e.target.value });
                                setHasUnsaved(true);
                              }}
                              className="border-white/15 bg-[#050508] text-xs text-white"
                            />
                          </div>
                        )}

                        <div className="space-y-1">
                          <Label className="text-xs text-neutral-300">
                            Hashtags (comma separated)
                          </Label>
                          <Input
                            value={draft.hashtags.join(', ')}
                            onChange={(e) => {
                              const tags = e.target.value
                                .split(',')
                                .map((t) => t.trim())
                                .filter(Boolean);
                              setDraft({ ...draft, hashtags: tags });
                              setHasUnsaved(true);
                            }}
                            className="border-white/15 bg-[#050508] text-xs text-white"
                          />
                          {brand.brandVoiceGuidelines?.signatureHashtags && (
                            <div className="flex flex-wrap gap-1 pt-1">
                              {brand.brandVoiceGuidelines.signatureHashtags.map((tag) => (
                                <button
                                  key={tag}
                                  type="button"
                                  onClick={() => {
                                    if (!draft.hashtags.includes(tag)) {
                                      setDraft({
                                        ...draft,
                                        hashtags: [...draft.hashtags, tag],
                                      });
                                      setHasUnsaved(true);
                                    }
                                  }}
                                  className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-[#a3e635] hover:bg-white/10"
                                >
                                  + {tag}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* CTA + Scheduling */}
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div className="space-y-1">
                            <Label className="text-xs text-neutral-300">CTA Label</Label>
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
                            <Label className="text-xs text-neutral-300">CTA Destination</Label>
                            <Input
                              value={draft.ctaUrl}
                              onChange={(e) => {
                                setDraft({ ...draft, ctaUrl: e.target.value });
                                setHasUnsaved(true);
                              }}
                              className="border-white/15 bg-[#050508] text-xs text-white"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div className="space-y-1">
                            <Label className="text-xs text-neutral-300">
                              Schedule Date &amp; Time
                            </Label>
                            <Input
                              type="datetime-local"
                              value={draft.scheduledAt ? draft.scheduledAt.slice(0, 16) : ''}
                              onChange={(e) => {
                                setDraft({
                                  ...draft,
                                  scheduledAt: e.target.value
                                    ? new Date(e.target.value).toISOString()
                                    : null,
                                });
                                setHasUnsaved(true);
                              }}
                              className="border-white/15 bg-[#050508] text-xs text-white"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs text-neutral-300">Time Zone</Label>
                            <select
                              value={draft.timezone}
                              onChange={(e) => {
                                setDraft({ ...draft, timezone: e.target.value });
                                setHasUnsaved(true);
                              }}
                              className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-2.5 text-xs text-white"
                            >
                              {SUPPORTED_TIMEZONES.map((tz) => (
                                <option key={tz} value={tz}>
                                  {tz}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>

                      {/* Publish Attempts & Receipts */}
                      {draft.latestAttempts && draft.latestAttempts.length > 0 && (
                        <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-4 space-y-2">
                          <p className="text-xs font-bold uppercase tracking-wider text-neutral-300">
                            Platform Publishing Attempt History
                          </p>
                          {draft.latestAttempts.map((attempt) => (
                            <div
                              key={attempt.id}
                              className="flex items-start justify-between gap-2 rounded-xl border border-white/10 bg-[#050508] p-2.5 text-[11px]"
                            >
                              <div>
                                <p className="font-bold text-white uppercase">
                                  {attempt.platform} · Attempt #{attempt.attemptNumber} ·{' '}
                                  <span
                                    className={
                                      attempt.status === 'published'
                                        ? 'text-[#a3e635]'
                                        : 'text-rose-300'
                                    }
                                  >
                                    {attempt.status}
                                  </span>
                                </p>
                                {attempt.errorMessage && (
                                  <p className="mt-0.5 text-rose-200">{attempt.errorMessage}</p>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-[#0b0b0d] p-12 text-center lg:col-span-5">
                      <AlertCircle className="h-8 w-8 text-neutral-500" />
                      <p className="mt-2 text-xs text-neutral-400">
                        Select or create a social post draft to compose and preview it across platforms.
                      </p>
                    </div>
                  )}

                  {/* Right: Live Platform-Specific Preview */}
                  <div className="lg:col-span-4">
                    {draft && (
                      <SocialPlatformPreview
                        post={draft}
                        brand={brand}
                        theme={activeTheme}
                        accounts={accounts}
                      />
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: VISUAL CONTENT CALENDAR */}
              {tab === 'calendar' && (
                <SocialContentCalendarPanel
                  posts={posts}
                  campaigns={campaigns}
                  busy={saving}
                  onSelectPost={(post) => {
                    setDraft(post);
                    setHasUnsaved(false);
                    setTab('studio');
                  }}
                  onRetryPost={async (post) => {
                    await runPostAction(post, 'retry');
                  }}
                  onDispatchDue={dispatchDue}
                />
              )}

              {/* TAB 4: AI SOCIAL MEDIA ASSISTANT */}
              {tab === 'ai' && (
                <AiSocialAssistantPanel
                  targetPlatforms={draft?.targetPlatforms ?? ['instagram', 'facebook']}
                  contentFormat={draft?.contentFormat ?? 'image_post'}
                  products={products}
                  campaigns={campaigns}
                  activeCampaignId={draft?.campaignId}
                  onApplyToDraft={(patch) => {
                    if (!draft) {
                      void handleCreatePost({
                        title: patch.title,
                        caption: patch.caption,
                        ctaHref: patch.ctaUrl,
                      });
                      return;
                    }
                    setDraft({
                      ...draft,
                      title: patch.title ?? draft.title,
                      caption: patch.caption ?? draft.caption,
                      videoTitle: patch.videoTitle ?? draft.videoTitle,
                      videoDescription: patch.videoDescription ?? draft.videoDescription,
                      hashtags: patch.hashtags ?? draft.hashtags,
                      ctaLabel: patch.ctaLabel ?? draft.ctaLabel,
                      ctaUrl: patch.ctaUrl ?? draft.ctaUrl,
                      aiSuggestionsUsed: true,
                    });
                    setHasUnsaved(true);
                    setTab('studio');
                  }}
                  onCreateWeeklyDrafts={createWeeklyDrafts}
                  onError={setError}
                />
              )}

              {/* TAB 5: CONNECTED ACCOUNTS & OAUTH SECURITY */}
              {tab === 'accounts' && (
                <SocialAccountsSecurityPanel
                  accounts={accounts}
                  onRefresh={refresh}
                  onError={setError}
                />
              )}
            </>
          )}
        </div>
      </div>

      <MediaAssetPickerDialog
        open={mediaPicker.open}
        onOpenChange={(open) => setMediaPicker((prev) => ({ ...prev, open }))}
        defaultCategory="social"
        acceptKind={mediaPicker.accept}
        onSelect={({ url, assetId, mediaKind }) => {
          if (!draft) return;
          if (mediaPicker.target === 'cover') {
            setDraft({ ...draft, coverImageUrl: url });
          } else {
            setDraft({
              ...draft,
              mediaAssetId: assetId ?? draft.mediaAssetId,
              mediaUrls: [url],
              mediaKind: mediaKind === 'video' ? 'video' : 'image',
              ...(mediaKind !== 'video' ? { coverImageUrl: url } : {}),
            });
          }
          setHasUnsaved(true);
        }}
      />

      <AdminReauthDialog
        open={reauthOpen}
        onOpenChange={setReauthOpen}
        actionLabel={reauthLabel}
        onVerified={async () => {
          const fn = pendingReauthFnRef.current;
          pendingReauthFnRef.current = null;
          if (fn) await fn();
        }}
      />
    </AdminPageShell>
  );
}
