import type {
  ExperienceBrandColorTokens,
  ExperienceBrandSettingsRecord,
  ExperienceBrandTypographyTokens,
} from './types.ts';

export const APPROVED_FONT_DEFINITIONS: Record<
  ExperienceBrandTypographyTokens['primaryFont'] | ExperienceBrandTypographyTokens['monoFont'],
  { label: string; cssVar: string; stack: string; category: string }
> = {
  inter: {
    label: 'Inter (Modern Sans UI)',
    cssVar: 'var(--font-inter)',
    stack: 'var(--font-inter), system-ui, -apple-system, sans-serif',
    category: 'Sans-Serif',
  },
  cormorant: {
    label: 'Cormorant Garamond (Editorial Luxury Serif)',
    cssVar: 'var(--font-cormorant)',
    stack: 'var(--font-cormorant), Georgia, serif',
    category: 'Editorial Serif',
  },
  playfair: {
    label: 'Playfair Display (Campaign Classic Serif)',
    cssVar: 'var(--font-playfair)',
    stack: 'var(--font-playfair), Georgia, serif',
    category: 'Display Serif',
  },
  plus_jakarta: {
    label: 'Plus Jakarta Sans (Geometric Hospitality)',
    cssVar: 'var(--font-jakarta)',
    stack: 'var(--font-jakarta), system-ui, sans-serif',
    category: 'Geometric Sans',
  },
  dm_sans: {
    label: 'DM Sans (Clean Contemporary UI)',
    cssVar: 'var(--font-dm-sans)',
    stack: 'var(--font-dm-sans), system-ui, sans-serif',
    category: 'UI Sans',
  },
  jetbrains_mono: {
    label: 'JetBrains Mono (Tokens & Data)',
    cssVar: 'var(--font-jetbrains-mono)',
    stack: 'var(--font-jetbrains-mono), ui-monospace, monospace',
    category: 'Monospace',
  },
};

function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(clean)) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return [r, g, b];
  }
  if (/^[0-9a-f]{6}$/i.test(clean)) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return [r, g, b];
  }
  return null;
}

function relativeLuminance(rgb: [number, number, number]): number {
  const [r, g, b] = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function calculateContrastRatio(fgHex: string, bgHex: string): number {
  const fg = parseHexRgb(fgHex);
  const bg = parseHexRgb(bgHex);
  if (!fg || !bg) return 1;
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return Math.round(((bright + 0.05) / (dark + 0.05)) * 100) / 100;
}

export interface ContrastPairAudit {
  id: string;
  label: string;
  foregroundHex: string;
  backgroundHex: string;
  ratio: number;
  minimumRequired: number;
  passes: boolean;
  severity: 'blocking' | 'warning';
}

export interface BrandColorAccessibilityReport {
  passesMinimumContrast: boolean;
  blockingIssues: string[];
  warnings: string[];
  pairs: ContrastPairAudit[];
}

export function evaluateBrandColorAccessibility(
  tokens: ExperienceBrandColorTokens
): BrandColorAccessibilityReport {
  const specs: Array<{
    id: string;
    label: string;
    fg: string;
    bg: string;
    min: number;
    severity: 'blocking' | 'warning';
  }> = [
    {
      id: 'primary-text-on-bg',
      label: 'Primary Text on Main Background',
      fg: tokens.textPrimary,
      bg: tokens.backgroundPrimary,
      min: 4.5,
      severity: 'blocking',
    },
    {
      id: 'primary-text-on-surface',
      label: 'Primary Text on Card Surface',
      fg: tokens.textPrimary,
      bg: tokens.surface,
      min: 4.5,
      severity: 'blocking',
    },
    {
      id: 'secondary-text-on-surface',
      label: 'Secondary Copy on Card Surface',
      fg: tokens.textSecondary,
      bg: tokens.surface,
      min: 4.5,
      severity: 'blocking',
    },
    {
      id: 'cta-text-on-primary-btn',
      label: 'Button Label on Primary Brand Fill',
      fg: tokens.ctaText,
      bg: tokens.primaryBrand,
      min: 4.5,
      severity: 'blocking',
    },
    {
      id: 'cta-text-on-accent',
      label: 'Button Label on Accent Highlight',
      fg: tokens.ctaText,
      bg: tokens.accent,
      min: 4.5,
      severity: 'blocking',
    },
    {
      id: 'muted-text-on-surface',
      label: 'Muted Labels on Card Surface',
      fg: tokens.textMuted,
      bg: tokens.surface,
      min: 3.0,
      severity: 'warning',
    },
    {
      id: 'accent-on-bg',
      label: 'Accent Links on Main Background',
      fg: tokens.accent,
      bg: tokens.backgroundPrimary,
      min: 3.0,
      severity: 'warning',
    },
  ];

  const pairs: ContrastPairAudit[] = specs.map((spec) => {
    const ratio = calculateContrastRatio(spec.fg, spec.bg);
    return {
      id: spec.id,
      label: spec.label,
      foregroundHex: spec.fg,
      backgroundHex: spec.bg,
      ratio,
      minimumRequired: spec.min,
      passes: ratio >= spec.min,
      severity: spec.severity,
    };
  });

  const blockingIssues = pairs
    .filter((p) => !p.passes && p.severity === 'blocking')
    .map(
      (p) =>
        `${p.label} has contrast ${p.ratio}:1 (minimum WCAG AA ${p.minimumRequired}:1 required).`
    );

  const warnings = pairs
    .filter((p) => !p.passes && p.severity === 'warning')
    .map(
      (p) =>
        `${p.label} has low contrast ${p.ratio}:1 (recommended >= ${p.minimumRequired}:1).`
    );

  return {
    passesMinimumContrast: blockingIssues.length === 0,
    blockingIssues,
    warnings,
    pairs,
  };
}

export function buildBrandCssVariables(
  brand: Pick<
    ExperienceBrandSettingsRecord,
    'colorTokens' | 'typographyTokens' | 'componentGuidelines'
  >
): Record<string, string> {
  const c = brand.colorTokens;
  const t = brand.typographyTokens;
  const g = brand.componentGuidelines;

  const btnRadius =
    g?.buttonRadius === 'sharp'
      ? '0.375rem'
      : g?.buttonRadius === 'rounded'
        ? '0.875rem'
        : '9999px';
  const cardRadius =
    g?.cardRadius === 'md'
      ? '0.5rem'
      : g?.cardRadius === 'lg'
        ? '0.75rem'
        : g?.cardRadius === 'xl'
          ? '1rem'
          : '1.25rem';
  const inputRadius =
    g?.inputRadius === 'md' ? '0.5rem' : g?.inputRadius === 'lg' ? '0.75rem' : '1rem';

  const headingFontDef =
    APPROVED_FONT_DEFINITIONS[t?.displayFont ?? 'cormorant'] ??
    APPROVED_FONT_DEFINITIONS.cormorant;
  const secondaryFontDef =
    APPROVED_FONT_DEFINITIONS[t?.secondaryFont ?? 'cormorant'] ??
    APPROVED_FONT_DEFINITIONS.cormorant;
  const bodyFontDef =
    APPROVED_FONT_DEFINITIONS[t?.primaryFont ?? 'inter'] ??
    APPROVED_FONT_DEFINITIONS.inter;
  const monoFontDef =
    APPROVED_FONT_DEFINITIONS[t?.monoFont ?? 'jetbrains_mono'] ??
    APPROVED_FONT_DEFINITIONS.jetbrains_mono;
  const scaleMultiplier =
    t?.responsiveScale === 'compact'
      ? '0.94'
      : t?.responsiveScale === 'expressive'
        ? '1.08'
        : '1';
  const badgeRadius = g?.badgeStyle === 'outline' || g?.badgeStyle === 'solid' ? '0.5rem' : '9999px';

  return {
    '--bjp-brand-primary': c?.primaryBrand ?? '#84cc16',
    '--bjp-brand-secondary': c?.secondaryBrand ?? '#09120b',
    '--bjp-brand-accent': c?.accent ?? '#a3e635',
    '--bjp-bg-primary': c?.backgroundPrimary ?? '#040805',
    '--bjp-bg-secondary': c?.backgroundSecondary ?? '#050508',
    '--bjp-surface': c?.surface ?? '#0b0b0d',
    '--bjp-surface-elevated': c?.surfaceElevated ?? '#111c14',
    '--bjp-text-primary': c?.textPrimary ?? '#ffffff',
    '--bjp-text-secondary': c?.textSecondary ?? '#d4d4d8',
    '--bjp-text-muted': c?.textMuted ?? '#a3a3a3',
    '--bjp-border': c?.border ?? '#262626',
    '--bjp-border-accent': c?.borderAccent ?? '#84cc16',
    '--bjp-interactive-hover': c?.interactiveHover ?? '#65a30d',
    '--bjp-focus-ring': c?.interactiveFocusRing ?? '#a3e635',
    '--bjp-cta-text': c?.ctaText ?? '#041106',
    '--bjp-success': c?.success ?? '#22c55e',
    '--bjp-warning': c?.warning ?? '#f59e0b',
    '--bjp-error': c?.error ?? '#ef4444',
    '--bjp-info': c?.info ?? '#38bdf8',
    '--bjp-radius-btn': btnRadius,
    '--bjp-radius-card': cardRadius,
    '--bjp-radius-input': inputRadius,
    '--bjp-radius-badge': badgeRadius,
    '--bjp-modal-surface': g?.modalSurface ?? '#101014',
    '--bjp-font-display-stack': headingFontDef.stack,
    '--bjp-font-secondary-stack': secondaryFontDef.stack,
    '--bjp-font-body-stack': bodyFontDef.stack,
    '--bjp-font-mono-stack': monoFontDef.stack,
    '--bjp-heading-weight': String(t?.headingWeight ?? 700),
    '--bjp-body-weight': String(t?.bodyWeight ?? 400),
    '--bjp-button-weight': String(t?.buttonWeight ?? 800),
    '--bjp-heading-tracking': t?.headingLetterSpacing ?? '-0.02em',
    '--bjp-body-tracking': t?.bodyLetterSpacing ?? '0em',
    '--bjp-button-tracking': t?.buttonLetterSpacing ?? '0.14em',
    '--bjp-heading-leading': String(t?.headingLineHeight ?? 1.1),
    '--bjp-body-leading': String(t?.bodyLineHeight ?? 1.6),
    '--bjp-scale-multiplier': scaleMultiplier,
  };
}

/**
 * Validates and sanitizes uploaded SVG documents to block embedded scripts, event handlers,
 * external resource loads, or XSS vectors while preserving clean vector logos and symbols.
 */
export function validateSafeSvgUpload(rawSvg: string): {
  valid: boolean;
  reason?: string;
} {
  const trimmed = rawSvg.trim();
  if (!trimmed.toLowerCase().includes('<svg')) {
    return { valid: false, reason: 'Invalid SVG file: missing <svg> root element' };
  }

  const forbiddenPatterns: Array<[RegExp, string]> = [
    [/<script[\s>]/i, 'SVG must not contain <script> elements'],
    [/\son[a-z]+\s*=/i, 'SVG must not contain inline event handlers'],
    [/javascript:/i, 'SVG must not contain javascript: URIs'],
    [/data:text\/html/i, 'SVG must not contain HTML data URIs'],
    [/<foreignobject[\s>]/i, 'SVG must not contain <foreignObject> elements'],
    [/<(iframe|object|embed|applet|meta)[\s>]/i, 'SVG contains forbidden embedded tags'],
  ];

  for (const [pattern, reason] of forbiddenPatterns) {
    if (pattern.test(trimmed)) {
      return { valid: false, reason };
    }
  }

  return { valid: true };
}

export interface BrandVersionDiffItem {
  group: string;
  key: string;
  before: string;
  after: string;
}

export function diffBrandSnapshots(
  beforeSnap: Record<string, unknown>,
  afterSnap: Record<string, unknown>
): BrandVersionDiffItem[] {
  const diffs: BrandVersionDiffItem[] = [];
  const compareScalar = (group: string, key: string, a: unknown, b: unknown) => {
    const strA = a === null || a === undefined ? '—' : String(a);
    const strB = b === null || b === undefined ? '—' : String(b);
    if (strA !== strB) {
      diffs.push({ group, key, before: strA, after: strB });
    }
  };

  for (const key of [
    'brandName',
    'wordmarkPrefix',
    'wordmarkSub',
    'tagline',
    'description',
    'defaultSeoTitle',
    'defaultSeoDescription',
  ]) {
    compareScalar('Identity & Copy', key, beforeSnap[key], afterSnap[key]);
  }

  const compareNestedObject = (group: string, field: string) => {
    const objA =
      beforeSnap[field] && typeof beforeSnap[field] === 'object'
        ? (beforeSnap[field] as Record<string, unknown>)
        : {};
    const objB =
      afterSnap[field] && typeof afterSnap[field] === 'object'
        ? (afterSnap[field] as Record<string, unknown>)
        : {};
    const keys = Array.from(new Set([...Object.keys(objA), ...Object.keys(objB)]));
    for (const k of keys) {
      compareScalar(group, k, objA[k], objB[k]);
    }
  };

  compareNestedObject('Logo System', 'logoSystem');
  compareNestedObject('Favicon & Icons', 'iconographyManifest');
  compareNestedObject('Colour Tokens', 'colorTokens');
  compareNestedObject('Typography', 'typographyTokens');
  compareNestedObject('Components', 'componentGuidelines');

  return diffs;
}

export const ALLOWED_MEDIA_MIME_EXTENSIONS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'application/pdf': 'pdf',
};

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG_SIG = [0xff, 0xd8, 0xff];
const PDF_SIG = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-

function matchesByteSignature(
  bytes: Uint8Array,
  sig: number[],
  offset = 0
): boolean {
  return (
    bytes.length >= offset + sig.length &&
    sig.every((val, idx) => bytes[offset + idx] === val)
  );
}

/**
 * Verifies the actual binary or markup file signature for uploads into the
 * central BRIELLE Asset Library (images, vector logos, motion videos, PDF docs).
 */
export function detectUploadedMediaMime(bytes: Uint8Array): string | null {
  if (matchesByteSignature(bytes, PNG_SIG)) return 'image/png';
  if (matchesByteSignature(bytes, JPEG_SIG)) return 'image/jpeg';
  if (matchesByteSignature(bytes, PDF_SIG)) return 'application/pdf';
  if (
    bytes.length >= 12 &&
    new TextDecoder().decode(bytes.slice(0, 4)) === 'RIFF' &&
    new TextDecoder().decode(bytes.slice(8, 12)) === 'WEBP'
  ) {
    return 'image/webp';
  }
  if (
    bytes.length >= 12 &&
    new TextDecoder().decode(bytes.slice(4, 8)) === 'ftyp'
  ) {
    return 'video/mp4';
  }
  if (matchesByteSignature(bytes, [0x1a, 0x45, 0xdf, 0xa3])) {
    return 'video/webm';
  }
  const headText = new TextDecoder()
    .decode(bytes.slice(0, Math.min(bytes.length, 600)))
    .trim();
  if (/^<\?xml[\s\S]*<svg/i.test(headText) || /^<svg[\s>]/i.test(headText)) {
    return 'image/svg+xml';
  }
  return null;
}
