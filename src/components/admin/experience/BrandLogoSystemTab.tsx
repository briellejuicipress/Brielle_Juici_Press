'use client';

import * as React from 'react';
import Image from 'next/image';
import { History, Laptop, RotateCcw, ShieldCheck, Smartphone, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { DEFAULT_LOGO_SYSTEM } from '@/lib/experience/defaults';
import type {
  ExperienceLogoSystem,
  ExperienceVersionRecord,
} from '@/lib/experience/types';

function inferAssetFormatBadge(url: string): string {
  const clean = url.split('?')[0]?.trim().toLowerCase() ?? '';
  if (clean.endsWith('.svg')) return 'SVG';
  if (clean.endsWith('.webp')) return 'WebP';
  if (clean.endsWith('.jpg') || clean.endsWith('.jpeg')) return 'JPEG';
  return 'PNG';
}

interface BrandLogoSystemTabProps {
  brandName: string;
  logoSystem: ExperienceLogoSystem;
  versions: ExperienceVersionRecord[];
  onChange: (next: ExperienceLogoSystem) => void;
  onPickAsset: (slotKey: keyof Omit<ExperienceLogoSystem, 'preserveAspectRatio' | 'leafTone' | 'wordmarkTone'>) => void;
  onRestoreLogoFromVersion: (versionNumber: number) => void;
}

const LOGO_SLOTS: ReadonlyArray<{
  key: keyof Omit<ExperienceLogoSystem, 'preserveAspectRatio' | 'leafTone' | 'wordmarkTone'>;
  label: string;
  description: string;
}> = [
  { key: 'primaryLogoUrl', label: 'Primary Logo', description: 'Main BRIELLE emblem & header mark' },
  { key: 'secondaryLogoUrl', label: 'Secondary Logo', description: 'Alternate campaign & bottle badge' },
  { key: 'wordmarkLogoUrl', label: 'Wordmark Lockup', description: 'Horizontal BRIELLE typographic banner' },
  { key: 'symbolLogoUrl', label: 'Leaf Symbol / Mark', description: 'Standalone botanical icon mark' },
  { key: 'lightLogoUrl', label: 'Light-Background Logo', description: 'Dark ink version for light invoices/cards' },
  { key: 'darkLogoUrl', label: 'Dark-Background Logo', description: 'Crisp luminous version for obsidian UI' },
  { key: 'monochromeLogoUrl', label: 'Monochrome Logo', description: 'Single-ink minimalist engraving/stamp' },
  { key: 'promotionalLogoUrl', label: 'Promotional Variation', description: 'Festive & special event seal artwork' },
];

export function BrandLogoSystemTab({
  brandName,
  logoSystem,
  versions,
  onChange,
  onPickAsset,
  onRestoreLogoFromVersion,
}: BrandLogoSystemTabProps) {
  const [previewMode, setPreviewMode] = React.useState<'transparent' | 'desktop' | 'mobile'>('transparent');

  const previousLogoVersions = React.useMemo(
    () =>
      versions.filter((v) => {
        const ls = v.snapshot?.logoSystem as Partial<ExperienceLogoSystem> | undefined;
        return Boolean(ls?.primaryLogoUrl);
      }),
    [versions]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#84cc16]/25 bg-[#08100b] p-4 text-xs">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#a3e635]" />
          <div>
            <p className="font-bold text-white">
              Proportional Vector &amp; Raster Logo Governance (SVG, PNG, WebP)
            </p>
            <p className="text-neutral-300">
              All logos enforce <span className="font-mono text-[#d9f99d]">object-contain</span> aspect locking so proportions are never squashed or auto-cropped across viewports.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={logoSystem.leafTone}
            onChange={(e) =>
              onChange({
                ...logoSystem,
                leafTone: e.target.value as 'lime' | 'neutral',
              })
            }
            aria-label="Default Emblem Leaf Tone"
            className="h-8 rounded-md border border-white/15 bg-[#050508] px-2.5 text-xs text-white"
          >
            <option value="lime">Leaf Emblem: Signature Lime</option>
            <option value="neutral">Leaf Emblem: Crisp Neutral</option>
          </select>
          <select
            value={logoSystem.wordmarkTone}
            onChange={(e) =>
              onChange({
                ...logoSystem,
                wordmarkTone: e.target.value as 'editorial' | 'sans',
              })
            }
            aria-label="Wordmark Typographic Style"
            className="h-8 rounded-md border border-white/15 bg-[#050508] px-2.5 text-xs text-white"
          >
            <option value="editorial">Wordmark: Editorial Serif</option>
            <option value="sans">Wordmark: Geometric Sans</option>
          </select>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onChange(DEFAULT_LOGO_SYSTEM)}
            className="h-8 border-white/15 bg-white/5 text-xs text-white"
          >
            <RotateCcw className="mr-1.5 h-3 w-3" />
            Restore Default Logos
          </Button>
        </div>
      </div>

      {/* Live Preview Stage (Transparent / Desktop / Mobile) */}
      <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
          <p className="text-xs font-bold uppercase tracking-wider text-neutral-300">
            Logo Rendering Preview ({previewMode})
          </p>
          <div className="flex gap-1.5">
            {(
              [
                { id: 'transparent', label: 'Transparent Grid' },
                { id: 'desktop', label: 'Desktop Header', icon: Laptop },
                { id: 'mobile', label: 'Mobile Lockup', icon: Smartphone },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setPreviewMode(m.id)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                  previewMode === m.id
                    ? 'border-[#84cc16]/60 bg-[#84cc16]/15 text-[#d9f99d]'
                    : 'border-white/10 bg-white/5 text-neutral-400 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div
          className={`flex min-h-[140px] items-center justify-center rounded-xl border border-white/10 p-6 ${
            previewMode === 'desktop'
              ? 'bg-[#040805]'
              : previewMode === 'mobile'
                ? 'mx-auto max-w-[340px] bg-[#060d08]'
                : 'bg-[radial-gradient(#ffffff18_1px,transparent_1px)] [background-size:16px_16px] bg-[#101015]'
          }`}
        >
          <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Primary', url: logoSystem.primaryLogoUrl || '/logo.png', lightBg: false, mono: false },
              { label: 'Secondary', url: logoSystem.secondaryLogoUrl || '/images/hero-bottles.png', lightBg: false, mono: false },
              { label: 'Wordmark', url: logoSystem.wordmarkLogoUrl || '/logo.png', lightBg: false, mono: false },
              { label: 'Symbol', url: logoSystem.symbolLogoUrl || '/logo.png', lightBg: false, mono: false },
              { label: 'Light Surface', url: logoSystem.lightLogoUrl || '/logo.png', lightBg: true, mono: false },
              { label: 'Dark Surface', url: logoSystem.darkLogoUrl || '/images/hero-bottles.png', lightBg: false, mono: false },
              { label: 'Monochrome', url: logoSystem.monochromeLogoUrl || '/logo.png', lightBg: false, mono: true },
              { label: 'Promotional', url: logoSystem.promotionalLogoUrl || '/images/hero-bottles.png', lightBg: false, mono: false },
            ].map((item) => (
              <div
                key={item.label}
                className={`flex flex-col items-center justify-center rounded-xl border p-3 ${
                  item.lightBg
                    ? 'border-neutral-300 bg-white text-black'
                    : 'border-white/10 bg-[#050508] text-white'
                }`}
              >
                <div className="relative h-12 w-24">
                  <Image
                    src={item.url}
                    alt={`${brandName} ${item.label}`}
                    fill
                    unoptimized
                    sizes="120px"
                    className={`object-contain object-center ${
                      item.mono ? 'grayscale contrast-125' : ''
                    }`}
                  />
                </div>
                <span className="mt-2 flex items-center gap-1.5 text-[10px] font-semibold opacity-75">
                  <span>{item.label}</span>
                  <span className="rounded bg-black/20 px-1 py-0.5 font-mono text-[9px]">
                    {inferAssetFormatBadge(item.url)}
                  </span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 8 Logo Variation Upload & Replacement Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {LOGO_SLOTS.map((slot) => {
          const currentUrl = logoSystem[slot.key] ?? '';
          return (
            <div
              key={slot.key}
              className="flex items-center gap-4 rounded-2xl border border-white/10 bg-[#0b0b0d] p-4"
            >
              <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#050508] p-1">
                {currentUrl ? (
                  <Image
                    src={currentUrl}
                    alt={slot.label}
                    fill
                    unoptimized
                    sizes="80px"
                    className="object-contain object-center"
                  />
                ) : (
                  <span className="flex h-full items-center justify-center text-[10px] text-neutral-500">
                    Unset
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <div>
                  <Label className="text-xs font-bold text-white">{slot.label}</Label>
                  <p className="text-[10px] text-neutral-400">{slot.description}</p>
                </div>
                <div className="flex gap-2">
                  <Input
                    value={currentUrl}
                    onChange={(e) =>
                      onChange({ ...logoSystem, [slot.key]: e.target.value || null })
                    }
                    placeholder="/logo.png or uploaded SVG/PNG/WebP"
                    className="h-8 flex-1 border-white/15 bg-[#050508] text-[11px] text-white"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => onPickAsset(slot.key)}
                    className="h-8 border-white/15 bg-white/5 px-2.5 text-[11px] text-white"
                  >
                    <Upload className="mr-1 h-3 w-3 text-[#a3e635]" />
                    Replace
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Restore Previous Logo Snapshot */}
      {previousLogoVersions.length > 0 && (
        <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-4 space-y-2.5">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-neutral-300">
            <History className="h-3.5 w-3.5 text-[#a3e635]" />
            Logo Version History &amp; Quick Restore
          </p>
          <div className="flex flex-wrap gap-2">
            {previousLogoVersions.slice(0, 6).map((ver) => (
              <Button
                key={ver.id}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onRestoreLogoFromVersion(ver.versionNumber)}
                className="h-8 border-white/15 bg-white/5 text-[11px] text-white"
              >
                <RotateCcw className="mr-1.5 h-3 w-3 text-[#a3e635]" />
                Restore Logos from v{ver.versionNumber}
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
