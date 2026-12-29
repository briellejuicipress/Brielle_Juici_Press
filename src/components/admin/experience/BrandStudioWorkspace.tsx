'use client';

import * as React from 'react';
import {
  AlertTriangle,
  BookOpen,
  Boxes,
  CheckCircle2,
  FolderOpen,
  Gem,
  GitCompareArrows,
  Globe,
  Image as ImageIcon,
  Layers,
  Loader2,
  Palette,
  RotateCcw,
  Save,
  Sparkles,
  Type,
} from 'lucide-react';
import { AdminPageShell } from '@/components/layout/AdminPageShell';
import { AdminErrorBanner } from '@/components/analytics/AdminChartPrimitives';
import { SchemaUnavailableBanner } from '@/components/admin/experience/SchemaUnavailableBanner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  DEFAULT_BRAND_COLOR_TOKENS,
  DEFAULT_BRAND_SETTINGS,
  DEFAULT_BRAND_TYPOGRAPHY_TOKENS,
  DEFAULT_BRAND_VOICE_GUIDELINES,
  DEFAULT_COMPONENT_GUIDELINES,
  DEFAULT_ICONOGRAPHY_MANIFEST,
  DEFAULT_LOGO_SYSTEM,
} from '@/lib/experience/defaults';
import {
  APPROVED_FONT_DEFINITIONS,
  evaluateBrandColorAccessibility,
} from '@/lib/experience/brand-system';
import type {
  ExperienceAuditRecord,
  ExperienceBrandColorTokens,
  ExperienceBrandSettingsRecord,
  ExperienceBrandTypographyTokens,
  ExperienceComponentGuidelines,
  ExperienceIconographyManifest,
  ExperienceLogoSystem,
  ExperienceMediaAssetRecord,
  ExperienceTemplateRecord,
  ExperienceVersionRecord,
  MediaAssetUsageRef,
} from '@/lib/experience/types';
import { WorkflowToolbar } from '@/components/admin/experience/WorkflowToolbar';
import { MediaAssetPickerDialog } from '@/components/admin/experience/MediaAssetPickerDialog';
import { BrandLogoSystemTab } from '@/components/admin/experience/BrandLogoSystemTab';
import { BrandDesignTokensTab } from '@/components/admin/experience/BrandDesignTokensTab';
import { BrandComponentsAndIconsTab } from '@/components/admin/experience/BrandComponentsAndIconsTab';
import { BrandTemplatesAndAssetsTab } from '@/components/admin/experience/BrandTemplatesAndAssetsTab';
import { BrandVersionsDiffTab } from '@/components/admin/experience/BrandVersionsDiffTab';

type BrandStudioTabId =
  | 'overview'
  | 'logos'
  | 'icons'
  | 'colors'
  | 'typography'
  | 'components'
  | 'guidelines'
  | 'templates'
  | 'assets'
  | 'versions';

interface BrandApiResponse {
  brand?: ExperienceBrandSettingsRecord;
  schemaReady?: boolean;
  versions?: ExperienceVersionRecord[];
  auditLogs?: ExperienceAuditRecord[];
  templates?: ExperienceTemplateRecord[];
  assets?: ExperienceMediaAssetRecord[];
  assetUsages?: Record<string, MediaAssetUsageRef[]>;
}

interface BrandFormState {
  brandName: string;
  wordmarkPrefix: string;
  wordmarkSub: string;
  tagline: string;
  description: string;
  defaultTimezone: string;
  defaultSeoTitle: string;
  defaultSeoDescription: string;
  instagramUrl: string;
  facebookUrl: string;
  tiktokUrl: string;
  youtubeUrl: string;
  xUrl: string;
  pinterestUrl: string;
  whatsappUrl: string;
  privacyHref: string;
  termsHref: string;
  voiceTone: string;
  voicePillarsText: string;
  voiceDosText: string;
  voiceDontsText: string;
  signatureHashtags: string;
  logoSystem: ExperienceLogoSystem;
  iconographyManifest: ExperienceIconographyManifest;
  colorTokens: ExperienceBrandColorTokens;
  typographyTokens: ExperienceBrandTypographyTokens;
  componentGuidelines: ExperienceComponentGuidelines;
  changeSummary: string;
}

function hydrateFormFromBrand(brand: ExperienceBrandSettingsRecord): BrandFormState {
  const draft = (brand.draftPayload ?? {}) as Record<string, unknown>;
  const draftVoice =
    (draft.brandVoiceGuidelines as ExperienceBrandSettingsRecord['brandVoiceGuidelines']) ??
    brand.brandVoiceGuidelines ??
    DEFAULT_BRAND_VOICE_GUIDELINES;
  const draftSocial =
    (draft.socialLinks as Record<string, string> | undefined) ?? brand.socialLinks ?? {};
  const draftLegal =
    (draft.legalLinks as Array<{ label: string; href: string }> | undefined) ??
    brand.legalLinks ??
    DEFAULT_BRAND_SETTINGS.legalLinks;

  const logoSys: ExperienceLogoSystem = {
    ...DEFAULT_LOGO_SYSTEM,
    ...(brand.logoSystem ?? {}),
    ...((draft.logoSystem as Partial<ExperienceLogoSystem> | undefined) ?? {}),
    lightLogoUrl: String(
      (draft.logoSystem as Partial<ExperienceLogoSystem> | undefined)?.lightLogoUrl ??
        draft.logoLightUrl ??
        brand.logoSystem?.lightLogoUrl ??
        brand.logoLightUrl ??
        DEFAULT_LOGO_SYSTEM.lightLogoUrl
    ),
    darkLogoUrl: String(
      (draft.logoSystem as Partial<ExperienceLogoSystem> | undefined)?.darkLogoUrl ??
        draft.logoDarkUrl ??
        brand.logoSystem?.darkLogoUrl ??
        brand.logoDarkUrl ??
        DEFAULT_LOGO_SYSTEM.darkLogoUrl
    ),
  };

  const iconManifest: ExperienceIconographyManifest = {
    ...DEFAULT_ICONOGRAPHY_MANIFEST,
    ...(brand.iconographyManifest ?? {}),
    ...((draft.iconographyManifest as Partial<ExperienceIconographyManifest> | undefined) ?? {}),
    faviconUrl: String(
      (draft.iconographyManifest as Partial<ExperienceIconographyManifest> | undefined)
        ?.faviconUrl ??
        draft.faviconUrl ??
        brand.iconographyManifest?.faviconUrl ??
        brand.faviconUrl ??
        DEFAULT_ICONOGRAPHY_MANIFEST.faviconUrl
    ),
    defaultOgImageUrl: String(
      (draft.iconographyManifest as Partial<ExperienceIconographyManifest> | undefined)
        ?.defaultOgImageUrl ??
        draft.defaultOgImageUrl ??
        brand.iconographyManifest?.defaultOgImageUrl ??
        brand.defaultOgImageUrl ??
        DEFAULT_ICONOGRAPHY_MANIFEST.defaultOgImageUrl
    ),
  };

  return {
    brandName: String(draft.brandName ?? brand.brandName),
    wordmarkPrefix: String(draft.wordmarkPrefix ?? brand.wordmarkPrefix),
    wordmarkSub: String(draft.wordmarkSub ?? brand.wordmarkSub),
    tagline: String(draft.tagline ?? brand.tagline),
    description: String(draft.description ?? brand.description),
    defaultTimezone: String(draft.defaultTimezone ?? brand.defaultTimezone ?? 'Africa/Accra'),
    defaultSeoTitle: String(draft.defaultSeoTitle ?? brand.defaultSeoTitle),
    defaultSeoDescription: String(draft.defaultSeoDescription ?? brand.defaultSeoDescription),
    instagramUrl: String(draftSocial.instagram ?? ''),
    facebookUrl: String(draftSocial.facebook ?? ''),
    tiktokUrl: String(draftSocial.tiktok ?? ''),
    youtubeUrl: String(draftSocial.youtube ?? ''),
    xUrl: String(draftSocial.x ?? ''),
    pinterestUrl: String(draftSocial.pinterest ?? ''),
    whatsappUrl: String(draftSocial.whatsapp ?? ''),
    privacyHref: draftLegal[0]?.href ?? '/privacy-policy',
    termsHref: draftLegal[1]?.href ?? '/terms-of-service',
    voiceTone: String(draftVoice.tone ?? DEFAULT_BRAND_VOICE_GUIDELINES.tone),
    voicePillarsText: (draftVoice.pillars ?? DEFAULT_BRAND_VOICE_GUIDELINES.pillars).join('\n'),
    voiceDosText: (draftVoice.dos ?? DEFAULT_BRAND_VOICE_GUIDELINES.dos).join('\n'),
    voiceDontsText: (draftVoice.donts ?? DEFAULT_BRAND_VOICE_GUIDELINES.donts).join('\n'),
    signatureHashtags: (
      draftVoice.signatureHashtags ?? DEFAULT_BRAND_VOICE_GUIDELINES.signatureHashtags
    ).join(', '),
    logoSystem: logoSys,
    iconographyManifest: iconManifest,
    colorTokens: {
      ...DEFAULT_BRAND_COLOR_TOKENS,
      ...(brand.colorTokens ?? {}),
      ...((draft.colorTokens as Partial<ExperienceBrandColorTokens> | undefined) ?? {}),
    },
    typographyTokens: {
      ...DEFAULT_BRAND_TYPOGRAPHY_TOKENS,
      ...(brand.typographyTokens ?? {}),
      ...((draft.typographyTokens as Partial<ExperienceBrandTypographyTokens> | undefined) ?? {}),
    },
    componentGuidelines: {
      ...DEFAULT_COMPONENT_GUIDELINES,
      ...(brand.componentGuidelines ?? {}),
      ...((draft.componentGuidelines as Partial<ExperienceComponentGuidelines> | undefined) ?? {}),
    },
    changeSummary: '',
  };
}

const STUDIO_TABS: ReadonlyArray<{
  id: BrandStudioTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Brand Overview', icon: Gem },
  { id: 'logos', label: 'Logo System', icon: ImageIcon },
  { id: 'icons', label: 'Icons & SEO', icon: Globe },
  { id: 'colors', label: 'Colour Tokens', icon: Palette },
  { id: 'typography', label: 'Typography', icon: Type },
  { id: 'components', label: 'Components', icon: Boxes },
  { id: 'guidelines', label: 'Brand Guidelines', icon: BookOpen },
  { id: 'templates', label: 'Templates', icon: Layers },
  { id: 'assets', label: 'Asset Library', icon: FolderOpen },
  { id: 'versions', label: 'Versions & Audit', icon: GitCompareArrows },
];

export function BrandStudioWorkspace({
  initialTab = 'overview',
}: {
  initialTab?: BrandStudioTabId;
} = {}) {
  const [activeTab, setActiveTab] = React.useState<BrandStudioTabId>(initialTab);
  const [liveBrand, setLiveBrand] =
    React.useState<ExperienceBrandSettingsRecord>(DEFAULT_BRAND_SETTINGS);
  const [form, setForm] = React.useState<BrandFormState>(() =>
    hydrateFormFromBrand(DEFAULT_BRAND_SETTINGS)
  );
  const [versions, setVersions] = React.useState<ExperienceVersionRecord[]>([]);
  const [auditLogs, setAuditLogs] = React.useState<ExperienceAuditRecord[]>([]);
  const [templates, setTemplates] = React.useState<ExperienceTemplateRecord[]>([]);
  const [assets, setAssets] = React.useState<ExperienceMediaAssetRecord[]>([]);
  const [assetUsages, setAssetUsages] = React.useState<Record<string, MediaAssetUsageRef[]>>({});

  const [hasUnsaved, setHasUnsaved] = React.useState(false);
  const [schemaReady, setSchemaReady] = React.useState(true);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [reloadTick, setReloadTick] = React.useState(0);

  const [pickerTarget, setPickerTarget] = React.useState<
    | {
        kind: 'logo';
        slot: keyof Omit<
          ExperienceLogoSystem,
          'preserveAspectRatio' | 'leafTone' | 'wordmarkTone'
        >;
      }
    | {
        kind: 'icon';
        slot: keyof Omit<ExperienceIconographyManifest, 'cacheVersion'>;
      }
    | null
  >(null);

  React.useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/experience/brand', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) throw new Error('Unable to load Central Brand Studio.');
        return (await res.json()) as BrandApiResponse;
      })
      .then((body) => {
        if (cancelled) return;
        if (body.brand) {
          setLiveBrand(body.brand);
          setForm(hydrateFormFromBrand(body.brand));
        }
        setSchemaReady(body.schemaReady !== false);
        setVersions(Array.isArray(body.versions) ? body.versions : []);
        setAuditLogs(Array.isArray(body.auditLogs) ? body.auditLogs : []);
        setTemplates(Array.isArray(body.templates) ? body.templates : []);
        setAssets(Array.isArray(body.assets) ? body.assets : []);
        setAssetUsages(body.assetUsages ?? {});
        setHasUnsaved(false);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load Brand Studio.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const refreshData = React.useCallback(async () => {
    setLoading(true);
    setReloadTick((t) => t + 1);
  }, []);

  const contrastReport = evaluateBrandColorAccessibility(form.colorTokens);

  const saveDraft = async (): Promise<boolean> => {
    setError(null);
    setNotice(null);

    if (!contrastReport.passesMinimumContrast) {
      setError(
        contrastReport.blockingIssues[0] ??
          'Brand colour tokens fail minimum 4.5:1 WCAG AA contrast.'
      );
      setActiveTab('colors');
      return false;
    }

    setSaving(true);
    try {
      const payload = {
        brandName: form.brandName,
        wordmarkPrefix: form.wordmarkPrefix,
        wordmarkSub: form.wordmarkSub,
        tagline: form.tagline,
        description: form.description,
        defaultTimezone: form.defaultTimezone,
        logoLightUrl: form.logoSystem.lightLogoUrl || form.logoSystem.primaryLogoUrl || '/logo.png',
        logoDarkUrl: form.logoSystem.darkLogoUrl || '/images/hero-bottles.png',
        faviconUrl: form.iconographyManifest.faviconUrl || '/favicon.ico',
        defaultOgImageUrl: form.iconographyManifest.defaultOgImageUrl || '/opengraph-image',
        logoSystem: form.logoSystem,
        iconographyManifest: form.iconographyManifest,
        colorTokens: form.colorTokens,
        typographyTokens: form.typographyTokens,
        componentGuidelines: form.componentGuidelines,
        brandVoiceGuidelines: {
          tone: form.voiceTone,
          pillars: form.voicePillarsText
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, 8),
          dos: form.voiceDosText
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, 8),
          donts: form.voiceDontsText
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, 8),
          signatureHashtags: form.signatureHashtags
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, 15),
          approvedColors: [
            form.colorTokens.backgroundPrimary,
            form.colorTokens.secondaryBrand,
            form.colorTokens.primaryBrand,
            form.colorTokens.accent,
            form.colorTokens.textPrimary,
          ].filter((hex) => /^#[0-9a-f]{6}$/i.test(hex)),
        },
        socialLinks: {
          instagram: form.instagramUrl,
          facebook: form.facebookUrl,
          tiktok: form.tiktokUrl,
          youtube: form.youtubeUrl,
          x: form.xUrl,
          pinterest: form.pinterestUrl,
          whatsapp: form.whatsappUrl,
        },
        legalLinks: [
          { label: 'Privacy Policy', href: form.privacyHref || '/privacy-policy' },
          { label: 'Terms of Service', href: form.termsHref || '/terms-of-service' },
        ],
        defaultSeoTitle: form.defaultSeoTitle,
        defaultSeoDescription: form.defaultSeoDescription,
        changeSummary: form.changeSummary.trim() || undefined,
      };

      const res = await fetch('/api/admin/experience/brand', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(body.error ?? 'Failed to save brand draft.');
        return false;
      }
      setHasUnsaved(false);
      setNotice('Brand draft saved cleanly. Preview, approve, and publish when ready.');
      await refreshData();
      return true;
    } finally {
      setSaving(false);
    }
  };

  const restoreLogoFromVersion = (versionNumber: number) => {
    const ver = versions.find((v) => v.versionNumber === versionNumber);
    if (!ver) return;
    const raw = ver.snapshot ?? {};
    const draftObj =
      raw.draftPayload && typeof raw.draftPayload === 'object'
        ? (raw.draftPayload as Record<string, unknown>)
        : raw;
    const restoredSys =
      (draftObj.logoSystem as ExperienceLogoSystem | undefined) ??
      (raw.logoSystem as ExperienceLogoSystem | undefined);
    if (!restoredSys) {
      setError(`Version v${versionNumber} does not contain a saved logo system snapshot.`);
      return;
    }
    setForm((prev) => ({
      ...prev,
      logoSystem: { ...DEFAULT_LOGO_SYSTEM, ...restoredSys },
      changeSummary: `Restored logo suite from v${versionNumber}`,
    }));
    setHasUnsaved(true);
    setNotice(`Loaded logo suite from v${versionNumber} into draft.`);
  };

  const currentDraftSnapshot: Record<string, unknown> = {
    brandName: form.brandName,
    wordmarkPrefix: form.wordmarkPrefix,
    wordmarkSub: form.wordmarkSub,
    tagline: form.tagline,
    description: form.description,
    defaultSeoTitle: form.defaultSeoTitle,
    defaultSeoDescription: form.defaultSeoDescription,
    logoSystem: form.logoSystem,
    iconographyManifest: form.iconographyManifest,
    colorTokens: form.colorTokens,
    typographyTokens: form.typographyTokens,
    componentGuidelines: form.componentGuidelines,
  };

  const workflowStatus = liveBrand.draftPayload ? liveBrand.status : liveBrand.status;

  return (
    <AdminPageShell placeholder="Search brand studio tokens, assets, templates...">
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-6xl space-y-6">
          {/* Top Header */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#84cc16]/30 bg-[#84cc16]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#d9f99d]">
                <Gem className="h-3 w-3" />
                Single Source of Truth Design System
              </div>
              <h1 className="mt-2 font-serif text-2xl font-bold text-white sm:text-3xl">
                Central Brand Studio
              </h1>
              <p className="mt-1 max-w-3xl text-xs text-neutral-400 sm:text-sm">
                Govern BRIELLE JUICI PRESS identity, logos, favicons, PWA manifest icons, WCAG-verified CSS colour tokens, typography, component system, templates, and published media protection.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-full border border-white/10 bg-[#0b0b0d] px-3 py-1.5 text-[11px]">
                {contrastReport.passesMinimumContrast ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="text-emerald-200">WCAG AA Contrast Verified</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />
                    <span className="text-rose-200">Contrast Fix Required</span>
                  </>
                )}
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setForm(hydrateFormFromBrand(DEFAULT_BRAND_SETTINGS));
                  setHasUnsaved(true);
                  setNotice(
                    'Loaded recoverable factory BRIELLE brand defaults into draft. Preview and Publish to apply live.'
                  );
                }}
                disabled={saving}
                className="min-h-[38px] border-white/15 bg-white/[0.03] text-xs text-neutral-200"
              >
                <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                Restore Brand Defaults
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setForm(hydrateFormFromBrand(liveBrand));
                  setHasUnsaved(false);
                  setNotice('Reverted unsaved editor edits back to saved record.');
                }}
                disabled={!hasUnsaved || saving}
                className="min-h-[38px] border-white/15 bg-white/[0.03] text-xs text-neutral-200"
              >
                <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                Discard Edits
              </Button>

              <Button
                type="button"
                variant="lime"
                size="sm"
                onClick={() => void saveDraft()}
                disabled={saving}
                className="min-h-[38px] text-xs font-bold"
              >
                {saving ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="mr-1.5 h-3.5 w-3.5" />
                )}
                Save Brand Draft
              </Button>
            </div>
          </div>

          <AdminErrorBanner message={error} onRetry={refreshData} />

          <SchemaUnavailableBanner
            visible={!loading && !schemaReady}
            moduleName="Brand Management & Asset Library"
            migrationHint="0028 & 0034"
          />

          {notice && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-100">
              <span className="flex items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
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

          {loading ? (
            <div className="flex items-center justify-center rounded-2xl border border-white/10 bg-[#0b0b0d] py-20 text-xs text-neutral-400">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading Central Brand Studio...
            </div>
          ) : (
            <>
              <WorkflowToolbar
                entityType="brand"
                entityId="global-brand"
                entityTitle="Global BRIELLE Brand & Design System"
                status={workflowStatus}
                version={liveBrand.currentVersion}
                highImpact
                supportsSchedule={false}
                hasUnsavedChanges={hasUnsaved}
                hasUnpublishedDraft={liveBrand.draftPayload !== null}
                publishedLiveStatus="published"
                saving={saving}
                onSaveDraft={saveDraft}
                onWorkflowUpdated={refreshData}
                onError={setError}
              />

              {/* Optional Change Summary Note */}
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-[#0b0b0d] px-4 py-2.5">
                <Label
                  htmlFor="brand-change-summary"
                  className="text-[11px] font-semibold text-neutral-400"
                >
                  Version Note:
                </Label>
                <Input
                  id="brand-change-summary"
                  value={form.changeSummary}
                  onChange={(e) => setForm((p) => ({ ...p, changeSummary: e.target.value }))}
                  placeholder="Optional change note for version history (e.g. Updated holiday emerald accent & SVG wordmark)"
                  className="h-8 flex-1 min-w-[220px] border-white/10 bg-[#050508] text-xs text-white"
                />
              </div>

              {/* Tab Navigation */}
              <div
                role="tablist"
                aria-label="Brand Studio Modules"
                className="flex flex-wrap gap-1.5 rounded-2xl border border-white/10 bg-[#0b0b0d] p-2"
              >
                {STUDIO_TABS.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.id)}
                      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition ${
                        active
                          ? 'bg-[#84cc16] text-[#041106]'
                          : 'text-neutral-300 hover:bg-white/[0.06] hover:text-white'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* TAB 1: BRAND IDENTITY OVERVIEW */}
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  {/* Brand Identity Summary Cards */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-4 space-y-2">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                        Active Palette Swatches
                      </p>
                      <div className="flex items-center gap-1.5">
                        {[
                          form.colorTokens.backgroundPrimary,
                          form.colorTokens.secondaryBrand,
                          form.colorTokens.primaryBrand,
                          form.colorTokens.accent,
                          form.colorTokens.textPrimary,
                        ].map((hex, i) => (
                          <span
                            key={`${hex}-${i}`}
                            title={hex}
                            className="h-6 w-6 rounded-md border border-white/20"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                      <p className="text-[11px] text-neutral-400">
                        Contrast:{' '}
                        {contrastReport.passesMinimumContrast ? 'AA Passing' : 'Needs Review'}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-4 space-y-1">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                        Typography Pairing
                      </p>
                      <p className="text-sm font-semibold text-white truncate">
                        {APPROVED_FONT_DEFINITIONS[form.typographyTokens.displayFont]?.label}
                      </p>
                      <p className="text-[11px] text-neutral-400 truncate">
                        Body: {APPROVED_FONT_DEFINITIONS[form.typographyTokens.primaryFont]?.label}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-4 space-y-1">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                        Library Footprint
                      </p>
                      <p className="text-lg font-bold text-white">
                        {templates.length} Templates · {assets.length} Assets
                      </p>
                      <p className="text-[11px] text-neutral-400">
                        {Object.keys(assetUsages).length} referenced live
                      </p>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-4 space-y-1">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                        Art &amp; Motion Language
                      </p>
                      <p className="line-clamp-2 text-xs text-neutral-300">
                        {form.componentGuidelines.photographyDirection}
                      </p>
                    </div>
                  </div>

                  {/* Core Identity & Copy Fields */}
                  <div className="grid grid-cols-1 gap-4 rounded-2xl border border-white/10 bg-[#0b0b0d] p-5 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label className="text-xs text-neutral-300">Official Brand Name</Label>
                      <Input
                        value={form.brandName}
                        onChange={(e) => {
                          setForm((p) => ({ ...p, brandName: e.target.value }));
                          setHasUnsaved(true);
                        }}
                        className="border-white/15 bg-[#050508] text-xs text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-neutral-300">Positioning Tagline</Label>
                      <Input
                        value={form.tagline}
                        onChange={(e) => {
                          setForm((p) => ({ ...p, tagline: e.target.value }));
                          setHasUnsaved(true);
                        }}
                        className="border-white/15 bg-[#050508] text-xs text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-neutral-300">Wordmark Primary</Label>
                      <Input
                        value={form.wordmarkPrefix}
                        onChange={(e) => {
                          setForm((p) => ({ ...p, wordmarkPrefix: e.target.value }));
                          setHasUnsaved(true);
                        }}
                        className="border-white/15 bg-[#050508] text-xs text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-neutral-300">Wordmark Subtitle</Label>
                      <Input
                        value={form.wordmarkSub}
                        onChange={(e) => {
                          setForm((p) => ({ ...p, wordmarkSub: e.target.value }));
                          setHasUnsaved(true);
                        }}
                        className="border-white/15 bg-[#050508] text-xs text-white"
                      />
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                      <Label className="text-xs text-neutral-300">Brand Description</Label>
                      <Textarea
                        rows={2}
                        value={form.description}
                        onChange={(e) => {
                          setForm((p) => ({ ...p, description: e.target.value }));
                          setHasUnsaved(true);
                        }}
                        className="border-white/15 bg-[#050508] text-xs text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-neutral-300">
                        Default Business Timezone (IANA)
                      </Label>
                      <Input
                        value={form.defaultTimezone}
                        onChange={(e) => {
                          setForm((p) => ({ ...p, defaultTimezone: e.target.value }));
                          setHasUnsaved(true);
                        }}
                        className="border-white/15 bg-[#050508] font-mono text-xs text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-neutral-300">
                        Privacy &amp; Terms Legal Destinations
                      </Label>
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          value={form.privacyHref}
                          onChange={(e) => {
                            setForm((p) => ({ ...p, privacyHref: e.target.value }));
                            setHasUnsaved(true);
                          }}
                          placeholder="/privacy-policy"
                          className="border-white/15 bg-[#050508] font-mono text-xs text-white"
                        />
                        <Input
                          value={form.termsHref}
                          onChange={(e) => {
                            setForm((p) => ({ ...p, termsHref: e.target.value }));
                            setHasUnsaved(true);
                          }}
                          placeholder="/terms-of-service"
                          className="border-white/15 bg-[#050508] font-mono text-xs text-white"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Brand Voice & Social Links */}
                  <div className="grid grid-cols-1 gap-4 rounded-2xl border border-white/10 bg-[#0b0b0d] p-5 lg:grid-cols-2">
                    <div className="space-y-3">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-300">
                        Brand Voice &amp; AI Copy Guardrails
                      </h3>
                      <div className="space-y-1">
                        <Label className="text-xs text-neutral-400">Editorial Tone</Label>
                        <Textarea
                          rows={2}
                          value={form.voiceTone}
                          onChange={(e) => {
                            setForm((p) => ({ ...p, voiceTone: e.target.value }));
                            setHasUnsaved(true);
                          }}
                          className="border-white/15 bg-[#050508] text-xs text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-neutral-400">
                          Voice Pillars (one per line)
                        </Label>
                        <Textarea
                          rows={3}
                          value={form.voicePillarsText}
                          onChange={(e) => {
                            setForm((p) => ({ ...p, voicePillarsText: e.target.value }));
                            setHasUnsaved(true);
                          }}
                          className="border-white/15 bg-[#050508] text-xs text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-neutral-400">
                          Signature Hashtags (comma-separated)
                        </Label>
                        <Input
                          value={form.signatureHashtags}
                          onChange={(e) => {
                            setForm((p) => ({ ...p, signatureHashtags: e.target.value }));
                            setHasUnsaved(true);
                          }}
                          className="border-white/15 bg-[#050508] text-xs text-white"
                        />
                      </div>
                    </div>

                    <div className="space-y-3">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-300">
                        Official Channel URLs (https://)
                      </h3>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {[
                          { label: 'Instagram', key: 'instagramUrl' as const },
                          { label: 'Facebook', key: 'facebookUrl' as const },
                          { label: 'TikTok', key: 'tiktokUrl' as const },
                          { label: 'YouTube', key: 'youtubeUrl' as const },
                          { label: 'X / Twitter', key: 'xUrl' as const },
                          { label: 'Pinterest', key: 'pinterestUrl' as const },
                          { label: 'WhatsApp', key: 'whatsappUrl' as const },
                        ].map((ch) => (
                          <div key={ch.key} className="space-y-1">
                            <Label className="text-[11px] text-neutral-400">{ch.label}</Label>
                            <Input
                              value={form[ch.key]}
                              onChange={(e) => {
                                setForm((p) => ({ ...p, [ch.key]: e.target.value }));
                                setHasUnsaved(true);
                              }}
                              placeholder="https://..."
                              className="h-8 border-white/15 bg-[#050508] text-xs text-white"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: LOGO SYSTEM */}
              {activeTab === 'logos' && (
                <BrandLogoSystemTab
                  brandName={form.brandName}
                  logoSystem={form.logoSystem}
                  versions={versions}
                  onChange={(nextLogoSys) => {
                    setForm((p) => ({ ...p, logoSystem: nextLogoSys }));
                    setHasUnsaved(true);
                  }}
                  onPickAsset={(slotKey) => setPickerTarget({ kind: 'logo', slot: slotKey })}
                  onRestoreLogoFromVersion={restoreLogoFromVersion}
                />
              )}

              {/* TAB 3: FAVICON, APP ICONS & SEO */}
              {activeTab === 'icons' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 gap-4 rounded-2xl border border-white/10 bg-[#0b0b0d] p-5">
                    <h2 className="text-sm font-bold text-white">Default OpenGraph &amp; SEO Metadata</h2>
                    <div className="space-y-1">
                      <Label className="text-xs text-neutral-300">Default Page Title</Label>
                      <Input
                        value={form.defaultSeoTitle}
                        onChange={(e) => {
                          setForm((p) => ({ ...p, defaultSeoTitle: e.target.value }));
                          setHasUnsaved(true);
                        }}
                        className="border-white/15 bg-[#050508] text-xs text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-neutral-300">Default Meta Description</Label>
                      <Textarea
                        rows={2}
                        value={form.defaultSeoDescription}
                        onChange={(e) => {
                          setForm((p) => ({ ...p, defaultSeoDescription: e.target.value }));
                          setHasUnsaved(true);
                        }}
                        className="border-white/15 bg-[#050508] text-xs text-white"
                      />
                    </div>
                  </div>

                  <BrandComponentsAndIconsTab
                    section="icons"
                    brandName={form.brandName}
                    tagline={form.tagline}
                    colorTokens={form.colorTokens}
                    iconography={form.iconographyManifest}
                    components={form.componentGuidelines}
                    onChangeIconography={(nextIcon) => {
                      setForm((p) => ({ ...p, iconographyManifest: nextIcon }));
                      setHasUnsaved(true);
                    }}
                    onChangeComponents={(nextComp) => {
                      setForm((p) => ({ ...p, componentGuidelines: nextComp }));
                      setHasUnsaved(true);
                    }}
                    onPickIconAsset={(key) => setPickerTarget({ kind: 'icon', slot: key })}
                  />
                </div>
              )}

              {/* TAB 4: COLOUR SYSTEM */}
              {activeTab === 'colors' && (
                <BrandDesignTokensTab
                  mode="colors"
                  colorTokens={form.colorTokens}
                  typographyTokens={form.typographyTokens}
                  onChangeColors={(nextColors) => {
                    setForm((p) => ({ ...p, colorTokens: nextColors }));
                    setHasUnsaved(true);
                  }}
                  onChangeTypography={(nextTypo) => {
                    setForm((p) => ({ ...p, typographyTokens: nextTypo }));
                    setHasUnsaved(true);
                  }}
                />
              )}

              {/* TAB 5: TYPOGRAPHY MANAGEMENT */}
              {activeTab === 'typography' && (
                <BrandDesignTokensTab
                  mode="typography"
                  colorTokens={form.colorTokens}
                  typographyTokens={form.typographyTokens}
                  onChangeColors={(nextColors) => {
                    setForm((p) => ({ ...p, colorTokens: nextColors }));
                    setHasUnsaved(true);
                  }}
                  onChangeTypography={(nextTypo) => {
                    setForm((p) => ({ ...p, typographyTokens: nextTypo }));
                    setHasUnsaved(true);
                  }}
                />
              )}

              {/* TAB 6: DESIGN SYSTEM COMPONENTS */}
              {activeTab === 'components' && (
                <BrandComponentsAndIconsTab
                  section="components"
                  brandName={form.brandName}
                  tagline={form.tagline}
                  colorTokens={form.colorTokens}
                  iconography={form.iconographyManifest}
                  components={form.componentGuidelines}
                  onChangeIconography={(nextIcon) => {
                    setForm((p) => ({ ...p, iconographyManifest: nextIcon }));
                    setHasUnsaved(true);
                  }}
                  onChangeComponents={(nextComp) => {
                    setForm((p) => ({ ...p, componentGuidelines: nextComp }));
                    setHasUnsaved(true);
                  }}
                  onPickIconAsset={(key) => setPickerTarget({ kind: 'icon', slot: key })}
                />
              )}

              {/* TAB 7: CENTRAL BRAND GUIDELINES */}
              {activeTab === 'guidelines' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 gap-4 rounded-2xl border border-white/10 bg-[#0b0b0d] p-5 lg:grid-cols-2">
                    <div className="space-y-3">
                      <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                        <BookOpen className="h-4 w-4 text-[#a3e635]" />
                        Brand Voice &amp; Approved Messaging
                      </h2>
                      <div className="space-y-1">
                        <Label className="text-xs text-neutral-300">Brand Voice &amp; Tone</Label>
                        <Textarea
                          rows={2}
                          value={form.voiceTone}
                          onChange={(e) => {
                            setForm((p) => ({ ...p, voiceTone: e.target.value }));
                            setHasUnsaved(true);
                          }}
                          className="border-white/15 bg-[#050508] text-xs text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-neutral-300">
                          Approved Messaging Pillars (one per line)
                        </Label>
                        <Textarea
                          rows={3}
                          value={form.voicePillarsText}
                          onChange={(e) => {
                            setForm((p) => ({ ...p, voicePillarsText: e.target.value }));
                            setHasUnsaved(true);
                          }}
                          className="border-white/15 bg-[#050508] text-xs text-white"
                        />
                      </div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="space-y-1">
                          <Label className="text-xs text-emerald-300">
                            Messaging Do&apos;s (one per line)
                          </Label>
                          <Textarea
                            rows={4}
                            value={form.voiceDosText}
                            onChange={(e) => {
                              setForm((p) => ({ ...p, voiceDosText: e.target.value }));
                              setHasUnsaved(true);
                            }}
                            className="border-white/15 bg-[#050508] text-xs text-white"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs text-rose-300">
                            Messaging Don&apos;ts (one per line)
                          </Label>
                          <Textarea
                            rows={4}
                            value={form.voiceDontsText}
                            onChange={(e) => {
                              setForm((p) => ({ ...p, voiceDontsText: e.target.value }));
                              setHasUnsaved(true);
                            }}
                            className="border-white/15 bg-[#050508] text-xs text-white"
                          />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-neutral-300">Signature Hashtags</Label>
                        <Input
                          value={form.signatureHashtags}
                          onChange={(e) => {
                            setForm((p) => ({ ...p, signatureHashtags: e.target.value }));
                            setHasUnsaved(true);
                          }}
                          className="border-white/15 bg-[#050508] text-xs text-white"
                        />
                      </div>
                    </div>

                    <div className="space-y-4">
                      <h2 className="text-sm font-bold text-white">
                        Photography, Image Treatment &amp; Motion Principles
                      </h2>
                      <div className="space-y-1">
                        <Label className="text-xs text-neutral-300">
                          Photography Style &amp; Lighting Direction
                        </Label>
                        <Textarea
                          rows={2}
                          value={form.componentGuidelines.photographyDirection}
                          onChange={(e) => {
                            setForm((p) => ({
                              ...p,
                              componentGuidelines: {
                                ...p.componentGuidelines,
                                photographyDirection: e.target.value,
                              },
                            }));
                            setHasUnsaved(true);
                          }}
                          className="border-white/15 bg-[#050508] text-xs text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-neutral-300">
                          Image &amp; Illustration Treatment
                        </Label>
                        <Input
                          value={form.componentGuidelines.illustrationStyle}
                          onChange={(e) => {
                            setForm((p) => ({
                              ...p,
                              componentGuidelines: {
                                ...p.componentGuidelines,
                                illustrationStyle: e.target.value,
                              },
                            }));
                            setHasUnsaved(true);
                          }}
                          className="border-white/15 bg-[#050508] text-xs text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-neutral-300">Motion Principles</Label>
                        <Textarea
                          rows={2}
                          value={form.componentGuidelines.motionLanguage}
                          onChange={(e) => {
                            setForm((p) => ({
                              ...p,
                              componentGuidelines: {
                                ...p.componentGuidelines,
                                motionLanguage: e.target.value,
                              },
                            }));
                            setHasUnsaved(true);
                          }}
                          className="border-white/15 bg-[#050508] text-xs text-white"
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-3">
                        <div className="rounded-xl border border-white/10 bg-[#050508] p-3 text-[11px] space-y-1">
                          <p className="font-bold text-[#a3e635]">Logo Usage Rules</p>
                          <p className="text-neutral-400">
                            Proportion locked (<span className="font-mono">object-contain</span>), dark/light contrast pairing, clear space around crest.
                          </p>
                        </div>
                        <div className="rounded-xl border border-white/10 bg-[#050508] p-3 text-[11px] space-y-1">
                          <p className="font-bold text-[#a3e635]">Colour Usage Rules</p>
                          <p className="text-neutral-400">
                            Obsidian surfaces + emerald contrast ({contrastReport.passesMinimumContrast ? 'WCAG AA 4.5:1 verified' : 'Check contrast'}).
                          </p>
                        </div>
                        <div className="rounded-xl border border-white/10 bg-[#050508] p-3 text-[11px] space-y-1">
                          <p className="font-bold text-[#a3e635]">Typography Rules</p>
                          <p className="text-neutral-400">
                            {APPROVED_FONT_DEFINITIONS[form.typographyTokens.displayFont]?.label} headings paired with{' '}
                            {APPROVED_FONT_DEFINITIONS[form.typographyTokens.primaryFont]?.label} body.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 8: TEMPLATES & LAYOUTS */}
              {activeTab === 'templates' && (
                <BrandTemplatesAndAssetsTab
                  mode="templates"
                  templates={templates}
                  assets={assets}
                  assetUsages={assetUsages}
                  onRefresh={refreshData}
                  onError={setError}
                  onNotice={setNotice}
                />
              )}

              {/* TAB 8: BRAND ASSET LIBRARY */}
              {activeTab === 'assets' && (
                <BrandTemplatesAndAssetsTab
                  mode="assets"
                  templates={templates}
                  assets={assets}
                  assetUsages={assetUsages}
                  onRefresh={refreshData}
                  onError={setError}
                  onNotice={setNotice}
                />
              )}

              {/* TAB 9: BRAND VERSIONING & AUDIT LOG */}
              {activeTab === 'versions' && (
                <BrandVersionsDiffTab
                  liveBrand={liveBrand}
                  currentDraftSnapshot={currentDraftSnapshot}
                  versions={versions}
                  auditLogs={auditLogs}
                  onRefresh={refreshData}
                  onError={setError}
                  onNotice={setNotice}
                />
              )}
            </>
          )}
        </div>
      </div>

      <MediaAssetPickerDialog
        open={Boolean(pickerTarget)}
        onOpenChange={(open) => {
          if (!open) setPickerTarget(null);
        }}
        defaultCategory={pickerTarget?.kind === 'icon' ? 'favicon' : 'logo'}
        acceptKind="image"
        onSelect={(asset) => {
          if (!pickerTarget) return;
          if (pickerTarget.kind === 'logo') {
            const slot = pickerTarget.slot;
            setForm((p) => ({
              ...p,
              logoSystem: {
                ...p.logoSystem,
                [slot]: asset.url,
              },
            }));
          } else {
            const slot = pickerTarget.slot;
            setForm((p) => ({
              ...p,
              iconographyManifest: {
                ...p.iconographyManifest,
                [slot]: asset.url,
              },
            }));
          }
          setHasUnsaved(true);
          setPickerTarget(null);
        }}
      />
    </AdminPageShell>
  );
}
