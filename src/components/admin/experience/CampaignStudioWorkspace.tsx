'use client';

import * as React from 'react';
import Image from 'next/image';
import { AdminPageShell } from '@/components/layout/AdminPageShell';
import { AdminErrorBanner } from '@/components/analytics/AdminChartPrimitives';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Image as ImageIcon, Layers, Loader2, Plus, Sparkles, Info } from 'lucide-react';
import { DEFAULT_COORDINATED_PLACEMENTS } from '@/lib/experience/defaults';
import type {
  ExperienceCampaignKind,
  ExperienceCampaignRecord,
  ExperienceConflictResolutionMode,
  ExperienceRecurrenceRule,
} from '@/lib/experience/types';
import { WorkflowToolbar, WORKFLOW_STATUS_CLASSES, WORKFLOW_STATUS_LABELS } from './WorkflowToolbar';
import { MediaAssetPickerDialog } from './MediaAssetPickerDialog';
import { SchemaUnavailableBanner } from './SchemaUnavailableBanner';

interface CampaignStudioWorkspaceProps {
  kind: ExperienceCampaignKind;
  heading: string;
  subtitle: string;
  defaultPlacement: string;
  placementOptions: ReadonlyArray<{ value: string; label: string }>;
  infoNotice?: string;
  headerSlot?: React.ReactNode;
}

export function CampaignStudioWorkspace({
  kind,
  heading,
  subtitle,
  defaultPlacement,
  placementOptions,
  infoNotice,
  headerSlot,
}: CampaignStudioWorkspaceProps) {
  const [items, setItems] = React.useState<ExperienceCampaignRecord[]>([]);
  const [, setSelectedId] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState<ExperienceCampaignRecord | null>(null);
  const [hasUnsaved, setHasUnsaved] = React.useState(false);
  const [schemaReady, setSchemaReady] = React.useState(true);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [mediaOpen, setMediaOpen] = React.useState(false);
  const [reloadTick, setReloadTick] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    fetch(`/api/admin/experience/campaigns?kind=${encodeURIComponent(kind)}`, {
      cache: 'no-store',
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('Unable to load campaigns');
        return (await res.json()) as {
          campaigns?: ExperienceCampaignRecord[];
          schemaReady?: boolean;
        };
      })
      .then((body) => {
        if (cancelled) return;
        const list = Array.isArray(body.campaigns) ? body.campaigns : [];
        setSchemaReady(body.schemaReady !== false);
        setItems(list);
        setSelectedId((prevId) => {
          const nextSelected =
            (prevId && list.find((item) => item.id === prevId)) || list[0] || null;
          setDraft(nextSelected);
          return nextSelected?.id ?? null;
        });
        setHasUnsaved(false);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load workspace items.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [kind, reloadTick]);

  const loadItems = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    setReloadTick((t) => t + 1);
  }, []);

  const handleCreate = async () => {
    setSaving(true);
    setError(null);
    try {
      const suffix = Date.now().toString().slice(-5);
      const res = await fetch('/api/admin/experience/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: `${kind.replace(/_/g, '-')}-${suffix}`,
          kind,
          title: `New ${kind.replace(/_/g, ' ')}`,
          placement: defaultPlacement,
          eyebrow: 'BRIELLE Spotlight',
          headline: 'Pure Cold-Pressed Goodness',
          subheadline: 'Pressed daily in Accra with zero added sugar.',
          ctaLabel: 'Explore Blends',
          ctaHref: '/menu',
          imageUrl: '/images/hero-bottles.png',
          imageAlt: 'BRIELLE cold-pressed bottles',
          isHighImpact: kind === 'visual_campaign',
          socialChannels: kind === 'social_post' ? ['instagram', 'facebook'] : [],
          hashtags: kind === 'social_post' ? ['#BrielleJuiciPress', '#ColdPressedAccra'] : [],
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        campaign?: ExperienceCampaignRecord;
        error?: string;
      };
      if (!res.ok || !body.campaign) {
        setError(body.error ?? 'Could not create new draft.');
        return;
      }
      setSelectedId(body.campaign.id);
      await loadItems();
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
          title: draft.title,
          placement: draft.placement,
          eyebrow: draft.eyebrow,
          headline: draft.headline,
          subheadline: draft.subheadline,
          body: draft.body,
          ctaLabel: draft.ctaLabel,
          ctaHref: draft.ctaHref,
          imageUrl: draft.imageUrl,
          imageAlt: draft.imageAlt,
          socialChannels: draft.socialChannels,
          hashtags: draft.hashtags,
          priority: draft.priority,
          isHighImpact: draft.isHighImpact,
          timezone: draft.timezone || 'Africa/Accra',
          recurrenceRule: draft.recurrenceRule || 'none',
          recurrenceInterval: draft.recurrenceInterval || 1,
          recurrenceEndAt: draft.recurrenceEndAt || null,
          autoActivate: draft.autoActivate !== false,
          conflictResolution: draft.conflictResolution || 'priority_wins',
          coordinatedPlacements: draft.coordinatedPlacements ?? DEFAULT_COORDINATED_PLACEMENTS,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        campaign?: ExperienceCampaignRecord;
        error?: string;
      };
      if (!res.ok) {
        setError(body.error ?? 'Failed to save draft changes.');
        return false;
      }
      setHasUnsaved(false);
      await loadItems();
      return true;
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminPageShell placeholder="Search campaigns or placements...">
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
            <Button type="button" variant="lime" size="sm" disabled={saving} onClick={handleCreate}>
              <Plus className="mr-1.5 h-4 w-4" />
              New Draft
            </Button>
          </div>

          {infoNotice && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-sky-400/25 bg-sky-500/10 p-3.5 text-xs text-sky-100">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
              <span>{infoNotice}</span>
            </div>
          )}

          <AdminErrorBanner message={error} onRetry={loadItems} />

          <SchemaUnavailableBanner
            visible={!loading && !schemaReady}
            moduleName={heading}
            migrationHint="0028 & 0035"
          />

          {headerSlot}

          {loading ? (
            <div className="flex items-center justify-center rounded-2xl border border-white/10 bg-[#0b0b0d] py-16 text-xs text-neutral-400">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading {kind.replace(/_/g, ' ')} studio...
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* List Column */}
              <div className="space-y-2 lg:col-span-4">
                {items.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/15 bg-[#0b0b0d] p-8 text-center text-xs text-neutral-400">
                    No drafts created yet. Click <strong>New Draft</strong> above to start.
                  </div>
                ) : (
                  items.map((item) => {
                    const active = draft?.id === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(item.id);
                          setDraft(item);
                          setHasUnsaved(false);
                        }}
                        className={`w-full rounded-2xl border p-3.5 text-left transition ${
                          active
                            ? 'border-[#84cc16]/55 bg-[#84cc16]/10'
                            : 'border-white/10 bg-[#0b0b0d] hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-bold text-white">
                            {item.title}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${WORKFLOW_STATUS_CLASSES[item.status]}`}
                          >
                            {WORKFLOW_STATUS_LABELS[item.status]}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-[11px] text-neutral-400">
                          {item.headline}
                        </p>
                        <p className="mt-1 font-mono text-[10px] text-neutral-500">
                          Placement: {item.placement} • Priority {item.priority}
                        </p>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Editor & Preview Column */}
              {draft && (
                <div className="space-y-4 lg:col-span-8">
                  <WorkflowToolbar
                    entityType="campaign"
                    entityId={draft.id}
                    entityTitle={draft.title}
                    status={draft.status}
                    reviewStage={draft.reviewStage}
                    version={draft.currentVersion}
                    highImpact={draft.isHighImpact || draft.kind === 'visual_campaign'}
                    hasUnsavedChanges={hasUnsaved}
                    saving={saving}
                    scheduledPublishAt={draft.scheduledPublishAt}
                    expiresAt={draft.expiresAt}
                    onSaveDraft={saveDraft}
                    onWorkflowUpdated={loadItems}
                    onError={setError}
                  />

                  <div className="grid grid-cols-1 gap-4 rounded-2xl border border-white/10 bg-[#0b0b0d] p-4 sm:grid-cols-2">
                    <div className="space-y-1 sm:col-span-2">
                      <Label className="text-xs text-neutral-300">Internal Campaign Title</Label>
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
                      <Label className="text-xs text-neutral-300">Placement Slot</Label>
                      <select
                        value={draft.placement}
                        onChange={(e) => {
                          setDraft({ ...draft, placement: e.target.value });
                          setHasUnsaved(true);
                        }}
                        className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
                      >
                        {placementOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs text-neutral-300">Eyebrow Label</Label>
                      <Input
                        value={draft.eyebrow}
                        onChange={(e) => {
                          setDraft({ ...draft, eyebrow: e.target.value });
                          setHasUnsaved(true);
                        }}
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
                      <Label className="text-xs text-neutral-300">Subheadline / Offer Copy</Label>
                      <Textarea
                        rows={2}
                        value={draft.subheadline}
                        onChange={(e) => {
                          setDraft({ ...draft, subheadline: e.target.value });
                          setHasUnsaved(true);
                        }}
                        className="border-white/15 bg-[#050508] text-xs text-white"
                      />
                    </div>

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
                        value={draft.ctaHref}
                        onChange={(e) => {
                          setDraft({ ...draft, ctaHref: e.target.value });
                          setHasUnsaved(true);
                        }}
                        className="border-white/15 bg-[#050508] text-xs text-white"
                      />
                    </div>

                    <div className="space-y-1 sm:col-span-2">
                      <Label className="text-xs text-neutral-300">Visual Media URL</Label>
                      <div className="flex gap-2">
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
                          onClick={() => setMediaOpen(true)}
                          className="border-white/15 bg-white/5 text-xs text-white"
                        >
                          <ImageIcon className="mr-1.5 h-3.5 w-3.5" />
                          Choose Asset
                        </Button>
                      </div>
                    </div>

                    {kind === 'social_post' && (
                      <>
                        <div className="space-y-1 sm:col-span-2">
                          <Label className="text-xs text-neutral-300">
                            Channels (comma-separated: instagram, facebook, tiktok, x)
                          </Label>
                          <Input
                            value={draft.socialChannels.join(', ')}
                            onChange={(e) => {
                              setDraft({
                                ...draft,
                                socialChannels: e.target.value
                                  .split(',')
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              });
                              setHasUnsaved(true);
                            }}
                            className="border-white/15 bg-[#050508] text-xs text-white"
                          />
                        </div>
                        <div className="space-y-1 sm:col-span-2">
                          <Label className="text-xs text-neutral-300">
                            Hashtags (comma-separated)
                          </Label>
                          <Input
                            value={draft.hashtags.join(', ')}
                            onChange={(e) => {
                              setDraft({
                                ...draft,
                                hashtags: e.target.value
                                  .split(',')
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              });
                              setHasUnsaved(true);
                            }}
                            className="border-white/15 bg-[#050508] text-xs text-white"
                          />
                        </div>
                      </>
                    )}

                    {/* Unified Orchestration, Recurrence & Conflict Rules */}
                    {kind !== 'social_post' && (() => {
                      const cp = draft.coordinatedPlacements ?? DEFAULT_COORDINATED_PLACEMENTS;
                      return (
                        <div className="space-y-4 rounded-xl border border-white/10 bg-[#050508] p-4 sm:col-span-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#a3e635]">
                              <Layers className="h-3.5 w-3.5" />
                              Unified Placement Orchestration &amp; Recurrence
                            </span>
                            <span className="text-[10px] text-neutral-500">
                              Coordinate hero, landing promo, SKUs, video, and schedule conflicts
                            </span>
                          </div>

                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <div className="space-y-1">
                              <Label className="text-[11px] text-neutral-400">
                                Priority Rank (0 = highest)
                              </Label>
                              <Input
                                type="number"
                                min={0}
                                max={1000}
                                value={draft.priority}
                                onChange={(e) => {
                                  setDraft({
                                    ...draft,
                                    priority: Math.max(0, Number(e.target.value) || 0),
                                  });
                                  setHasUnsaved(true);
                                }}
                                className="h-8 border-white/15 bg-[#0b0b0d] text-xs text-white"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-[11px] text-neutral-400">
                                Conflict Resolution
                              </Label>
                              <select
                                value={draft.conflictResolution || 'priority_wins'}
                                onChange={(e) => {
                                  setDraft({
                                    ...draft,
                                    conflictResolution: e.target.value as ExperienceConflictResolutionMode,
                                  });
                                  setHasUnsaved(true);
                                }}
                                className="flex h-8 w-full rounded-md border border-white/15 bg-[#0b0b0d] px-2.5 text-xs text-white"
                              >
                                <option value="priority_wins">Priority Wins</option>
                                <option value="exclusive_lock">Exclusive Slot Lock</option>
                                <option value="stackable">Allow Concurrent Stacking</option>
                              </select>
                            </div>
                            <div className="space-y-1">
                              <Label className="text-[11px] text-neutral-400">
                                Recurrence Cadence
                              </Label>
                              <select
                                value={draft.recurrenceRule || 'none'}
                                onChange={(e) => {
                                  setDraft({
                                    ...draft,
                                    recurrenceRule: e.target.value as ExperienceRecurrenceRule,
                                  });
                                  setHasUnsaved(true);
                                }}
                                className="flex h-8 w-full rounded-md border border-white/15 bg-[#0b0b0d] px-2.5 text-xs text-white"
                              >
                                <option value="none">One-Time Window</option>
                                <option value="daily">Daily Recurring</option>
                                <option value="weekly">Weekly Recurring</option>
                                <option value="monthly">Monthly Recurring</option>
                                <option value="annual">Annual Festive Repeat</option>
                              </select>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <label className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#0b0b0d] px-3 py-2 text-xs text-neutral-200">
                              <input
                                type="checkbox"
                                checked={cp.heroOverride.enabled}
                                onChange={(e) => {
                                  setDraft({
                                    ...draft,
                                    coordinatedPlacements: {
                                      ...cp,
                                      heroOverride: {
                                        ...cp.heroOverride,
                                        enabled: e.target.checked,
                                      },
                                    },
                                  });
                                  setHasUnsaved(true);
                                }}
                              />
                              Coordinate Homepage Hero Override
                            </label>
                            <label className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#0b0b0d] px-3 py-2 text-xs text-neutral-200">
                              <input
                                type="checkbox"
                                checked={cp.landingPromo.enabled}
                                onChange={(e) => {
                                  setDraft({
                                    ...draft,
                                    coordinatedPlacements: {
                                      ...cp,
                                      landingPromo: {
                                        ...cp.landingPromo,
                                        enabled: e.target.checked,
                                      },
                                    },
                                  });
                                  setHasUnsaved(true);
                                }}
                              />
                              Coordinate Landing Promo Banner
                            </label>
                          </div>

                          {cp.heroOverride.enabled && (
                            <div className="grid grid-cols-1 gap-2 rounded-lg border border-[#84cc16]/25 bg-[#0b0b0d] p-3 sm:grid-cols-2">
                              <Input
                                value={cp.heroOverride.headlineLine1}
                                onChange={(e) => {
                                  setDraft({
                                    ...draft,
                                    coordinatedPlacements: {
                                      ...cp,
                                      heroOverride: {
                                        ...cp.heroOverride,
                                        headlineLine1: e.target.value,
                                      },
                                    },
                                  });
                                  setHasUnsaved(true);
                                }}
                                placeholder="Hero Override Line 1"
                                className="h-8 border-white/15 bg-[#050508] text-xs text-white"
                              />
                              <Input
                                value={cp.heroOverride.ctaLabel}
                                onChange={(e) => {
                                  setDraft({
                                    ...draft,
                                    coordinatedPlacements: {
                                      ...cp,
                                      heroOverride: {
                                        ...cp.heroOverride,
                                        ctaLabel: e.target.value,
                                      },
                                    },
                                  });
                                  setHasUnsaved(true);
                                }}
                                placeholder="Hero Override CTA Label"
                                className="h-8 border-white/15 bg-[#050508] text-xs text-white"
                              />
                            </div>
                          )}

                          {cp.landingPromo.enabled && (
                            <div className="grid grid-cols-1 gap-2 rounded-lg border border-[#84cc16]/25 bg-[#0b0b0d] p-3 sm:grid-cols-3">
                              <Input
                                value={cp.landingPromo.badgeText}
                                onChange={(e) => {
                                  setDraft({
                                    ...draft,
                                    coordinatedPlacements: {
                                      ...cp,
                                      landingPromo: {
                                        ...cp.landingPromo,
                                        badgeText: e.target.value,
                                      },
                                    },
                                  });
                                  setHasUnsaved(true);
                                }}
                                placeholder="Badge (e.g. Limited Release)"
                                className="h-8 border-white/15 bg-[#050508] text-xs text-white"
                              />
                              <Input
                                value={cp.landingPromo.headline}
                                onChange={(e) => {
                                  setDraft({
                                    ...draft,
                                    coordinatedPlacements: {
                                      ...cp,
                                      landingPromo: {
                                        ...cp.landingPromo,
                                        headline: e.target.value,
                                      },
                                    },
                                  });
                                  setHasUnsaved(true);
                                }}
                                placeholder="Landing promo headline"
                                className="h-8 border-white/15 bg-[#050508] text-xs text-white"
                              />
                              <Input
                                value={cp.landingPromo.ctaHref}
                                onChange={(e) => {
                                  setDraft({
                                    ...draft,
                                    coordinatedPlacements: {
                                      ...cp,
                                      landingPromo: {
                                        ...cp.landingPromo,
                                        ctaHref: e.target.value,
                                      },
                                    },
                                  });
                                  setHasUnsaved(true);
                                }}
                                placeholder="/menu or /collections/..."
                                className="h-8 border-white/15 bg-[#050508] text-xs text-white"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  {/* Live Card Preview */}
                  <div className="rounded-2xl border border-[#84cc16]/25 bg-gradient-to-br from-[#08150c] via-[#050906] to-[#0a190e] p-5">
                    <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                      <div className="space-y-1.5">
                        {draft.eyebrow && (
                          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#a3e635]">
                            {draft.eyebrow}
                          </p>
                        )}
                        <h3 className="font-serif text-xl font-bold text-white">
                          {draft.headline}
                        </h3>
                        <p className="text-xs text-neutral-300">{draft.subheadline}</p>
                        {draft.hashtags.length > 0 && (
                          <p className="pt-1 text-[11px] text-[#a3e635]">
                            {draft.hashtags.join(' ')}
                          </p>
                        )}
                      </div>
                      {draft.imageUrl && (
                        <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-black/50">
                          <Image
                            src={draft.imageUrl}
                            alt={draft.imageAlt || draft.title}
                            fill
                            unoptimized
                            sizes="96px"
                            className="object-cover"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <MediaAssetPickerDialog
        open={mediaOpen}
        onOpenChange={setMediaOpen}
        defaultCategory={kind === 'social_post' ? 'social' : 'banner'}
        onSelect={({ url, alt, assetId }) => {
          if (!draft) return;
          setDraft({
            ...draft,
            imageUrl: url,
            imageAlt: alt,
            mediaAssetId: assetId ?? draft.mediaAssetId,
          });
          setHasUnsaved(true);
        }}
      />
    </AdminPageShell>
  );
}
