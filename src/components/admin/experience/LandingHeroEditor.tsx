'use client';

import * as React from 'react';
import { Film, Image as ImageIcon, LayoutTemplate, Plus, ShieldCheck, Sparkles, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  LANDING_LAYOUT_PRESET_IDS,
  LANDING_LAYOUT_PRESETS,
} from '@/lib/experience/presets';
import type {
  ExperienceSectionMotionConfig,
  LandingLayoutPreset,
} from '@/lib/experience/types';

interface LandingHeroEditorProps {
  layoutPreset: LandingLayoutPreset;
  content: Record<string, unknown>;
  motionConfig?: ExperienceSectionMotionConfig;
  onSelectLayoutPreset: (preset: LandingLayoutPreset) => void;
  onUpdateField: (field: string, value: unknown) => void;
  onUpdateMotion?: (nextMotion: ExperienceSectionMotionConfig) => void;
  onOpenMediaPicker: (target: 'heroImage' | 'heroVideo' | 'featuredMedia' | 'heroLogo') => void;
}

const HERO_ANIMATION_PRESETS: ReadonlyArray<{
  id: string;
  label: string;
  description: string;
  motion: ExperienceSectionMotionConfig;
}> = [
  {
    id: 'cinematic-signature',
    label: 'Signature Cinema',
    description: 'Split reveal, aurora drift & soft 3D depth',
    motion: {
      entrancePreset: 'cinematic',
      entranceAnimation: 'split-reveal',
      scrollAnimation: 'reveal-once',
      hoverEffect: 'spotlight-glow',
      transitionSpeed: 'normal',
      backgroundMovement: 'aurora-drift',
      mediaBehavior: 'soft-float',
      intensity: 'balanced',
      heroAtmosphere: true,
      respectReducedMotion: true,
    },
  },
  {
    id: 'organic-vitality',
    label: 'Botanical Float',
    description: 'Expressive float with ambient mist',
    motion: {
      entrancePreset: 'cinematic',
      entranceAnimation: 'fade-up',
      scrollAnimation: 'scrub-float',
      hoverEffect: 'scale-media',
      transitionSpeed: 'cinematic',
      backgroundMovement: 'parallax-slow',
      mediaBehavior: 'soft-float',
      intensity: 'expressive',
      heroAtmosphere: true,
      respectReducedMotion: true,
    },
  },
  {
    id: 'editorial-subtle',
    label: 'Editorial Fade',
    description: 'Gentle luxury reveal without heavy 3D',
    motion: {
      entrancePreset: 'subtle',
      entranceAnimation: 'fade-up',
      scrollAnimation: 'reveal-once',
      hoverEffect: 'subtle-lift',
      transitionSpeed: 'slow',
      backgroundMovement: 'static',
      mediaBehavior: 'hover-zoom',
      intensity: 'subtle',
      heroAtmosphere: false,
      respectReducedMotion: true,
    },
  },
  {
    id: 'static-accessible',
    label: 'Static & Crisp',
    description: 'Zero hero motion for instant focus',
    motion: {
      entrancePreset: 'none',
      entranceAnimation: 'none',
      scrollAnimation: 'none',
      hoverEffect: 'none',
      transitionSpeed: 'fast',
      backgroundMovement: 'static',
      mediaBehavior: 'static',
      intensity: 'off',
      heroAtmosphere: false,
      respectReducedMotion: true,
    },
  },
];

function text(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val : fallback;
}

export function LandingHeroEditor({
  layoutPreset,
  content,
  motionConfig,
  onSelectLayoutPreset,
  onUpdateField,
  onUpdateMotion,
  onOpenMediaPicker,
}: LandingHeroEditorProps) {
  const featuredMedia = Array.isArray(content.featuredMedia)
    ? (content.featuredMedia as Array<{ url?: string; caption?: string }>)
    : [];
  const socialEnabled = content.socialButtonsEnabled !== false;
  const emailEnabled = content.emailAuthEnabled !== false;
  const activeHeroAnimPreset = text(content.heroAnimationPreset, 'cinematic-signature');

  return (
    <div className="space-y-4">
      {/* 5 Curated Landing Layout Presets */}
      <div className="space-y-2 rounded-xl border border-[#84cc16]/20 bg-[#07100a] p-3.5">
        <div className="flex items-center gap-1.5">
          <LayoutTemplate className="h-3.5 w-3.5 text-[#a3e635]" />
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#d9f99d]">
            Landing Layout Presets
          </p>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {LANDING_LAYOUT_PRESET_IDS.map((id) => {
            const preset = LANDING_LAYOUT_PRESETS[id];
            const active = layoutPreset === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectLayoutPreset(id)}
                className={`rounded-xl border p-2.5 text-left transition ${
                  active
                    ? 'border-[#84cc16] bg-[#84cc16]/15'
                    : 'border-white/10 bg-[#050806] hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white">{preset.name}</span>
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-semibold text-[#d9f99d]">
                    {preset.badge}
                  </span>
                </div>
                <p className="mt-1 text-[10px] leading-snug text-neutral-400">
                  {preset.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Brand Identity & Headline Copy */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Brand Logo Style</Label>
          <select
            value={text(content.brandLogoVariant, 'lime')}
            onChange={(e) => onUpdateField('brandLogoVariant', e.target.value)}
            className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
          >
            <option value="lime">Fresh Lime Leaf Emblem</option>
            <option value="neutral">Minimal Crisp White Emblem</option>
          </select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Wordmark Typography</Label>
          <select
            value={text(content.brandWordmarkTone, 'editorial')}
            onChange={(e) => onUpdateField('brandWordmarkTone', e.target.value)}
            className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
          >
            <option value="editorial">Editorial Serif (Cormorant)</option>
            <option value="sans">Modern Sans (Inter)</option>
          </select>
        </div>

        <div className="space-y-1 sm:col-span-2">
          <Label className="text-xs text-neutral-300">
            Optional Hero Brand Logo Asset URL (leaves signature wordmark active)
          </Label>
          <div className="flex gap-2">
            <Input
              value={text(content.brandLogoAssetUrl)}
              onChange={(e) => onUpdateField('brandLogoAssetUrl', e.target.value)}
              placeholder="/logo.png (default signature crest if blank)"
              className="flex-1 border-white/15 bg-[#050508] text-xs text-white"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenMediaPicker('heroLogo')}
              className="border-white/15 bg-white/5 text-xs text-white"
            >
              <ImageIcon className="mr-1.5 h-3.5 w-3.5" />
              Pick Logo
            </Button>
          </div>
        </div>

        <div className="space-y-1 sm:col-span-2">
          <Label className="text-xs text-neutral-300">Supporting Tagline</Label>
          <Input
            value={text(content.eyebrow, 'PURE. FRESH. POWERFUL.')}
            onChange={(e) => onUpdateField('eyebrow', e.target.value)}
            className="border-white/15 bg-[#050508] text-xs text-white"
          />
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Headline Line 1</Label>
          <Input
            value={text(content.headingLine1)}
            onChange={(e) => onUpdateField('headingLine1', e.target.value)}
            className="border-white/15 bg-[#050508] text-xs text-white"
          />
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Headline Accent Highlight</Label>
          <Input
            value={text(content.headingHighlight)}
            onChange={(e) => onUpdateField('headingHighlight', e.target.value)}
            className="border-white/15 bg-[#050508] text-xs text-white"
          />
        </div>

        <div className="space-y-1 sm:col-span-2">
          <Label className="text-xs text-neutral-300">Hero Supporting Narrative</Label>
          <Textarea
            rows={2}
            value={text(content.subtitle)}
            onChange={(e) => onUpdateField('subtitle', e.target.value)}
            className="border-white/15 bg-[#050508] text-xs text-white"
          />
        </div>
      </div>

      {/* Primary & Optional Secondary CTAs */}
      <div className="grid grid-cols-1 gap-3 border-t border-white/10 pt-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Primary CTA Label</Label>
          <Input
            value={text(content.primaryCtaLabel, 'GET STARTED')}
            onChange={(e) => onUpdateField('primaryCtaLabel', e.target.value)}
            className="border-white/15 bg-[#050508] text-xs text-white"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Primary CTA Destination</Label>
          <Input
            value={text(content.primaryCtaHref, '/menu')}
            onChange={(e) => onUpdateField('primaryCtaHref', e.target.value)}
            className="border-white/15 bg-[#050508] text-xs text-white"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Secondary CTA Label (Optional)</Label>
          <Input
            value={text(content.secondaryCtaLabel)}
            onChange={(e) => onUpdateField('secondaryCtaLabel', e.target.value)}
            placeholder="e.g. Bulk & Event Orders"
            className="border-white/15 bg-[#050508] text-xs text-white"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Secondary CTA Destination</Label>
          <Input
            value={text(content.secondaryCtaHref, '/order')}
            onChange={(e) => onUpdateField('secondaryCtaHref', e.target.value)}
            placeholder="/order"
            className="border-white/15 bg-[#050508] text-xs text-white"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">CTA Visual Style</Label>
          <select
            value={text(content.ctaVariant, 'green-gradient')}
            onChange={(e) => onUpdateField('ctaVariant', e.target.value)}
            className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
          >
            <option value="green-gradient">Fresh Green Gradient (Signature)</option>
            <option value="emerald-outline">Emerald Glass Outline</option>
            <option value="high-contrast">Crisp White on Obsidian</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Hero Composition</Label>
          <select
            value={text(content.heroAlign, 'split')}
            onChange={(e) => onUpdateField('heroAlign', e.target.value)}
            className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
          >
            <option value="split">Split Stage (Desktop) / Stack (Mobile)</option>
            <option value="centered">Centered Editorial Lockup</option>
          </select>
        </div>
      </div>

      {/* Hero Background, Effects, Decorative Graphics */}
      <div className="grid grid-cols-1 gap-3 border-t border-white/10 pt-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Hero Background Gradient Start</Label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={text(content.heroCustomBgFrom, '#040805')}
              onChange={(e) => onUpdateField('heroCustomBgFrom', e.target.value)}
              className="h-9 w-10 cursor-pointer rounded border border-white/15 bg-transparent"
            />
            <Input
              value={text(content.heroCustomBgFrom, '#040805')}
              onChange={(e) => onUpdateField('heroCustomBgFrom', e.target.value)}
              className="border-white/15 bg-[#050508] font-mono text-xs text-white"
            />
          </div>
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Hero Background Gradient Glow</Label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={text(content.heroCustomBgTo, '#0a1c10')}
              onChange={(e) => onUpdateField('heroCustomBgTo', e.target.value)}
              className="h-9 w-10 cursor-pointer rounded border border-white/15 bg-transparent"
            />
            <Input
              value={text(content.heroCustomBgTo, '#0a1c10')}
              onChange={(e) => onUpdateField('heroCustomBgTo', e.target.value)}
              className="border-white/15 bg-[#050508] font-mono text-xs text-white"
            />
          </div>
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Background Lighting Effect</Label>
          <select
            value={text(content.backgroundEffect, 'aurora-botanical')}
            onChange={(e) => onUpdateField('backgroundEffect', e.target.value)}
            className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
          >
            <option value="aurora-botanical">Botanical Emerald Aurora</option>
            <option value="subtle-grid">Architectural Subtle Grid</option>
            <option value="minimal-vignette">Warm Studio Vignette</option>
            <option value="none">Clean Solid Backdrop</option>
          </select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Decorative Graphics</Label>
          <select
            value={text(content.decorativeGraphics, 'botanical-grid-and-halo')}
            onChange={(e) => onUpdateField('decorativeGraphics', e.target.value)}
            className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
          >
            <option value="botanical-grid-and-halo">Bottle Halo + Botanical Lines</option>
            <option value="soft-halo-only">Soft Lighting Halo Only</option>
            <option value="minimal-lines">Hairline Frames Only</option>
            <option value="none">None</option>
          </select>
        </div>
      </div>

      {/* Product Imagery, Ambient Video & Featured Media */}
      <div className="space-y-3 border-t border-white/10 pt-3">
        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Hero Product Image</Label>
          <div className="flex gap-2">
            <Input
              value={text(content.primaryMediaUrl)}
              onChange={(e) => onUpdateField('primaryMediaUrl', e.target.value)}
              className="flex-1 border-white/15 bg-[#050508] text-xs text-white"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenMediaPicker('heroImage')}
              className="border-white/15 bg-white/5 text-xs text-white"
            >
              <ImageIcon className="mr-1.5 h-3.5 w-3.5" />
              Pick Image
            </Button>
          </div>
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">
            Optional Promotional Video Background (.mp4 / .webm)
          </Label>
          <div className="flex gap-2">
            <Input
              value={text(content.backgroundVideoUrl)}
              onChange={(e) => onUpdateField('backgroundVideoUrl', e.target.value)}
              placeholder="Leave empty for photography backdrop"
              className="flex-1 border-white/15 bg-[#050508] text-xs text-white"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenMediaPicker('heroVideo')}
              className="border-white/15 bg-white/5 text-xs text-white"
            >
              <Film className="mr-1.5 h-3.5 w-3.5" />
              Pick Video
            </Button>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs text-neutral-300">
              Featured Media Cards ({featuredMedia.length})
            </Label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenMediaPicker('featuredMedia')}
              className="h-7 border-white/15 bg-white/5 px-2 text-[11px] text-white"
            >
              <Plus className="mr-1 h-3 w-3" />
              Add Media
            </Button>
          </div>
          {featuredMedia.length > 0 && (
            <div className="space-y-1.5">
              {featuredMedia.map((item, idx) => (
                <div
                  key={`${item.url}-${idx}`}
                  className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#050508] px-2.5 py-1.5 text-xs"
                >
                  <span className="truncate flex-1 text-neutral-300">{item.url}</span>
                  <button
                    type="button"
                    aria-label="Remove featured media"
                    onClick={() =>
                      onUpdateField(
                        'featuredMedia',
                        featuredMedia.filter((_, i) => i !== idx)
                      )
                    }
                    className="text-neutral-500 hover:text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Hero Animation Presets */}
      <div className="space-y-2 rounded-xl border border-white/10 bg-[#070a0d] p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#d9f99d]">
            <Sparkles className="h-3.5 w-3.5 text-[#a3e635]" />
            Hero Animation Presets
          </span>
          <span className="text-[10px] text-neutral-500">Syncs hero motion &amp; reduced-motion</span>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {HERO_ANIMATION_PRESETS.map((preset) => {
            const active = activeHeroAnimPreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  onUpdateField('heroAnimationPreset', preset.id);
                  if (onUpdateMotion) {
                    onUpdateMotion({ ...(motionConfig ?? {}), ...preset.motion });
                  }
                }}
                className={`rounded-xl border p-2.5 text-left transition ${
                  active
                    ? 'border-[#84cc16] bg-[#84cc16]/15'
                    : 'border-white/10 bg-[#050508] hover:border-white/25'
                }`}
              >
                <p className="text-xs font-bold text-white">{preset.label}</p>
                <p className="mt-0.5 text-[10px] text-neutral-400">{preset.description}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Social, Email Auth & Legal Links Presentation */}
      <div className="space-y-3 border-t border-white/10 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
            Authentication &amp; Legal Presentation
          </p>
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
            <ShieldCheck className="h-3 w-3" />
            Auth &amp; Legal Compliance Locked
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label className="text-xs text-neutral-300">Social Sign-In Layout</Label>
            <select
              value={text(content.socialPresentation, 'compact-grid')}
              onChange={(e) => onUpdateField('socialPresentation', e.target.value)}
              className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
            >
              <option value="compact-grid">3-Column Brand Tiles</option>
              <option value="stacked">Full-Width Stacked Buttons</option>
              <option value="pill-row">Rounded Pill Bar</option>
            </select>
          </div>

          <div className="space-y-1">
            <Label className="text-xs text-neutral-300">Continue with Email Style</Label>
            <select
              value={text(content.emailPresentation, 'outline-emerald')}
              onChange={(e) => onUpdateField('emailPresentation', e.target.value)}
              className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
            >
              <option value="outline-emerald">Emerald Border Glass Button</option>
              <option value="ghost-minimal">Subtle Ghost Pill</option>
              <option value="solid-dark">Dark Obsidian Elevation</option>
            </select>
          </div>

          <div className="space-y-1">
            <Label className="text-xs text-neutral-300">Email CTA Button Copy</Label>
            <Input
              value={text(content.emailButtonLabel, 'Continue with Email')}
              onChange={(e) => onUpdateField('emailButtonLabel', e.target.value)}
              className="border-white/15 bg-[#050508] text-xs text-white"
            />
          </div>

          <div className="space-y-1">
            <Label className="text-xs text-neutral-300">Auth Divider Label</Label>
            <Input
              value={text(content.socialDividerLabel, 'or sign in quickly')}
              onChange={(e) => onUpdateField('socialDividerLabel', e.target.value)}
              className="border-white/15 bg-[#050508] text-xs text-white"
            />
          </div>

          <div className="space-y-1">
            <Label className="text-xs text-neutral-300">Privacy Link Label</Label>
            <Input
              value={text(content.privacyLinkLabel, 'Privacy Policy')}
              onChange={(e) => onUpdateField('privacyLinkLabel', e.target.value)}
              className="border-white/15 bg-[#050508] text-xs text-white"
            />
          </div>

          <div className="space-y-1">
            <Label className="text-xs text-neutral-300">Terms Link Label</Label>
            <Input
              value={text(content.termsLinkLabel, 'Terms of Service')}
              onChange={(e) => onUpdateField('termsLinkLabel', e.target.value)}
              className="border-white/15 bg-[#050508] text-xs text-white"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-4 pt-1">
          <label className="flex items-center gap-2 text-xs text-neutral-300">
            <input
              type="checkbox"
              checked={socialEnabled}
              disabled={socialEnabled && !emailEnabled}
              onChange={(e) => {
                if (!e.target.checked && !emailEnabled) return;
                onUpdateField('socialButtonsEnabled', e.target.checked);
              }}
              className="h-4 w-4 rounded border-white/25 bg-[#050508] disabled:opacity-50"
            />
            Show Social Sign-In options
          </label>
          <label className="flex items-center gap-2 text-xs text-neutral-300">
            <input
              type="checkbox"
              checked={emailEnabled}
              disabled={emailEnabled && !socialEnabled}
              onChange={(e) => {
                if (!e.target.checked && !socialEnabled) return;
                onUpdateField('emailAuthEnabled', e.target.checked);
              }}
              className="h-4 w-4 rounded border-white/25 bg-[#050508] disabled:opacity-50"
            />
            Show Continue with Email button
          </label>
          <label className="flex items-center gap-2 text-xs text-neutral-300">
            <input
              type="checkbox"
              checked={content.showCornerBadges !== false}
              onChange={(e) => onUpdateField('showCornerBadges', e.target.checked)}
              className="h-4 w-4 rounded border-white/25 bg-[#050508]"
            />
            Show floating proof badges
          </label>
        </div>
        <p className="text-[11px] text-neutral-400">
          Customer authentication cannot be bypassed (at least one sign-in channel remains visible), and Privacy Policy / Terms of Service links stay enforced on both the Hero lockup and Storefront Footer.
        </p>
      </div>
    </div>
  );
}
