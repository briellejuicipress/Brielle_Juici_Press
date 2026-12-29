'use client';

import * as React from 'react';
import Image from 'next/image';
import { AdminPageShell } from '@/components/layout/AdminPageShell';
import {
  AdminConfirmDialog,
  AdminErrorBanner,
} from '@/components/analytics/AdminChartPrimitives';
import { AdminReauthDialog } from '@/components/auth/AdminReauthDialog';
import { MotionSettingsStudio } from '@/components/admin/experience/MotionSettingsStudio';
import { MediaAssetPickerDialog } from '@/components/admin/experience/MediaAssetPickerDialog';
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
  CalendarClock,
  Check,
  Copy,
  Eye,
  Film,
  Image as ImageIcon,
  Loader2,
  Monitor,
  Sliders,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  EXPERIENCE_MEDIA_CATEGORIES,
  type ExperienceMediaAssetRecord,
} from '@/lib/experience/types';

function formatAssetSize(sizeBytes: number | null): string {
  if (!sizeBytes || sizeBytes <= 0) return 'External / built-in';
  if (sizeBytes >= 1024 * 1024) return `${(sizeBytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(sizeBytes / 1024))} KB`;
}

export default function MotionMediaLibraryView() {
  const [activeTab, setActiveTab] = React.useState<'engine' | 'library'>('engine');
  const [assets, setAssets] = React.useState<ExperienceMediaAssetRecord[]>([]);
  const [schemaReady, setSchemaReady] = React.useState(true);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = React.useState<string>('all');
  const [searchQuery, setSearchQuery] = React.useState('');

  // Upload state
  const [uploading, setUploading] = React.useState(false);
  const [title, setTitle] = React.useState('');
  const [altText, setAltText] = React.useState('');
  const [category, setCategory] =
    React.useState<ExperienceMediaAssetRecord['category']>('hero');
  const [motionPreset, setMotionPreset] = React.useState('soft-float');
  const [posterUrl, setPosterUrl] = React.useState('');
  const [mobileVideoUrl, setMobileVideoUrl] = React.useState('');
  const [webmUrl, setWebmUrl] = React.useState('');
  const [scheduledStartAt, setScheduledStartAt] = React.useState('');
  const [scheduledEndAt, setScheduledEndAt] = React.useState('');
  const [compressionNotes, setCompressionNotes] = React.useState('');
  const [posterPickerTarget, setPosterPickerTarget] = React.useState<'upload' | 'inspector' | null>(
    null
  );
  const fileRef = React.useRef<HTMLInputElement | null>(null);
  const replaceFileRef = React.useRef<HTMLInputElement | null>(null);
  const [replaceTargetId, setReplaceTargetId] = React.useState<string | null>(null);

  // Responsive preview & edit modal
  const [previewAsset, setPreviewAsset] = React.useState<ExperienceMediaAssetRecord | null>(null);
  const [responsiveFrame, setResponsiveFrame] = React.useState<'desktop' | 'mobile'>('desktop');
  const [editPosterUrl, setEditPosterUrl] = React.useState('');
  const [editMobileVideoUrl, setEditMobileVideoUrl] = React.useState('');
  const [editWebmUrl, setEditWebmUrl] = React.useState('');
  const [editMotionPreset, setEditMotionPreset] = React.useState('');
  const [editCompressionNotes, setEditCompressionNotes] = React.useState('');
  const [savingInspector, setSavingInspector] = React.useState(false);

  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] =
    React.useState<ExperienceMediaAssetRecord | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [bindingId, setBindingId] = React.useState<string | null>(null);
  const [reauthOpen, setReauthOpen] = React.useState(false);
  const pendingDeleteRef = React.useRef<(() => Promise<void>) | null>(null);
  const [reloadTick, setReloadTick] = React.useState(0);
  const [engineRefreshTick, setEngineRefreshTick] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/experience/media', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) throw new Error('Unable to load media library');
        return (await res.json()) as {
          assets?: ExperienceMediaAssetRecord[];
          schemaReady?: boolean;
        };
      })
      .then((body) => {
        if (cancelled) return;
        setSchemaReady(body.schemaReady !== false);
        setAssets(Array.isArray(body.assets) ? body.assets : []);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load media.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const loadMedia = React.useCallback(async () => {
    setError(null);
    setReloadTick((t) => t + 1);
  }, []);

  const openResponsivePreview = (asset: ExperienceMediaAssetRecord) => {
    setPreviewAsset(asset);
    setResponsiveFrame('desktop');
    setEditPosterUrl(asset.posterUrl ?? '');
    setEditMobileVideoUrl(asset.mobileVideoUrl ?? '');
    setEditWebmUrl(asset.webmUrl ?? '');
    setEditMotionPreset(asset.motionPreset ?? 'soft-float');
    setEditCompressionNotes(asset.compressionNotes ?? '');
  };

  const handleUpload = async (event: React.FormEvent) => {
    event.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setError('Select a compressed image or MP4/WebM video file to upload.');
      return;
    }

    setUploading(true);
    setError(null);
    setNotice(null);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('title', title.trim() || file.name);
      form.append('altText', altText.trim() || title.trim() || file.name);
      form.append('category', category);
      form.append('motionPreset', motionPreset);
      if (posterUrl.trim()) form.append('posterUrl', posterUrl.trim());
      if (mobileVideoUrl.trim()) form.append('mobileVideoUrl', mobileVideoUrl.trim());
      if (webmUrl.trim()) form.append('webmUrl', webmUrl.trim());
      if (scheduledStartAt) form.append('scheduledStartAt', scheduledStartAt);
      if (scheduledEndAt) form.append('scheduledEndAt', scheduledEndAt);
      if (compressionNotes.trim()) form.append('compressionNotes', compressionNotes.trim());

      const res = await fetch('/api/admin/experience/media', {
        method: 'POST',
        body: form,
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(body.error ?? 'Failed to upload media asset.');
        return;
      }

      setTitle('');
      setAltText('');
      setPosterUrl('');
      setMobileVideoUrl('');
      setWebmUrl('');
      setScheduledStartAt('');
      setScheduledEndAt('');
      setCompressionNotes('');
      if (fileRef.current) fileRef.current.value = '';
      setNotice('Uploaded compressed media asset to the central library.');
      await loadMedia();
    } finally {
      setUploading(false);
    }
  };

  const handleReplaceFile = async () => {
    const file = replaceFileRef.current?.files?.[0];
    if (!file || !replaceTargetId) return;

    setUploading(true);
    setError(null);
    setNotice(null);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('replaceAssetId', replaceTargetId);

      const res = await fetch('/api/admin/experience/media', {
        method: 'POST',
        body: form,
      });
      const body = (await res.json().catch(() => ({}))) as {
        asset?: ExperienceMediaAssetRecord;
        error?: string;
      };
      if (!res.ok) {
        setError(body.error ?? 'Failed to replace media file.');
        return;
      }
      if (replaceFileRef.current) replaceFileRef.current.value = '';
      setReplaceTargetId(null);
      setNotice('Replaced media file in place and preserved live asset bindings & version history.');
      if (body.asset && previewAsset?.id === body.asset.id) {
        openResponsivePreview(body.asset);
      }
      await loadMedia();
    } finally {
      setUploading(false);
    }
  };

  const handleSaveInspector = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!previewAsset) return;
    setSavingInspector(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/experience/media/${previewAsset.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          posterUrl: editPosterUrl.trim() || null,
          mobileVideoUrl: editMobileVideoUrl.trim() || null,
          webmUrl: editWebmUrl.trim() || null,
          motionPreset: editMotionPreset || null,
          compressionNotes: editCompressionNotes.trim(),
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        asset?: ExperienceMediaAssetRecord;
        error?: string;
      };
      if (!res.ok || !body.asset) {
        setError(body.error ?? 'Failed to update responsive media configuration.');
        return;
      }
      openResponsivePreview(body.asset);
      setNotice(`Saved responsive delivery settings for "${body.asset.title}".`);
      await loadMedia();
    } finally {
      setSavingInspector(false);
    }
  };

  const handleBindToMotionDraft = async (
    asset: ExperienceMediaAssetRecord,
    slot: 'hero_video' | 'showcase_video' | 'hero_poster' | 'showcase_poster'
  ) => {
    setBindingId(asset.id);
    setError(null);
    setNotice(null);
    try {
      const mediaBindings =
        slot === 'hero_video'
          ? {
              heroDesktopVideoUrl: asset.publicUrl,
              ...(asset.mobileVideoUrl ? { heroMobileVideoUrl: asset.mobileVideoUrl } : {}),
              ...(asset.webmUrl ? { heroWebmVideoUrl: asset.webmUrl } : {}),
              ...(asset.posterUrl ? { heroPosterUrl: asset.posterUrl } : {}),
            }
          : slot === 'showcase_video'
            ? {
                showcaseDesktopVideoUrl: asset.publicUrl,
                ...(asset.mobileVideoUrl
                  ? { showcaseMobileVideoUrl: asset.mobileVideoUrl }
                  : {}),
                ...(asset.webmUrl ? { showcaseWebmVideoUrl: asset.webmUrl } : {}),
                ...(asset.posterUrl ? { showcasePosterUrl: asset.posterUrl } : {}),
              }
            : slot === 'hero_poster'
              ? { heroPosterUrl: asset.publicUrl }
              : { showcasePosterUrl: asset.publicUrl };

      const res = await fetch('/api/admin/experience/motion', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_draft',
          mediaBindings,
          changeSummary: `Bound "${asset.title}" to ${slot.replace('_', ' ')} draft`,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(body.error ?? 'Unable to bind media into Motion Engine draft.');
        return;
      }
      setEngineRefreshTick((t) => t + 1);
      setNotice(
        `Bound "${asset.title}" to Motion Engine draft (${slot.replace('_', ' ')}). Review & Publish in the Motion Settings tab.`
      );
    } finally {
      setBindingId(null);
    }
  };

  const executeArchive = async (asset: ExperienceMediaAssetRecord) => {
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/experience/media/${asset.id}`, {
        method: 'DELETE',
      });
      const body = (await res.json().catch(() => ({}))) as {
        error?: string;
        code?: string;
      };
      if (res.status === 403 && body.code === 'REAUTH_REQUIRED') {
        pendingDeleteRef.current = async () => {
          await executeArchive(asset);
        };
        setReauthOpen(true);
        return;
      }
      if (!res.ok) {
        setError(body.error ?? 'Unable to archive asset.');
        return;
      }
      await loadMedia();
    } finally {
      setDeleting(false);
    }
  };

  const filtered = assets.filter((asset) => {
    if (categoryFilter !== 'all' && asset.category !== categoryFilter) return false;
    if (
      searchQuery.trim() &&
      !`${asset.title} ${asset.altText} ${asset.category}`
        .toLowerCase()
        .includes(searchQuery.trim().toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  return (
    <AdminPageShell
      placeholder="Search media titles or categories..."
      onSearch={setSearchQuery}
    >
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-7xl space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#84cc16]/30 bg-[#84cc16]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#d9f99d]">
                <ImageIcon className="h-3 w-3" />
                Experience Management
              </div>
              <h1 className="mt-2 font-serif text-2xl font-bold text-white sm:text-3xl">
                Motion &amp; Media Library
              </h1>
              <p className="mt-1 max-w-2xl text-xs text-neutral-400 sm:text-sm">
                Manage approved animation presets, global intensity &amp; duration controls, selective 3D showcases, responsive hero/product media, poster images, and mobile fallbacks.
              </p>
            </div>

            <div className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#0b0b0d] p-1">
              <button
                type="button"
                onClick={() => setActiveTab('engine')}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold transition ${
                  activeTab === 'engine'
                    ? 'bg-[#84cc16] text-[#041106]'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                <Sliders className="h-3.5 w-3.5" />
                Motion &amp; Effects Settings
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('library')}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold transition ${
                  activeTab === 'library'
                    ? 'bg-[#84cc16] text-[#041106]'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                <Film className="h-3.5 w-3.5" />
                Media Library &amp; Scheduling ({assets.length})
              </button>
            </div>
          </div>

          {activeTab === 'engine' ? (
            <MotionSettingsStudio
              mediaAssets={assets}
              externalRefreshSignal={engineRefreshTick}
              onMediaRefresh={() => {
                void loadMedia();
              }}
            />
          ) : (
            <div className="space-y-6">
              <AdminErrorBanner message={error} onRetry={loadMedia} />

              {notice && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#84cc16]/40 bg-[#84cc16]/10 px-4 py-3 text-xs text-[#d9f99d]">
                  <span>{notice}</span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('engine')}
                    className="font-bold underline underline-offset-4 hover:text-white"
                  >
                    Open Motion Settings &rarr;
                  </button>
                </div>
              )}

              <SchemaUnavailableBanner
                visible={!loading && !schemaReady}
                moduleName="Media Asset Library"
                migrationHint="0028 & 0030"
              />

              {/* Hidden file input for in-place file replacement */}
              <input
                ref={replaceFileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml,video/mp4,video/webm"
                onChange={() => void handleReplaceFile()}
                className="hidden"
              />

              {/* Upload & Schedule Campaign Media Form */}
              <form
                onSubmit={handleUpload}
                className="space-y-4 rounded-2xl border border-white/10 bg-[#0b0b0d] p-4"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <div className="space-y-1">
                    <Label className="text-xs text-neutral-300">Asset Title</Label>
                    <Input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Cold-Pressed Trio Loop"
                      className="border-white/15 bg-[#050508] text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-neutral-300">Alt Description</Label>
                    <Input
                      value={altText}
                      onChange={(e) => setAltText(e.target.value)}
                      placeholder="Bottles with fresh fruit"
                      className="border-white/15 bg-[#050508] text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-neutral-300">Category</Label>
                    <select
                      value={category}
                      onChange={(e) =>
                        setCategory(e.target.value as ExperienceMediaAssetRecord['category'])
                      }
                      className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
                    >
                      {EXPERIENCE_MEDIA_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-neutral-300">Motion Behavior</Label>
                    <select
                      value={motionPreset}
                      onChange={(e) => setMotionPreset(e.target.value)}
                      className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
                    >
                      <option value="soft-float">Soft Float</option>
                      <option value="parallax-subtle">Subtle Parallax</option>
                      <option value="ambient-video">Ambient Video Loop</option>
                      <option value="static">Static / Reduced Motion</option>
                    </select>
                  </div>
                  <div className="flex flex-col justify-end gap-2">
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml,video/mp4,video/webm"
                      className="text-[11px] text-neutral-300 file:mr-2 file:rounded-lg file:border-0 file:bg-white/10 file:px-2.5 file:py-1 file:text-[11px] file:text-white"
                    />
                    <Button type="submit" variant="lime" size="sm" disabled={uploading}>
                      {uploading ? (
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="mr-1.5 h-3.5 w-3.5" />
                      )}
                      Upload Asset
                    </Button>
                  </div>
                </div>

                {/* Responsive Video & Schedule Campaign Window */}
                <div className="grid grid-cols-1 gap-3 border-t border-white/10 pt-3 sm:grid-cols-2 lg:grid-cols-5">
                  <div className="space-y-1">
                    <Label className="text-[11px] text-neutral-400">
                      Poster Fallback Image
                    </Label>
                    <div className="flex gap-1">
                      <Input
                        value={posterUrl}
                        onChange={(e) => setPosterUrl(e.target.value)}
                        placeholder="/images/hero-bottles.png"
                        className="h-8 flex-1 border-white/15 bg-[#050508] text-xs text-white"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setPosterPickerTarget('upload')}
                        className="h-8 px-2 text-[10px]"
                      >
                        Pick
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px] text-neutral-400">
                      Mobile Video Alternative URL
                    </Label>
                    <Input
                      value={mobileVideoUrl}
                      onChange={(e) => setMobileVideoUrl(e.target.value)}
                      placeholder="https://...mobile.mp4"
                      className="h-8 border-white/15 bg-[#050508] text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px] text-neutral-400">
                      WebM Compressed Source URL
                    </Label>
                    <Input
                      value={webmUrl}
                      onChange={(e) => setWebmUrl(e.target.value)}
                      placeholder="https://...loop.webm"
                      className="h-8 border-white/15 bg-[#050508] text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="flex items-center gap-1 text-[11px] text-neutral-400">
                      <CalendarClock className="h-3 w-3 text-[#a3e635]" />
                      Schedule Media Start
                    </Label>
                    <Input
                      type="datetime-local"
                      value={scheduledStartAt}
                      onChange={(e) => setScheduledStartAt(e.target.value)}
                      className="h-8 border-white/15 bg-[#050508] text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px] text-neutral-400">Schedule Media Expiry</Label>
                    <Input
                      type="datetime-local"
                      value={scheduledEndAt}
                      onChange={(e) => setScheduledEndAt(e.target.value)}
                      className="h-8 border-white/15 bg-[#050508] text-xs text-white"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-neutral-500">
                  Optimization guidance: hero/product images ideally WebP under 500 KB; MP4/WebM background or showcase loops 2–6 MB (10 MB max) paired with a crisp static poster fallback.
                </p>
              </form>

              {/* Category Filter Chips */}
              <div className="flex flex-wrap gap-1.5">
                {['all', ...EXPERIENCE_MEDIA_CATEGORIES].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`min-h-[34px] rounded-full border px-3 py-1 text-xs font-semibold capitalize transition ${
                      categoryFilter === cat
                        ? 'border-[#84cc16]/50 bg-[#84cc16]/15 text-[#d9f99d]'
                        : 'border-white/10 bg-[#0b0b0d] text-neutral-400 hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {loading ? (
                <div className="flex items-center justify-center rounded-2xl border border-white/10 bg-[#0b0b0d] py-16 text-xs text-neutral-400">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Loading media assets...
                </div>
              ) : filtered.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/15 bg-[#0b0b0d] p-12 text-center text-xs text-neutral-400">
                  No media assets match your current filter.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filtered.map((asset) => (
                    <div
                      key={asset.id}
                      className="flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-[#0b0b0d]"
                    >
                      <button
                        type="button"
                        onClick={() => openResponsivePreview(asset)}
                        className="group relative aspect-[16/10] w-full bg-black/60 text-left"
                      >
                        {asset.mediaKind === 'video' ? (
                          <div className="flex h-full flex-col items-center justify-center gap-1 text-neutral-300">
                            <Film className="h-5 w-5 text-[#a3e635]" />
                            <span className="text-xs font-medium">{asset.mimeType}</span>
                            <span className="text-[10px] text-neutral-500">
                              {formatAssetSize(asset.sizeBytes)}
                            </span>
                          </div>
                        ) : (
                          <Image
                            src={asset.publicUrl}
                            alt={asset.altText || asset.title}
                            fill
                            unoptimized
                            sizes="(max-width: 640px) 100vw, 380px"
                            className="object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        )}
                        <span className="absolute left-2.5 top-2.5 rounded-full border border-white/15 bg-black/75 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-neutral-200 backdrop-blur-sm">
                          {asset.category}
                        </span>
                        <span className="absolute bottom-2.5 right-2.5 rounded-full border border-white/15 bg-black/75 px-2.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
                          <Eye className="mr-1 inline h-3 w-3" />
                          Responsive Preview
                        </span>
                        {(asset.scheduledStartAt || asset.scheduledEndAt) && (
                          <span className="absolute right-2.5 top-2.5 rounded-full border border-amber-400/35 bg-black/75 px-2 py-0.5 text-[10px] font-semibold text-amber-200 backdrop-blur-sm">
                            Scheduled
                          </span>
                        )}
                      </button>

                      <div className="space-y-3 p-4">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-sm font-bold text-white">{asset.title}</p>
                            <span className="text-[10px] text-neutral-500">
                              {formatAssetSize(asset.sizeBytes)}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-xs text-neutral-400">
                            {asset.altText || 'No alt text'}
                          </p>
                          <div className="mt-1.5 flex flex-wrap gap-1.5 font-mono text-[10px]">
                            {asset.motionPreset && (
                              <span className="text-[#a3e635]">
                                Motion: {asset.motionPreset}
                              </span>
                            )}
                            {asset.mobileVideoUrl && (
                              <span className="rounded bg-white/10 px-1.5 py-0.5 text-neutral-300">
                                + Mobile Loop
                              </span>
                            )}
                            {asset.posterUrl && (
                              <span className="rounded bg-white/10 px-1.5 py-0.5 text-neutral-300">
                                + Poster
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Quick Bind to Motion Engine Draft */}
                        <div className="flex flex-wrap gap-1.5 border-t border-white/10 pt-2.5">
                          {asset.mediaKind === 'video' ? (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={bindingId === asset.id}
                                onClick={() => void handleBindToMotionDraft(asset, 'hero_video')}
                                className="h-7 flex-1 border-[#84cc16]/35 bg-[#84cc16]/10 px-2 text-[10px] text-[#d9f99d]"
                              >
                                <Sparkles className="mr-1 h-3 w-3" />
                                Use as Hero Video
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={bindingId === asset.id}
                                onClick={() =>
                                  void handleBindToMotionDraft(asset, 'showcase_video')
                                }
                                className="h-7 flex-1 border-white/15 bg-white/5 px-2 text-[10px] text-white"
                              >
                                Use in Showcase
                              </Button>
                            </>
                          ) : (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={bindingId === asset.id}
                                onClick={() => void handleBindToMotionDraft(asset, 'hero_poster')}
                                className="h-7 flex-1 border-[#84cc16]/35 bg-[#84cc16]/10 px-2 text-[10px] text-[#d9f99d]"
                              >
                                Set Hero Poster
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={bindingId === asset.id}
                                onClick={() =>
                                  void handleBindToMotionDraft(asset, 'showcase_poster')
                                }
                                className="h-7 flex-1 border-white/15 bg-white/5 px-2 text-[10px] text-white"
                              >
                                Set Showcase Poster
                              </Button>
                            </>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                          <div className="flex gap-1.5">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => openResponsivePreview(asset)}
                              className="h-7 border-white/15 bg-white/5 px-2 text-[11px] text-white"
                            >
                              <Eye className="mr-1 h-3 w-3" />
                              Preview
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={uploading}
                              onClick={() => {
                                setReplaceTargetId(asset.id);
                                replaceFileRef.current?.click();
                              }}
                              className="h-7 border-white/15 bg-white/5 px-2 text-[11px] text-white"
                            >
                              Replace
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                void navigator.clipboard?.writeText(asset.publicUrl);
                                setCopiedId(asset.id);
                                window.setTimeout(() => setCopiedId(null), 1500);
                              }}
                              className="h-7 border-white/15 bg-white/5 px-2 text-[11px] text-white"
                            >
                              {copiedId === asset.id ? (
                                <Check className="h-3 w-3 text-[#a3e635]" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                            </Button>
                          </div>

                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeleteTarget(asset)}
                            className="h-7 px-2 text-[11px] text-neutral-400 hover:text-red-300"
                          >
                            <Trash2 className="mr-1 h-3 w-3" />
                            Archive
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Responsive Media Preview & Poster / Replacement Modal */}
      <Dialog
        open={Boolean(previewAsset)}
        onOpenChange={(open) => {
          if (!open) setPreviewAsset(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto border-white/15 bg-[#101014] text-white sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="font-serif text-lg font-bold text-white">
              {previewAsset?.title}
            </DialogTitle>
            <DialogDescription className="text-xs text-neutral-400">
              Preview desktop and mobile delivery frames, inspect poster fallbacks, or replace the file in place without breaking live pages.
            </DialogDescription>
          </DialogHeader>

          {previewAsset && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#050508] p-0.5">
                  <button
                    type="button"
                    onClick={() => setResponsiveFrame('desktop')}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                      responsiveFrame === 'desktop'
                        ? 'bg-[#84cc16] text-[#041106]'
                        : 'text-neutral-300'
                    }`}
                  >
                    <Monitor className="h-3.5 w-3.5" />
                    Desktop (16:9)
                  </button>
                  <button
                    type="button"
                    onClick={() => setResponsiveFrame('mobile')}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                      responsiveFrame === 'mobile'
                        ? 'bg-[#84cc16] text-[#041106]'
                        : 'text-neutral-300'
                    }`}
                  >
                    <Smartphone className="h-3.5 w-3.5" />
                    Mobile (9:16)
                  </button>
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={uploading}
                  onClick={() => {
                    setReplaceTargetId(previewAsset.id);
                    replaceFileRef.current?.click();
                  }}
                  className="h-7 border-white/15 bg-white/5 text-[11px] text-white"
                >
                  <Upload className="mr-1 h-3 w-3" />
                  Replace Media File
                </Button>
              </div>

              <div
                className={`mx-auto overflow-hidden rounded-xl border border-white/15 bg-black ${
                  responsiveFrame === 'mobile' ? 'aspect-[9/16] max-w-[260px]' : 'aspect-[16/9] w-full'
                }`}
              >
                {previewAsset.mediaKind === 'video' ? (
                  <video
                    controls
                    playsInline
                    poster={editPosterUrl || previewAsset.posterUrl || '/images/hero-bottles.png'}
                    src={
                      responsiveFrame === 'mobile' && (editMobileVideoUrl || previewAsset.mobileVideoUrl)
                        ? editMobileVideoUrl || previewAsset.mobileVideoUrl || previewAsset.publicUrl
                        : previewAsset.publicUrl
                    }
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="relative h-full w-full">
                    <Image
                      src={previewAsset.publicUrl}
                      alt={previewAsset.altText || previewAsset.title}
                      fill
                      unoptimized
                      sizes="640px"
                      className="object-contain p-2"
                    />
                  </div>
                )}
              </div>

              <form
                onSubmit={handleSaveInspector}
                className="grid grid-cols-1 gap-3 rounded-xl border border-white/10 bg-[#060608] p-3 sm:grid-cols-2"
              >
                <div className="space-y-1">
                  <Label className="text-[11px] text-neutral-300">Poster Image Fallback</Label>
                  <div className="flex gap-1.5">
                    <Input
                      value={editPosterUrl}
                      onChange={(e) => setEditPosterUrl(e.target.value)}
                      placeholder="/images/hero-bottles.png"
                      className="h-8 flex-1 border-white/15 bg-[#050508] text-xs text-white"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setPosterPickerTarget('inspector')}
                      className="h-8 text-[11px]"
                    >
                      Pick
                    </Button>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px] text-neutral-300">Mobile Alternative Video URL</Label>
                  <Input
                    value={editMobileVideoUrl}
                    onChange={(e) => setEditMobileVideoUrl(e.target.value)}
                    placeholder="Optional https://...mobile.mp4"
                    className="h-8 border-white/15 bg-[#050508] text-xs text-white"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px] text-neutral-300">WebM Source URL</Label>
                  <Input
                    value={editWebmUrl}
                    onChange={(e) => setEditWebmUrl(e.target.value)}
                    placeholder="Optional https://...webm"
                    className="h-8 border-white/15 bg-[#050508] text-xs text-white"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px] text-neutral-300">Motion Preset Behavior</Label>
                  <select
                    value={editMotionPreset}
                    onChange={(e) => setEditMotionPreset(e.target.value)}
                    className="flex h-8 w-full rounded-md border border-white/15 bg-[#050508] px-2 text-xs text-white"
                  >
                    <option value="soft-float">Soft Float</option>
                    <option value="parallax-subtle">Subtle Parallax</option>
                    <option value="ambient-video">Ambient Video Loop</option>
                    <option value="static">Static / Reduced Motion</option>
                  </select>
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-[11px] text-neutral-300">
                    Optimization &amp; Compression Notes ({previewAsset.mimeType} · {formatAssetSize(previewAsset.sizeBytes)})
                  </Label>
                  <Input
                    value={editCompressionNotes}
                    onChange={(e) => setEditCompressionNotes(e.target.value)}
                    placeholder="H.264 1080p muted loop 3.4 MB, paired with WebP poster..."
                    className="h-8 border-white/15 bg-[#050508] text-xs text-white"
                  />
                </div>
                <div className="flex justify-end gap-2 sm:col-span-2">
                  <Button type="button" variant="outline" onClick={() => setPreviewAsset(null)}>
                    Close
                  </Button>
                  <Button type="submit" variant="lime" size="sm" disabled={savingInspector}>
                    {savingInspector && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                    Save Responsive Configuration
                  </Button>
                </div>
              </form>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <MediaAssetPickerDialog
        open={Boolean(posterPickerTarget)}
        onOpenChange={(open) => {
          if (!open) setPosterPickerTarget(null);
        }}
        acceptKind="image"
        defaultCategory="hero"
        onSelect={({ url }) => {
          if (posterPickerTarget === 'upload') {
            setPosterUrl(url);
          } else if (posterPickerTarget === 'inspector') {
            setEditPosterUrl(url);
          }
          setPosterPickerTarget(null);
        }}
      />

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={`Archive "${deleteTarget?.title ?? ''}"?`}
        description="Archiving removes this asset from the active selector library (blocked if referenced by live published pages or brand settings). Owner confirmation is required."
        confirmLabel="Archive Asset"
        busy={deleting}
        onConfirm={async () => {
          if (!deleteTarget) return;
          const target = deleteTarget;
          setDeleteTarget(null);
          await executeArchive(target);
        }}
      />

      <AdminReauthDialog
        open={reauthOpen}
        onOpenChange={setReauthOpen}
        actionLabel="archive this media asset"
        onVerified={async () => {
          const fn = pendingDeleteRef.current;
          pendingDeleteRef.current = null;
          if (fn) await fn();
        }}
      />
    </AdminPageShell>
  );
}
