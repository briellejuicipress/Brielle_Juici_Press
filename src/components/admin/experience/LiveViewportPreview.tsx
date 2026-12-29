'use client';

import * as React from 'react';
import Image from 'next/image';
import {
  Columns2,
  Eye,
  Film,
  Leaf,
  Maximize2,
  Monitor,
  Smartphone,
  Sparkles,
  Tablet,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type {
  ExperienceBrandPayload,
  ExperienceCampaignRecord,
  ExperienceSectionRecord,
  ExperienceThemeTokens,
  LandingLayoutPreset,
} from '@/lib/experience/types';
import { LANDING_LAYOUT_PRESETS } from '@/lib/experience/presets';

type ViewportMode = 'desktop' | 'tablet' | 'mobile';
type CompareMode = 'draft' | 'split' | 'published';

interface LiveViewportPreviewProps {
  sections: ExperienceSectionRecord[];
  publishedSections?: ExperienceSectionRecord[];
  layoutPreset: LandingLayoutPreset;
  publishedLayoutPreset?: LandingLayoutPreset;
  themeTokens: ExperienceThemeTokens;
  brand: Pick<ExperienceBrandPayload, 'brandName' | 'wordmarkPrefix' | 'wordmarkSub' | 'tagline'>;
  banners?: ExperienceCampaignRecord[];
  pageTitle?: string;
  hasUnsavedChanges?: boolean;
  hasUnpublishedDraft?: boolean;
  modifiedKeys?: Set<string>;
}

const VIEWPORT_WIDTH: Record<ViewportMode, string> = {
  desktop: 'w-full',
  tablet: 'mx-auto w-full max-w-[540px]',
  mobile: 'mx-auto w-[340px] max-w-full',
};

function str(val: unknown, fallback = ''): string {
  return typeof val === 'string' && val.trim() ? val.trim() : fallback;
}

function PreviewCanvas({
  sections,
  layoutPreset,
  viewport,
  themeTokens,
  brand,
  banners,
  modifiedKeys,
  badgeLabel,
}: {
  sections: ExperienceSectionRecord[];
  layoutPreset: LandingLayoutPreset;
  viewport: ViewportMode;
  themeTokens: ExperienceThemeTokens;
  brand: Pick<ExperienceBrandPayload, 'brandName' | 'wordmarkPrefix' | 'wordmarkSub' | 'tagline'>;
  banners: ExperienceCampaignRecord[];
  modifiedKeys?: Set<string>;
  badgeLabel?: string;
}) {
  const visibleSections = sections
    .filter((s) => s.isVisible && s.status !== 'archived' && s.status !== 'draft')
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder);

  // Also include sections currently in draft only on the Draft preview canvas when labeled
  const renderList =
    badgeLabel === 'Published Live'
      ? visibleSections
      : sections
          .filter((s) => s.isVisible && s.status !== 'archived')
          .slice()
          .sort((a, b) => a.sortOrder - b.sortOrder);

  const presetDef =
    LANDING_LAYOUT_PRESETS[layoutPreset] ?? LANDING_LAYOUT_PRESETS['cinematic-showcase'];

  return (
    <div
      className={`overflow-hidden rounded-[22px] border transition-all duration-300 ${VIEWPORT_WIDTH[viewport]}`}
      style={{
        backgroundColor: themeTokens.backgroundColor,
        borderColor: themeTokens.borderColor,
        color: themeTokens.textPrimary,
      }}
    >
      {badgeLabel && (
        <div className="flex items-center justify-between border-b border-white/10 bg-black/50 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider">
          <span className="text-neutral-200">{badgeLabel}</span>
          <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] text-[#d9f99d]">
            {presetDef.name}
          </span>
        </div>
      )}

      {banners
        .filter((b) => b.placement === 'top_bar' && b.status === 'published')
        .slice(0, 1)
        .map((bar) => (
          <div
            key={bar.id}
            className="px-3 py-1.5 text-center text-[10px] font-bold uppercase tracking-wider"
            style={{
              backgroundColor: themeTokens.surfaceElevated,
              color: themeTokens.accentBright,
            }}
          >
            {bar.headline}
          </div>
        ))}

      <div className="space-y-4 p-4 sm:p-5">
        {renderList.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 p-8 text-center text-xs text-neutral-400">
            All sections are hidden or archived.
          </div>
        ) : (
          renderList.map((section) => {
            const c = section.content;
            const isModified = Boolean(modifiedKeys?.has(section.sectionKey));

            if (section.sectionType === 'hero') {
              const mediaUrl = str(c.primaryMediaUrl, '/images/hero-bottles.png');
              const heroAlign = str(c.heroAlign, presetDef.heroAlign);
              const isCentered = viewport === 'mobile' || heroAlign === 'centered';
              const bgFrom = str(c.heroCustomBgFrom, presetDef.heroCustomBgFrom);
              const bgTo = str(c.heroCustomBgTo, presetDef.heroCustomBgTo);
              const socialLayout = str(c.socialPresentation, presetDef.socialPresentation);
              const featuredMedia = Array.isArray(c.featuredMedia)
                ? (c.featuredMedia as Array<{ url?: string }>)
                : [];

              return (
                <div
                  key={section.sectionKey}
                  className={`relative grid gap-4 rounded-2xl p-4 ${
                    isCentered ? 'grid-cols-1 text-center' : 'grid-cols-12 items-center text-left'
                  } ${isModified ? 'ring-1 ring-amber-400/50' : ''}`}
                  style={{
                    background: `radial-gradient(circle at 75% 20%, ${bgTo}, ${bgFrom} 75%)`,
                  }}
                >
                  {isModified && badgeLabel !== 'Published Live' && (
                    <span className="absolute right-2.5 top-2.5 rounded-full bg-amber-400/20 px-2 py-0.5 text-[9px] font-bold uppercase text-amber-200">
                      Edited
                    </span>
                  )}
                  <div className={isCentered ? 'space-y-2' : 'col-span-6 space-y-2'}>
                    <div
                      className={`inline-flex items-center gap-1.5 ${
                        isCentered ? 'justify-center' : ''
                      }`}
                    >
                      <Leaf
                        className="h-3.5 w-3.5"
                        style={{
                          color:
                            str(c.brandLogoVariant, 'lime') === 'neutral'
                              ? '#ffffff'
                              : themeTokens.accentBright,
                        }}
                      />
                      <span
                        className={`text-base font-bold tracking-[0.2em] ${
                          str(c.brandWordmarkTone, 'editorial') === 'sans'
                            ? 'font-sans'
                            : 'font-serif'
                        }`}
                      >
                        {brand.wordmarkPrefix}
                      </span>
                    </div>
                    <p className="text-[9px] font-bold uppercase tracking-[0.24em] opacity-80">
                      {str(c.eyebrow, brand.tagline)}
                    </p>
                    <h3 className="font-serif text-xl font-bold leading-tight">
                      {str(c.headingLine1, '100% Cold-Pressed')}{' '}
                      <span style={{ color: themeTokens.accentBright }}>
                        {str(c.headingHighlight, 'Fresh Juices')}
                      </span>
                    </h3>
                    <p className="text-[11px] leading-relaxed" style={{ color: themeTokens.textMuted }}>
                      {str(c.subtitle)}
                    </p>
                  </div>

                  <div
                    className={`relative mx-auto h-32 ${
                      isCentered ? 'w-44' : 'col-span-6 w-52'
                    }`}
                  >
                    <Image
                      src={mediaUrl}
                      alt={str(c.primaryMediaAlt, section.title)}
                      fill
                      unoptimized
                      sizes="220px"
                      className="rounded-xl object-contain"
                    />
                    {c.showCornerBadges !== false && (
                      <span className="absolute -bottom-1 left-0 rounded-full border border-[#84cc16]/30 bg-black/80 px-2 py-0.5 text-[8px] font-bold text-[#a3e635]">
                        Pressed Daily
                      </span>
                    )}
                  </div>

                  {featuredMedia.length > 0 && (
                    <div className="col-span-full flex justify-center gap-2 pt-1">
                      {featuredMedia.slice(0, 3).map((item, idx) =>
                        item.url ? (
                          <div
                            key={idx}
                            className="relative h-10 w-10 overflow-hidden rounded-lg border border-white/15"
                          >
                            <Image
                              src={item.url}
                              alt="Featured"
                              fill
                              unoptimized
                              sizes="40px"
                              className="object-cover"
                            />
                          </div>
                        ) : null
                      )}
                    </div>
                  )}

                  <div className={isCentered ? 'space-y-2' : 'col-span-12 space-y-2 pt-1'}>
                    <div
                      className="flex min-h-[38px] items-center justify-center rounded-full px-5 text-[11px] font-extrabold uppercase tracking-wider"
                      style={{
                        background:
                          str(c.ctaVariant) === 'high-contrast'
                            ? '#ffffff'
                            : str(c.ctaVariant) === 'emerald-outline'
                              ? 'rgba(132,204,22,0.12)'
                              : `linear-gradient(135deg, ${themeTokens.ctaFrom}, ${themeTokens.ctaTo})`,
                        color:
                          str(c.ctaVariant) === 'high-contrast'
                            ? '#050508'
                            : str(c.ctaVariant) === 'emerald-outline'
                              ? '#d9f99d'
                              : themeTokens.ctaText,
                        border:
                          str(c.ctaVariant) === 'emerald-outline'
                            ? '1px solid rgba(132,204,22,0.5)'
                            : undefined,
                      }}
                    >
                      {str(c.primaryCtaLabel, 'GET STARTED')}
                    </div>
                    {str(c.secondaryCtaLabel) && (
                      <div className="flex min-h-[34px] items-center justify-center rounded-full border border-white/20 bg-white/5 px-4 text-[10px] font-bold uppercase tracking-wider text-neutral-200">
                        {str(c.secondaryCtaLabel)}
                      </div>
                    )}
                    {c.socialButtonsEnabled !== false && (
                      <div
                        className={`gap-1.5 pt-1 text-[9px] opacity-85 ${
                          socialLayout === 'stacked'
                            ? 'flex flex-col'
                            : 'grid grid-cols-3'
                        }`}
                      >
                        <div className="rounded-lg border border-white/15 bg-white/5 py-1.5 text-center">
                          Google
                        </div>
                        <div className="rounded-lg border border-white/15 bg-white/5 py-1.5 text-center">
                          Apple
                        </div>
                        <div className="rounded-lg border border-white/15 bg-white/5 py-1.5 text-center">
                          Facebook
                        </div>
                      </div>
                    )}
                    {(c.emailAuthEnabled !== false || c.socialButtonsEnabled === false) && (
                      <div className="rounded-xl border border-[#84cc16]/30 bg-white/5 py-1.5 text-center text-[10px] font-semibold">
                        {str(c.emailButtonLabel, 'Continue with Email')}
                      </div>
                    )}
                    <p className="text-center text-[9px] text-neutral-400">
                      {str(c.privacyLinkLabel, 'Privacy Policy')} | {str(c.termsLinkLabel, 'Terms of Service')}
                    </p>
                  </div>
                </div>
              );
            }

            if (section.sectionType === 'video_showcase') {
              return (
                <div
                  key={section.sectionKey}
                  className="relative overflow-hidden rounded-2xl border p-5 text-center"
                  style={{
                    borderColor: themeTokens.borderColor,
                    backgroundColor: themeTokens.surfaceElevated,
                  }}
                >
                  <div className="mx-auto mb-2 inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[9px] font-bold uppercase text-[#d9f99d]">
                    <Film className="h-3 w-3" />
                    {str(c.videoUrl) ? 'Video Background Loop' : 'Poster Visual Preview'}
                  </div>
                  <h4 className="font-serif text-base font-bold">
                    {str(c.heading, section.title)}
                  </h4>
                  <p className="mt-1 text-[11px]" style={{ color: themeTokens.textMuted }}>
                    {str(c.subtitle)}
                  </p>
                </div>
              );
            }

            if (section.sectionType === 'product_collections') {
              const collections = Array.isArray(c.collections)
                ? (c.collections as Array<{ title?: string; badge?: string }>)
                : [];
              return (
                <div
                  key={section.sectionKey}
                  className="rounded-2xl border p-4"
                  style={{
                    borderColor: themeTokens.borderColor,
                    backgroundColor: themeTokens.surfaceColor,
                  }}
                >
                  <p
                    className="text-[9px] font-bold uppercase tracking-widest"
                    style={{ color: themeTokens.accentBright }}
                  >
                    {str(c.eyebrow, 'Collections')}
                  </p>
                  <h4 className="mt-1 font-serif text-base font-bold">
                    {str(c.heading, 'Signature Collections')}
                  </h4>
                  <div className="mt-2.5 grid grid-cols-3 gap-2">
                    {collections.slice(0, 3).map((col, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-white/10 bg-black/35 p-2 text-left"
                      >
                        <p className="truncate text-[10px] font-bold text-white">{col.title}</p>
                        <p className="truncate text-[8px] text-[#a3e635]">{col.badge}</p>
                      </div>
                    ))}
                  </div>
                </div>
              );
            }

            if (section.sectionType === 'marquee') {
              const items = Array.isArray(c.items) ? c.items.map(String) : [];
              return (
                <div
                  key={section.sectionKey}
                  className="overflow-hidden rounded-xl border px-3 py-2 text-[10px] uppercase tracking-widest"
                  style={{
                    borderColor: themeTokens.borderColor,
                    backgroundColor: themeTokens.surfaceColor,
                    color: themeTokens.textMuted,
                  }}
                >
                  <p className="truncate">{items.join('  •  ')}</p>
                </div>
              );
            }

            if (section.sectionType === 'featured_products') {
              return (
                <div
                  key={section.sectionKey}
                  className="rounded-2xl border p-4"
                  style={{
                    borderColor: themeTokens.borderColor,
                    backgroundColor: themeTokens.surfaceColor,
                  }}
                >
                  <p
                    className="text-[9px] font-bold uppercase tracking-widest"
                    style={{ color: themeTokens.accentBright }}
                  >
                    {str(c.eyebrow, 'Natural Craft')}
                  </p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <h4 className="font-serif text-base font-bold">
                      {str(c.heading, 'Our Most Loved Creations')}
                    </h4>
                    <span className="text-[10px] opacity-75">
                      {str(c.ctaLabel, 'View Full Menu')}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {[1, 2, 3].map((slot) => (
                      <div
                        key={slot}
                        className="h-14 rounded-lg border border-white/10 bg-black/30 p-2 text-[9px] opacity-75"
                      >
                        Blend #{slot}
                      </div>
                    ))}
                  </div>
                </div>
              );
            }

            if (section.sectionType === 'brand_values') {
              const items = Array.isArray(c.items) ? c.items : [];
              return (
                <div key={section.sectionKey} className="grid grid-cols-2 gap-2">
                  {items.slice(0, 4).map((rawItem, idx) => {
                    const item = (rawItem ?? {}) as Record<string, unknown>;
                    return (
                      <div
                        key={idx}
                        className="rounded-xl border p-2.5 text-center"
                        style={{
                          borderColor: themeTokens.borderColor,
                          backgroundColor: themeTokens.surfaceColor,
                        }}
                      >
                        <p
                          className="text-sm font-black"
                          style={{ color: themeTokens.accentBright }}
                        >
                          {String(item.prefix ?? '')}
                          {String(item.value ?? '')}
                          {String(item.suffix ?? '')}
                        </p>
                        <p className="text-[10px] font-semibold">{String(item.title ?? '')}</p>
                      </div>
                    );
                  })}
                </div>
              );
            }

            if (section.sectionType === 'rich_content' && Array.isArray(c.highlights)) {
              const highlights = c.highlights as Array<{
                title?: string;
                detail?: string;
                tag?: string;
              }>;
              return (
                <div
                  key={section.sectionKey}
                  className="rounded-2xl border p-4"
                  style={{
                    borderColor: themeTokens.borderColor,
                    backgroundColor: themeTokens.surfaceColor,
                  }}
                >
                  <p
                    className="text-[9px] font-bold uppercase tracking-widest"
                    style={{ color: themeTokens.accentBright }}
                  >
                    {str(c.eyebrow, section.title)}
                  </p>
                  <h4 className="mt-1 font-serif text-base font-bold">{str(c.heading, section.title)}</h4>
                  {str(c.subtitle || c.body) && (
                    <p className="mt-1 text-[10px]" style={{ color: themeTokens.textMuted }}>
                      {str(c.subtitle || c.body)}
                    </p>
                  )}
                  <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {highlights.slice(0, 3).map((item, idx) => (
                      <div key={idx} className="rounded-xl border border-white/10 bg-black/30 p-2 text-left">
                        {item.tag && (
                          <p className="text-[8px] font-bold uppercase text-[#a3e635]">{item.tag}</p>
                        )}
                        <p className="text-[10px] font-bold text-white">{item.title}</p>
                        {item.detail && (
                          <p className="mt-0.5 text-[9px] text-neutral-400">{item.detail}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            }

            if (section.sectionType === 'footer') {
              return (
                <div
                  key={section.sectionKey}
                  className="border-t border-white/10 pt-3 text-center text-[10px] text-neutral-400"
                >
                  <p className="font-serif text-xs font-bold text-white">
                    {str(c.wordmarkPrefix, brand.wordmarkPrefix)} —{' '}
                    <span style={{ color: themeTokens.accentBright }}>
                      {str(c.wordmarkSub, brand.wordmarkSub)}
                    </span>
                  </p>
                  <p className="mt-1">Privacy Policy | Terms of Service</p>
                  <p className="mt-1 text-[9px] opacity-75">
                    &copy; 2026 {brand.brandName}. {str(c.locationText, 'Accra, Ghana.')}
                  </p>
                </div>
              );
            }

            return (
              <div
                key={section.sectionKey}
                className={`rounded-2xl border p-4 text-center ${
                  isModified && badgeLabel !== 'Published Live'
                    ? 'ring-1 ring-amber-400/50'
                    : ''
                }`}
                style={{
                  borderColor: themeTokens.borderColor,
                  backgroundColor: themeTokens.surfaceElevated,
                }}
              >
                <p
                  className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-widest"
                  style={{ color: themeTokens.accentBright }}
                >
                  <Sparkles className="h-3 w-3" />
                  {str(c.eyebrow, section.title)}
                </p>
                <h4 className="mt-1 font-serif text-base font-bold">
                  {str(c.heading, section.title)}{' '}
                  <span style={{ color: themeTokens.accentBright }}>
                    {str(c.headingHighlight)}
                  </span>
                </h4>
                <p className="mt-1 text-[11px]" style={{ color: themeTokens.textMuted }}>
                  {str(c.subtitle || c.body)}
                </p>
                {str(c.primaryCtaLabel || c.ctaLabel) && (
                  <div className="mt-3 flex justify-center">
                    <span
                      className="rounded-full px-4 py-1.5 text-[10px] font-extrabold uppercase tracking-wider"
                      style={{
                        background: `linear-gradient(135deg, ${themeTokens.ctaFrom}, ${themeTokens.ctaTo})`,
                        color: themeTokens.ctaText,
                      }}
                    >
                      {str(c.primaryCtaLabel || c.ctaLabel)}
                    </span>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export function LiveViewportPreview({
  sections,
  publishedSections,
  layoutPreset,
  publishedLayoutPreset,
  themeTokens,
  brand,
  banners = [],
  pageTitle = 'Live Preview',
  hasUnsavedChanges = false,
  hasUnpublishedDraft = false,
  modifiedKeys,
}: LiveViewportPreviewProps) {
  const [viewport, setViewport] = React.useState<ViewportMode>('mobile');
  const [compareMode, setCompareMode] = React.useState<CompareMode>('draft');
  const [fullPageOpen, setFullPageOpen] = React.useState(false);

  const liveSections = publishedSections ?? sections;
  const livePreset = publishedLayoutPreset ?? layoutPreset;

  return (
    <>
      <div className="flex flex-col rounded-2xl border border-white/10 bg-[#08080b]">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${
                hasUnsavedChanges
                  ? 'bg-amber-400'
                  : hasUnpublishedDraft
                    ? 'bg-sky-400'
                    : 'bg-[#84cc16]'
              }`}
            />
            <span className="text-xs font-semibold text-white">{pageTitle}</span>
            {hasUnsavedChanges && (
              <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                Unsaved edits
              </span>
            )}
            {!hasUnsavedChanges && hasUnpublishedDraft && (
              <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold text-sky-200">
                Private draft (hidden publicly)
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Compare switcher */}
            <div
              role="group"
              aria-label="Preview comparison mode"
              className="flex items-center gap-1 rounded-xl border border-white/10 bg-[#050507] p-1"
            >
              <button
                type="button"
                onClick={() => setCompareMode('draft')}
                className={`rounded-lg px-2 py-1 text-[10px] font-semibold transition ${
                  compareMode === 'draft'
                    ? 'bg-white text-black'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                Draft
              </button>
              <button
                type="button"
                onClick={() => setCompareMode('split')}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold transition ${
                  compareMode === 'split'
                    ? 'bg-white text-black'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                <Columns2 className="h-3 w-3" />
                Compare
              </button>
              <button
                type="button"
                onClick={() => setCompareMode('published')}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold transition ${
                  compareMode === 'published'
                    ? 'bg-white text-black'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                <Eye className="h-3 w-3" />
                Live
              </button>
            </div>

            {/* Viewport switcher */}
            <div
              role="group"
              aria-label="Preview viewport size"
              className="flex items-center gap-1 rounded-xl border border-white/10 bg-[#050507] p-1"
            >
              {(
                [
                  { id: 'desktop', label: 'Desktop', icon: Monitor },
                  { id: 'tablet', label: 'Tablet', icon: Tablet },
                  { id: 'mobile', label: 'Mobile', icon: Smartphone },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setViewport(id)}
                  aria-pressed={viewport === id}
                  title={label}
                  className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold transition ${
                    viewport === id
                      ? 'bg-[#84cc16] text-[#041106]'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{label}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setFullPageOpen(true)}
              aria-label="Open full-page preview"
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-white/15"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span>Full Page</span>
            </button>
          </div>
        </div>

        {/* Simulated Viewport Stage */}
        <div className="overflow-x-auto bg-[#030405] p-4">
          {compareMode === 'split' ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <PreviewCanvas
                sections={liveSections}
                layoutPreset={livePreset}
                viewport="desktop"
                themeTokens={themeTokens}
                brand={brand}
                banners={banners}
                badgeLabel="Before (Live Published)"
              />
              <PreviewCanvas
                sections={sections}
                layoutPreset={layoutPreset}
                viewport="desktop"
                themeTokens={themeTokens}
                brand={brand}
                banners={banners}
                modifiedKeys={modifiedKeys}
                badgeLabel="After (Draft Staging)"
              />
            </div>
          ) : compareMode === 'published' ? (
            <PreviewCanvas
              sections={liveSections}
              layoutPreset={livePreset}
              viewport={viewport}
              themeTokens={themeTokens}
              brand={brand}
              banners={banners}
              badgeLabel="Published Live"
            />
          ) : (
            <PreviewCanvas
              sections={sections}
              layoutPreset={layoutPreset}
              viewport={viewport}
              themeTokens={themeTokens}
              brand={brand}
              banners={banners}
              modifiedKeys={modifiedKeys}
              badgeLabel="Draft Preview"
            />
          )}
        </div>
      </div>

      {/* Full-Page Interactive Comparison Modal */}
      <Dialog open={fullPageOpen} onOpenChange={setFullPageOpen}>
        <DialogContent className="h-[90dvh] max-w-[95vw] overflow-hidden border-white/15 bg-[#050608] p-0 text-white">
          <DialogHeader className="border-b border-white/10 px-6 py-4">
            <DialogTitle className="flex items-center justify-between gap-4 text-base font-bold text-white">
              <span>Full-Page Studio Preview — {pageTitle}</span>
              <div className="flex items-center gap-2 pr-6 text-xs">
                <button
                  type="button"
                  onClick={() => setCompareMode('draft')}
                  className={`rounded-lg px-2.5 py-1 font-semibold ${
                    compareMode === 'draft' ? 'bg-[#84cc16] text-[#041106]' : 'bg-white/10 text-neutral-300'
                  }`}
                >
                  Draft Only
                </button>
                <button
                  type="button"
                  onClick={() => setCompareMode('split')}
                  className={`rounded-lg px-2.5 py-1 font-semibold ${
                    compareMode === 'split' ? 'bg-[#84cc16] text-[#041106]' : 'bg-white/10 text-neutral-300'
                  }`}
                >
                  Before vs After
                </button>
              </div>
            </DialogTitle>
            <DialogDescription className="text-xs text-neutral-400">
              Review full-width desktop layout or side-by-side live vs draft comparison before submitting for approval.
            </DialogDescription>
          </DialogHeader>
          <div className="h-[calc(90dvh-88px)] overflow-y-auto p-6">
            {compareMode === 'split' ? (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <PreviewCanvas
                  sections={liveSections}
                  layoutPreset={livePreset}
                  viewport="desktop"
                  themeTokens={themeTokens}
                  brand={brand}
                  banners={banners}
                  badgeLabel="Before (Live Published)"
                />
                <PreviewCanvas
                  sections={sections}
                  layoutPreset={layoutPreset}
                  viewport="desktop"
                  themeTokens={themeTokens}
                  brand={brand}
                  banners={banners}
                  modifiedKeys={modifiedKeys}
                  badgeLabel="After (Draft Staging)"
                />
              </div>
            ) : (
              <div className="mx-auto max-w-5xl">
                <PreviewCanvas
                  sections={sections}
                  layoutPreset={layoutPreset}
                  viewport="desktop"
                  themeTokens={themeTokens}
                  brand={brand}
                  banners={banners}
                  modifiedKeys={modifiedKeys}
                  badgeLabel="Full-Page Draft"
                />
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
