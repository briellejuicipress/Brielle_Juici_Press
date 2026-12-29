'use client';

import * as React from 'react';
import Image from 'next/image';
import {
  BatteryCharging,
  CheckCircle2,
  ExternalLink,
  Film,
  History,
  Image as ImageIcon,
  Layers,
  Loader2,
  Monitor,
  Play,
  RotateCcw,
  Save,
  Send,
  Smartphone,
  Sparkles,
  Trash2,
  VolumeX,
} from 'lucide-react';
import {
  AdminConfirmDialog,
  AdminErrorBanner,
} from '@/components/analytics/AdminChartPrimitives';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { DEFAULT_MOTION_ENGINE_SETTINGS } from '@/lib/experience/defaults';
import {
  ANIMATION_INTENSITIES,
  APPROVED_MOTION_PRESETS,
  TRANSITION_SPEEDS,
} from '@/lib/experience/presets';
import {
  MOTION_ENGINE_PRESET_IDS,
  type ExperienceMediaAssetRecord,
  type ExperienceMotionEffectsMap,
  type ExperienceMotionEngineSettings,
  type ExperienceVersionRecord,
  type MotionEnginePresetId,
} from '@/lib/experience/types';
import { MediaAssetPickerDialog } from './MediaAssetPickerDialog';

const EFFECT_CONTROLS: ReadonlyArray<{
  key: keyof ExperienceMotionEffectsMap;
  group: 'Visual Effects' | '3D Experience' | 'Video & Scroll';
  label: string;
  description: string;
}> = [
  {
    key: 'cinematicHeroTransitions',
    group: 'Visual Effects',
    label: 'Cinematic Hero Transitions',
    description: 'Scoped GSAP staggered entrance and split-text reveal on hero copy & actions.',
  },
  {
    key: 'heroBottleEntrance',
    group: 'Visual Effects',
    label: 'Product Bottle Entrance',
    description: 'Subtle crisp settle animation on centerpiece product photography.',
  },
  {
    key: 'smoothImageReveals',
    group: 'Visual Effects',
    label: 'Smooth Image Reveals',
    description: 'Botanical optical reveal for product cards and gallery media.',
  },
  {
    key: 'scrollReveals',
    group: 'Visual Effects',
    label: 'Scroll-Triggered Reveals & Staggers',
    description: 'Reveal sections, BlurText copy, and product cards cleanly on scroll into view.',
  },
  {
    key: 'parallaxDepth',
    group: 'Visual Effects',
    label: 'Subtle Parallax & Layered Depth',
    description: 'GPU-only subtle vertical parallax on desktop showcase layers.',
  },
  {
    key: 'floatingFruitElements',
    group: 'Visual Effects',
    label: 'Floating Fruit & Leaf Elements',
    description: 'Gentle citrus wheels, mint leaves, and pressed condensation accents.',
  },
  {
    key: 'animatedGradients',
    group: 'Visual Effects',
    label: 'Animated Obsidian-Emerald Gradients',
    description: 'Slow organic emerald aura drift across dark luxury backgrounds.',
  },
  {
    key: 'ctaMicrointeractions',
    group: 'Visual Effects',
    label: 'CTA & Product Spotlight Interactions',
    description: 'Tactile shine sweeps, border beams, spotlight cards, and hover elevation.',
  },
  {
    key: 'ambient3dHero',
    group: '3D Experience',
    label: 'Ambient 3D Botanical Environment',
    description: 'Lazy-loaded Three.js mist & orbital citrus halo on storefront `/` (auto-off on low-power).',
  },
  {
    key: 'interactive3dBottle',
    group: '3D Experience',
    label: 'Selective 3D Bottle Showcase',
    description: 'Opt-in interactive 3D Three.js bottle inspection modal on catalog items.',
  },
  {
    key: 'heroBackgroundVideo',
    group: 'Video & Scroll',
    label: 'Hero Background Video Loops',
    description: 'Muted ambient video layer behind the hero lockup when media is bound.',
  },
  {
    key: 'showcaseVideos',
    group: 'Video & Scroll',
    label: 'Campaign & Product Showcase Videos',
    description: 'Adaptive MP4/WebM campaign showcases with interactive playback controls.',
  },
  {
    key: 'smoothDesktopScroll',
    group: 'Video & Scroll',
    label: 'Lenis Smooth Desktop Scroll',
    description: 'Wheel smoothing restricted strictly to fine-pointer desktop viewports; native mobile touch scroll preserved.',
  },
];

type PickerTarget =
  | 'heroDesktopVideoUrl'
  | 'heroMobileVideoUrl'
  | 'heroWebmVideoUrl'
  | 'heroPosterUrl'
  | 'showcaseDesktopVideoUrl'
  | 'showcaseMobileVideoUrl'
  | 'showcaseWebmVideoUrl'
  | 'showcasePosterUrl';

function hydrateEditableSettings(raw: ExperienceMotionEngineSettings): ExperienceMotionEngineSettings {
  if (!raw.draftSettings) return raw;
  return {
    ...raw,
    ...raw.draftSettings,
  };
}

export function MotionSettingsStudio({
  mediaAssets,
  onMediaRefresh,
  externalRefreshSignal = 0,
}: {
  mediaAssets: ExperienceMediaAssetRecord[];
  onMediaRefresh?: () => void;
  externalRefreshSignal?: number;
}) {
  const [liveSettings, setLiveSettings] = React.useState<ExperienceMotionEngineSettings>(
    DEFAULT_MOTION_ENGINE_SETTINGS
  );
  const [settings, setSettings] = React.useState<ExperienceMotionEngineSettings>(
    DEFAULT_MOTION_ENGINE_SETTINGS
  );
  const [versions, setVersions] = React.useState<ExperienceVersionRecord[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [savingAction, setSavingAction] = React.useState<string | null>(null);
  const [schemaReady, setSchemaReady] = React.useState(true);
  const [hasUnsaved, setHasUnsaved] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [statusNotice, setStatusNotice] = React.useState<string | null>(null);
  const [confirmState, setConfirmState] = React.useState<
    | null
    | { type: 'restore_defaults' }
    | { type: 'publish' }
    | { type: 'discard_draft' }
    | { type: 'rollback'; versionNumber: number }
  >(null);

  const [previewMode, setPreviewMode] = React.useState<'desktop' | 'mobile' | 'reduced'>('desktop');
  const [previewReplayTick, setPreviewReplayTick] = React.useState(0);
  const [pickerTarget, setPickerTarget] = React.useState<PickerTarget | null>(null);
  const [reloadTick, setReloadTick] = React.useState(0);

  const loadSettings = React.useCallback(() => {
    setError(null);
    setReloadTick((t) => t + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/experience/motion', { cache: 'no-store' })
      .then(async (res) => {
        const body = (await res.json().catch(() => ({}))) as {
          settings?: ExperienceMotionEngineSettings;
          versions?: ExperienceVersionRecord[];
          schemaReady?: boolean;
          error?: string;
        };
        if (cancelled) return;
        if (!res.ok) {
          setError(body.error ?? 'Failed to load motion engine settings.');
          return;
        }
        if (body.settings) {
          setLiveSettings(body.settings);
          setSettings(hydrateEditableSettings(body.settings));
        }
        setVersions(Array.isArray(body.versions) ? body.versions : []);
        setSchemaReady(body.schemaReady !== false);
        setHasUnsaved(false);
        setError(null);
      })
      .catch(() => {
        if (!cancelled) {
          setError('Unable to reach Motion Engine configuration API.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [reloadTick, externalRefreshSignal]);

  const applyPreset = (presetId: MotionEnginePresetId) => {
    const preset = APPROVED_MOTION_PRESETS[presetId];
    setSettings((prev) => ({
      ...prev,
      presetId,
      speed: preset.speed,
      intensity: preset.intensity,
      mobileFallback: {
        ...prev.mobileFallback,
        strategy: preset.mobileFallbackStrategy,
      },
      effects: { ...preset.effects },
    }));
    setHasUnsaved(true);
    setStatusNotice(null);
    setPreviewReplayTick((t) => t + 1);
  };

  const toggleEffect = (key: keyof ExperienceMotionEffectsMap) => {
    setSettings((prev) => ({
      ...prev,
      effects: {
        ...prev.effects,
        [key]: !prev.effects[key],
      },
    }));
    setHasUnsaved(true);
    setStatusNotice(null);
  };

  const runMotionAction = async (
    action: 'save_draft' | 'publish' | 'discard_draft' | 'rollback' | 'restore_defaults',
    targetVersionNumber?: number
  ) => {
    setSavingAction(action);
    setError(null);
    setStatusNotice(null);
    try {
      const payload =
        action === 'save_draft' || action === 'publish'
          ? {
              action,
              presetId: settings.presetId,
              speed: settings.speed,
              intensity: settings.intensity,
              respectReducedMotion: settings.respectReducedMotion,
              respectLowBandwidthAndBattery: settings.respectLowBandwidthAndBattery,
              mobileFallback: settings.mobileFallback,
              mediaBindings: settings.mediaBindings,
              effects: settings.effects,
            }
          : action === 'rollback'
            ? { action: 'rollback', targetVersionNumber }
            : { action };

      const res = await fetch('/api/admin/experience/motion', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = (await res.json().catch(() => ({}))) as {
        settings?: ExperienceMotionEngineSettings;
        versions?: ExperienceVersionRecord[];
        error?: string;
      };
      if (!res.ok) {
        setError(body.error ?? `Motion engine action (${action}) failed.`);
        return;
      }
      if (body.settings) {
        setLiveSettings(body.settings);
        setSettings(hydrateEditableSettings(body.settings));
      }
      if (Array.isArray(body.versions)) {
        setVersions(body.versions);
      }
      setHasUnsaved(false);
      setPreviewReplayTick((t) => t + 1);

      if (action === 'save_draft') {
        setStatusNotice(
          'Saved isolated Motion Engine draft. Visitors still see published settings until you Publish Live.'
        );
      } else if (action === 'discard_draft') {
        setStatusNotice('Discarded unpublished draft and reverted to live settings.');
      } else if (action === 'restore_defaults') {
        setStatusNotice('Restored default BRIELLE Signature motion settings live.');
      } else if (action === 'rollback') {
        setStatusNotice(`Rolled back live Motion Engine to v${targetVersionNumber}.`);
      } else {
        setStatusNotice('Published Motion & Media Engine settings to live public website!');
      }
      onMediaRefresh?.();
    } finally {
      setSavingAction(null);
      setConfirmState(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-white/10 bg-[#0b0b0d] py-16 text-xs text-neutral-400">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Loading Motion &amp; Media Engine configuration...
      </div>
    );
  }

  const previewDisabled =
    previewMode === 'reduced' ||
    (previewMode === 'mobile' && settings.mobileFallback.strategy === 'static-gradient') ||
    settings.intensity === 'off';

  const preview3dLabel =
    previewMode === 'reduced'
      ? '3D Suspended (Reduced Motion)'
      : previewMode === 'mobile' && settings.mobileFallback.disable3dOnMobile
        ? '3D Off on Mobile Fallback'
        : settings.effects.ambient3dHero
          ? 'Lazy 3D Mist Active (WebGL)'
          : 'Ambient 3D Disabled';

  const previewVideoStatus =
    previewMode === 'reduced'
      ? 'Poster Frame (Reduced Motion)'
      : previewMode === 'mobile' && settings.mobileFallback.strategy !== 'mobile-video'
        ? `Mobile Fallback: ${settings.mobileFallback.strategy}`
        : settings.effects.heroBackgroundVideo && settings.mediaBindings.heroDesktopVideoUrl
          ? 'Adaptive MP4/WebM Active'
          : 'Static Poster Frame';

  const activeSandboxVideoUrl =
    previewMode === 'mobile'
      ? settings.mobileFallback.strategy === 'mobile-video'
        ? settings.mediaBindings.heroMobileVideoUrl || settings.mediaBindings.heroDesktopVideoUrl
        : null
      : settings.effects.heroBackgroundVideo
        ? settings.mediaBindings.heroDesktopVideoUrl
        : null;

  const isBusy = savingAction !== null;

  return (
    <div className="space-y-6">
      <AdminErrorBanner message={error} onRetry={() => loadSettings()} />

      {!schemaReady && (
        <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          Database migration `0030_motion_media_engine.sql` is pending on this environment — apply migrations before saving settings.
        </div>
      )}

      {statusNotice && (
        <div className="rounded-xl border border-[#84cc16]/40 bg-[#84cc16]/10 px-4 py-3 text-xs font-medium text-[#d9f99d]">
          {statusNotice}
        </div>
      )}

      {/* Action Bar: Save Draft -> Preview Live Site -> Publish -> Discard -> Restore Defaults */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0b0b0d] p-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold text-white">
              Global Motion &amp; Visual Effects Engine
            </span>
            <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-200">
              Live v{liveSettings.currentVersion}
            </span>
            {liveSettings.hasUnpublishedDraft && (
              <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-200">
                Draft Ready to Publish
              </span>
            )}
            {hasUnsaved && (
              <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                Unsaved Edits
              </span>
            )}
          </div>
          <p className="text-xs text-neutral-400">
            Save isolated drafts, preview directly on the real storefront (`/?motionPreview=draft`), publish live, or roll back any version safely.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isBusy}
            onClick={() => void runMotionAction('save_draft')}
            className="border-white/15 bg-white/5 text-xs text-white"
          >
            {savingAction === 'save_draft' ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="mr-1.5 h-3.5 w-3.5" />
            )}
            Save Draft
          </Button>

          <a
            href="/?motionPreview=draft"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#84cc16]/40 bg-[#84cc16]/10 px-3 text-xs font-semibold text-[#d9f99d] transition hover:bg-[#84cc16]/20"
            title={
              hasUnsaved
                ? 'Save Draft first so the storefront preview reflects your latest edits'
                : 'Preview saved draft or live settings directly on the real BRIELLE homepage'
            }
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Preview Storefront
          </a>

          {liveSettings.hasUnpublishedDraft && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={() => setConfirmState({ type: 'discard_draft' })}
              className="border-rose-400/35 bg-rose-500/10 text-xs text-rose-200"
            >
              <Trash2 className="mr-1.5 h-3.5 w-3.5" />
              Discard Draft
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isBusy}
            onClick={() => setConfirmState({ type: 'restore_defaults' })}
            className="border-white/15 bg-white/5 text-xs text-neutral-200 hover:text-white"
          >
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
            Restore Default Settings
          </Button>

          <Button
            type="button"
            variant="lime"
            size="sm"
            disabled={isBusy}
            onClick={() => setConfirmState({ type: 'publish' })}
          >
            {savingAction === 'publish' ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="mr-1.5 h-3.5 w-3.5" />
            )}
            Publish Live
          </Button>
        </div>
      </div>

      {/* Main Controls + Preview Columns */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          {/* Approved Animation Presets */}
          <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0b0b0d] p-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#a3e635]">
                <Sparkles className="h-3.5 w-3.5" />
                Approved Animation Presets
              </h2>
              <span className="text-[11px] text-neutral-500">No custom code needed</span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {MOTION_ENGINE_PRESET_IDS.map((id) => {
                const preset = APPROVED_MOTION_PRESETS[id];
                const active = settings.presetId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => applyPreset(id)}
                    className={`rounded-xl border p-3 text-left transition ${
                      active
                        ? 'border-[#84cc16]/60 bg-[#84cc16]/12'
                        : 'border-white/10 bg-[#07080a] hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">{preset.name}</span>
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-semibold uppercase text-[#d9f99d]">
                        {preset.badge}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-neutral-400">
                      {preset.description}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Speed & Intensity Controls */}
            <div className="grid grid-cols-1 gap-4 border-t border-white/10 pt-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold text-neutral-300">
                  Transition Duration / Speed
                </Label>
                <div className="grid grid-cols-4 gap-1.5">
                  {TRANSITION_SPEEDS.map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => {
                        setSettings((prev) => ({ ...prev, speed: spd }));
                        setHasUnsaved(true);
                        setPreviewReplayTick((t) => t + 1);
                      }}
                      className={`min-h-[34px] rounded-lg border px-2 text-[11px] font-semibold capitalize transition ${
                        settings.speed === spd
                          ? 'border-[#84cc16]/60 bg-[#84cc16]/20 text-[#d9f99d]'
                          : 'border-white/10 bg-[#050508] text-neutral-400 hover:text-white'
                      }`}
                    >
                      {spd}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold text-neutral-300">
                  Global Effect Intensity
                </Label>
                <div className="grid grid-cols-4 gap-1.5">
                  {ANIMATION_INTENSITIES.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => {
                        setSettings((prev) => ({ ...prev, intensity: lvl }));
                        setHasUnsaved(true);
                        setPreviewReplayTick((t) => t + 1);
                      }}
                      className={`min-h-[34px] rounded-lg border px-2 text-[11px] font-semibold capitalize transition ${
                        settings.intensity === lvl
                          ? 'border-[#84cc16]/60 bg-[#84cc16]/20 text-[#d9f99d]'
                          : 'border-white/10 bg-[#050508] text-neutral-400 hover:text-white'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Individual Effects Matrix */}
          <div className="space-y-4 rounded-2xl border border-white/10 bg-[#0b0b0d] p-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#a3e635]">
                <Layers className="h-3.5 w-3.5" />
                Individual Visual, 3D &amp; Video Effect Switches
              </h2>
              <span className="text-[11px] text-neutral-500">
                {Object.values(settings.effects).filter(Boolean).length}/
                {Object.keys(settings.effects).length} enabled
              </span>
            </div>

            {(['Visual Effects', '3D Experience', 'Video & Scroll'] as const).map((groupName) => (
              <div key={groupName} className="space-y-2">
                <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">
                  {groupName}
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {EFFECT_CONTROLS.filter((ctrl) => ctrl.group === groupName).map((ctrl) => {
                    const enabled = settings.effects[ctrl.key];
                    return (
                      <label
                        key={ctrl.key}
                        className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-2.5 transition ${
                          enabled
                            ? 'border-[#84cc16]/35 bg-[#0d190f]'
                            : 'border-white/8 bg-[#07080a]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={enabled}
                          onChange={() => toggleEffect(ctrl.key)}
                          className="mt-0.5 h-4 w-4 rounded border-white/25 bg-[#050508] accent-[#84cc16]"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-white">{ctrl.label}</p>
                          <p className="text-[10px] leading-snug text-neutral-400">
                            {ctrl.description}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Version History & Rollback */}
          <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0b0b0d] p-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#a3e635]">
                <History className="h-3.5 w-3.5" />
                Motion Version History &amp; Rollback ({versions.length})
              </h2>
              <span className="text-[11px] text-neutral-500">Immutable audit snapshots</span>
            </div>

            {versions.length === 0 ? (
              <p className="rounded-xl border border-dashed border-white/10 bg-[#050508] p-4 text-xs text-neutral-500">
                Save a draft or publish an update to record rollback points here.
              </p>
            ) : (
              <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                {versions.map((ver) => (
                  <div
                    key={ver.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#050508] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-white">v{ver.versionNumber}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${
                            ver.workflowStatus === 'published'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : ver.workflowStatus === 'draft'
                                ? 'bg-sky-500/15 text-sky-300'
                                : 'bg-white/10 text-neutral-400'
                          }`}
                        >
                          {ver.workflowStatus}
                        </span>
                        {ver.versionNumber === liveSettings.currentVersion && (
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#a3e635]" />
                        )}
                      </div>
                      <p className="truncate text-[11px] text-neutral-300">{ver.changeSummary}</p>
                      <p className="text-[10px] text-neutral-500">
                        {new Date(ver.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isBusy}
                      onClick={() =>
                        setConfirmState({ type: 'rollback', versionNumber: ver.versionNumber })
                      }
                      className="h-7 border-white/15 bg-white/5 px-2.5 text-[11px] text-white"
                    >
                      <RotateCcw className="mr-1 h-3 w-3" />
                      Restore v{ver.versionNumber}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Live Effects Preview + Mobile Fallbacks + All 8 Video/Poster Bindings */}
        <div className="space-y-4 lg:col-span-5">
          {/* Interactive Safe Effects Preview Sandbox */}
          <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0b0b0d] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#a3e635]">
                <Play className="h-3.5 w-3.5" />
                Responsive Motion &amp; Video Preview
              </h2>
              <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#050508] p-0.5">
                {[
                  { id: 'desktop', label: 'Desktop', icon: Monitor },
                  { id: 'mobile', label: 'Mobile', icon: Smartphone },
                  { id: 'reduced', label: 'Reduced', icon: VolumeX },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = previewMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setPreviewMode(tab.id as 'desktop' | 'mobile' | 'reduced')}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold transition ${
                        active ? 'bg-[#84cc16] text-[#041106]' : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      <Icon className="h-3 w-3" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              key={previewReplayTick}
              className={`relative overflow-hidden rounded-xl border border-white/15 p-4 transition-all ${
                previewMode === 'mobile' ? 'mx-auto max-w-[300px]' : 'w-full'
              } ${
                !previewDisabled && settings.effects.animatedGradients
                  ? 'bg-brielle-gradient-animated bg-gradient-to-br from-[#040905] via-[#0e2615] to-[#040508]'
                  : 'bg-[#050906]'
              }`}
            >
              {!previewDisabled &&
                settings.effects.floatingFruitElements &&
                !(previewMode === 'mobile' && settings.mobileFallback.disableFloatingFruitOnMobile) && (
                  <div className="pointer-events-none absolute right-3 top-3 flex gap-1.5 text-[10px]">
                    <span className="animate-float-botanical rounded-full border border-[#84cc16]/40 bg-[#84cc16]/15 px-2 py-0.5 text-[#a3e635]">
                      Botanical Accent
                    </span>
                  </div>
                )}

              {activeSandboxVideoUrl && !previewDisabled ? (
                <div className="mb-3 overflow-hidden rounded-lg border border-white/10 bg-black">
                  <video
                    src={activeSandboxVideoUrl}
                    poster={settings.mediaBindings.heroPosterUrl || '/images/hero-bottles.png'}
                    muted
                    controls
                    playsInline
                    className="h-32 w-full object-cover"
                  />
                </div>
              ) : null}

              <div className="flex items-center gap-3">
                <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-black/60">
                  <Image
                    src={settings.mediaBindings.heroPosterUrl || '/images/hero-bottles.png'}
                    alt="Preview poster"
                    fill
                    unoptimized
                    sizes="80px"
                    className={`object-contain transition-transform ${
                      !previewDisabled && settings.effects.heroBottleEntrance
                        ? 'animate-scale-in'
                        : ''
                    }`}
                  />
                </div>
                <div className="min-w-0 space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#a3e635]">
                    {settings.speed} · {settings.intensity}
                  </p>
                  <p
                    className={`font-serif text-base font-bold text-white ${
                      !previewDisabled && settings.effects.cinematicHeroTransitions
                        ? 'animate-rise'
                        : ''
                    }`}
                  >
                    100% Cold-Pressed
                  </p>
                  <span
                    className={`inline-flex items-center rounded-full bg-[#84cc16] px-3 py-1 text-[10px] font-extrabold uppercase text-[#041106] ${
                      !previewDisabled && settings.effects.ctaMicrointeractions ? 'shine' : ''
                    }`}
                  >
                    EXPLORE JUICES
                  </span>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-white/10 pt-2.5 text-[10px] text-neutral-300">
                <span className="rounded bg-black/50 px-2 py-0.5">{preview3dLabel}</span>
                <span className="rounded bg-black/50 px-2 py-0.5">{previewVideoStatus}</span>
                <span className="rounded bg-black/50 px-2 py-0.5">
                  Scroll Reveal: {!previewDisabled && settings.effects.scrollReveals ? 'On' : 'Static'}
                </span>
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPreviewReplayTick((t) => t + 1)}
                className="border-white/15 bg-white/5 text-[11px] text-neutral-200"
              >
                Replay Transition Preview
              </Button>
            </div>
          </div>

          {/* Mobile Fallbacks & Power Protection */}
          <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0b0b0d] p-4">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#a3e635]">
              <BatteryCharging className="h-3.5 w-3.5" />
              Mobile Fallbacks &amp; Power Protection
            </h2>

            <div className="space-y-1">
              <Label className="text-[11px] text-neutral-300">
                Mobile Video Delivery Strategy
              </Label>
              <select
                value={settings.mobileFallback.strategy}
                onChange={(e) => {
                  const val = e.target.value as ExperienceMotionEngineSettings['mobileFallback']['strategy'];
                  setSettings((prev) => ({
                    ...prev,
                    mobileFallback: { ...prev.mobileFallback, strategy: val },
                  }));
                  setHasUnsaved(true);
                }}
                className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
              >
                <option value="poster-only">Poster Image Only on Mobile (Lowest Battery/Data)</option>
                <option value="mobile-video">Use Mobile Alternative Video When Fast Network</option>
                <option value="static-gradient">Static Emerald Gradient Only on Mobile</option>
              </select>
            </div>

            <div className="space-y-2 text-xs text-neutral-300">
              {[
                {
                  label: 'Disable ambient 3D WebGL on mobile screens',
                  checked: settings.mobileFallback.disable3dOnMobile,
                  onToggle: () =>
                    setSettings((p) => ({
                      ...p,
                      mobileFallback: {
                        ...p.mobileFallback,
                        disable3dOnMobile: !p.mobileFallback.disable3dOnMobile,
                      },
                    })),
                },
                {
                  label: 'Disable scroll parallax on touchscreens',
                  checked: settings.mobileFallback.disableParallaxOnMobile,
                  onToggle: () =>
                    setSettings((p) => ({
                      ...p,
                      mobileFallback: {
                        ...p.mobileFallback,
                        disableParallaxOnMobile: !p.mobileFallback.disableParallaxOnMobile,
                      },
                    })),
                },
                {
                  label: 'Hide floating fruit accents on small mobile frames',
                  checked: settings.mobileFallback.disableFloatingFruitOnMobile,
                  onToggle: () =>
                    setSettings((p) => ({
                      ...p,
                      mobileFallback: {
                        ...p.mobileFallback,
                        disableFloatingFruitOnMobile: !p.mobileFallback.disableFloatingFruitOnMobile,
                      },
                    })),
                },
                {
                  label: 'Respect OS prefers-reduced-motion setting',
                  checked: settings.respectReducedMotion,
                  onToggle: () =>
                    setSettings((p) => ({ ...p, respectReducedMotion: !p.respectReducedMotion })),
                },
                {
                  label: 'Auto-degrade on Save-Data, 2G & low-RAM hardware',
                  checked: settings.respectLowBandwidthAndBattery,
                  onToggle: () =>
                    setSettings((p) => ({
                      ...p,
                      respectLowBandwidthAndBattery: !p.respectLowBandwidthAndBattery,
                    })),
                },
              ].map((row) => (
                <label key={row.label} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={row.checked}
                    onChange={() => {
                      row.onToggle();
                      setHasUnsaved(true);
                    }}
                    className="h-4 w-4 rounded border-white/25 bg-[#050508] accent-[#84cc16]"
                  />
                  <span>{row.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* All 8 Hero & Showcase Media Bindings */}
          <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0b0b0d] p-4">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#a3e635]">
              <Film className="h-3.5 w-3.5" />
              Hero &amp; Showcase Video / Poster Bindings
            </h2>
            <p className="text-[11px] text-neutral-400">
              Bind uploaded MP4/WebM loops, dedicated mobile video alternatives, and poster images ({mediaAssets.length} active assets).
            </p>

            {(
              [
                {
                  key: 'heroDesktopVideoUrl',
                  label: 'Hero Desktop Video (.mp4)',
                  kind: 'video',
                },
                {
                  key: 'heroMobileVideoUrl',
                  label: 'Hero Mobile Alternative Video (.mp4)',
                  kind: 'video',
                },
                {
                  key: 'heroWebmVideoUrl',
                  label: 'Hero WebM Source (.webm)',
                  kind: 'video',
                },
                {
                  key: 'heroPosterUrl',
                  label: 'Hero Video Poster Fallback Image',
                  kind: 'image',
                },
                {
                  key: 'showcaseDesktopVideoUrl',
                  label: 'Showcase Desktop Video (.mp4)',
                  kind: 'video',
                },
                {
                  key: 'showcaseMobileVideoUrl',
                  label: 'Showcase Mobile Alternative Video (.mp4)',
                  kind: 'video',
                },
                {
                  key: 'showcaseWebmVideoUrl',
                  label: 'Showcase WebM Source (.webm)',
                  kind: 'video',
                },
                {
                  key: 'showcasePosterUrl',
                  label: 'Showcase Poster Fallback Image',
                  kind: 'image',
                },
              ] as const
            ).map((field) => (
              <div key={field.key} className="space-y-1">
                <Label className="text-[11px] text-neutral-300">{field.label}</Label>
                <div className="flex gap-1.5">
                  <Input
                    value={settings.mediaBindings[field.key] ?? ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSettings((prev) => ({
                        ...prev,
                        mediaBindings: {
                          ...prev.mediaBindings,
                          [field.key]: val || null,
                        },
                      }));
                      setHasUnsaved(true);
                    }}
                    placeholder={
                      field.kind === 'video' ? 'Optional / or https://...mp4' : '/images/hero-bottles.png'
                    }
                    className="h-8 border-white/15 bg-[#050508] text-xs text-white"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setPickerTarget(field.key)}
                    className="h-8 shrink-0 border-white/15 bg-white/5 px-2.5 text-[11px] text-neutral-200"
                  >
                    <ImageIcon className="mr-1 h-3 w-3" />
                    Pick
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <MediaAssetPickerDialog
        open={Boolean(pickerTarget)}
        onOpenChange={(open) => {
          if (!open) setPickerTarget(null);
        }}
        acceptKind={pickerTarget?.includes('Poster') ? 'image' : 'video'}
        onSelect={({ url }) => {
          if (!pickerTarget) return;
          setSettings((prev) => ({
            ...prev,
            mediaBindings: {
              ...prev.mediaBindings,
              [pickerTarget]: url,
            },
          }));
          setHasUnsaved(true);
        }}
      />

      <AdminConfirmDialog
        open={Boolean(confirmState)}
        onOpenChange={(open) => {
          if (!open) setConfirmState(null);
        }}
        title={
          confirmState?.type === 'restore_defaults'
            ? 'Restore Default Motion & Media Settings?'
            : confirmState?.type === 'discard_draft'
              ? 'Discard Unpublished Motion Draft?'
              : confirmState?.type === 'rollback'
                ? `Roll Back Live Motion Engine to v${confirmState.versionNumber}?`
                : 'Publish Motion & Media Changes Live?'
        }
        description={
          confirmState?.type === 'restore_defaults'
            ? 'Reverts all global effect switches, speed multipliers, mobile fallback preferences, and media bindings to BRIELLE Signature defaults and records an audit entry.'
            : confirmState?.type === 'discard_draft'
              ? 'Discards the pending draft settings without touching live public website settings.'
              : confirmState?.type === 'rollback'
                ? `Replaces live motion settings with historical snapshot v${confirmState.versionNumber} and invalidates storefront caches immediately.`
                : 'Updates the live public website motion presets, video bindings, and mobile fallback behavior immediately.'
        }
        confirmLabel={
          confirmState?.type === 'restore_defaults'
            ? 'Restore Defaults'
            : confirmState?.type === 'discard_draft'
              ? 'Discard Draft'
              : confirmState?.type === 'rollback'
                ? `Restore v${confirmState.versionNumber}`
                : 'Publish Live'
        }
        busy={isBusy}
        onConfirm={() => {
          if (!confirmState) return;
          if (confirmState.type === 'rollback') {
            void runMotionAction('rollback', confirmState.versionNumber);
          } else {
            void runMotionAction(confirmState.type);
          }
        }}
      />
    </div>
  );
}
