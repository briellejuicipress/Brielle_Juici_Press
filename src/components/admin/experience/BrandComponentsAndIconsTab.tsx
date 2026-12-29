'use client';

import * as React from 'react';
import Image from 'next/image';
import { Globe, RefreshCw, RotateCcw, Sliders, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  DEFAULT_COMPONENT_GUIDELINES,
  DEFAULT_ICONOGRAPHY_MANIFEST,
} from '@/lib/experience/defaults';
import type {
  ExperienceBrandColorTokens,
  ExperienceComponentGuidelines,
  ExperienceIconographyManifest,
} from '@/lib/experience/types';

interface BrandComponentsAndIconsTabProps {
  section: 'icons' | 'components';
  brandName: string;
  tagline: string;
  colorTokens: ExperienceBrandColorTokens;
  iconography: ExperienceIconographyManifest;
  components: ExperienceComponentGuidelines;
  onChangeIconography: (next: ExperienceIconographyManifest) => void;
  onChangeComponents: (next: ExperienceComponentGuidelines) => void;
  onPickIconAsset: (
    key: keyof Omit<ExperienceIconographyManifest, 'cacheVersion'>
  ) => void;
}

const ICON_FIELDS: ReadonlyArray<{
  key: keyof Omit<ExperienceIconographyManifest, 'cacheVersion'>;
  label: string;
  hint: string;
}> = [
  { key: 'faviconUrl', label: 'Favicon (.ico / SVG / PNG)', hint: 'Standard browser bookmark icon' },
  { key: 'browserTabIconUrl', label: 'Browser Tab Icon', hint: 'Crisp square tab emblem' },
  { key: 'appleTouchIconUrl', label: 'Apple Touch Icon (180×180)', hint: 'iOS Home Screen bookmark tile' },
  { key: 'pwaIcon192Url', label: 'PWA Manifest Icon (192×192)', hint: 'Android launcher icon' },
  { key: 'pwaIcon512Url', label: 'PWA Splash Icon (512×512)', hint: 'High-resolution installable badge' },
  { key: 'socialShareImageUrl', label: 'Social Share / Twitter Card', hint: 'Recommended 1200×630 ratio' },
  { key: 'defaultOgImageUrl', label: 'Default Open Graph Image', hint: 'Fallback metadata card across site' },
];

export function BrandComponentsAndIconsTab({
  section,
  brandName,
  tagline,
  colorTokens,
  iconography,
  components,
  onChangeIconography,
  onChangeComponents,
  onPickIconAsset,
}: BrandComponentsAndIconsTabProps) {
  if (section === 'icons') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#84cc16]/25 bg-[#08100b] p-4 text-xs">
          <div className="flex items-start gap-2.5">
            <Globe className="mt-0.5 h-4 w-4 shrink-0 text-[#a3e635]" />
            <div>
              <p className="font-bold text-white">
                Favicon, PWA Web Manifest &amp; Open Graph Metadata Synchronization
              </p>
              <p className="text-neutral-300">
                Updates safely propagate into{' '}
                <span className="font-mono text-[#d9f99d]">layout.tsx generateMetadata()</span> and{' '}
                <span className="font-mono text-[#d9f99d]">manifest.webmanifest</span> with cache-safe versioning (<span className="font-mono">?v={iconography.cacheVersion}</span>).
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onChangeIconography(DEFAULT_ICONOGRAPHY_MANIFEST)}
              className="h-8 border-white/15 bg-white/5 text-xs text-white"
            >
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Restore Defaults
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                onChangeIconography({
                  ...iconography,
                  cacheVersion: iconography.cacheVersion + 1,
                })
              }
              className="h-8 border-white/15 bg-white/5 text-xs text-white"
            >
              <RefreshCw className="mr-1.5 h-3.5 w-3.5 text-[#a3e635]" />
              Bump Icon Cache Version (v{iconography.cacheVersion})
            </Button>
          </div>
        </div>

        {/* Browser Tab + OG Share Preview */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-4 space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
              Browser Tab &amp; Mobile App Tile Preview
            </p>
            <div className="flex items-center gap-3 rounded-t-xl border border-b-0 border-white/15 bg-[#16171d] px-3 py-2 max-w-xs">
              <div className="relative h-4 w-4 shrink-0">
                <Image
                  src={iconography.browserTabIconUrl || '/favicon.ico'}
                  alt="Tab icon preview"
                  fill
                  unoptimized
                  sizes="16px"
                  className="object-contain"
                />
              </div>
              <span className="truncate text-xs font-medium text-neutral-200">
                {brandName} — Official Store
              </span>
            </div>
            <div className="flex items-center gap-4 pt-2">
              <div className="flex flex-col items-center gap-1">
                <div className="relative h-14 w-14 overflow-hidden rounded-2xl border border-white/15 bg-[#040805] p-2">
                  <Image
                    src={iconography.appleTouchIconUrl || '/logo.png'}
                    alt="Apple Touch Icon"
                    fill
                    unoptimized
                    sizes="56px"
                    className="object-contain"
                  />
                </div>
                <span className="text-[10px] text-neutral-400">iOS 180px</span>
              </div>
              <div className="flex flex-col items-center gap-1">
                <div className="relative h-14 w-14 overflow-hidden rounded-full border border-white/15 bg-[#040805] p-2">
                  <Image
                    src={iconography.pwaIcon192Url || '/logo.png'}
                    alt="PWA Icon"
                    fill
                    unoptimized
                    sizes="56px"
                    className="object-contain"
                  />
                </div>
                <span className="text-[10px] text-neutral-400">PWA 192/512</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-4 space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
              Open Graph Social Card Preview
            </p>
            <div className="overflow-hidden rounded-xl border border-white/15 bg-[#050508]">
              <div className="relative aspect-[1200/630] max-h-36 w-full bg-black">
                <Image
                  src={iconography.defaultOgImageUrl || '/opengraph-image'}
                  alt="OG Social Share Preview"
                  fill
                  unoptimized
                  sizes="400px"
                  className="object-cover"
                />
              </div>
              <div className="p-2.5 text-xs">
                <p className="font-bold text-white">{brandName}</p>
                <p className="text-[11px] text-neutral-400">{tagline}</p>
              </div>
            </div>
          </div>
        </div>

        {/* 7 Icon & Metadata Asset Fields */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {ICON_FIELDS.map((field) => (
            <div
              key={field.key}
              className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-3.5 space-y-2"
            >
              <div>
                <Label className="text-xs font-bold text-white">{field.label}</Label>
                <p className="text-[10px] text-neutral-400">{field.hint}</p>
              </div>
              <div className="flex gap-2">
                <Input
                  value={iconography[field.key]}
                  onChange={(e) =>
                    onChangeIconography({
                      ...iconography,
                      [field.key]: e.target.value,
                    })
                  }
                  className="h-8 flex-1 border-white/15 bg-[#050508] text-xs text-white"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onPickIconAsset(field.key)}
                  className="h-8 border-white/15 bg-white/5 px-2.5 text-[11px] text-white"
                >
                  <Upload className="mr-1 h-3 w-3 text-[#a3e635]" />
                  Pick / Upload
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // DESIGN SYSTEM COMPONENTS TAB
  const radiusBtnClass =
    components.buttonRadius === 'sharp'
      ? 'rounded-md'
      : components.buttonRadius === 'rounded'
        ? 'rounded-xl'
        : 'rounded-full';
  const radiusCardClass =
    components.cardRadius === 'md'
      ? 'rounded-lg'
      : components.cardRadius === 'lg'
        ? 'rounded-xl'
        : 'rounded-2xl';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#08100b] p-4 text-xs">
        <div className="flex items-start gap-2.5">
          <Sliders className="mt-0.5 h-4 w-4 shrink-0 text-[#a3e635]" />
          <p className="text-neutral-300">
            Centralized component geometry, surfaces, and behavioral tokens propagating via CSS variables into existing shadcn/Radix UI components without duplicate libraries.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onChangeComponents(DEFAULT_COMPONENT_GUIDELINES)}
          className="h-8 border-white/15 bg-white/5 text-xs text-white"
        >
          <RotateCcw className="mr-1.5 h-3 w-3" />
          Restore Default System
        </Button>
      </div>

      {/* Live Component Specimen Gallery */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div
          className={`border p-5 space-y-4 ${radiusCardClass}`}
          style={{
            backgroundColor: colorTokens.surface,
            borderColor: colorTokens.border,
          }}
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
            Buttons, Badges &amp; Inputs Showcase
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={`px-5 py-2 text-xs font-extrabold uppercase tracking-wider ${radiusBtnClass}`}
              style={{
                backgroundColor: colorTokens.primaryBrand,
                color: colorTokens.ctaText,
              }}
            >
              Primary Button
            </button>
            <button
              type="button"
              className={`border px-4 py-2 text-xs font-semibold ${radiusBtnClass}`}
              style={{
                borderColor: colorTokens.borderAccent,
                color: colorTokens.textPrimary,
              }}
            >
              Secondary Outline
            </button>
            <span
              className="inline-flex items-center rounded-full px-3 py-1 text-[10px] font-bold"
              style={{
                backgroundColor: colorTokens.surfaceElevated,
                color: colorTokens.accent,
              }}
            >
              Badge ({components.badgeStyle})
            </span>
          </div>

          <Input
            readOnly
            value="Example themed checkout/email input..."
            className="border-white/15 bg-[#050508] text-xs text-neutral-200"
          />

          <div
            className="flex items-center justify-between border p-3 text-xs rounded-xl"
            style={{
              backgroundColor: colorTokens.backgroundPrimary,
              borderColor: colorTokens.borderAccent,
            }}
          >
            <span className="font-semibold text-white">Promo Banner ({components.promoBannerStyle})</span>
            <span style={{ color: colorTokens.accent }}>Shop Now →</span>
          </div>
        </div>

        <div
          className={`border p-5 space-y-3 ${radiusCardClass}`}
          style={{
            backgroundColor: colorTokens.surfaceElevated,
            borderColor: colorTokens.border,
          }}
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
            Product Card, Navigation, Modal &amp; Footer Specs
          </p>
          <div className="grid grid-cols-2 gap-2 text-[11px] text-neutral-300">
            <div className="rounded-lg border border-white/10 bg-black/30 p-2.5">
              Navigation: <strong className="text-white">{components.navStyle}</strong>
            </div>
            <div className="rounded-lg border border-white/10 bg-black/30 p-2.5">
              Product Card: <strong className="text-white">{components.productCardStyle}</strong>
            </div>
            <div className="rounded-lg border border-white/10 bg-black/30 p-2.5">
              Drawer Side: <strong className="text-white">{components.drawerPosition}</strong>
            </div>
            <div className="rounded-lg border border-white/10 bg-black/30 p-2.5">
              Auth Presentation: <strong className="text-white">{components.authPresentation}</strong>
            </div>
            <div className="rounded-lg border border-white/10 bg-black/30 p-2.5">
              Section Rhythm: <strong className="text-white">{components.sectionLayoutRhythm}</strong>
            </div>
            <div className="rounded-lg border border-white/10 bg-black/30 p-2.5">
              Footer Style: <strong className="text-white">{components.footerLayout}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Component Guideline Form Controls */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-white/10 bg-[#0b0b0d] p-4 sm:grid-cols-3">
        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Button Corner Geometry</Label>
          <select
            value={components.buttonRadius}
            onChange={(e) =>
              onChangeComponents({
                ...components,
                buttonRadius: e.target.value as ExperienceComponentGuidelines['buttonRadius'],
              })
            }
            className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
          >
            <option value="pill">Pill Capsule (Flagship)</option>
            <option value="rounded">Soft Rounded</option>
            <option value="sharp">Sharp Architectural</option>
          </select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Card Radius Token</Label>
          <select
            value={components.cardRadius}
            onChange={(e) =>
              onChangeComponents({
                ...components,
                cardRadius: e.target.value as ExperienceComponentGuidelines['cardRadius'],
              })
            }
            className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
          >
            <option value="2xl">2XL Editorial</option>
            <option value="xl">XL Modern</option>
            <option value="lg">LG Compact</option>
            <option value="md">MD Structured</option>
          </select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Product Card Treatment</Label>
          <select
            value={components.productCardStyle}
            onChange={(e) =>
              onChangeComponents({
                ...components,
                productCardStyle: e.target
                  .value as ExperienceComponentGuidelines['productCardStyle'],
              })
            }
            className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
          >
            <option value="flagship-dark">Flagship Dark Spotlight</option>
            <option value="emerald-rim">Emerald Luminous Rim</option>
            <option value="minimal-noir">Minimal Noir Border</option>
          </select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Section Spacing Rhythm</Label>
          <select
            value={components.sectionLayoutRhythm}
            onChange={(e) =>
              onChangeComponents({
                ...components,
                sectionLayoutRhythm: e.target
                  .value as ExperienceComponentGuidelines['sectionLayoutRhythm'],
              })
            }
            className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
          >
            <option value="airy">Airy Luxury</option>
            <option value="comfortable">Balanced</option>
            <option value="compact">Dense Merchandising</option>
          </select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Input Corner Geometry</Label>
          <select
            value={components.inputRadius}
            onChange={(e) =>
              onChangeComponents({
                ...components,
                inputRadius: e.target.value as ExperienceComponentGuidelines['inputRadius'],
              })
            }
            className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
          >
            <option value="xl">XL Rounded</option>
            <option value="lg">LG Classic (Flagship)</option>
            <option value="md">MD Compact</option>
          </select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Badge Presentation</Label>
          <select
            value={components.badgeStyle}
            onChange={(e) =>
              onChangeComponents({
                ...components,
                badgeStyle: e.target.value as ExperienceComponentGuidelines['badgeStyle'],
              })
            }
            className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
          >
            <option value="pill">Pill Capsule</option>
            <option value="outline">Crisp Outline</option>
            <option value="solid">Solid Square</option>
          </select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Navigation Surface</Label>
          <select
            value={components.navStyle}
            onChange={(e) =>
              onChangeComponents({
                ...components,
                navStyle: e.target.value as ExperienceComponentGuidelines['navStyle'],
              })
            }
            className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
          >
            <option value="glass-dark">Translucent Glass Obsidian</option>
            <option value="solid-obsidian">Solid Deep Obsidian</option>
          </select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Promotional Banner Style</Label>
          <select
            value={components.promoBannerStyle}
            onChange={(e) =>
              onChangeComponents({
                ...components,
                promoBannerStyle: e.target.value as ExperienceComponentGuidelines['promoBannerStyle'],
              })
            }
            className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
          >
            <option value="emerald-bar">Emerald Accent Bar</option>
            <option value="gold-ribbon">Festive Gold Ribbon</option>
            <option value="minimal-slate">Minimal Dark Strip</option>
          </select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Footer Layout</Label>
          <select
            value={components.footerLayout}
            onChange={(e) =>
              onChangeComponents({
                ...components,
                footerLayout: e.target.value as ExperienceComponentGuidelines['footerLayout'],
              })
            }
            className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
          >
            <option value="single-row">Single-Row Horizontal</option>
            <option value="editorial-columns">Editorial Columns</option>
          </select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Cart &amp; Drawer Position</Label>
          <select
            value={components.drawerPosition}
            onChange={(e) =>
              onChangeComponents({
                ...components,
                drawerPosition: e.target.value as ExperienceComponentGuidelines['drawerPosition'],
              })
            }
            className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
          >
            <option value="right">Right Slide-Over</option>
            <option value="left">Left Slide-Over</option>
          </select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Modal Surface Colour</Label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={/^#[0-9a-f]{6}$/i.test(components.modalSurface) ? components.modalSurface : '#101014'}
              onChange={(e) =>
                onChangeComponents({ ...components, modalSurface: e.target.value })
              }
              className="h-9 w-10 cursor-pointer rounded border border-white/15 bg-transparent"
            />
            <Input
              value={components.modalSurface}
              onChange={(e) =>
                onChangeComponents({ ...components, modalSurface: e.target.value })
              }
              className="h-9 border-white/15 bg-[#050508] font-mono text-xs text-white"
            />
          </div>
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Authentication Presentation</Label>
          <select
            value={components.authPresentation}
            onChange={(e) =>
              onChangeComponents({
                ...components,
                authPresentation: e.target
                  .value as ExperienceComponentGuidelines['authPresentation'],
              })
            }
            className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
          >
            <option value="collapsed-social-dock">Collapsed Social + Email Dock</option>
            <option value="card-stack">Structured Card Stack</option>
          </select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Iconography Standard</Label>
          <Input
            value={components.iconographyStyle}
            onChange={(e) =>
              onChangeComponents({ ...components, iconographyStyle: e.target.value })
            }
            className="h-9 border-white/15 bg-[#050508] text-xs text-white"
          />
        </div>

        <div className="space-y-1 sm:col-span-3">
          <Label className="text-xs text-neutral-300">Photography Art Direction</Label>
          <Textarea
            rows={2}
            value={components.photographyDirection}
            onChange={(e) =>
              onChangeComponents({ ...components, photographyDirection: e.target.value })
            }
            className="border-white/15 bg-[#050508] text-xs text-white"
          />
        </div>

        <div className="space-y-1 sm:col-span-3">
          <Label className="text-xs text-neutral-300">Illustration Style &amp; Motion Language</Label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              value={components.illustrationStyle}
              onChange={(e) =>
                onChangeComponents({ ...components, illustrationStyle: e.target.value })
              }
              className="border-white/15 bg-[#050508] text-xs text-white"
            />
            <Input
              value={components.motionLanguage}
              onChange={(e) =>
                onChangeComponents({ ...components, motionLanguage: e.target.value })
              }
              className="border-white/15 bg-[#050508] text-xs text-white"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
