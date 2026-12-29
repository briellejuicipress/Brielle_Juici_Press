'use client';

import * as React from 'react';
import Image from 'next/image';
import {
  AlertTriangle,
  Archive,
  Check,
  Copy,
  Eye,
  FileText,
  Film,
  FolderArchive,
  History,
  Link2,
  Loader2,
  Lock,
  RotateCcw,
  Search,
  Upload,
} from 'lucide-react';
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
import type {
  ExperienceMediaAssetRecord,
  ExperienceMediaCategory,
  ExperienceMediaVersionEntry,
  MediaAssetUsageRef,
} from '@/lib/experience/types';

export interface AssetLibrarySectionProps {
  assets: ExperienceMediaAssetRecord[];
  assetUsages: Record<string, MediaAssetUsageRef[]>;
  onRefresh: () => Promise<void>;
  onError: (msg: string | null) => void;
  onNotice: (msg: string | null) => void;
}

const ASSET_CATEGORY_OPTIONS: ReadonlyArray<{
  value: ExperienceMediaCategory;
  label: string;
}> = [
  { value: 'logo', label: 'Logos' },
  { value: 'product', label: 'Product Photography' },
  { value: 'background', label: 'Background Imagery' },
  { value: 'ad_banner', label: 'Promotional Images' },
  { value: 'video_ad', label: 'Campaign Videos' },
  { value: 'illustration', label: 'Illustrations' },
  { value: 'icon', label: 'Icons' },
  { value: 'favicon', label: 'Favicons & App Icons' },
  { value: 'social', label: 'Social Media Creatives' },
  { value: 'document', label: 'Brand Documents (PDF)' },
  { value: 'hero', label: 'Hero Media' },
  { value: 'banner', label: 'Banners' },
  { value: 'lifestyle', label: 'Lifestyle Photography' },
  { value: 'brand', label: 'General Brand' },
  { value: 'motion', label: 'Motion Assets' },
  { value: 'general', label: 'General Assets' },
];

const QUICK_FILTER_CATEGORIES: readonly string[] = [
  'all',
  'logo',
  'product',
  'background',
  'ad_banner',
  'video_ad',
  'illustration',
  'icon',
  'favicon',
  'social',
  'document',
];

function formatBytes(bytes: number | null): string {
  if (!bytes || bytes <= 0) return 'Built-in / External';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function AssetLibrarySection({
  assets,
  assetUsages,
  onRefresh,
  onError,
  onNotice,
}: AssetLibrarySectionProps) {
  const [search, setSearch] = React.useState('');
  const [catFilter, setCatFilter] = React.useState<string>('all');
  const [showArchived, setShowArchived] = React.useState(false);
  const [archivedAssets, setArchivedAssets] = React.useState<ExperienceMediaAssetRecord[]>([]);
  const [archivedUsages, setArchivedUsages] = React.useState<
    Record<string, MediaAssetUsageRef[]>
  >({});
  const [loadingArchived, setLoadingArchived] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  // Upload & duplicate detection state
  const uploadFileRef = React.useRef<HTMLInputElement | null>(null);
  const replaceFileRef = React.useRef<HTMLInputElement | null>(null);
  const [replaceTargetId, setReplaceTargetId] = React.useState<string | null>(null);
  const [assetCategory, setAssetCategory] =
    React.useState<ExperienceMediaCategory>('logo');
  const [assetTitle, setAssetTitle] = React.useState('');
  const [assetAltText, setAssetAltText] = React.useState('');
  const [assetTags, setAssetTags] = React.useState('brand, approved');
  const [duplicateAsset, setDuplicateAsset] =
    React.useState<ExperienceMediaAssetRecord | null>(null);

  // Preview, metadata editor & version history modal
  const [inspectorAsset, setInspectorAsset] =
    React.useState<ExperienceMediaAssetRecord | null>(null);
  const [editTitle, setEditTitle] = React.useState('');
  const [editAlt, setEditAlt] = React.useState('');
  const [editCategory, setEditCategory] =
    React.useState<ExperienceMediaCategory>('general');
  const [editTags, setEditTags] = React.useState('');

  const loadArchivedAssets = React.useCallback(async () => {
    setLoadingArchived(true);
    try {
      const res = await fetch('/api/admin/experience/media?includeArchived=true', {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const body = (await res.json()) as {
        assets?: ExperienceMediaAssetRecord[];
        usages?: Record<string, MediaAssetUsageRef[]>;
      };
      const allList = Array.isArray(body.assets) ? body.assets : [];
      setArchivedAssets(allList.filter((a) => a.isArchived));
      setArchivedUsages(body.usages ?? {});
    } finally {
      setLoadingArchived(false);
    }
  }, []);

  const activeSourceList = showArchived ? archivedAssets : assets;
  const activeUsageMap = showArchived ? archivedUsages : assetUsages;

  const filteredAssets = activeSourceList.filter(
    (a) =>
      (catFilter === 'all' || a.category === catFilter) &&
      (!search.trim() ||
        a.title.toLowerCase().includes(search.toLowerCase()) ||
        a.mimeType.toLowerCase().includes(search.toLowerCase()) ||
        a.tags.some((t) => t.toLowerCase().includes(search.toLowerCase())))
  );

  const openInspector = (asset: ExperienceMediaAssetRecord) => {
    setInspectorAsset(asset);
    setEditTitle(asset.title);
    setEditAlt(asset.altText);
    setEditCategory(asset.category);
    setEditTags(asset.tags.join(', '));
  };

  const handleUploadAsset = async (options?: {
    replaceId?: string;
    allowDuplicate?: boolean;
  }) => {
    const replaceId = options?.replaceId;
    const file = (replaceId ? replaceFileRef.current : uploadFileRef.current)?.files?.[0];
    if (!file) {
      onError('Select an image, video, SVG, or PDF file first.');
      return;
    }
    setBusyId(replaceId ?? 'upload');
    onError(null);
    setDuplicateAsset(null);

    try {
      const form = new FormData();
      form.append('file', file);
      if (replaceId) {
        form.append('replaceAssetId', replaceId);
      } else {
        form.append('title', assetTitle.trim() || file.name);
        form.append('altText', assetAltText.trim() || assetTitle.trim() || file.name);
        form.append('category', assetCategory);
        form.append('tags', assetTags);
        if (options?.allowDuplicate) {
          form.append('allowDuplicate', 'true');
        }
      }

      const res = await fetch('/api/admin/experience/media', {
        method: 'POST',
        body: form,
      });
      const body = (await res.json().catch(() => ({}))) as {
        asset?: ExperienceMediaAssetRecord;
        duplicateAsset?: ExperienceMediaAssetRecord;
        code?: string;
        error?: string;
      };

      if (res.status === 409 && body.code === 'DUPLICATE_ASSET' && body.duplicateAsset) {
        setDuplicateAsset(body.duplicateAsset);
        onError(body.error ?? 'Duplicate asset detected in library.');
        return;
      }

      if (!res.ok) {
        onError(body.error ?? 'Failed to upload asset.');
        return;
      }

      setAssetTitle('');
      setAssetAltText('');
      setReplaceTargetId(null);
      if (uploadFileRef.current) uploadFileRef.current.value = '';
      if (replaceFileRef.current) replaceFileRef.current.value = '';
      onNotice(
        replaceId
          ? 'Replaced asset file in place and archived previous file version in history.'
          : `Uploaded "${body.asset?.title ?? file.name}" to central Asset Library.`
      );
      await onRefresh();
      if (inspectorAsset && body.asset && inspectorAsset.id === body.asset.id) {
        openInspector(body.asset);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveMetadata = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!inspectorAsset) return;
    setBusyId(inspectorAsset.id);
    onError(null);
    try {
      const parsedTags = editTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 15);
      const res = await fetch(`/api/admin/experience/media/${inspectorAsset.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editTitle.trim(),
          altText: editAlt.trim(),
          category: editCategory,
          tags: parsedTags,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        asset?: ExperienceMediaAssetRecord;
        error?: string;
      };
      if (!res.ok || !body.asset) {
        onError(body.error ?? 'Failed to update asset metadata.');
        return;
      }
      onNotice(`Updated metadata for "${body.asset.title}".`);
      openInspector(body.asset);
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleRestoreVersion = async (
    asset: ExperienceMediaAssetRecord,
    versionNumber: number
  ) => {
    setBusyId(asset.id);
    onError(null);
    try {
      const res = await fetch(`/api/admin/experience/media/${asset.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ restoreVersionNumber: versionNumber }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        asset?: ExperienceMediaAssetRecord;
        error?: string;
      };
      if (!res.ok || !body.asset) {
        onError(body.error ?? `Failed to restore v${versionNumber}.`);
        return;
      }
      onNotice(`Restored "${body.asset.title}" back to file version v${versionNumber}.`);
      openInspector(body.asset);
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleArchive = async (
    asset: ExperienceMediaAssetRecord,
    nextArchived: boolean
  ) => {
    setBusyId(asset.id);
    onError(null);
    try {
      const res = await fetch(`/api/admin/experience/media/${asset.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isArchived: nextArchived }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        onError(body.error ?? 'Archive blocked while asset is referenced on live content.');
        return;
      }
      onNotice(
        nextArchived
          ? `Archived "${asset.title}".`
          : `Restored "${asset.title}" to active Asset Library.`
      );
      if (showArchived) {
        await loadArchivedAssets();
      }
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleCopyUrl = async (asset: ExperienceMediaAssetRecord) => {
    try {
      await navigator.clipboard.writeText(asset.publicUrl);
      setCopiedId(asset.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      onError('Unable to copy asset URL to clipboard.');
    }
  };

  const inspectorVersions = Array.isArray(inspectorAsset?.metadata?.versionHistory)
    ? (inspectorAsset.metadata.versionHistory as ExperienceMediaVersionEntry[])
    : [];

  return (
    <div className="space-y-6">
      {/* Upload Card */}
      <div className="space-y-3 rounded-2xl border border-[#84cc16]/25 bg-[#08100b] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#a3e635]">
            <Upload className="h-3.5 w-3.5" />
            Upload Asset (PNG, JPEG, WebP, SVG, MP4, WebM, PDF · max 10 MB)
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              const next = !showArchived;
              setShowArchived(next);
              if (next) void loadArchivedAssets();
            }}
            className="h-7 border-white/15 bg-white/5 text-[11px] text-neutral-200"
          >
            <Archive className="mr-1.5 h-3 w-3" />
            {showArchived ? 'Back to Active Library' : 'Show Archived Assets'}
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <Input
            value={assetTitle}
            onChange={(e) => setAssetTitle(e.target.value)}
            placeholder="Asset title"
            className="border-white/15 bg-[#050508] text-xs text-white"
          />
          <select
            value={assetCategory}
            onChange={(e) => setAssetCategory(e.target.value as ExperienceMediaCategory)}
            className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
          >
            {ASSET_CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <Input
            value={assetAltText}
            onChange={(e) => setAssetAltText(e.target.value)}
            placeholder="Accessible alt / description"
            className="border-white/15 bg-[#050508] text-xs text-white"
          />
          <Input
            value={assetTags}
            onChange={(e) => setAssetTags(e.target.value)}
            placeholder="Tags (comma separated)"
            className="border-white/15 bg-[#050508] text-xs text-white"
          />
          <input
            ref={uploadFileRef}
            type="file"
            accept="image/svg+xml,image/png,image/jpeg,image/webp,video/mp4,video/webm,application/pdf"
            className="text-xs text-neutral-300 file:mr-2 file:rounded file:border-0 file:bg-white/10 file:px-2.5 file:py-1.5 file:text-xs file:font-semibold file:text-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="lime"
            size="sm"
            disabled={busyId !== null}
            onClick={() => void handleUploadAsset()}
          >
            {busyId === 'upload' && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
            Upload Asset to Central Library
          </Button>
          <span className="text-[11px] text-neutral-400">
            Automatic SHA-256 duplicate detection, magic-byte validation, and replacement versioning active.
          </span>
        </div>

        {/* Duplicate File Conflict Alert */}
        {duplicateAsset && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/40 bg-amber-500/10 p-3 text-xs text-amber-100">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <div>
                <p className="font-semibold">
                  Duplicate content detected: matches &ldquo;{duplicateAsset.title}&rdquo; ({duplicateAsset.category})
                </p>
                <p className="text-[11px] text-amber-200/80">
                  Reuse the existing centralized asset or upload a separate copy intentionally.
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  const target = duplicateAsset;
                  setDuplicateAsset(null);
                  openInspector(target);
                }}
                className="h-7 border-amber-300/40 bg-black/30 text-[11px] text-amber-100"
              >
                Inspect Existing Asset
              </Button>
              <Button
                type="button"
                size="sm"
                variant="lime"
                disabled={busyId !== null}
                onClick={() => void handleUploadAsset({ allowDuplicate: true })}
                className="h-7 text-[11px]"
              >
                Upload Copy Anyway
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Hidden File Replacement Input */}
      <input
        ref={replaceFileRef}
        type="file"
        accept="image/svg+xml,image/png,image/jpeg,image/webp,video/mp4,video/webm,application/pdf"
        onChange={() => {
          if (replaceTargetId) void handleUploadAsset({ replaceId: replaceTargetId });
        }}
        className="hidden"
      />

      {/* Search & Category Filter Bar */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full max-w-xs">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-neutral-500" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search assets by title, MIME, or tag..."
              className="border-white/15 bg-[#0b0b0d] pl-8 text-xs text-white"
            />
          </div>
          <span className="text-[11px] text-neutral-500">
            Showing {filteredAssets.length} {showArchived ? 'archived' : 'active'} asset(s)
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {QUICK_FILTER_CATEGORIES.map((cat) => {
            const label =
              cat === 'all'
                ? 'All'
                : ASSET_CATEGORY_OPTIONS.find((o) => o.value === cat)?.label ?? cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCatFilter(cat)}
                className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${
                  catFilter === cat
                    ? 'border-[#84cc16]/60 bg-[#84cc16]/15 text-[#d9f99d]'
                    : 'border-white/10 bg-[#0b0b0d] text-neutral-400 hover:border-white/20'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Assets Grid */}
      {loadingArchived ? (
        <div className="flex items-center justify-center rounded-2xl border border-white/10 bg-[#0b0b0d] py-16 text-xs text-neutral-400">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Loading archived assets...
        </div>
      ) : filteredAssets.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 bg-[#0b0b0d] p-10 text-center text-xs text-neutral-400">
          {showArchived
            ? 'No archived assets found.'
            : 'No assets match this search or category filter.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredAssets.map((asset) => {
            const refs = activeUsageMap[asset.id] ?? [];
            const isProtectedInUse = refs.some(
              (r) => r.status === 'published' || r.entityType === 'brand'
            );
            const versionCount = Array.isArray(asset.metadata?.versionHistory)
              ? asset.metadata.versionHistory.length
              : 0;

            return (
              <div
                key={asset.id}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-[#0b0b0d]"
              >
                <button
                  type="button"
                  onClick={() => openInspector(asset)}
                  className="group relative aspect-[16/10] w-full bg-[#050508] text-left"
                >
                  {asset.mediaKind === 'video' ? (
                    <div className="flex h-full flex-col items-center justify-center gap-1 text-xs text-[#a3e635]">
                      <Film className="h-6 w-6" />
                      <span>{asset.mimeType}</span>
                    </div>
                  ) : asset.mediaKind === 'document' ? (
                    <div className="flex h-full flex-col items-center justify-center gap-1 text-xs text-sky-300">
                      <FileText className="h-6 w-6" />
                      <span>Brand Document (PDF)</span>
                    </div>
                  ) : (
                    <Image
                      src={asset.publicUrl}
                      alt={asset.altText || asset.title}
                      fill
                      unoptimized
                      sizes="320px"
                      className="object-contain p-2 transition-transform duration-300 group-hover:scale-105"
                    />
                  )}
                  <span className="absolute right-2 top-2 rounded-full border border-white/15 bg-black/75 px-2 py-0.5 text-[10px] font-semibold text-white opacity-90">
                    <Eye className="mr-1 inline h-3 w-3" />
                    Preview
                  </span>
                </button>

                <div className="space-y-2.5 p-3.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate font-bold text-white">{asset.title}</p>
                    <span className="shrink-0 rounded bg-white/5 px-1.5 py-0.5 text-[10px] uppercase text-neutral-300">
                      {asset.category}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[10px] text-neutral-400">
                    <span>{asset.mimeType}</span>
                    <span>·</span>
                    <span>{formatBytes(asset.sizeBytes)}</span>
                    {versionCount > 0 && (
                      <>
                        <span>·</span>
                        <span className="text-[#a3e635]">
                          {versionCount} prior version{versionCount > 1 ? 's' : ''}
                        </span>
                      </>
                    )}
                  </div>

                  {asset.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {asset.tags.slice(0, 4).map((tag) => (
                        <span
                          key={tag}
                          className="rounded border border-white/10 bg-[#050508] px-1.5 py-0.5 text-[9px] text-neutral-400"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Live Usage References */}
                  <div className="rounded-lg border border-white/10 bg-[#050508] p-2 text-[10px]">
                    <p className="flex items-center gap-1 font-semibold text-neutral-300">
                      <Link2 className="h-3 w-3 text-[#a3e635]" />
                      Usage References ({refs.length})
                    </p>
                    {refs.length === 0 ? (
                      <p className="mt-0.5 text-neutral-500">Unreferenced — safe to archive.</p>
                    ) : (
                      <div className="mt-1 space-y-0.5">
                        {refs.slice(0, 2).map((r, i) => (
                          <p key={i} className="truncate text-[#d9f99d]">
                            • {r.entityType}: {r.title} ({r.status})
                          </p>
                        ))}
                        {refs.length > 2 && (
                          <p className="text-neutral-500">+{refs.length - 2} more reference(s)</p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => openInspector(asset)}
                      className="h-7 border-white/15 bg-white/5 px-2.5 text-[11px] text-white"
                    >
                      <History className="mr-1 h-3 w-3" />
                      Info &amp; Versions
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleCopyUrl(asset)}
                      className="h-7 border-white/15 bg-white/5 px-2 text-[11px] text-white"
                      title="Copy asset URL"
                    >
                      {copiedId === asset.id ? (
                        <Check className="h-3 w-3 text-[#a3e635]" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </Button>
                    {!asset.isArchived && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busyId !== null}
                        onClick={() => {
                          setReplaceTargetId(asset.id);
                          replaceFileRef.current?.click();
                        }}
                        className="h-7 flex-1 border-white/15 bg-white/5 text-[11px] text-white"
                      >
                        Replace
                      </Button>
                    )}
                    {asset.isArchived ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busyId !== null}
                        onClick={() => void handleToggleArchive(asset, false)}
                        className="h-7 border-[#84cc16]/35 bg-[#84cc16]/10 px-2.5 text-[11px] text-[#d9f99d]"
                      >
                        <RotateCcw className="mr-1 h-3 w-3" />
                        Restore
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busyId !== null}
                        onClick={() => void handleToggleArchive(asset, true)}
                        className={`h-7 px-2.5 text-[11px] ${
                          isProtectedInUse
                            ? 'border-amber-400/35 bg-amber-500/10 text-amber-200'
                            : 'border-rose-400/35 bg-rose-500/10 text-rose-200'
                        }`}
                        title={
                          isProtectedInUse
                            ? 'Protected: actively referenced by live published content. Replace file instead.'
                            : 'Archive unused asset'
                        }
                      >
                        {isProtectedInUse ? (
                          <Lock className="mr-1 h-3 w-3" />
                        ) : (
                          <FolderArchive className="mr-1 h-3 w-3" />
                        )}
                        {isProtectedInUse ? 'In Use' : 'Archive'}
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Rich Asset Inspector, Metadata Editor & Version History Modal */}
      <Dialog
        open={Boolean(inspectorAsset)}
        onOpenChange={(open) => {
          if (!open) setInspectorAsset(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto border-white/15 bg-[#101014] text-white sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="font-serif text-lg font-bold text-white">
              {inspectorAsset?.title}
            </DialogTitle>
            <DialogDescription className="text-xs text-neutral-400">
              Preview file, inspect usage references, edit tags/category, replace file, or restore a previous file version.
            </DialogDescription>
          </DialogHeader>

          {inspectorAsset && (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {/* Preview + Technical Metadata */}
              <div className="space-y-3">
                <div className="overflow-hidden rounded-xl border border-white/10 bg-[#050508]">
                  {inspectorAsset.mediaKind === 'video' ? (
                    <video
                      controls
                      src={inspectorAsset.publicUrl}
                      poster={inspectorAsset.posterUrl ?? undefined}
                      className="max-h-72 w-full bg-black object-contain"
                    />
                  ) : inspectorAsset.mediaKind === 'document' ? (
                    <div className="space-y-2 p-3">
                      <iframe
                        src={inspectorAsset.publicUrl}
                        title={inspectorAsset.title}
                        className="h-64 w-full rounded-lg bg-white"
                      />
                      <a
                        href={inspectorAsset.publicUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#a3e635] hover:underline"
                      >
                        Open PDF Brand Document in New Tab
                      </a>
                    </div>
                  ) : (
                    <div className="relative h-64 w-full">
                      <Image
                        src={inspectorAsset.publicUrl}
                        alt={inspectorAsset.altText || inspectorAsset.title}
                        fill
                        unoptimized
                        sizes="420px"
                        className="object-contain p-3"
                      />
                    </div>
                  )}
                </div>

                <div className="space-y-1.5 rounded-xl border border-white/10 bg-[#060608] p-3 text-[11px] text-neutral-300">
                  <p className="font-bold uppercase tracking-wider text-neutral-400">
                    File Information
                  </p>
                  <p>
                    MIME Type: <span className="font-mono text-white">{inspectorAsset.mimeType}</span>
                  </p>
                  <p>
                    File Size: <span className="text-white">{formatBytes(inspectorAsset.sizeBytes)}</span>
                  </p>
                  {typeof inspectorAsset.metadata?.originalFilename === 'string' && (
                    <p>
                      Original File:{' '}
                      <span className="font-mono text-white">
                        {inspectorAsset.metadata.originalFilename}
                      </span>
                    </p>
                  )}
                  {typeof inspectorAsset.metadata?.sha256 === 'string' && (
                    <p>
                      SHA-256:{' '}
                      <span className="font-mono text-neutral-400">
                        {inspectorAsset.metadata.sha256.slice(0, 20)}...
                      </span>
                    </p>
                  )}
                  <div className="flex items-center gap-2 pt-1">
                    <Input
                      readOnly
                      value={inspectorAsset.publicUrl}
                      className="h-7 border-white/10 bg-[#050508] font-mono text-[10px] text-neutral-300"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleCopyUrl(inspectorAsset)}
                      className="h-7 px-2 text-[10px]"
                    >
                      {copiedId === inspectorAsset.id ? 'Copied' : 'Copy'}
                    </Button>
                  </div>
                </div>
              </div>

              {/* Edit Metadata + Usage + Version History */}
              <div className="space-y-4">
                <form
                  onSubmit={handleSaveMetadata}
                  className="space-y-2.5 rounded-xl border border-white/10 bg-[#060608] p-3"
                >
                  <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                    Asset Metadata
                  </p>
                  <div className="space-y-1">
                    <Label className="text-[11px] text-neutral-300">Title</Label>
                    <Input
                      required
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="h-8 border-white/15 bg-[#050508] text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px] text-neutral-300">Category</Label>
                    <select
                      value={editCategory}
                      onChange={(e) =>
                        setEditCategory(e.target.value as ExperienceMediaCategory)
                      }
                      className="flex h-8 w-full rounded-md border border-white/15 bg-[#050508] px-2 text-xs text-white"
                    >
                      {ASSET_CATEGORY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px] text-neutral-300">Alt Text / Description</Label>
                    <Input
                      value={editAlt}
                      onChange={(e) => setEditAlt(e.target.value)}
                      className="h-8 border-white/15 bg-[#050508] text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px] text-neutral-300">Tags (comma separated)</Label>
                    <Input
                      value={editTags}
                      onChange={(e) => setEditTags(e.target.value)}
                      className="h-8 border-white/15 bg-[#050508] text-xs text-white"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button type="submit" variant="lime" size="sm" disabled={busyId !== null} className="h-7 text-[11px]">
                      Save Metadata
                    </Button>
                    {!inspectorAsset.isArchived && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busyId !== null}
                        onClick={() => {
                          setReplaceTargetId(inspectorAsset.id);
                          replaceFileRef.current?.click();
                        }}
                        className="h-7 border-white/15 bg-white/5 text-[11px] text-white"
                      >
                        <Upload className="mr-1 h-3 w-3" />
                        Replace File
                      </Button>
                    )}
                  </div>
                </form>

                {/* File Replacement Version History */}
                <div className="space-y-2 rounded-xl border border-white/10 bg-[#060608] p-3 text-[11px]">
                  <p className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-neutral-400">
                    <History className="h-3.5 w-3.5 text-[#a3e635]" />
                    File Version History ({inspectorVersions.length})
                  </p>
                  {inspectorVersions.length === 0 ? (
                    <p className="text-neutral-500">
                      Original file version active. Replacing this file preserves prior versions here for one-click restore.
                    </p>
                  ) : (
                    <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                      {inspectorVersions.map((ver) => (
                        <div
                          key={`${ver.versionNumber}-${ver.replacedAt}`}
                          className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#050508] px-2.5 py-2"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-white">
                              v{ver.versionNumber} · {ver.mimeType}
                            </p>
                            <p className="truncate text-[10px] text-neutral-400">
                              {formatBytes(ver.sizeBytes)} · {ver.note ?? 'Replaced'}
                            </p>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busyId !== null}
                            onClick={() =>
                              void handleRestoreVersion(inspectorAsset, ver.versionNumber)
                            }
                            className="h-7 shrink-0 border-white/15 bg-white/5 px-2 text-[10px] text-white"
                          >
                            <RotateCcw className="mr-1 h-3 w-3" />
                            Restore
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
