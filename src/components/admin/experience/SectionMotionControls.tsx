'use client';

import * as React from 'react';
import { Sparkles } from 'lucide-react';
import { Label } from '@/components/ui/label';
import {
  ANIMATION_INTENSITIES,
  BACKGROUND_MOVEMENTS,
  ENTRANCE_ANIMATIONS,
  HOVER_EFFECTS,
  MEDIA_BEHAVIORS,
  SCROLL_ANIMATIONS,
  TRANSITION_SPEEDS,
} from '@/lib/experience/presets';
import type { ExperienceSectionMotionConfig } from '@/lib/experience/types';

interface SectionMotionControlsProps {
  motion: ExperienceSectionMotionConfig;
  isHero?: boolean;
  onChange: (nextMotion: ExperienceSectionMotionConfig) => void;
}

function formatOptionLabel(val: string): string {
  return val
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function SectionMotionControls({
  motion,
  isHero = false,
  onChange,
}: SectionMotionControlsProps) {
  const update = <K extends keyof ExperienceSectionMotionConfig>(
    key: K,
    value: ExperienceSectionMotionConfig[K]
  ) => {
    onChange({
      ...motion,
      [key]: value,
    });
  };

  return (
    <div className="space-y-3 rounded-xl border border-white/10 bg-[#07080a] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#a3e635]">
          <Sparkles className="h-3.5 w-3.5" />
          Section Motion &amp; Behavior Presets
        </span>
        <span className="text-[10px] text-neutral-500">Safe preset engine</span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label className="text-[11px] text-neutral-300">Entrance Animation</Label>
          <select
            value={motion.entranceAnimation ?? 'fade-up'}
            onChange={(e) =>
              update(
                'entranceAnimation',
                e.target.value as ExperienceSectionMotionConfig['entranceAnimation']
              )
            }
            className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-2.5 text-xs text-white"
          >
            {ENTRANCE_ANIMATIONS.map((opt) => (
              <option key={opt} value={opt}>
                {formatOptionLabel(opt)}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <Label className="text-[11px] text-neutral-300">Scroll-Triggered Animation</Label>
          <select
            value={motion.scrollAnimation ?? 'reveal-once'}
            onChange={(e) =>
              update(
                'scrollAnimation',
                e.target.value as ExperienceSectionMotionConfig['scrollAnimation']
              )
            }
            className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-2.5 text-xs text-white"
          >
            {SCROLL_ANIMATIONS.map((opt) => (
              <option key={opt} value={opt}>
                {formatOptionLabel(opt)}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <Label className="text-[11px] text-neutral-300">Hover Effects</Label>
          <select
            value={motion.hoverEffect ?? 'spotlight-glow'}
            onChange={(e) =>
              update(
                'hoverEffect',
                e.target.value as ExperienceSectionMotionConfig['hoverEffect']
              )
            }
            className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-2.5 text-xs text-white"
          >
            {HOVER_EFFECTS.map((opt) => (
              <option key={opt} value={opt}>
                {formatOptionLabel(opt)}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <Label className="text-[11px] text-neutral-300">Transition Speed</Label>
          <select
            value={motion.transitionSpeed ?? 'normal'}
            onChange={(e) =>
              update(
                'transitionSpeed',
                e.target.value as ExperienceSectionMotionConfig['transitionSpeed']
              )
            }
            className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-2.5 text-xs text-white"
          >
            {TRANSITION_SPEEDS.map((opt) => (
              <option key={opt} value={opt}>
                {formatOptionLabel(opt)}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <Label className="text-[11px] text-neutral-300">Background Movement</Label>
          <select
            value={motion.backgroundMovement ?? 'static'}
            onChange={(e) =>
              update(
                'backgroundMovement',
                e.target.value as ExperienceSectionMotionConfig['backgroundMovement']
              )
            }
            className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-2.5 text-xs text-white"
          >
            {BACKGROUND_MOVEMENTS.map((opt) => (
              <option key={opt} value={opt}>
                {formatOptionLabel(opt)}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <Label className="text-[11px] text-neutral-300">Media Behavior</Label>
          <select
            value={motion.mediaBehavior ?? 'soft-float'}
            onChange={(e) =>
              update(
                'mediaBehavior',
                e.target.value as ExperienceSectionMotionConfig['mediaBehavior']
              )
            }
            className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-2.5 text-xs text-white"
          >
            {MEDIA_BEHAVIORS.map((opt) => (
              <option key={opt} value={opt}>
                {formatOptionLabel(opt)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-1">
        <Label className="text-[11px] text-neutral-300">Animation Intensity</Label>
        <div className="grid grid-cols-4 gap-1.5">
          {ANIMATION_INTENSITIES.map((level) => {
            const active = (motion.intensity ?? 'balanced') === level;
            return (
              <button
                key={level}
                type="button"
                onClick={() => update('intensity', level)}
                className={`min-h-[34px] rounded-lg border px-2 text-[11px] font-semibold capitalize transition ${
                  active
                    ? 'border-[#84cc16]/60 bg-[#84cc16]/20 text-[#d9f99d]'
                    : 'border-white/10 bg-[#050508] text-neutral-400 hover:text-white'
                }`}
              >
                {level}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 pt-1">
        {isHero && (
          <label className="flex items-center gap-2 text-xs text-neutral-300">
            <input
              type="checkbox"
              checked={motion.heroAtmosphere !== false}
              onChange={(e) => update('heroAtmosphere', e.target.checked)}
              className="h-4 w-4 rounded border-white/25 bg-[#050508]"
            />
            Hero ambient 3D particles
          </label>
        )}
        <label className="flex items-center gap-2 text-xs text-neutral-300">
          <input
            type="checkbox"
            checked={motion.respectReducedMotion !== false}
            onChange={(e) => update('respectReducedMotion', e.target.checked)}
            className="h-4 w-4 rounded border-white/25 bg-[#050508]"
          />
          Respect OS reduced-motion setting
        </label>
      </div>
    </div>
  );
}
