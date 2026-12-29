'use client';

import * as React from 'react';
import Image from 'next/image';
import { Eye, Laptop, Smartphone, SplitSquareHorizontal, Tablet } from 'lucide-react';
import { DEFAULT_THEME } from '@/lib/experience/defaults';
import type {
  ExperienceThemeDraftPayload,
  ExperienceThemeRecord,
} from '@/lib/experience/types';

interface ThemePreviewStageProps {
  draftTheme: ExperienceThemeRecord;
  draftPayloadOverride?: ExperienceThemeDraftPayload | null;
  baselineTheme?: ExperienceThemeRecord;
}

function renderSingleSurface(params: {
  label: string;
  surface: 'landing' | 'homepage';
  theme: {
    name: string;
    isDefaultBrand: boolean;
    tokens: ExperienceThemeRecord['tokens'];
    seasonalConfig: ExperienceThemeRecord['seasonalConfig'];
  };
  viewport: 'mobile' | 'tablet' | 'desktop';
}) {
  const { tokens, seasonalConfig } = params.theme;
  const ctaRadius =
    seasonalConfig.ctaShape === 'sharp'
      ? 'rounded-lg'
      : seasonalConfig.ctaShape === 'rounded'
        ? 'rounded-2xl'
        : 'rounded-full';

  const cardClass =
    seasonalConfig.productPresentationStyle === 'luxury-gold-rim'
      ? 'border-amber-400/35 shadow-[0_0_24px_rgba(251,191,36,0.12)]'
      : seasonalConfig.productPresentationStyle === 'high-contrast-sale'
        ? 'border-white/30'
        : seasonalConfig.productPresentationStyle === 'festive-framed'
          ? 'border-[#84cc16]/40 shadow-lg'
          : 'border-white/10';

  const maxW =
    params.viewport === 'mobile'
      ? 'max-w-[330px]'
      : params.viewport === 'tablet'
        ? 'max-w-[540px]'
        : 'w-full';

  return (
    <div
      className={`relative mx-auto overflow-hidden rounded-2xl border transition-all ${maxW}`}
      style={{
        backgroundColor: tokens.backgroundColor,
        borderColor: tokens.borderColor,
        color: tokens.textPrimary,
      }}
    >
      {/* Surface Label Pill */}
      <div className="flex items-center justify-between border-b border-white/10 bg-black/40 px-3 py-1.5 text-[10px]">
        <span className="font-bold text-neutral-200">{params.label}</span>
        <span className="font-mono text-neutral-400">
          {seasonalConfig.decorativeEffect} · {seasonalConfig.productPresentationStyle}
        </span>
      </div>

      {/* Optional Seasonal Top Banner */}
      {seasonalConfig.bannerEnabled && seasonalConfig.bannerHeadline && (
        <div
          className="border-b px-3 py-1.5 text-center text-[10px]"
          style={{
            backgroundColor: tokens.surfaceColor,
            borderColor: tokens.borderColor,
          }}
        >
          <span className="font-bold uppercase" style={{ color: tokens.accentBright }}>
            {seasonalConfig.bannerEyebrow || 'Seasonal'}:{' '}
          </span>
          <span>{seasonalConfig.bannerHeadline}</span>
        </div>
      )}

      {/* Subtle Ambient Effect Preview */}
      {seasonalConfig.effectIntensity !== 'off' &&
        seasonalConfig.backgroundGraphic !== 'none' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-6 top-14 h-28 w-28 rounded-full blur-2xl"
            style={{ backgroundColor: tokens.glowColor, opacity: 0.45 }}
          />
        )}

      {params.surface === 'landing' ? (
        <div className="relative space-y-3 p-5 text-center">
          <p
            className="text-[10px] font-bold uppercase tracking-[0.26em]"
            style={{ color: tokens.accentBright }}
          >
            BRIELLE JUICI PRESS
          </p>
          <p className="text-[9px] font-semibold uppercase tracking-[0.22em] text-neutral-300">
            PURE. FRESH. POWERFUL.
          </p>
          <h3
            className={`text-xl font-bold leading-tight ${
              tokens.headingFont === 'cormorant' ? 'font-serif' : 'font-sans'
            }`}
          >
            100% Cold-Pressed Fresh Juices
          </h3>
          <div className="relative mx-auto h-32 w-44 overflow-hidden rounded-xl border border-white/10">
            <Image
              src={seasonalConfig.heroImageUrl || '/images/hero-bottles.png'}
              alt={seasonalConfig.heroImageAlt || 'BRIELLE Hero Preview'}
              fill
              sizes="220px"
              className="object-cover"
            />
          </div>
          <div>
            <span
              className={`inline-flex px-6 py-2 text-[11px] font-extrabold uppercase tracking-wider shadow ${ctaRadius}`}
              style={{
                background: `linear-gradient(135deg, ${tokens.ctaFrom}, ${tokens.ctaTo})`,
                color: tokens.ctaText,
              }}
            >
              {seasonalConfig.ctaLabelOverride || 'GET STARTED'}
            </span>
          </div>
        </div>
      ) : (
        <div className="relative space-y-3 p-4">
          <div
            className="rounded-xl border p-3"
            style={{ backgroundColor: tokens.surfaceColor, borderColor: tokens.borderColor }}
          >
            <p className="text-[10px] font-bold uppercase" style={{ color: tokens.accentBright }}>
              Homepage Seasonal Shelf
            </p>
            <p className="mt-0.5 text-xs font-bold">Featured Cold-Pressed Blends</p>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { name: 'Pineapple Ginger Boost', price: 'GH₵ 45.00' },
              { name: 'The Royal Box', price: 'GH₵ 290.00' },
            ].map((item) => (
              <div
                key={item.name}
                className={`rounded-xl border p-2.5 ${cardClass}`}
                style={{ backgroundColor: tokens.surfaceElevated }}
              >
                <div className="relative h-16 w-full overflow-hidden rounded-lg bg-black/50">
                  <Image
                    src={seasonalConfig.heroImageUrl || '/images/hero-bottles.png'}
                    alt={item.name}
                    fill
                    sizes="140px"
                    className="object-cover"
                  />
                </div>
                <p className="mt-1.5 truncate text-[11px] font-bold">{item.name}</p>
                <div className="mt-1 flex items-center justify-between">
                  <span className="text-[10px]" style={{ color: tokens.accentBright }}>
                    {item.price}
                  </span>
                  <span
                    className={`px-2 py-0.5 text-[9px] font-bold ${ctaRadius}`}
                    style={{ backgroundColor: tokens.accentColor, color: tokens.ctaText }}
                  >
                    Add
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function ThemePreviewStage({
  draftTheme,
  draftPayloadOverride,
  baselineTheme,
}: ThemePreviewStageProps) {
  const [viewport, setViewport] = React.useState<'mobile' | 'tablet' | 'desktop'>('mobile');
  const [surface, setSurface] = React.useState<'landing' | 'homepage'>('landing');
  const [compareBeforeAfter, setCompareBeforeAfter] = React.useState(false);

  const previewTarget = {
    name: draftPayloadOverride?.name ?? draftTheme.name,
    isDefaultBrand: draftTheme.isDefaultBrand,
    tokens: draftPayloadOverride?.tokens ?? draftTheme.tokens,
    seasonalConfig: draftPayloadOverride?.seasonalConfig ?? draftTheme.seasonalConfig,
  };

  const baseline = baselineTheme ?? DEFAULT_THEME;

  return (
    <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 text-[#a3e635]" />
            <h3 className="text-sm font-bold text-white">Live Theme Preview Stage</h3>
            {(draftTheme.status !== 'published' || draftTheme.hasUnpublishedDraft) && (
              <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                Draft Preview — Not Published Publicly
              </span>
            )}
          </div>
          <p className="text-[11px] text-neutral-400">
            Inspect Landing &amp; Homepage layouts across mobile, tablet, and desktop viewports before approval.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSurface('landing')}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
              surface === 'landing'
                ? 'border-[#84cc16]/60 bg-[#84cc16]/15 text-[#d9f99d]'
                : 'border-white/10 bg-white/5 text-neutral-400'
            }`}
          >
            Landing View
          </button>
          <button
            type="button"
            onClick={() => setSurface('homepage')}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
              surface === 'homepage'
                ? 'border-[#84cc16]/60 bg-[#84cc16]/15 text-[#d9f99d]'
                : 'border-white/10 bg-white/5 text-neutral-400'
            }`}
          >
            Homepage Shelf
          </button>

          <span className="mx-1 h-4 w-px bg-white/15" />

          {(
            [
              { id: 'mobile', icon: Smartphone, label: 'Mobile preview' },
              { id: 'tablet', icon: Tablet, label: 'Tablet preview' },
              { id: 'desktop', icon: Laptop, label: 'Desktop preview' },
            ] as const
          ).map((vp) => {
            const Icon = vp.icon;
            return (
              <button
                key={vp.id}
                type="button"
                aria-label={vp.label}
                onClick={() => setViewport(vp.id)}
                className={`rounded-lg border p-1.5 ${
                  viewport === vp.id
                    ? 'border-[#84cc16]/60 bg-[#84cc16]/15 text-[#d9f99d]'
                    : 'border-white/10 bg-white/5 text-neutral-400'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setCompareBeforeAfter((v) => !v)}
            className={`ml-1 inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
              compareBeforeAfter
                ? 'border-sky-400/50 bg-sky-500/15 text-sky-200'
                : 'border-white/10 bg-white/5 text-neutral-300'
            }`}
          >
            <SplitSquareHorizontal className="h-3.5 w-3.5" />
            Before / After
          </button>
        </div>
      </div>

      <div
        className={`grid gap-4 ${
          compareBeforeAfter ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
        }`}
      >
        {compareBeforeAfter &&
          renderSingleSurface({
            label: `Before: ${baseline.name} (Baseline)`,
            surface,
            theme: baseline,
            viewport,
          })}
        {renderSingleSurface({
          label: compareBeforeAfter
            ? `After (Draft): ${previewTarget.name}`
            : `Preview: ${previewTarget.name}`,
          surface,
          theme: previewTarget,
          viewport,
        })}
      </div>
    </div>
  );
}
