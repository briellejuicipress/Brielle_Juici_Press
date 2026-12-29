'use client';

import * as React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  RotateCcw,
  ShieldAlert,
  Type,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  APPROVED_FONT_DEFINITIONS,
  evaluateBrandColorAccessibility,
} from '@/lib/experience/brand-system';
import {
  DEFAULT_BRAND_COLOR_TOKENS,
  DEFAULT_BRAND_TYPOGRAPHY_TOKENS,
} from '@/lib/experience/defaults';
import {
  APPROVED_BRAND_FONT_KEYS,
  type ApprovedBrandFontKey,
  type ExperienceBrandColorTokens,
  type ExperienceBrandTypographyTokens,
} from '@/lib/experience/types';

interface BrandDesignTokensTabProps {
  mode: 'colors' | 'typography';
  colorTokens: ExperienceBrandColorTokens;
  typographyTokens: ExperienceBrandTypographyTokens;
  onChangeColors: (next: ExperienceBrandColorTokens) => void;
  onChangeTypography: (next: ExperienceBrandTypographyTokens) => void;
}

const COLOR_TOKEN_FIELDS: ReadonlyArray<{
  key: keyof ExperienceBrandColorTokens;
  label: string;
  cssVar: string;
}> = [
  { key: 'primaryBrand', label: 'Primary Brand Colour', cssVar: '--bjp-brand-primary' },
  { key: 'secondaryBrand', label: 'Secondary Brand Colour', cssVar: '--bjp-brand-secondary' },
  { key: 'accent', label: 'Highlight Accent', cssVar: '--bjp-brand-accent' },
  { key: 'backgroundPrimary', label: 'Primary Background', cssVar: '--bjp-bg-primary' },
  { key: 'backgroundSecondary', label: 'Secondary Background', cssVar: '--bjp-bg-secondary' },
  { key: 'surface', label: 'Card Surface', cssVar: '--bjp-surface' },
  { key: 'surfaceElevated', label: 'Elevated Surface', cssVar: '--bjp-surface-elevated' },
  { key: 'textPrimary', label: 'Primary Text', cssVar: '--bjp-text-primary' },
  { key: 'textSecondary', label: 'Secondary Text', cssVar: '--bjp-text-secondary' },
  { key: 'textMuted', label: 'Muted Caption Text', cssVar: '--bjp-text-muted' },
  { key: 'border', label: 'Default Border', cssVar: '--bjp-border' },
  { key: 'borderAccent', label: 'Accent Border', cssVar: '--bjp-border-accent' },
  { key: 'interactiveHover', label: 'Interactive Hover', cssVar: '--bjp-interactive-hover' },
  { key: 'interactiveFocusRing', label: 'Focus Ring Colour', cssVar: '--bjp-focus-ring' },
  { key: 'ctaText', label: 'CTA Button Ink', cssVar: '--bjp-cta-text' },
  { key: 'success', label: 'Success Status', cssVar: '--bjp-success' },
  { key: 'warning', label: 'Warning Status', cssVar: '--bjp-warning' },
  { key: 'error', label: 'Error / Destructive', cssVar: '--bjp-error' },
  { key: 'info', label: 'Informational Status', cssVar: '--bjp-info' },
];

export function BrandDesignTokensTab({
  mode,
  colorTokens,
  typographyTokens,
  onChangeColors,
  onChangeTypography,
}: BrandDesignTokensTabProps) {
  const contrastAudit = React.useMemo(
    () => evaluateBrandColorAccessibility(colorTokens),
    [colorTokens]
  );

  if (mode === 'colors') {
    return (
      <div className="space-y-6">
        {/* WCAG Accessibility Guardrail Header */}
        <div
          className={`rounded-2xl border p-4 text-xs space-y-2 ${
            contrastAudit.passesMinimumContrast
              ? 'border-[#84cc16]/30 bg-[#08100b]'
              : 'border-rose-400/50 bg-rose-500/15'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-white">
              {contrastAudit.passesMinimumContrast ? (
                <CheckCircle2 className="h-4 w-4 text-[#a3e635]" />
              ) : (
                <ShieldAlert className="h-4 w-4 text-rose-300" />
              )}
              WCAG AA Legibility &amp; CSS Custom Property Architecture
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onChangeColors(DEFAULT_BRAND_COLOR_TOKENS)}
              className="h-7 border-white/15 bg-white/5 text-[11px] text-white"
            >
              <RotateCcw className="mr-1 h-3 w-3" />
              Restore Default Palette
            </Button>
          </div>
          {!contrastAudit.passesMinimumContrast && (
            <div className="space-y-1 text-rose-100">
              {contrastAudit.blockingIssues.map((msg) => (
                <p key={msg} className="font-semibold">
                  • Blocked: {msg}
                </p>
              ))}
            </div>
          )}
          {contrastAudit.warnings.length > 0 && (
            <div className="space-y-1 text-amber-200">
              {contrastAudit.warnings.map((w) => (
                <p key={w}>
                  <AlertTriangle className="mr-1 inline h-3 w-3" />
                  {w}
                </p>
              ))}
            </div>
          )}
          <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2 lg:grid-cols-4">
            {contrastAudit.pairs.slice(0, 4).map((pair) => (
              <div
                key={pair.id}
                className="flex items-center justify-between rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-[10px]"
              >
                <span className="truncate text-neutral-300">{pair.label}</span>
                <span
                  className={`font-mono font-bold ${
                    pair.passes ? 'text-[#a3e635]' : 'text-rose-300'
                  }`}
                >
                  {pair.ratio}:1
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Live Color Preview Banner */}
        <div
          className="rounded-2xl border p-5 space-y-3"
          style={{
            backgroundColor: colorTokens.backgroundPrimary,
            borderColor: colorTokens.border,
            color: colorTokens.textPrimary,
          }}
        >
          <div
            className="rounded-xl border p-4 flex flex-wrap items-center justify-between gap-4"
            style={{
              backgroundColor: colorTokens.surface,
              borderColor: colorTokens.borderAccent,
            }}
          >
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: colorTokens.accent }}>
                Live Central Design Token Preview
              </p>
              <p className="mt-0.5 text-sm font-bold" style={{ color: colorTokens.textPrimary }}>
                100% Cold-Pressed Bottle Collection
              </p>
              <p className="text-xs" style={{ color: colorTokens.textSecondary }}>
                Zero added sugar · Delivered chilled across Accra.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <span
                className="rounded-full px-4 py-2 text-xs font-extrabold uppercase tracking-wider"
                style={{
                  backgroundColor: colorTokens.primaryBrand,
                  color: colorTokens.ctaText,
                }}
              >
                Primary CTA
              </span>
              <span
                className="rounded-full px-3 py-2 text-[10px] font-bold"
                style={{ backgroundColor: colorTokens.success, color: '#041106' }}
              >
                In Stock
              </span>
              <span
                className="rounded-full px-3 py-2 text-[10px] font-bold"
                style={{ backgroundColor: colorTokens.warning, color: '#041106' }}
              >
                Low Stock
              </span>
              <span
                className="rounded-full px-3 py-2 text-[10px] font-bold"
                style={{ backgroundColor: colorTokens.info, color: '#041106' }}
              >
                Info
              </span>
            </div>
          </div>
        </div>

        {/* 19 Token Inputs */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {COLOR_TOKEN_FIELDS.map((item) => (
            <div
              key={item.key}
              className="rounded-xl border border-white/10 bg-[#0b0b0d] p-3 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <Label className="text-xs font-semibold text-white">{item.label}</Label>
                <span className="font-mono text-[10px] text-neutral-500">{item.cssVar}</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={
                    /^#[0-9a-f]{6}$/i.test(colorTokens[item.key])
                      ? colorTokens[item.key]
                      : '#84cc16'
                  }
                  onChange={(e) =>
                    onChangeColors({ ...colorTokens, [item.key]: e.target.value })
                  }
                  className="h-9 w-10 cursor-pointer rounded border border-white/15 bg-transparent"
                />
                <Input
                  value={colorTokens[item.key]}
                  onChange={(e) =>
                    onChangeColors({ ...colorTokens, [item.key]: e.target.value })
                  }
                  className="h-9 border-white/15 bg-[#050508] font-mono text-xs text-white"
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // TYPOGRAPHY MODE
  const displayStack =
    APPROVED_FONT_DEFINITIONS[typographyTokens.displayFont]?.stack ??
    APPROVED_FONT_DEFINITIONS.cormorant.stack;
  const bodyStack =
    APPROVED_FONT_DEFINITIONS[typographyTokens.primaryFont]?.stack ??
    APPROVED_FONT_DEFINITIONS.inter.stack;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#0b0b0d] p-4">
        <div className="flex items-center gap-2 text-xs text-white font-bold">
          <Type className="h-4 w-4 text-[#a3e635]" />
          Self-Hosted Next.js Typography &amp; Approved Font Scale Governance
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => onChangeTypography(DEFAULT_BRAND_TYPOGRAPHY_TOKENS)}
          className="h-7 border-white/15 bg-white/5 text-[11px] text-white"
        >
          <RotateCcw className="mr-1 h-3 w-3" />
          Restore Default Typeface Scale
        </Button>
      </div>

      {/* Live Typography Specimen */}
      <div className="rounded-2xl border border-white/10 bg-[#040805] p-6 space-y-4">
        <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#a3e635]">
          Typography Specimen Preview ({typographyTokens.responsiveScale} scale)
        </p>
        <h2
          className="text-3xl sm:text-4xl text-white"
          style={{
            fontFamily: displayStack,
            fontWeight: typographyTokens.headingWeight,
            letterSpacing: typographyTokens.headingLetterSpacing,
            lineHeight: typographyTokens.headingLineHeight,
          }}
        >
          BRIELLE JUICI PRESS — Pure Cold-Pressed Harvest
        </h2>
        <p
          className="max-w-2xl text-sm text-neutral-300"
          style={{
            fontFamily: bodyStack,
            fontWeight: typographyTokens.bodyWeight,
            letterSpacing: typographyTokens.bodyLetterSpacing,
            lineHeight: typographyTokens.bodyLineHeight,
          }}
        >
          Small-batch tropical cold pressing daily in Accra with zero added sugar, zero added water, and chilled bottle delivery to your door.
        </p>
        <div>
          <span
            className="inline-flex rounded-full bg-[#84cc16] px-5 py-2 text-xs uppercase text-[#041106]"
            style={{
              fontFamily: bodyStack,
              fontWeight: typographyTokens.buttonWeight,
              letterSpacing: typographyTokens.buttonLetterSpacing,
            }}
          >
            GET STARTED
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-white/10 bg-[#0b0b0d] p-4 sm:grid-cols-2 lg:grid-cols-3">
        {(
          [
            ['primaryFont', 'Primary Body Typeface'],
            ['secondaryFont', 'Secondary Editorial Font'],
            ['displayFont', 'Display & Hero Heading Font'],
            ['monoFont', 'Monospace Token / Price Font'],
          ] as const
        ).map(([key, label]) => (
          <div key={key} className="space-y-1">
            <Label className="text-xs text-neutral-300">{label}</Label>
            <select
              value={typographyTokens[key]}
              onChange={(e) =>
                onChangeTypography({
                  ...typographyTokens,
                  [key]: e.target.value as ApprovedBrandFontKey,
                })
              }
              className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
            >
              {APPROVED_BRAND_FONT_KEYS.map((fk) => (
                <option key={fk} value={fk}>
                  {APPROVED_FONT_DEFINITIONS[fk].label}
                </option>
              ))}
            </select>
          </div>
        ))}

        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Responsive Type Scale</Label>
          <select
            value={typographyTokens.responsiveScale}
            onChange={(e) =>
              onChangeTypography({
                ...typographyTokens,
                responsiveScale: e.target.value as 'compact' | 'editorial' | 'expressive',
              })
            }
            className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
          >
            <option value="compact">Compact Utility</option>
            <option value="editorial">Editorial Balance (Flagship)</option>
            <option value="expressive">Expressive Campaign Display</option>
          </select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Heading Weight</Label>
          <Input
            type="number"
            min={400}
            max={900}
            step={100}
            value={typographyTokens.headingWeight}
            onChange={(e) =>
              onChangeTypography({
                ...typographyTokens,
                headingWeight: Number(e.target.value) || 700,
              })
            }
            className="h-9 border-white/15 bg-[#050508] text-xs text-white"
          />
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Body Font Weight</Label>
          <Input
            type="number"
            min={300}
            max={700}
            step={100}
            value={typographyTokens.bodyWeight}
            onChange={(e) =>
              onChangeTypography({
                ...typographyTokens,
                bodyWeight: Math.min(700, Math.max(300, Number(e.target.value) || 400)),
              })
            }
            className="h-9 border-white/15 bg-[#050508] text-xs text-white"
          />
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Button Typography Weight</Label>
          <Input
            type="number"
            min={500}
            max={900}
            step={100}
            value={typographyTokens.buttonWeight}
            onChange={(e) =>
              onChangeTypography({
                ...typographyTokens,
                buttonWeight: Math.min(900, Math.max(500, Number(e.target.value) || 800)),
              })
            }
            className="h-9 border-white/15 bg-[#050508] text-xs text-white"
          />
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Heading Letter Spacing</Label>
          <Input
            value={typographyTokens.headingLetterSpacing}
            onChange={(e) =>
              onChangeTypography({
                ...typographyTokens,
                headingLetterSpacing: e.target.value,
              })
            }
            placeholder="-0.02em"
            className="h-9 border-white/15 bg-[#050508] font-mono text-xs text-white"
          />
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Body Letter Spacing</Label>
          <Input
            value={typographyTokens.bodyLetterSpacing}
            onChange={(e) =>
              onChangeTypography({
                ...typographyTokens,
                bodyLetterSpacing: e.target.value,
              })
            }
            placeholder="0em"
            className="h-9 border-white/15 bg-[#050508] font-mono text-xs text-white"
          />
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Button Letter Spacing</Label>
          <Input
            value={typographyTokens.buttonLetterSpacing}
            onChange={(e) =>
              onChangeTypography({
                ...typographyTokens,
                buttonLetterSpacing: e.target.value,
              })
            }
            placeholder="0.14em"
            className="h-9 border-white/15 bg-[#050508] font-mono text-xs text-white"
          />
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Heading Line Height</Label>
          <Input
            type="number"
            min={0.9}
            max={2.0}
            step={0.05}
            value={typographyTokens.headingLineHeight}
            onChange={(e) =>
              onChangeTypography({
                ...typographyTokens,
                headingLineHeight: Math.min(2.0, Math.max(0.9, Number(e.target.value) || 1.1)),
              })
            }
            className="h-9 border-white/15 bg-[#050508] text-xs text-white"
          />
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Body Line Height</Label>
          <Input
            type="number"
            min={1.2}
            max={2.2}
            step={0.05}
            value={typographyTokens.bodyLineHeight}
            onChange={(e) =>
              onChangeTypography({
                ...typographyTokens,
                bodyLineHeight: Number(e.target.value) || 1.6,
              })
            }
            className="h-9 border-white/15 bg-[#050508] text-xs text-white"
          />
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-neutral-300">Custom Licensed Font Name</Label>
          <Input
            value={typographyTokens.customFontName}
            onChange={(e) =>
              onChangeTypography({
                ...typographyTokens,
                customFontName: e.target.value,
              })
            }
            placeholder="e.g. BRIELLE SerifDisplay"
            className="h-9 border-white/15 bg-[#050508] text-xs text-white"
          />
        </div>

        <div className="space-y-1 sm:col-span-2 lg:col-span-3">
          <Label className="text-xs text-neutral-300">
            Approved Self-Hosted / Google Font Stylesheet URL (Optional)
          </Label>
          <Input
            value={typographyTokens.customFontUrl ?? ''}
            onChange={(e) =>
              onChangeTypography({
                ...typographyTokens,
                customFontUrl: e.target.value || null,
              })
            }
            placeholder="/fonts/custom-brielle.woff2 or https://fonts.googleapis.com/css2?family=..."
            className="h-9 border-white/15 bg-[#050508] text-xs text-white"
          />
        </div>
      </div>
    </div>
  );
}
