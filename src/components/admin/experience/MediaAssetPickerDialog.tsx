'use client';

import * as React from 'react';
import Image from 'next/image';
import { Film, Image as ImageIcon, Loader2, Search, Upload } from 'lucide-react';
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
import type { ExperienceMediaAssetRecord } from '@/lib/experience/types';

const ALLOWED_UPLOAD_MIME_TYPES: Record<'image' | 'video' | 'all', readonly string[]> = {
  image: ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'],
  video: ['video/mp4', 'video/webm'],
  all: ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'video/mp4', 'video/webm'],
};
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

interface MediaAssetPickerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (asset: { url: string; alt: string; assetId?: string; mediaKind?: string }) => void;
  defaultCategory?: ExperienceMediaAssetRecord['category'];
  acceptKind?: 'image' | 'video' | 'all';
}

export function MediaAssetPickerDialog({
  open,
  onOpenChange,
  onSelect,
  defaultCategory = 'hero',
  acceptKind = 'image',
}: MediaAssetPickerDialogProps) {
  const [assets, setAssets] = React.useState<ExperienceMediaAssetRecord[]>([]);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [title, setTitle] = React.useState('');
  const [altText, setAltText] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [duplicateMatch, setDuplicateMatch] = React.useState<ExperienceMediaAssetRecord | null>(
    null
  );
  const fileRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch('/api/admin/experience/media', { cache: 'no-store' })
      .then((res) => {
        if (!res.ok) throw new Error('Unable to load media library');
        return res.json() as Promise<{ assets?: ExperienceMediaAssetRecord[] }>;
      })
      .then((body) => {
        if (cancelled) return;
        setAssets(Array.isArray(body.assets) ? body.assets : []);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Unable to load media assets.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const handleUpload = async (event: React.FormEvent) => {
    event.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setError('Select an asset file first.');
      return;
    }
    const allowedMimes = ALLOWED_UPLOAD_MIME_TYPES[acceptKind];
    if (!allowedMimes.includes(file.type)) {
      setError(
        acceptKind === 'video'
          ? 'Unsupported format. Please select an MP4 or WebM video.'
          : 'Unsupported format. Allowed formats: SVG, PNG, JPEG, WebP.'
      );
      return;
    }
    if (file.size < 1 || file.size > MAX_UPLOAD_BYTES) {
      setError('File size must be between 1 byte and 10 MB.');
      return;
    }

    setUploading(true);
    setError(null);
    setDuplicateMatch(null);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('title', title.trim() || file.name);
      form.append('altText', altText.trim() || title.trim() || file.name);
      form.append('category', defaultCategory);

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
        setDuplicateMatch(body.duplicateAsset);
        setError(body.error ?? 'Duplicate file already exists in the Asset Library.');
        return;
      }
      if (!res.ok || !body.asset) {
        setError(body.error ?? 'Upload failed.');
        return;
      }

      onSelect({
        url: body.asset.publicUrl,
        alt: body.asset.altText || body.asset.title,
        assetId: body.asset.id,
      });
      onOpenChange(false);
    } finally {
      setUploading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-white/15 bg-[#101014] text-white sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-white">
            <ImageIcon className="h-4 w-4 text-[#a3e635]" />
            Select or Upload Brand Media
          </DialogTitle>
          <DialogDescription className="text-xs text-neutral-400">
            Pick an approved asset from the Media Library or upload validated SVG, PNG, JPEG, WebP, or video files (up to 10 MB).
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="space-y-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
            <p>{error}</p>
            {duplicateMatch && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-red-400/20 pt-2">
                <span className="text-[11px] text-neutral-200">
                  Existing asset: <strong>{duplicateMatch.title}</strong> ({duplicateMatch.category})
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="lime"
                  onClick={() => {
                    onSelect({
                      url: duplicateMatch.publicUrl,
                      alt: duplicateMatch.altText || duplicateMatch.title,
                      assetId: duplicateMatch.id,
                      mediaKind: duplicateMatch.mediaKind,
                    });
                    onOpenChange(false);
                  }}
                  className="h-7 text-[11px]"
                >
                  Use Existing Asset
                </Button>
              </div>
            )}
          </div>
        )}

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-neutral-500" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter assets by title, category, or tag..."
            className="h-8 border-white/15 bg-[#060608] pl-8 text-xs text-white"
          />
        </div>

        <div className="max-h-[260px] overflow-y-auto rounded-xl border border-white/10 bg-[#060608] p-3">
          {loading ? (
            <div className="flex items-center justify-center py-8 text-xs text-neutral-400">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading assets...
            </div>
          ) : assets.length === 0 ? (
            <p className="py-8 text-center text-xs text-neutral-500">
              No media assets found. Upload an image below.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {assets
                .filter(
                  (a) =>
                    (acceptKind === 'all' ||
                      a.mediaKind === acceptKind ||
                      (acceptKind === 'image' && a.mediaKind === 'vector')) &&
                    (!searchQuery.trim() ||
                      a.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      a.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      a.tags.some((t) =>
                        t.toLowerCase().includes(searchQuery.toLowerCase())
                      ))
                )
                .map((asset) => (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => {
                      onSelect({
                        url: asset.publicUrl,
                        alt: asset.altText || asset.title,
                        assetId: asset.id,
                        mediaKind: asset.mediaKind,
                      });
                      onOpenChange(false);
                    }}
                    className="group overflow-hidden rounded-xl border border-white/10 bg-[#0b0b0f] text-left transition hover:border-[#84cc16]/60"
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-black/50">
                      {asset.mediaKind === 'video' ? (
                        <div className="flex h-full items-center justify-center bg-[#09120c] text-xs text-[#a3e635]">
                          <Film className="mr-1.5 h-4 w-4" />
                          <span>Video Loop</span>
                        </div>
                      ) : (
                        <Image
                          src={asset.publicUrl}
                          alt={asset.altText || asset.title}
                          fill
                          unoptimized
                          sizes="(max-width: 640px) 50vw, 220px"
                          className="object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      )}
                    </div>
                    <div className="p-2">
                      <p className="truncate text-[11px] font-semibold text-white">
                        {asset.title}
                      </p>
                      <p className="text-[10px] uppercase tracking-wider text-neutral-500">
                        {asset.category}
                      </p>
                    </div>
                  </button>
                ))}
            </div>
          )}
        </div>

        <form onSubmit={handleUpload} className="space-y-3 rounded-xl border border-white/10 bg-[#08080b] p-3">
          <p className="text-xs font-semibold text-white">Upload New Visual Asset</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="media-picker-title" className="text-[11px] text-neutral-300">
                Asset Title
              </Label>
              <Input
                id="media-picker-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Festive Hero Bottle Trio"
                className="border-white/15 bg-[#050508] text-xs text-white"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="media-picker-alt" className="text-[11px] text-neutral-300">
                Accessible Alt Text
              </Label>
              <Input
                id="media-picker-alt"
                value={altText}
                onChange={(e) => setAltText(e.target.value)}
                placeholder="Chilled Brielle cold-pressed bottles"
                className="border-white/15 bg-[#050508] text-xs text-white"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              ref={fileRef}
              type="file"
              accept={
                acceptKind === 'video'
                  ? 'video/mp4,video/webm'
                  : acceptKind === 'all'
                    ? 'image/png,image/jpeg,image/webp,image/svg+xml,video/mp4,video/webm'
                    : 'image/png,image/jpeg,image/webp,image/svg+xml'
              }
              className="text-xs text-neutral-300 file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-white/20"
            />
            <Button type="submit" variant="lime" size="sm" disabled={uploading}>
              {uploading ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="mr-1.5 h-3.5 w-3.5" />
              )}
              Upload &amp; Use
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
