'use client';

import * as React from 'react';
import {
  CalendarClock,
  Check,
  Copy,
  Image as ImageIcon,
  Layers,
  Loader2,
  Palette,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { AdminPageShell } from '@/components/layout/AdminPageShell';
import {
  AdminConfirmDialog,
  AdminErrorBanner,
} from '@/components/analytics/AdminChartPrimitives';
import { SchemaUnavailableBanner } from './SchemaUnavailableBanner';
import { AdminReauthDialog } from '@/components/auth/AdminReauthDialog';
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
import { DEFAULT_THEME } from '@/lib/experience/defaults';
import {
  EVENT_THEME_STARTERS,
  THEME_CATEGORY_LABELS,
  type EventThemeStarter,
} from '@/lib/experience/theme-priority';
import { SUPPORTED_TIMEZONES } from '@/lib/experience/social-capabilities';
import {
  THEME_CATEGORIES,
  THEME_PRIORITY_TIERS,
  type ExperienceThemeCategory,
  type ExperienceThemePriorityTier,
  type ExperienceThemeRecord,
} from '@/lib/experience/types';
import {
  WorkflowToolbar,
  WORKFLOW_STATUS_CLASSES,
  WORKFLOW_STATUS_LABELS,
} from './WorkflowToolbar';
import { MediaAssetPickerDialog } from './MediaAssetPickerDialog';
import { ThemePreviewStage } from './ThemePreviewStage';

function toEditableTheme(theme: ExperienceThemeRecord): ExperienceThemeRecord {
  if (!theme.draftPayload) return theme;
  return {
    ...theme,
    name: theme.draftPayload.name ?? theme.name,
    description: theme.draftPayload.description ?? theme.description,
    themeCategory: theme.draftPayload.themeCategory ?? theme.themeCategory,
    eventName: theme.draftPayload.eventName ?? theme.eventName,
    priorityTier: theme.draftPayload.priorityTier ?? theme.priorityTier,
    priorityOrder: theme.draftPayload.priorityOrder ?? theme.priorityOrder,
    isSeasonal: theme.draftPayload.isSeasonal ?? theme.isSeasonal,
    seasonTag: theme.draftPayload.seasonTag ?? theme.seasonTag,
    timezone: theme.draftPayload.timezone ?? theme.timezone,
    autoActivate: theme.draftPayload.autoActivate ?? theme.autoActivate,
    tokens: theme.draftPayload.tokens ?? theme.tokens,
    motionPreset: theme.draftPayload.motionPreset ?? theme.motionPreset,
    seasonalConfig: theme.draftPayload.seasonalConfig ?? theme.seasonalConfig,
  };
}

export function ThemeStudioWorkspace() {
  const [themes, setThemes] = React.useState<ExperienceThemeRecord[]>([]);
  const [categoryFilter, setCategoryFilter] = React.useState<'all' | ExperienceThemeCategory>('all');
  const pendingSelectIdRef = React.useRef<string | null>(null);
  const [draft, setDraft] = React.useState<ExperienceThemeRecord | null>(null);
  const [hasUnsaved, setHasUnsaved] = React.useState(false);
  const [schemaReady, setSchemaReady] = React.useState(true);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [reloadTick, setReloadTick] = React.useState(0);

  // Create Event / Starter Modal
  const [createOpen, setCreateOpen] = React.useState(false);
  const [customEventName, setCustomEventName] = React.useState('');
  const [customCategory, setCustomCategory] =
    React.useState<ExperienceThemeCategory>('custom_event');

  const [mediaTarget, setMediaTarget] = React.useState<'image' | 'video' | 'poster' | null>(null);
  const [confirmAction, setConfirmAction] = React.useState<
    null | 'activate' | 'deactivate' | 'restore_default'
  >(null);
  const [reauthOpen, setReauthOpen] = React.useState(false);
  const [reauthLabel, setReauthLabel] = React.useState('modify active storefront theme');
  const pendingFnRef = React.useRef<(() => Promise<void>) | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/experience/themes', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) throw new Error('Unable to load Theme & Seasonal Manager');
        return (await res.json()) as {
          themes?: ExperienceThemeRecord[];
          schemaReady?: boolean;
        };
      })
      .then((body) => {
        if (cancelled) return;
        const list = Array.isArray(body.themes) ? body.themes : [];
        setSchemaReady(body.schemaReady !== false);
        setThemes(list);
        setDraft((prev) => {
          const wanted = pendingSelectIdRef.current ?? prev?.id;
          pendingSelectIdRef.current = null;
          const next =
            (wanted && list.find((t) => t.id === wanted)) ||
            list.find((t) => t.isActive) ||
            list[0] ||
            null;
          return next ? toEditableTheme(next) : null;
        });
        setHasUnsaved(false);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load themes.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const loadThemes = React.useCallback(async () => {
    setError(null);
    setReloadTick((t) => t + 1);
  }, []);

  const baselineDefaultTheme = React.useMemo(
    () =>
      themes.find((t) => t.isDefaultBrand || t.slug === 'brielle-obsidian-emerald') ??
      DEFAULT_THEME,
    [themes]
  );

  const visibleThemes = React.useMemo(
    () =>
      themes.filter((t) => categoryFilter === 'all' || t.themeCategory === categoryFilter),
    [themes, categoryFilter]
  );

  const createThemeFromBlueprint = async (starter?: EventThemeStarter) => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const suffix = Date.now().toString().slice(-4);
      const eventTitle =
        starter?.eventName || customEventName.trim() || `Custom Event ${suffix}`;
      const category = starter?.themeCategory || customCategory;
      const themeName = starter?.name || `${eventTitle} Theme`;
      const res = await fetch('/api/admin/experience/themes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: `${(starter?.id || eventTitle).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48)}-${suffix}`,
          name: themeName,
          description:
            starter?.description ||
            `Custom theme configuration created for ${eventTitle}.`,
          themeCategory: category,
          eventName: eventTitle,
          priorityTier: 'seasonal',
          priorityOrder: starter?.priorityOrder ?? 150,
          isSeasonal: category !== 'brand_default',
          seasonTag: starter?.seasonTag ?? category,
          timezone: 'Africa/Accra',
          autoActivate: true,
          tokens: starter?.tokens ?? DEFAULT_THEME.tokens,
          motionPreset: DEFAULT_THEME.motionPreset,
          seasonalConfig: starter?.seasonalConfig ?? DEFAULT_THEME.seasonalConfig,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        theme?: ExperienceThemeRecord;
        error?: string;
      };
      if (!res.ok || !body.theme) {
        setError(body.error ?? 'Failed to create event theme draft.');
        return;
      }
      pendingSelectIdRef.current = body.theme.id;
      setCreateOpen(false);
      setCustomEventName('');
      setNotice(`Created "${body.theme.name}" draft.`);
      await loadThemes();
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
      const res = await fetch(`/api/admin/experience/themes/${draft.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: draft.name,
          description: draft.description,
          themeCategory: draft.themeCategory,
          eventName: draft.eventName,
          priorityTier: draft.priorityTier,
          priorityOrder: draft.priorityOrder,
          isSeasonal: draft.isSeasonal,
          seasonTag: draft.seasonTag,
          timezone: draft.timezone,
          autoActivate: draft.autoActivate,
          tokens: draft.tokens,
          motionPreset: draft.motionPreset,
          seasonalConfig: draft.seasonalConfig,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(body.error ?? 'Failed to save theme draft.');
        return false;
      }
      setHasUnsaved(false);
      setNotice(
        draft.status === 'published'
          ? 'Saved changes to an isolated draft (public storefront remains untouched until approved & published).'
          : 'Saved theme draft.'
      );
      await loadThemes();
      return true;
    } finally {
      setSaving(false);
    }
  };

  const runSpecialPatch = async (
    theme: ExperienceThemeRecord,
    payload: Record<string, unknown>,
    actionLabel: string,
    selectDefaultOnDone = false
  ) => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/experience/themes/${theme.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = (await res.json().catch(() => ({}))) as {
        theme?: ExperienceThemeRecord;
        error?: string;
        code?: string;
      };
      if (res.status === 403 && body.code === 'REAUTH_REQUIRED') {
        setReauthLabel(actionLabel);
        pendingFnRef.current = async () => {
          await runSpecialPatch(theme, payload, actionLabel, selectDefaultOnDone);
        };
        setReauthOpen(true);
        return;
      }
      if (!res.ok) {
        setError(body.error ?? `Failed to ${actionLabel}.`);
        return;
      }
      if (body.theme && (selectDefaultOnDone || payload.duplicateTheme)) {
        pendingSelectIdRef.current = body.theme.id;
      }
      setNotice(`Completed: ${actionLabel}.`);
      await loadThemes();
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminPageShell placeholder="Search holiday, seasonal, or event themes...">
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-7xl space-y-6">
          {/* Header */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#84cc16]/30 bg-[#84cc16]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#d9f99d]">
                <Palette className="h-3 w-3" />
                Dynamic Themes &amp; Special Events
              </div>
              <h1 className="mt-2 font-serif text-2xl font-bold text-white sm:text-3xl">
                Theme &amp; Festive Experience Manager
              </h1>
              <p className="mt-1 max-w-3xl text-xs text-neutral-400 sm:text-sm">
                Design, schedule, preview, and govern public holiday, festive, commercial, brand, and custom event experiences while protecting BRIELLE&apos;s flagship identity, checkout readability, and version rollback history.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={saving}
                onClick={() => setConfirmAction('restore_default')}
                className="border-white/15 bg-white/5 text-xs text-white"
              >
                <RotateCcw className="mr-1.5 h-3.5 w-3.5 text-[#a3e635]" />
                Restore Default Brand Theme
              </Button>
              <Button
                type="button"
                variant="lime"
                size="sm"
                disabled={saving}
                onClick={() => setCreateOpen(true)}
              >
                <Plus className="mr-1.5 h-4 w-4" />
                New Event / Custom Theme
              </Button>
            </div>
          </div>

          {/* 4-Tier Theme Precedence Explainer */}
          <div className="flex items-start gap-3 rounded-2xl border border-[#84cc16]/25 bg-[#08100b] p-4 text-xs">
            <Layers className="mt-0.5 h-4 w-4 shrink-0 text-[#a3e635]" />
            <div className="space-y-1">
              <p className="font-bold text-white">
                4-Tier Theme Priority Precedence (Conflict-Free Single Active Resolution)
              </p>
              <p className="text-[11px] text-neutral-300">
                1. Global Brand Design System (Baseline) → 2. Active Approved Seasonal / Event Theme → 3. Active Approved Campaign Theme → 4. Page-Specific Approved Override (Highest). Conflicting themes never overlap, and default timezone scheduling uses{' '}
                <strong className="text-[#d9f99d]">Africa/Accra (GMT)</strong>.
              </p>
            </div>
          </div>

          <AdminErrorBanner message={error} onRetry={loadThemes} />

          <SchemaUnavailableBanner
            visible={!loading && !schemaReady}
            moduleName="Theme Manager"
            migrationHint="0028 & 0033"
          />

          {notice && (
            <div className="rounded-xl border border-[#84cc16]/40 bg-[#84cc16]/10 px-4 py-2.5 text-xs text-[#d9f99d]">
              {notice}
            </div>
          )}

          {/* Category Filter Bar */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                categoryFilter === 'all'
                  ? 'border-[#84cc16]/60 bg-[#84cc16]/18 text-[#d9f99d]'
                  : 'border-white/10 bg-[#0b0b0d] text-neutral-400 hover:text-white'
              }`}
            >
              All Themes ({themes.length})
            </button>
            {THEME_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                  categoryFilter === cat
                    ? 'border-[#84cc16]/60 bg-[#84cc16]/18 text-[#d9f99d]'
                    : 'border-white/10 bg-[#0b0b0d] text-neutral-400 hover:text-white'
                }`}
              >
                {THEME_CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="flex items-center justify-center rounded-2xl border border-white/10 bg-[#0b0b0d] py-16 text-xs text-neutral-400">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading Dynamic Themes &amp; Events...
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Theme & Event Selector List */}
              <div className="space-y-2.5 lg:col-span-4">
                {visibleThemes.map((theme) => {
                  const selected = draft?.id === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => {
                        setDraft(toEditableTheme(theme));
                        setHasUnsaved(false);
                      }}
                      className={`w-full rounded-2xl border p-4 text-left transition ${
                        selected
                          ? 'border-[#84cc16]/60 bg-[#84cc16]/10'
                          : 'border-white/10 bg-[#0b0b0d] hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white">{theme.name}</span>
                        {theme.isActive ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#84cc16] px-2 py-0.5 text-[10px] font-bold text-[#041106]">
                            <Check className="h-3 w-3" />
                            Live Active
                          </span>
                        ) : (
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${WORKFLOW_STATUS_CLASSES[theme.status]}`}
                          >
                            {WORKFLOW_STATUS_LABELS[theme.status]}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                        <span className="rounded bg-white/5 px-1.5 py-0.5 text-neutral-300">
                          {THEME_CATEGORY_LABELS[theme.themeCategory]}
                        </span>
                        {theme.eventName && (
                          <span className="text-[#a3e635]">{theme.eventName}</span>
                        )}
                        {theme.isDefaultBrand && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-200">
                            <ShieldCheck className="h-2.5 w-2.5" />
                            Protected Default
                          </span>
                        )}
                        {theme.hasUnpublishedDraft && (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-200">
                            Unpublished Draft Edits
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-[11px] text-neutral-400">{theme.description}</p>
                      <div className="mt-3 flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          {[
                            theme.tokens.backgroundColor,
                            theme.tokens.surfaceColor,
                            theme.tokens.accentColor,
                            theme.tokens.ctaFrom,
                          ].map((color, idx) => (
                            <span
                              key={idx}
                              className="h-4 w-4 rounded-full border border-white/20"
                              style={{ backgroundColor: color }}
                            />
                          ))}
                        </div>
                        <span className="text-[10px] text-neutral-500">
                          Tier: {theme.priorityTier} · {theme.timezone}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Editor + Preview Stage */}
              {draft && (
                <div className="space-y-5 lg:col-span-8">
                  <WorkflowToolbar
                    entityType="theme"
                    entityId={draft.id}
                    entityTitle={draft.name}
                    status={draft.status}
                    version={draft.currentVersion}
                    highImpact
                    hasUnsavedChanges={hasUnsaved}
                    hasUnpublishedDraft={draft.hasUnpublishedDraft}
                    saving={saving}
                    scheduledPublishAt={draft.scheduledPublishAt}
                    expiresAt={draft.expiresAt}
                    onSaveDraft={saveDraft}
                    onWorkflowUpdated={loadThemes}
                    onError={setError}
                  />

                  {/* Live Theme Preview Stage (Desktop/Tablet/Mobile + Landing/Homepage + Before/After) */}
                  <ThemePreviewStage
                    draftTheme={draft}
                    baselineTheme={baselineDefaultTheme}
                  />

                  {/* Activation, Deactivation & Reuse Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#0b0b0d] p-4">
                    <div className="text-xs text-neutral-300">
                      <span className="font-bold text-white">Runtime Activation &amp; Reuse:</span>{' '}
                      {draft.isActive
                        ? 'Currently active across storefront (unless overridden by an explicit Campaign or Page theme).'
                        : 'Inactive draft/archive (public storefront unaffected).'}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={saving}
                        onClick={() =>
                          void runSpecialPatch(
                            draft,
                            { duplicateTheme: true },
                            `clone & reuse "${draft.name}"`
                          )
                        }
                        className="h-8 border-white/15 bg-white/5 text-xs text-white"
                      >
                        <Copy className="mr-1.5 h-3.5 w-3.5" />
                        Reuse / Clone Theme
                      </Button>

                      {draft.hasUnpublishedDraft && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={saving}
                          onClick={() =>
                            void runSpecialPatch(
                              draft,
                              { discardDraft: true },
                              `discard draft edits for "${draft.name}"`
                            )
                          }
                          className="h-8 border-amber-400/35 bg-amber-500/10 text-xs text-amber-200"
                        >
                          Discard Draft Edits
                        </Button>
                      )}

                      {draft.isActive && !draft.isDefaultBrand && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={saving}
                          onClick={() => setConfirmAction('deactivate')}
                          className="h-8 border-rose-400/35 bg-rose-500/10 text-xs text-rose-200"
                        >
                          <XCircle className="mr-1.5 h-3.5 w-3.5" />
                          Deactivate Now
                        </Button>
                      )}

                      {draft.status === 'published' && !draft.isActive && (
                        <Button
                          type="button"
                          variant="lime"
                          size="sm"
                          disabled={saving}
                          onClick={() => setConfirmAction('activate')}
                          className="h-8 text-xs font-bold"
                        >
                          Activate Live Storefront Theme
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Theme Metadata, Category, Priority & Scheduling Timezone */}
                  <div className="space-y-4 rounded-2xl border border-white/10 bg-[#0b0b0d] p-4">
                    <h2 className="border-b border-white/10 pb-2 text-sm font-bold text-white">
                      1. Event Category, Precedence Tier &amp; Schedule Settings
                    </h2>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label className="text-xs text-neutral-300">Theme Name</Label>
                        <Input
                          value={draft.name}
                          onChange={(e) => {
                            setDraft({ ...draft, name: e.target.value });
                            setHasUnsaved(true);
                          }}
                          className="border-white/15 bg-[#050508] text-xs text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-neutral-300">Event / Holiday Name</Label>
                        <Input
                          value={draft.eventName}
                          onChange={(e) => {
                            setDraft({ ...draft, eventName: e.target.value });
                            setHasUnsaved(true);
                          }}
                          placeholder="e.g. Independence Day, Christmas, Black Friday..."
                          className="border-white/15 bg-[#050508] text-xs text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-neutral-300">Theme Category</Label>
                        <select
                          value={draft.themeCategory}
                          disabled={draft.isDefaultBrand}
                          onChange={(e) => {
                            const themeCategory = e.target.value as ExperienceThemeCategory;
                            setDraft({
                              ...draft,
                              themeCategory,
                              isSeasonal: themeCategory !== 'brand_default',
                            });
                            setHasUnsaved(true);
                          }}
                          className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
                        >
                          {THEME_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {THEME_CATEGORY_LABELS[cat]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-neutral-300">Priority Tier</Label>
                        <select
                          value={draft.priorityTier}
                          disabled={draft.isDefaultBrand}
                          onChange={(e) => {
                            setDraft({
                              ...draft,
                              priorityTier: e.target.value as ExperienceThemePriorityTier,
                            });
                            setHasUnsaved(true);
                          }}
                          className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
                        >
                          {THEME_PRIORITY_TIERS.map((tier) => (
                            <option key={tier} value={tier}>
                              {tier.replace(/_/g, ' ')}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-neutral-300">
                          Business Time Zone (Africa/Accra default)
                        </Label>
                        <select
                          value={draft.timezone}
                          onChange={(e) => {
                            setDraft({ ...draft, timezone: e.target.value });
                            setHasUnsaved(true);
                          }}
                          className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
                        >
                          {SUPPORTED_TIMEZONES.map((tz) => (
                            <option key={tz} value={tz}>
                              {tz}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex items-center gap-2 pt-5 text-xs text-neutral-300">
                        <input
                          type="checkbox"
                          checked={draft.autoActivate}
                          onChange={(e) => {
                            setDraft({ ...draft, autoActivate: e.target.checked });
                            setHasUnsaved(true);
                          }}
                          className="h-4 w-4 rounded border-white/25 bg-[#050508]"
                        />
                        Auto-activate on scheduled start &amp; restore default at expiry
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs text-neutral-300">Description / Admin Note</Label>
                      <Textarea
                        rows={2}
                        value={draft.description}
                        onChange={(e) => {
                          setDraft({ ...draft, description: e.target.value });
                          setHasUnsaved(true);
                        }}
                        className="border-white/15 bg-[#050508] text-xs text-white"
                      />
                    </div>

                    {(draft.scheduledPublishAt || draft.expiresAt) && (
                      <div className="flex flex-wrap gap-4 rounded-xl border border-amber-400/25 bg-amber-500/10 p-2.5 text-[11px] text-amber-100">
                        <span className="inline-flex items-center gap-1">
                          <CalendarClock className="h-3.5 w-3.5" />
                          Scheduled Window ({draft.timezone}):{' '}
                          {draft.scheduledPublishAt
                            ? new Date(draft.scheduledPublishAt).toLocaleString()
                            : 'Immediate on Publish'}{' '}
                          → {draft.expiresAt ? new Date(draft.expiresAt).toLocaleString() : 'No Expiry'}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Color Palette, Typography & CTA Styling */}
                  <div className="space-y-4 rounded-2xl border border-white/10 bg-[#0b0b0d] p-4">
                    <h2 className="border-b border-white/10 pb-2 text-sm font-bold text-white">
                      2. Brand-Safe Colors, Typography &amp; CTA Tokens
                    </h2>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {(
                        [
                          ['backgroundColor', 'Background Color'],
                          ['surfaceColor', 'Secondary / Surface'],
                          ['surfaceElevated', 'Card Elevated Surface'],
                          ['accentColor', 'Primary Accent'],
                          ['accentBright', 'Highlight Accent'],
                          ['ctaFrom', 'CTA Gradient Start'],
                          ['ctaTo', 'CTA Gradient End'],
                          ['ctaText', 'CTA Text Color'],
                          ['textPrimary', 'Heading / Primary Text'],
                        ] as const
                      ).map(([tokenKey, label]) => (
                        <div key={tokenKey} className="space-y-1">
                          <Label className="text-[11px] text-neutral-300">{label}</Label>
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              value={
                                /^#[0-9a-f]{6}$/i.test(draft.tokens[tokenKey])
                                  ? draft.tokens[tokenKey]
                                  : '#84cc16'
                              }
                              onChange={(e) => {
                                setDraft({
                                  ...draft,
                                  tokens: { ...draft.tokens, [tokenKey]: e.target.value },
                                });
                                setHasUnsaved(true);
                              }}
                              className="h-9 w-9 cursor-pointer rounded border border-white/15 bg-transparent"
                            />
                            <Input
                              value={draft.tokens[tokenKey]}
                              onChange={(e) => {
                                setDraft({
                                  ...draft,
                                  tokens: { ...draft.tokens, [tokenKey]: e.target.value },
                                });
                                setHasUnsaved(true);
                              }}
                              className="h-9 border-white/15 bg-[#050508] font-mono text-[11px] text-white"
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 gap-3 border-t border-white/10 pt-3 sm:grid-cols-3">
                      <div className="space-y-1">
                        <Label className="text-xs text-neutral-300">Heading Typography Preset</Label>
                        <select
                          value={draft.tokens.headingFont}
                          onChange={(e) => {
                            setDraft({
                              ...draft,
                              tokens: {
                                ...draft.tokens,
                                headingFont: e.target.value as 'cormorant' | 'inter' | 'playfair',
                              },
                            });
                            setHasUnsaved(true);
                          }}
                          className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
                        >
                          <option value="cormorant">Cormorant Garamond (Editorial)</option>
                          <option value="playfair">Playfair Display (Festive Luxury)</option>
                          <option value="inter">Inter Display (Modern Bold)</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-neutral-300">Body Typography</Label>
                        <select
                          value={draft.tokens.bodyFont}
                          onChange={(e) => {
                            setDraft({
                              ...draft,
                              tokens: {
                                ...draft.tokens,
                                bodyFont: e.target.value as 'inter' | 'mono' | 'plus_jakarta',
                              },
                            });
                            setHasUnsaved(true);
                          }}
                          className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
                        >
                          <option value="inter">Inter (Crisp Utility)</option>
                          <option value="plus_jakarta">Plus Jakarta Sans (Warm Geometric)</option>
                          <option value="mono">JetBrains Mono (Technical Spec)</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-neutral-300">CTA Shape</Label>
                        <select
                          value={draft.seasonalConfig.ctaShape}
                          onChange={(e) => {
                            setDraft({
                              ...draft,
                              seasonalConfig: {
                                ...draft.seasonalConfig,
                                ctaShape: e.target.value as 'pill' | 'rounded' | 'sharp',
                              },
                            });
                            setHasUnsaved(true);
                          }}
                          className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
                        >
                          <option value="pill">Pill Capsule (Flagship)</option>
                          <option value="rounded">Soft Rounded</option>
                          <option value="sharp">Architectural Sale</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-neutral-300">CTA Label Override</Label>
                        <Input
                          value={draft.seasonalConfig.ctaLabelOverride}
                          onChange={(e) => {
                            setDraft({
                              ...draft,
                              seasonalConfig: {
                                ...draft.seasonalConfig,
                                ctaLabelOverride: e.target.value,
                              },
                            });
                            setHasUnsaved(true);
                          }}
                          placeholder="e.g. Order Holiday Boxes"
                          className="h-9 border-white/15 bg-[#050508] text-xs text-white"
                        />
                      </div>
                      <div className="space-y-1 sm:col-span-2">
                        <Label className="text-xs text-neutral-300">Product Presentation Style</Label>
                        <select
                          value={draft.seasonalConfig.productPresentationStyle}
                          onChange={(e) => {
                            setDraft({
                              ...draft,
                              seasonalConfig: {
                                ...draft.seasonalConfig,
                                productPresentationStyle: e.target.value as
                                  | 'flagship-dark'
                                  | 'festive-framed'
                                  | 'luxury-gold-rim'
                                  | 'high-contrast-sale'
                                  | 'botanical-soft',
                              },
                            });
                            setHasUnsaved(true);
                          }}
                          className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
                        >
                          <option value="flagship-dark">Flagship Dark Obsidian</option>
                          <option value="festive-framed">Festive Rim Highlight</option>
                          <option value="luxury-gold-rim">Gold Anniversary Frame</option>
                          <option value="high-contrast-sale">High-Contrast Event Offer</option>
                          <option value="botanical-soft">Soft Botanical Halo</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Seasonal Imagery, Effects, Videos & Banner Content */}
                  <div className="space-y-4 rounded-2xl border border-white/10 bg-[#0b0b0d] p-4">
                    <h2 className="border-b border-white/10 pb-2 text-sm font-bold text-white">
                      3. Seasonal Graphics, Video Backgrounds, Decorative Effects &amp; Banners
                    </h2>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label className="text-xs text-neutral-300">Hero Image Override</Label>
                        <div className="flex gap-2">
                          <Input
                            value={draft.seasonalConfig.heroImageUrl ?? ''}
                            onChange={(e) => {
                              setDraft({
                                ...draft,
                                seasonalConfig: {
                                  ...draft.seasonalConfig,
                                  heroImageUrl: e.target.value || null,
                                },
                              });
                              setHasUnsaved(true);
                            }}
                            placeholder="Optional override (/images/...)"
                            className="flex-1 border-white/15 bg-[#050508] text-xs text-white"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setMediaTarget('image')}
                            className="border-white/15 bg-white/5 text-white"
                          >
                            <ImageIcon className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs text-neutral-300">Hero Video Background</Label>
                        <div className="flex gap-2">
                          <Input
                            value={draft.seasonalConfig.heroVideoUrl ?? ''}
                            onChange={(e) => {
                              setDraft({
                                ...draft,
                                seasonalConfig: {
                                  ...draft.seasonalConfig,
                                  heroVideoUrl: e.target.value || null,
                                },
                              });
                              setHasUnsaved(true);
                            }}
                            placeholder="Optional MP4 / WebM URL"
                            className="flex-1 border-white/15 bg-[#050508] text-xs text-white"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setMediaTarget('video')}
                            className="border-white/15 bg-white/5 text-white"
                          >
                            Pick Video
                          </Button>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs text-neutral-300">Hero Video Poster Fallback</Label>
                        <div className="flex gap-2">
                          <Input
                            value={draft.seasonalConfig.heroVideoPosterUrl ?? ''}
                            onChange={(e) => {
                              setDraft({
                                ...draft,
                                seasonalConfig: {
                                  ...draft.seasonalConfig,
                                  heroVideoPosterUrl: e.target.value || null,
                                },
                              });
                              setHasUnsaved(true);
                            }}
                            placeholder="Optional fallback image (/images/...)"
                            className="flex-1 border-white/15 bg-[#050508] text-xs text-white"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setMediaTarget('poster')}
                            className="border-white/15 bg-white/5 text-white"
                          >
                            <ImageIcon className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs text-neutral-300">Illustration Accent Motif</Label>
                        <select
                          value={draft.seasonalConfig.illustrationStyle}
                          onChange={(e) => {
                            setDraft({
                              ...draft,
                              seasonalConfig: {
                                ...draft.seasonalConfig,
                                illustrationStyle: e.target.value as
                                  | 'none'
                                  | 'holly-botanical'
                                  | 'hearts-prism'
                                  | 'easter-blossom'
                                  | 'black-friday-seal'
                                  | 'starburst-gold'
                                  | 'ghana-star-accent',
                              },
                            });
                            setHasUnsaved(true);
                          }}
                          className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
                        >
                          <option value="none">None (Brand Leaf Only)</option>
                          <option value="holly-botanical">Christmas Botanical Holly</option>
                          <option value="hearts-prism">Valentine Botanical Prism</option>
                          <option value="easter-blossom">Easter Citrus Blossom</option>
                          <option value="black-friday-seal">Commercial Event Seal</option>
                          <option value="starburst-gold">Anniversary &amp; Launch Starburst</option>
                          <option value="ghana-star-accent">Ghana Heritage Star Accent</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs text-neutral-300">Decorative Effect Intensity</Label>
                        <select
                          value={draft.seasonalConfig.effectIntensity}
                          onChange={(e) => {
                            setDraft({
                              ...draft,
                              seasonalConfig: {
                                ...draft.seasonalConfig,
                                effectIntensity: e.target.value as 'off' | 'subtle' | 'balanced',
                              },
                            });
                            setHasUnsaved(true);
                          }}
                          className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
                        >
                          <option value="off">Off</option>
                          <option value="subtle">Subtle (Recommended)</option>
                          <option value="balanced">Balanced Festive</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs text-neutral-300">Background Graphic Overlay</Label>
                        <select
                          value={draft.seasonalConfig.backgroundGraphic}
                          onChange={(e) => {
                            setDraft({
                              ...draft,
                              seasonalConfig: {
                                ...draft.seasonalConfig,
                                backgroundGraphic: e.target.value as
                                  | 'none'
                                  | 'botanical-grid'
                                  | 'radial-halo'
                                  | 'confetti-subtle'
                                  | 'gold-shimmer'
                                  | 'frost-mist'
                                  | 'floral-bloom'
                                  | 'ribbon-streak',
                              },
                            });
                            setHasUnsaved(true);
                          }}
                          className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
                        >
                          <option value="none">None</option>
                          <option value="botanical-grid">Botanical Mesh Grid</option>
                          <option value="radial-halo">Radial Emerald / Fruit Halo</option>
                          <option value="gold-shimmer">Anniversary Gold Shimmer</option>
                          <option value="frost-mist">Winter / Chilled Frost Wash</option>
                          <option value="floral-bloom">Spring / Mother&apos;s Floral Bloom</option>
                          <option value="ribbon-streak">Commercial Ribbon Light</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs text-neutral-300">Seasonal Visual Accent</Label>
                        <select
                          value={draft.seasonalConfig.decorativeEffect}
                          onChange={(e) => {
                            setDraft({
                              ...draft,
                              seasonalConfig: {
                                ...draft.seasonalConfig,
                                decorativeEffect: e.target.value as
                                  | 'none'
                                  | 'christmas-glow'
                                  | 'valentine-petals'
                                  | 'easter-botanicals'
                                  | 'black-friday-stripe'
                                  | 'new-year-sparkles'
                                  | 'custom-shimmer',
                              },
                            });
                            setHasUnsaved(true);
                          }}
                          className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
                        >
                          <option value="none">None (Clean Brand Default)</option>
                          <option value="christmas-glow">Christmas Warm Light Dots</option>
                          <option value="valentine-petals">Valentine Velvet Accents</option>
                          <option value="easter-botanicals">Easter Leaf &amp; Dew Accents</option>
                          <option value="black-friday-stripe">Black Friday Rim Glow</option>
                          <option value="new-year-sparkles">New Year Gold Sparkles</option>
                          <option value="custom-shimmer">Custom Event Ambient Shimmer</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 border-t border-white/10 pt-3 sm:grid-cols-2">
                      <label className="flex items-center gap-2 text-xs text-neutral-200 sm:col-span-2">
                        <input
                          type="checkbox"
                          checked={draft.seasonalConfig.bannerEnabled}
                          onChange={(e) => {
                            setDraft({
                              ...draft,
                              seasonalConfig: {
                                ...draft.seasonalConfig,
                                bannerEnabled: e.target.checked,
                              },
                            });
                            setHasUnsaved(true);
                          }}
                          className="h-4 w-4 rounded border-white/25 bg-[#050508] accent-[#84cc16]"
                        />
                        Enable Seasonal Top Announcement Banner on Storefront (non-intrusive &amp; excludes Checkout)
                      </label>

                      {draft.seasonalConfig.bannerEnabled && (
                        <>
                          <Input
                            value={draft.seasonalConfig.bannerEyebrow}
                            onChange={(e) => {
                              setDraft({
                                ...draft,
                                seasonalConfig: {
                                  ...draft.seasonalConfig,
                                  bannerEyebrow: e.target.value,
                                },
                              });
                              setHasUnsaved(true);
                            }}
                            placeholder="Eyebrow (e.g. Festive Drop)"
                            className="border-white/15 bg-[#050508] text-xs text-white"
                          />
                          <Input
                            value={draft.seasonalConfig.bannerHeadline}
                            onChange={(e) => {
                              setDraft({
                                ...draft,
                                seasonalConfig: {
                                  ...draft.seasonalConfig,
                                  bannerHeadline: e.target.value,
                                },
                              });
                              setHasUnsaved(true);
                            }}
                            placeholder="Headline text..."
                            className="border-white/15 bg-[#050508] text-xs text-white"
                          />
                          <Input
                            value={draft.seasonalConfig.bannerCtaLabel}
                            onChange={(e) => {
                              setDraft({
                                ...draft,
                                seasonalConfig: {
                                  ...draft.seasonalConfig,
                                  bannerCtaLabel: e.target.value,
                                },
                              });
                              setHasUnsaved(true);
                            }}
                            placeholder="CTA label (e.g. Explore Blends)"
                            className="border-white/15 bg-[#050508] text-xs text-white"
                          />
                          <Input
                            value={draft.seasonalConfig.bannerCtaHref}
                            onChange={(e) => {
                              setDraft({
                                ...draft,
                                seasonalConfig: {
                                  ...draft.seasonalConfig,
                                  bannerCtaHref: e.target.value,
                                },
                              });
                              setHasUnsaved(true);
                            }}
                            placeholder="/menu"
                            className="border-white/15 bg-[#050508] text-xs text-white"
                          />
                        </>
                      )}
                    </div>
                  </div>

                  {/* Motion & Accessibility Preset */}
                  <div className="space-y-4 rounded-2xl border border-white/10 bg-[#0b0b0d] p-4">
                    <h2 className="border-b border-white/10 pb-2 text-sm font-bold text-white">
                      4. Motion Preset &amp; Accessibility Guardrails
                    </h2>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="space-y-1">
                        <Label className="text-xs text-neutral-300">Motion Mode</Label>
                        <select
                          value={draft.motionPreset.mode}
                          onChange={(e) => {
                            setDraft({
                              ...draft,
                              motionPreset: {
                                ...draft.motionPreset,
                                mode: e.target.value as 'full' | 'refined' | 'minimal',
                              },
                            });
                            setHasUnsaved(true);
                          }}
                          className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
                        >
                          <option value="full">Full (Expressive Atmospheric Motion)</option>
                          <option value="refined">Refined (Balanced Luxury Ease)</option>
                          <option value="minimal">Minimal (Reduced Motion Emphasis)</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-neutral-300">
                          Parallax Depth Intensity ({draft.motionPreset.parallaxIntensity}%)
                        </Label>
                        <Input
                          type="number"
                          min={0}
                          max={100}
                          value={draft.motionPreset.parallaxIntensity}
                          onChange={(e) => {
                            const val = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                            setDraft({
                              ...draft,
                              motionPreset: {
                                ...draft.motionPreset,
                                parallaxIntensity: val,
                              },
                            });
                            setHasUnsaved(true);
                          }}
                          className="h-9 border-white/15 bg-[#050508] text-xs text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-neutral-300">
                          Marquee Ticker Duration (sec)
                        </Label>
                        <Input
                          type="number"
                          min={10}
                          max={60}
                          value={draft.motionPreset.marqueeDurationSec}
                          onChange={(e) => {
                            const val = Math.max(10, Math.min(60, Number(e.target.value) || 28));
                            setDraft({
                              ...draft,
                              motionPreset: {
                                ...draft.motionPreset,
                                marqueeDurationSec: val,
                              },
                            });
                            setHasUnsaved(true);
                          }}
                          className="h-9 border-white/15 bg-[#050508] text-xs text-white"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-5 text-xs text-neutral-200">
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={draft.motionPreset.enableAtmosphere}
                          onChange={(e) => {
                            setDraft({
                              ...draft,
                              motionPreset: {
                                ...draft.motionPreset,
                                enableAtmosphere: e.target.checked,
                              },
                            });
                            setHasUnsaved(true);
                          }}
                          className="h-4 w-4 rounded border-white/25 bg-[#050508] accent-[#84cc16]"
                        />
                        Enable Atmospheric Hero Motion
                      </label>
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={draft.motionPreset.respectReducedMotion}
                          onChange={(e) => {
                            setDraft({
                              ...draft,
                              motionPreset: {
                                ...draft.motionPreset,
                                respectReducedMotion: e.target.checked,
                              },
                            });
                            setHasUnsaved(true);
                          }}
                          className="h-4 w-4 rounded border-white/25 bg-[#050508] accent-[#84cc16]"
                        />
                        Respect Device Reduced-Motion Preference (WCAG)
                      </label>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Create New Holiday / Event / Custom Theme Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto border-white/15 bg-[#101014] text-white sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <Sparkles className="h-4 w-4 text-[#a3e635]" />
              Create Seasonal, Holiday, Commercial, or Custom Event Theme
            </DialogTitle>
            <DialogDescription className="text-xs text-neutral-400">
              Start from an approved BRIELLE event template or create a completely custom event without restriction.
            </DialogDescription>
          </DialogHeader>

          {/* Open Custom Event Builder */}
          <div className="rounded-xl border border-[#84cc16]/30 bg-[#08100b] p-3.5 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#a3e635]">
              Create Any Custom Event Theme
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <Input
                value={customEventName}
                onChange={(e) => setCustomEventName(e.target.value)}
                placeholder="Event name (e.g. Eid Mubarak, Botanical Week)"
                className="border-white/15 bg-[#050508] text-xs text-white sm:col-span-2"
              />
              <select
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value as ExperienceThemeCategory)}
                className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-2.5 text-xs text-white"
              >
                {THEME_CATEGORIES.filter((c) => c !== 'brand_default').map((cat) => (
                  <option key={cat} value={cat}>
                    {THEME_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>
            <Button
              type="button"
              variant="lime"
              size="sm"
              disabled={saving}
              onClick={() => void createThemeFromBlueprint()}
            >
              Create Custom Draft
            </Button>
          </div>

          {/* Curated Starters Across Categories */}
          <div className="space-y-2 pt-2">
            <p className="text-xs font-bold uppercase tracking-wider text-neutral-300">
              Quick-Start Holiday, Festive &amp; Commercial Templates
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {EVENT_THEME_STARTERS.map((starter) => (
                <div
                  key={starter.id}
                  className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#060907] p-3 space-y-2"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">{starter.name}</span>
                      <span className="rounded bg-white/5 px-1.5 py-0.5 text-[9px] text-neutral-300">
                        {THEME_CATEGORY_LABELS[starter.themeCategory]}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-neutral-400">{starter.description}</p>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <div className="flex gap-1">
                      {[starter.tokens.backgroundColor, starter.tokens.accentColor, starter.tokens.ctaFrom].map(
                        (c, i) => (
                          <span
                            key={i}
                            className="h-3.5 w-3.5 rounded-full border border-white/20"
                            style={{ backgroundColor: c }}
                          />
                        )
                      )}
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={saving}
                      onClick={() => void createThemeFromBlueprint(starter)}
                      className="h-7 border-[#84cc16]/40 bg-[#84cc16]/10 px-2.5 text-[11px] text-[#d9f99d]"
                    >
                      Use Starter
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <MediaAssetPickerDialog
        open={Boolean(mediaTarget)}
        onOpenChange={(open) => {
          if (!open) setMediaTarget(null);
        }}
        defaultCategory="hero"
        acceptKind={mediaTarget === 'video' ? 'video' : 'image'}
        onSelect={({ url, alt }) => {
          if (!draft) return;
          if (mediaTarget === 'video') {
            setDraft({
              ...draft,
              seasonalConfig: { ...draft.seasonalConfig, heroVideoUrl: url },
            });
          } else if (mediaTarget === 'poster') {
            setDraft({
              ...draft,
              seasonalConfig: { ...draft.seasonalConfig, heroVideoPosterUrl: url },
            });
          } else {
            setDraft({
              ...draft,
              seasonalConfig: {
                ...draft.seasonalConfig,
                heroImageUrl: url,
                heroImageAlt: alt || draft.seasonalConfig.heroImageAlt,
              },
            });
          }
          setHasUnsaved(true);
          setMediaTarget(null);
        }}
      />

      <AdminConfirmDialog
        open={Boolean(confirmAction)}
        onOpenChange={(open) => {
          if (!open) setConfirmAction(null);
        }}
        title={
          confirmAction === 'restore_default'
            ? 'Restore Default BRIELLE Brand Theme?'
            : confirmAction === 'deactivate'
              ? `Deactivate "${draft?.name ?? ''}"?`
              : `Activate "${draft?.name ?? ''}" live?`
        }
        description={
          confirmAction === 'restore_default'
            ? 'Deactivates seasonal overrides globally and restores Brielle Obsidian & Emerald across customer pages.'
            : confirmAction === 'deactivate'
              ? 'Deactivates this theme and safely falls back to BRIELLE flagship identity.'
              : 'Switches the active seasonal storefront theme globally across compatible public pages (owner re-authentication required).'
        }
        confirmLabel={
          confirmAction === 'restore_default'
            ? 'Restore Default Theme'
            : confirmAction === 'deactivate'
              ? 'Deactivate Theme'
              : 'Activate Live Theme'
        }
        busy={saving}
        onConfirm={async () => {
          const action = confirmAction;
          setConfirmAction(null);
          if (!action || !draft) return;
          if (action === 'restore_default') {
            await runSpecialPatch(
              draft,
              { restoreDefaultTheme: true },
              'restore default BRIELLE brand theme',
              true
            );
          } else if (action === 'deactivate') {
            await runSpecialPatch(
              draft,
              { deactivateTheme: true },
              `deactivate "${draft.name}"`
            );
          } else if (action === 'activate') {
            await runSpecialPatch(
              draft,
              { activateTheme: true },
              `activate live theme "${draft.name}"`
            );
          }
        }}
      />

      <AdminReauthDialog
        open={reauthOpen}
        onOpenChange={setReauthOpen}
        actionLabel={reauthLabel}
        onVerified={async () => {
          const fn = pendingFnRef.current;
          pendingFnRef.current = null;
          if (fn) await fn();
        }}
      />
    </AdminPageShell>
  );
}
