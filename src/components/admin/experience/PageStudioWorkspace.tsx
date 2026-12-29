'use client';

import * as React from 'react';
import Link from 'next/link';
import { AdminPageShell } from '@/components/layout/AdminPageShell';
import { AdminErrorBanner } from '@/components/analytics/AdminChartPrimitives';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Plus,
  Palette,
  Globe,
  Sparkles,
  Loader2,
  ShieldCheck,
  Search,
  Image as ImageIcon,
  ExternalLink,
  Layers,
  FolderOpen,
} from 'lucide-react';
import { DEFAULT_BRAND_SETTINGS, DEFAULT_THEME } from '@/lib/experience/defaults';
import { applyLayoutPresetToSections } from '@/lib/experience/presets';
import { isProtectedSystemRoutePath } from '@/lib/experience/workflow';
import type {
  ExperienceBrandSettingsRecord,
  ExperienceCampaignRecord,
  ExperiencePageRecord,
  ExperienceSectionRecord,
  ExperienceTemplateRecord,
  ExperienceThemeRecord,
  ExperienceWorkflowStatus,
  LandingLayoutPreset,
} from '@/lib/experience/types';
import { WorkflowToolbar, WORKFLOW_STATUS_CLASSES, WORKFLOW_STATUS_LABELS } from './WorkflowToolbar';
import { SectionListEditor } from './SectionListEditor';
import { LiveViewportPreview } from './LiveViewportPreview';
import { MediaAssetPickerDialog } from './MediaAssetPickerDialog';
import { SchemaUnavailableBanner } from './SchemaUnavailableBanner';

const CORE_PUBLIC_ROUTE_PRESETS: ReadonlyArray<{
  title: string;
  slug: string;
  routePath: string;
  pageType: 'home' | 'custom';
  summary: string;
}> = [
  {
    title: 'Menu Catalog Page',
    slug: 'menu-page',
    routePath: '/menu',
    pageType: 'custom',
    summary: 'Manage hero notices, highlights, and SEO metadata for /menu.',
  },
  {
    title: 'About Us & Craft Story',
    slug: 'about-page',
    routePath: '/about',
    pageType: 'custom',
    summary: 'Manage editorial blocks, mission highlights, and SEO metadata for /about.',
  },
  {
    title: 'Bulk & Custom Orders',
    slug: 'order-page',
    routePath: '/order',
    pageType: 'custom',
    summary: 'Manage ordering announcements, corporate banners, and SEO metadata for /order.',
  },
  {
    title: 'Customer Reviews Page',
    slug: 'reviews-page',
    routePath: '/reviews',
    pageType: 'custom',
    summary: 'Manage review page promotional banners and SEO metadata for /reviews.',
  },
  {
    title: 'Contact & Locations Page',
    slug: 'contact-page',
    routePath: '/contact',
    pageType: 'custom',
    summary: 'Manage Accra delivery notices, CTA bands, and SEO metadata for /contact.',
  },
];

interface PageStudioWorkspaceProps {
  mode: 'landing' | 'homepage' | 'pages';
  heading: string;
  subtitle: string;
}

function hydrateWorkingPage(page: ExperiencePageRecord): ExperiencePageRecord {
  if (page.hasUnpublishedDraft && page.draftPayload) {
    return {
      ...page,
      title: page.draftPayload.title,
      routePath: page.draftPayload.routePath,
      summary: page.draftPayload.summary,
      seoTitle: page.draftPayload.seoTitle,
      seoDescription: page.draftPayload.seoDescription,
      ogImageUrl: page.draftPayload.ogImageUrl,
      canonicalUrl: page.draftPayload.canonicalUrl,
      keywords: page.draftPayload.keywords,
      themeId: page.draftPayload.themeId,
      layoutPreset: page.draftPayload.layoutPreset,
      requiresHighImpactApproval: page.draftPayload.requiresHighImpactApproval,
      sections: page.draftPayload.sections,
    };
  }
  return page;
}

export function PageStudioWorkspace({
  mode,
  heading,
  subtitle,
}: PageStudioWorkspaceProps) {
  const [pages, setPages] = React.useState<ExperiencePageRecord[]>([]);
  const [themes, setThemes] = React.useState<ExperienceThemeRecord[]>([]);
  const [templates, setTemplates] = React.useState<ExperienceTemplateRecord[]>([]);
  const [campaigns, setCampaigns] = React.useState<ExperienceCampaignRecord[]>([]);
  const [brand, setBrand] = React.useState<ExperienceBrandSettingsRecord>(DEFAULT_BRAND_SETTINGS);
  const [loading, setLoading] = React.useState(true);
  const [schemaReady, setSchemaReady] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const [, setSelectedPageId] = React.useState<string | null>(null);
  const [liveBaselinePage, setLiveBaselinePage] = React.useState<ExperiencePageRecord | null>(null);
  const [draftPage, setDraftPage] = React.useState<ExperiencePageRecord | null>(null);
  const [selectedSectionKey, setSelectedSectionKey] = React.useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = React.useState(false);
  const [inspectorTab, setInspectorTab] = React.useState<'sections' | 'seo'>('sections');
  const [reloadTick, setReloadTick] = React.useState(0);
  const [pageSearch, setPageSearch] = React.useState('');
  const [ogPickerOpen, setOgPickerOpen] = React.useState(false);
  const [initializingRoute, setInitializingRoute] = React.useState<string | null>(null);
  const [pendingTemplateId, setPendingTemplateId] = React.useState<string | null>(null);
  const templateQueryHandledRef = React.useRef(false);
  const [selectedBlueprintId, setSelectedBlueprintId] = React.useState('');

  // Create page dialog (for Page Manager mode)
  const [createOpen, setCreateOpen] = React.useState(false);
  const [creating, setCreating] = React.useState(false);
  const [newPageForm, setNewPageForm] = React.useState({
    title: '',
    slug: '',
    routePath: '/collections/',
    summary: '',
    seoTitle: '',
    seoDescription: '',
    templateId: '',
  });

  const applyWorkspacePayload = React.useCallback(
    (
      pagesJson: { pages?: ExperiencePageRecord[]; schemaReady?: boolean },
      themesJson: { themes?: ExperienceThemeRecord[] },
      tplJson: { templates?: ExperienceTemplateRecord[] },
      campJson: { campaigns?: ExperienceCampaignRecord[] },
      brandJson: { brand?: ExperienceBrandSettingsRecord }
    ) => {
      const list = Array.isArray(pagesJson.pages) ? pagesJson.pages : [];
      setPages(list);
      setSchemaReady(pagesJson.schemaReady !== false);
      setThemes(Array.isArray(themesJson.themes) ? themesJson.themes : []);
      setTemplates(Array.isArray(tplJson.templates) ? tplJson.templates : []);
      setCampaigns(Array.isArray(campJson.campaigns) ? campJson.campaigns : []);
      if (brandJson.brand) setBrand(brandJson.brand);

      setSelectedPageId((prevId) => {
        const preferred =
          (prevId && list.find((p) => p.id === prevId)) ||
          (mode === 'landing' || mode === 'homepage'
            ? list.find((p) => p.routePath === '/' || p.pageType === 'landing') ?? list[0]
            : list[0]);

        if (preferred) {
          setLiveBaselinePage(preferred);
          const working = hydrateWorkingPage(preferred);
          setDraftPage(working);
          const defaultSec =
            mode === 'homepage'
              ? working.sections.find((s) => s.sectionType !== 'hero') ?? working.sections[0]
              : working.sections[0];
          setSelectedSectionKey((prevKey) =>
            prevKey && working.sections.some((s) => s.sectionKey === prevKey)
              ? prevKey
              : defaultSec?.sectionKey ?? null
          );
          return preferred.id;
        }
        setLiveBaselinePage(null);
        setDraftPage(null);
        return null;
      });
      setHasUnsavedChanges(false);
    },
    [mode]
  );

  React.useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch('/api/admin/experience/pages', { cache: 'no-store' }),
      fetch('/api/admin/experience/themes', { cache: 'no-store' }),
      fetch('/api/admin/experience/templates', { cache: 'no-store' }),
      fetch('/api/admin/experience/campaigns', { cache: 'no-store' }),
      fetch('/api/admin/experience/brand', { cache: 'no-store' }),
    ])
      .then(async ([pagesRes, themesRes, tplRes, campRes, brandRes]) => {
        if (!pagesRes.ok) throw new Error('Unable to load experience pages');
        const pagesJson = (await pagesRes.json()) as {
          pages?: ExperiencePageRecord[];
          schemaReady?: boolean;
        };
        const themesJson = themesRes.ok
          ? ((await themesRes.json()) as { themes?: ExperienceThemeRecord[] })
          : { themes: [] };
        const tplJson = tplRes.ok
          ? ((await tplRes.json()) as { templates?: ExperienceTemplateRecord[] })
          : { templates: [] };
        const campJson = campRes.ok
          ? ((await campRes.json()) as { campaigns?: ExperienceCampaignRecord[] })
          : { campaigns: [] };
        const brandJson = brandRes.ok
          ? ((await brandRes.json()) as { brand?: ExperienceBrandSettingsRecord })
          : {};
        if (!cancelled) {
          applyWorkspacePayload(pagesJson, themesJson, tplJson, campJson, brandJson);
          if (!templateQueryHandledRef.current && typeof window !== 'undefined') {
            templateQueryHandledRef.current = true;
            const tid = new URLSearchParams(window.location.search).get('templateId');
            if (tid) setPendingTemplateId(tid);
          }
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load studio workspace.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [applyWorkspacePayload, reloadTick]);

  const applyTemplateBlueprintToDraft = (tpl: ExperienceTemplateRecord) => {
    if (!draftPage) return;
    const byKey = new Map(draftPage.sections.map((s) => [s.sectionKey, s]));
    const nowIso = new Date().toISOString();
    const mappedSections: ExperienceSectionRecord[] = tpl.sectionsBlueprint.map((item, idx) => {
      const existing = byKey.get(item.sectionKey);
      if (existing) {
        return {
          ...existing,
          title: item.title || existing.title,
          isVisible: item.isVisible,
          sortOrder: idx,
          content:
            item.content && Object.keys(item.content).length > 0
              ? { ...existing.content, ...item.content }
              : existing.content,
          motionConfig:
            item.motionConfig && Object.keys(item.motionConfig).length > 0
              ? { ...existing.motionConfig, ...item.motionConfig }
              : existing.motionConfig,
        };
      }
      return {
        id: `${draftPage.id}-tpl-${item.sectionKey}-${idx}`,
        pageId: draftPage.id,
        sectionKey: item.sectionKey,
        sectionType: item.sectionType,
        title: item.title,
        sortOrder: idx,
        isVisible: item.isVisible,
        status: 'draft',
        scheduledPublishAt: null,
        expiresAt: null,
        archivedAt: null,
        content: item.content ?? {},
        motionConfig: item.motionConfig ?? { entrancePreset: 'subtle' },
        createdAt: nowIso,
        updatedAt: nowIso,
      };
    });

    const recommendedTheme = tpl.recommendedThemeSlug
      ? themes.find(
          (t) => t.seasonTag === tpl.recommendedThemeSlug || t.slug === tpl.recommendedThemeSlug
        )
      : null;

    setDraftPage({
      ...draftPage,
      sections: mappedSections,
      themeId: recommendedTheme ? recommendedTheme.id : draftPage.themeId,
    });
    setSelectedSectionKey(mappedSections[0]?.sectionKey ?? null);
    setHasUnsavedChanges(true);
    setPendingTemplateId(null);
  };

  const loadWorkspace = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    setReloadTick((t) => t + 1);
  }, []);

  const selectPage = (page: ExperiencePageRecord) => {
    setSelectedPageId(page.id);
    setLiveBaselinePage(page);
    const working = hydrateWorkingPage(page);
    setDraftPage(working);
    setSelectedSectionKey(working.sections[0]?.sectionKey ?? null);
    setHasUnsavedChanges(false);
  };

  const handleSectionsChange = (nextSections: ExperienceSectionRecord[]) => {
    if (!draftPage) return;
    setDraftPage({ ...draftPage, sections: nextSections });
    setHasUnsavedChanges(true);
  };

  const handleLayoutPresetSelect = (presetId: LandingLayoutPreset) => {
    if (!draftPage) return;
    const updatedSections = applyLayoutPresetToSections(presetId, draftPage.sections);
    setDraftPage({
      ...draftPage,
      layoutPreset: presetId,
      sections: updatedSections,
    });
    setHasUnsavedChanges(true);
  };

  const modifiedKeys = React.useMemo(() => {
    const dirty = new Set<string>();
    if (!draftPage || !liveBaselinePage) return dirty;
    const baseByKey = new Map(
      liveBaselinePage.sections.map((s) => [s.sectionKey, s])
    );
    for (const sec of draftPage.sections) {
      const orig = baseByKey.get(sec.sectionKey);
      if (
        !orig ||
        orig.sortOrder !== sec.sortOrder ||
        orig.isVisible !== sec.isVisible ||
        orig.status !== sec.status ||
        orig.title !== sec.title ||
        JSON.stringify(orig.content) !== JSON.stringify(sec.content) ||
        JSON.stringify(orig.motionConfig) !== JSON.stringify(sec.motionConfig)
      ) {
        dirty.add(sec.sectionKey);
      }
    }
    return dirty;
  }, [draftPage, liveBaselinePage]);

  const saveDraft = async (changeSummary?: string): Promise<boolean> => {
    if (!draftPage) return false;
    if (isProtectedSystemRoutePath(draftPage.routePath)) {
      setError(
        `Protected system/checkout/auth route "${draftPage.routePath}" cannot be saved by the CMS.`
      );
      return false;
    }
    setSaving(true);
    setError(null);
    try {
      const metaRes = await fetch(`/api/admin/experience/pages/${draftPage.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: draftPage.title,
          routePath: draftPage.routePath,
          layoutPreset: draftPage.layoutPreset,
          summary: draftPage.summary,
          seoTitle: draftPage.seoTitle,
          seoDescription: draftPage.seoDescription,
          ogImageUrl: draftPage.ogImageUrl,
          canonicalUrl: draftPage.canonicalUrl,
          themeId: draftPage.themeId,
          keywords: draftPage.keywords,
          ...(changeSummary ? { changeSummary } : {}),
        }),
      });
      const metaJson = (await metaRes.json().catch(() => ({}))) as { error?: string };
      if (!metaRes.ok) {
        setError(metaJson.error ?? 'Failed to save page settings.');
        return false;
      }

      const secRes = await fetch(`/api/admin/experience/pages/${draftPage.id}/sections`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(changeSummary ? { changeSummary } : {}),
          sections: draftPage.sections.map((s, idx) => ({
            id: /^[0-9a-f-]{36}$/i.test(s.id) ? s.id : undefined,
            sectionKey: s.sectionKey,
            sectionType: s.sectionType,
            title: s.title,
            sortOrder: idx + 1,
            isVisible: s.isVisible,
            status: s.status,
            scheduledPublishAt: s.scheduledPublishAt,
            expiresAt: s.expiresAt,
            archivedAt: s.archivedAt,
            content: s.content,
            motionConfig: s.motionConfig,
          })),
        }),
      });

      const secJson = (await secRes.json().catch(() => ({}))) as {
        page?: ExperiencePageRecord;
        error?: string;
      };
      if (!secRes.ok) {
        setError(secJson.error ?? 'Failed to save section changes.');
        return false;
      }

      setHasUnsavedChanges(false);
      await loadWorkspace();
      return true;
    } finally {
      setSaving(false);
    }
  };

  const handleCreatePage = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isProtectedSystemRoutePath(newPageForm.routePath)) {
      setError(
        `Protected system, checkout, authentication, admin, payment, or legal route "${newPageForm.routePath}" cannot be overridden.`
      );
      return;
    }
    setCreating(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/experience/pages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newPageForm.title,
          slug: newPageForm.slug || newPageForm.title,
          routePath: newPageForm.routePath,
          pageType: 'custom',
          summary: newPageForm.summary,
          seoTitle: newPageForm.seoTitle || newPageForm.title,
          seoDescription: newPageForm.seoDescription || newPageForm.summary,
          templateId: newPageForm.templateId || null,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        page?: ExperiencePageRecord;
        error?: string;
      };
      if (!res.ok || !body.page) {
        setError(body.error ?? 'Unable to create page.');
        return;
      }
      setCreateOpen(false);
      setNewPageForm({
        title: '',
        slug: '',
        routePath: '/collections/',
        summary: '',
        seoTitle: '',
        seoDescription: '',
        templateId: '',
      });
      setSelectedPageId(body.page.id);
      await loadWorkspace();
    } finally {
      setCreating(false);
    }
  };

  const handleInitializeCoreRoute = async (
    preset: (typeof CORE_PUBLIC_ROUTE_PRESETS)[number]
  ) => {
    setInitializingRoute(preset.routePath);
    setError(null);
    try {
      const res = await fetch('/api/admin/experience/pages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: preset.title,
          slug: preset.slug,
          routePath: preset.routePath,
          pageType: preset.pageType,
          summary: preset.summary,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        page?: ExperiencePageRecord;
        error?: string;
      };
      if (!res.ok || !body.page) {
        setError(body.error ?? `Unable to initialize ${preset.routePath}`);
        return;
      }
      setSelectedPageId(body.page.id);
      await loadWorkspace();
    } finally {
      setInitializingRoute(null);
    }
  };

  const previewTheme =
    (draftPage?.themeId && themes.find((t) => t.id === draftPage.themeId)) ||
    themes.find((t) => t.isActive) ||
    DEFAULT_THEME;

  const filteredPages = React.useMemo(() => {
    const q = pageSearch.trim().toLowerCase();
    if (!q) return pages;
    return pages.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.routePath.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q)
    );
  }, [pages, pageSearch]);

  const uninitializedCoreRoutes = React.useMemo(
    () =>
      CORE_PUBLIC_ROUTE_PRESETS.filter(
        (preset) => !pages.some((p) => p.routePath === preset.routePath)
      ),
    [pages]
  );

  const workingWorkflowStatus: ExperienceWorkflowStatus =
    liveBaselinePage &&
    liveBaselinePage.status === 'published' &&
    (liveBaselinePage.hasUnpublishedDraft || hasUnsavedChanges)
      ? liveBaselinePage.draftStatus === 'none'
        ? 'draft'
        : liveBaselinePage.draftStatus
      : liveBaselinePage?.status ?? 'draft';

  return (
    <AdminPageShell
      placeholder={mode === 'pages' ? 'Search pages or routes...' : 'Search pages or sections...'}
      onSearch={mode === 'pages' ? setPageSearch : undefined}
    >
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-7xl space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#84cc16]/30 bg-[#84cc16]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#d9f99d]">
                <Sparkles className="h-3 w-3" />
                Experience Management
              </div>
              <h1 className="mt-2 font-serif text-2xl font-bold text-white sm:text-3xl">
                {heading}
              </h1>
              <p className="mt-1 max-w-2xl text-xs text-neutral-400 sm:text-sm">
                {subtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/admin/experience/themes"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 text-[11px] font-semibold text-neutral-200 transition hover:border-[#84cc16]/50 hover:text-white"
              >
                <Palette className="h-3.5 w-3.5 text-[#a3e635]" />
                Theme Manager
              </Link>
              <Link
                href="/admin/experience/templates"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 text-[11px] font-semibold text-neutral-200 transition hover:border-[#84cc16]/50 hover:text-white"
              >
                <Layers className="h-3.5 w-3.5 text-[#a3e635]" />
                Templates
              </Link>
              <Link
                href="/admin/experience/assets"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 text-[11px] font-semibold text-neutral-200 transition hover:border-[#84cc16]/50 hover:text-white"
              >
                <FolderOpen className="h-3.5 w-3.5 text-[#a3e635]" />
                Asset Library
              </Link>
              {mode === 'pages' && (
                <Button type="button" variant="lime" size="sm" onClick={() => setCreateOpen(true)}>
                  <Plus className="mr-1.5 h-4 w-4" />
                  New Page Draft
                </Button>
              )}
            </div>
          </div>

          <SchemaUnavailableBanner
            visible={!schemaReady}
            moduleName={heading}
            migrationHint="0028, 0029 & 0037"
          />

          <AdminErrorBanner message={error} onRetry={loadWorkspace} />

          {/* Page Manager Overview Directory & Route Protection Shield */}
          {mode === 'pages' && schemaReady && (
            <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0b0b0d] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neutral-200">
                  <ShieldCheck className="h-4 w-4 text-[#a3e635]" />
                  Managed Public Pages ({filteredPages.length} of {pages.length})
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-neutral-500" />
                  <Input
                    value={pageSearch}
                    onChange={(e) => setPageSearch(e.target.value)}
                    placeholder="Filter pages or slugs..."
                    className="h-8 border-white/15 bg-[#050508] pl-8 text-xs text-white"
                  />
                </div>
              </div>

              <p className="text-[11px] text-neutral-400">
                System &amp; sensitive route shield active: <code>/checkout</code>, <code>/login</code>, <code>/auth/*</code>, <code>/admin/*</code>, <code>/account</code>, <code>/orders</code>, <code>/privacy-policy</code>, <code>/terms-of-service</code>, and <code>/api/*</code> cannot be overridden.
              </p>

              {uninitializedCoreRoutes.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-[#060608] p-2.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                    Connect Core Public Pages:
                  </span>
                  {uninitializedCoreRoutes.map((preset) => (
                    <Button
                      key={preset.routePath}
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={initializingRoute === preset.routePath}
                      onClick={() => void handleInitializeCoreRoute(preset)}
                      className="h-7 border-white/15 bg-white/5 px-2.5 text-[11px] text-neutral-200"
                    >
                      {initializingRoute === preset.routePath ? (
                        <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                      ) : (
                        <Plus className="mr-1 h-3 w-3" />
                      )}
                      {preset.routePath}
                    </Button>
                  ))}
                </div>
              )}

              {filteredPages.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[620px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-white/10 text-[10px] uppercase tracking-wider text-neutral-500">
                        <th className="py-2 pr-3">Page</th>
                        <th className="py-2 pr-3">URL Path</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2 pr-3">SEO</th>
                        <th className="py-2 pr-3">Version</th>
                        <th className="py-2 text-right">Updated</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {filteredPages.map((pg) => {
                        const selected = draftPage?.id === pg.id;
                        return (
                          <tr
                            key={pg.id}
                            onClick={() => selectPage(pg)}
                            className={`cursor-pointer transition ${
                              selected ? 'bg-[#84cc16]/10' : 'hover:bg-white/[0.03]'
                            }`}
                          >
                            <td className="py-2.5 pr-3 font-semibold text-white">
                              {pg.title}
                            </td>
                            <td className="py-2.5 pr-3 font-mono text-[11px] text-neutral-300">
                              {pg.routePath}
                            </td>
                            <td className="py-2.5 pr-3">
                              <span
                                className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${WORKFLOW_STATUS_CLASSES[pg.status]}`}
                              >
                                {WORKFLOW_STATUS_LABELS[pg.status]}
                              </span>
                            </td>
                            <td className="py-2.5 pr-3 text-[11px] text-neutral-400">
                              {pg.seoTitle && pg.seoDescription ? 'Configured' : 'Needs Meta'}
                            </td>
                            <td className="py-2.5 pr-3 font-mono text-[11px] text-neutral-300">
                              v{pg.currentVersion}
                            </td>
                            <td className="py-2.5 text-right text-[11px] text-neutral-400">
                              {new Date(pg.updatedAt).toLocaleDateString()}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Route Target Selector */}
          {pages.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-[#0b0b0d] p-3">
              <span className="px-1 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                Active Website Route:
              </span>
              {pages.map((page) => {
                const active = draftPage?.id === page.id;
                return (
                  <button
                    key={page.id}
                    type="button"
                    onClick={() => selectPage(page)}
                    className={`inline-flex min-h-[36px] items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-[#84cc16]/55 bg-[#84cc16]/15 text-white'
                        : 'border-white/10 bg-[#060608] text-neutral-300 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    <span>{page.title}</span>
                    <span className="font-mono text-[10px] text-neutral-400">
                      {page.routePath}
                    </span>
                    <span
                      className={`rounded-full border px-1.5 py-0.5 text-[9px] uppercase ${WORKFLOW_STATUS_CLASSES[page.status]}`}
                    >
                      {WORKFLOW_STATUS_LABELS[page.status]}
                    </span>
                    {page.hasUnpublishedDraft && (
                      <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[9px] text-sky-200">
                        Draft Pending
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center rounded-2xl border border-white/10 bg-[#0b0b0d] py-16 text-xs text-neutral-400">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading studio workspace...
            </div>
          ) : !draftPage || !liveBaselinePage ? (
            <div className="rounded-2xl border border-dashed border-white/15 bg-[#0b0b0d] p-10 text-center text-xs text-neutral-400">
              No editable pages found in the database yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              {/* Left Editor Pane */}
              <div className="space-y-4 xl:col-span-6">
                <div className="flex gap-2 rounded-xl border border-white/10 bg-[#0b0b0d] p-1">
                  <button
                    type="button"
                    onClick={() => setInspectorTab('sections')}
                    className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                      inspectorTab === 'sections'
                        ? 'bg-white text-black'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    Visual Builder &amp; Motion
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectorTab('seo')}
                    className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                      inspectorTab === 'seo'
                        ? 'bg-white text-black'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    SEO, Theme &amp; Meta
                  </button>
                </div>

                {inspectorTab === 'sections' ? (
                  <div className="space-y-4">
                    {pendingTemplateId &&
                      (() => {
                        const incomingTpl = templates.find((t) => t.id === pendingTemplateId);
                        if (!incomingTpl) return null;
                        return (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#84cc16]/45 bg-[#84cc16]/10 px-3 py-2.5 text-xs">
                            <span className="text-[#d9f99d]">
                              Template queued: <strong>{incomingTpl.name}</strong> ({incomingTpl.sectionsBlueprint.length} blocks)
                            </span>
                            <div className="flex gap-2">
                              <Button
                                type="button"
                                size="sm"
                                variant="lime"
                                onClick={() => applyTemplateBlueprintToDraft(incomingTpl)}
                                className="h-7 text-[11px]"
                              >
                                Apply Blueprint to Draft
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => setPendingTemplateId(null)}
                                className="h-7 text-[11px]"
                              >
                                Dismiss
                              </Button>
                            </div>
                          </div>
                        );
                      })()}

                    {templates.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-[#0b0b0d] px-3 py-2">
                        <Layers className="h-3.5 w-3.5 text-[#a3e635]" />
                        <span className="text-[11px] font-semibold text-neutral-300">
                          Apply Template Blueprint:
                        </span>
                        <select
                          value={selectedBlueprintId}
                          onChange={(e) => setSelectedBlueprintId(e.target.value)}
                          className="h-8 flex-1 rounded-md border border-white/15 bg-[#050508] px-2 text-xs text-white"
                        >
                          <option value="">Choose a reusable blueprint...</option>
                          {templates
                            .filter((t) => !t.isArchived)
                            .map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name} ({t.category.replace(/_/g, ' ')})
                              </option>
                            ))}
                        </select>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={!selectedBlueprintId}
                          onClick={() => {
                            const found = templates.find((t) => t.id === selectedBlueprintId);
                            if (found) applyTemplateBlueprintToDraft(found);
                          }}
                          className="h-8 border-white/15 bg-white/5 text-[11px] text-white"
                        >
                          Apply
                        </Button>
                      </div>
                    )}

                    <SectionListEditor
                      sections={draftPage.sections}
                      layoutPreset={draftPage.layoutPreset}
                      selectedKey={selectedSectionKey}
                      modifiedKeys={modifiedKeys}
                      onSelectKey={setSelectedSectionKey}
                      onSelectLayoutPreset={handleLayoutPresetSelect}
                      onChange={handleSectionsChange}
                    />
                  </div>
                ) : (
                  <div className="space-y-4 rounded-2xl border border-white/10 bg-[#0b0b0d] p-4">
                    <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2 text-xs font-bold uppercase tracking-wider text-neutral-300">
                      <span className="flex items-center gap-2">
                        <Globe className="h-3.5 w-3.5 text-[#a3e635]" />
                        Page Identity &amp; Search Engine Metadata
                      </span>
                      {liveBaselinePage.status === 'published' && (
                        <a
                          href={draftPage.routePath}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#a3e635] hover:underline"
                        >
                          Open Live URL
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-neutral-300">Page Name / Title</Label>
                      <Input
                        value={draftPage.title}
                        onChange={(e) => {
                          setDraftPage({ ...draftPage, title: e.target.value });
                          setHasUnsavedChanges(true);
                        }}
                        className="border-white/15 bg-[#050508] text-xs text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-neutral-300">
                        Public Page URL / Route Path{' '}
                        {draftPage.routePath === '/' && '(Locked Root Route)'}
                      </Label>
                      <Input
                        value={draftPage.routePath}
                        disabled={draftPage.routePath === '/' || draftPage.pageType !== 'custom'}
                        onChange={(e) => {
                          setDraftPage({ ...draftPage, routePath: e.target.value });
                          setHasUnsavedChanges(true);
                        }}
                        className="border-white/15 bg-[#050508] font-mono text-xs text-white disabled:opacity-60"
                      />
                      {draftPage.routePath !== '/' &&
                        isProtectedSystemRoutePath(draftPage.routePath) && (
                          <p className="text-[11px] text-red-300">
                            Protected system, checkout, auth, admin, or legal paths are disallowed.
                          </p>
                        )}
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-neutral-300">Page Summary / Main Intro</Label>
                      <Textarea
                        rows={2}
                        value={draftPage.summary}
                        onChange={(e) => {
                          setDraftPage({ ...draftPage, summary: e.target.value });
                          setHasUnsavedChanges(true);
                        }}
                        className="border-white/15 bg-[#050508] text-xs text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <Label className="text-xs text-neutral-300">SEO Title</Label>
                        <span className="text-[10px] text-neutral-500">
                          {draftPage.seoTitle.length}/160
                        </span>
                      </div>
                      <Input
                        value={draftPage.seoTitle}
                        onChange={(e) => {
                          setDraftPage({ ...draftPage, seoTitle: e.target.value });
                          setHasUnsavedChanges(true);
                        }}
                        className="border-white/15 bg-[#050508] text-xs text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <Label className="text-xs text-neutral-300">Meta Description</Label>
                        <span className="text-[10px] text-neutral-500">
                          {draftPage.seoDescription.length}/320
                        </span>
                      </div>
                      <Textarea
                        rows={3}
                        value={draftPage.seoDescription}
                        onChange={(e) => {
                          setDraftPage({ ...draftPage, seoDescription: e.target.value });
                          setHasUnsavedChanges(true);
                        }}
                        className="border-white/15 bg-[#050508] text-xs text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-neutral-300">OpenGraph / Social Share Image</Label>
                      <div className="flex gap-2">
                        <Input
                          value={draftPage.ogImageUrl ?? ''}
                          onChange={(e) => {
                            setDraftPage({
                              ...draftPage,
                              ogImageUrl: e.target.value || null,
                            });
                            setHasUnsavedChanges(true);
                          }}
                          placeholder="/opengraph-image"
                          className="flex-1 border-white/15 bg-[#050508] text-xs text-white"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setOgPickerOpen(true)}
                          className="border-white/15 bg-white/5 text-xs text-white"
                        >
                          <ImageIcon className="mr-1.5 h-3.5 w-3.5" />
                          Pick Image
                        </Button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label className="text-xs text-neutral-300">Canonical Path / URL</Label>
                        <Input
                          value={draftPage.canonicalUrl ?? ''}
                          onChange={(e) => {
                            setDraftPage({
                              ...draftPage,
                              canonicalUrl: e.target.value || null,
                            });
                            setHasUnsavedChanges(true);
                          }}
                          placeholder={draftPage.routePath}
                          className="border-white/15 bg-[#050508] text-xs text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-neutral-300">SEO Keywords</Label>
                        <Input
                          value={draftPage.keywords.join(', ')}
                          onChange={(e) => {
                            const nextKeywords = e.target.value
                              .split(',')
                              .map((k) => k.trim())
                              .filter(Boolean);
                            setDraftPage({ ...draftPage, keywords: nextKeywords });
                            setHasUnsavedChanges(true);
                          }}
                          placeholder="cold-pressed juice, Accra, Ghana"
                          className="border-white/15 bg-[#050508] text-xs text-white"
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <Label className="flex items-center gap-1.5 text-xs text-neutral-300">
                          <Palette className="h-3.5 w-3.5 text-[#a3e635]" />
                          Assigned Theme Override
                        </Label>
                        <Link
                          href="/admin/experience/themes"
                          className="text-[11px] font-semibold text-[#a3e635] hover:underline"
                        >
                          Manage Themes
                        </Link>
                      </div>
                      <select
                        value={draftPage.themeId ?? ''}
                        onChange={(e) => {
                          setDraftPage({
                            ...draftPage,
                            themeId: e.target.value || null,
                          });
                          setHasUnsavedChanges(true);
                        }}
                        className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
                      >
                        <option value="">Use Global Active Theme</option>
                        {themes.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name} ({WORKFLOW_STATUS_LABELS[t.status]})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {/* Right Preview + Workflow Column */}
              <div className="space-y-4 xl:col-span-6">
                <WorkflowToolbar
                  entityType="page"
                  entityId={draftPage.id}
                  entityTitle={draftPage.title}
                  status={workingWorkflowStatus}
                  reviewStage={liveBaselinePage.reviewStage ?? 'none'}
                  publishedLiveStatus={liveBaselinePage.status}
                  hasUnpublishedDraft={liveBaselinePage.hasUnpublishedDraft}
                  version={draftPage.currentVersion}
                  highImpact={
                    draftPage.requiresHighImpactApproval || draftPage.routePath === '/'
                  }
                  hasUnsavedChanges={hasUnsavedChanges}
                  saving={saving}
                  scheduledPublishAt={
                    liveBaselinePage.hasUnpublishedDraft
                      ? liveBaselinePage.draftScheduledPublishAt
                      : draftPage.scheduledPublishAt
                  }
                  expiresAt={
                    liveBaselinePage.hasUnpublishedDraft
                      ? liveBaselinePage.draftExpiresAt
                      : draftPage.expiresAt
                  }
                  approvedAt={
                    liveBaselinePage.hasUnpublishedDraft
                      ? liveBaselinePage.draftApprovedAt
                      : liveBaselinePage.approvedAt
                  }
                  publishedAt={liveBaselinePage.publishedAt}
                  liveUrlPath={liveBaselinePage.routePath}
                  onSaveDraft={saveDraft}
                  onWorkflowUpdated={loadWorkspace}
                  onError={setError}
                />

                <LiveViewportPreview
                  sections={draftPage.sections}
                  publishedSections={liveBaselinePage.sections}
                  layoutPreset={draftPage.layoutPreset}
                  publishedLayoutPreset={liveBaselinePage.layoutPreset}
                  themeTokens={previewTheme.tokens}
                  brand={brand}
                  banners={campaigns}
                  pageTitle={`${draftPage.title} (${draftPage.routePath})`}
                  hasUnsavedChanges={hasUnsavedChanges}
                  hasUnpublishedDraft={liveBaselinePage.hasUnpublishedDraft}
                  modifiedKeys={modifiedKeys}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* New Custom Page Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="border-white/15 bg-[#101014] text-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-white">
              Create Experience Page Draft
            </DialogTitle>
            <DialogDescription className="text-xs text-neutral-400">
              Start a structured page from a BRIELLE template or blank stack.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreatePage} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs text-neutral-300">Page Title</Label>
              <Input
                required
                value={newPageForm.title}
                onChange={(e) =>
                  setNewPageForm((prev) => ({
                    ...prev,
                    title: e.target.value,
                    slug: prev.slug || e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
                  }))
                }
                placeholder="Summer Tropical Cleanse"
                className="border-white/15 bg-[#050508] text-xs text-white"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-neutral-300">Route Path</Label>
              <Input
                required
                value={newPageForm.routePath}
                onChange={(e) => setNewPageForm({ ...newPageForm, routePath: e.target.value })}
                placeholder="/collections/summer-cleanse"
                className="border-white/15 bg-[#050508] text-xs text-white"
              />
              {isProtectedSystemRoutePath(newPageForm.routePath) && (
                <p className="text-[11px] text-red-300">
                  Protected checkout, login, auth, admin, and legal routes are blocked.
                </p>
              )}
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-neutral-300">SEO Title</Label>
              <Input
                value={newPageForm.seoTitle}
                onChange={(e) => setNewPageForm({ ...newPageForm, seoTitle: e.target.value })}
                placeholder="Optional search engine headline"
                className="border-white/15 bg-[#050508] text-xs text-white"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-neutral-300">Starter Template</Label>
              <select
                value={newPageForm.templateId}
                onChange={(e) => setNewPageForm({ ...newPageForm, templateId: e.target.value })}
                className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
              >
                <option value="">Standard Hero + CTA</option>
                {templates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name} ({tpl.category})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-neutral-300">Summary</Label>
              <Textarea
                rows={2}
                value={newPageForm.summary}
                onChange={(e) => setNewPageForm({ ...newPageForm, summary: e.target.value })}
                className="border-white/15 bg-[#050508] text-xs text-white"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="lime" disabled={creating}>
                {creating && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                Create Draft
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      <MediaAssetPickerDialog
        open={ogPickerOpen}
        onOpenChange={setOgPickerOpen}
        acceptKind="image"
        defaultCategory="brand"
        onSelect={({ url }) => {
          if (!draftPage) return;
          setDraftPage({ ...draftPage, ogImageUrl: url });
          setHasUnsavedChanges(true);
        }}
      />
    </AdminPageShell>
  );
}
