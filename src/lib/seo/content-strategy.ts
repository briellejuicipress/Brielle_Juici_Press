export type ContentCategoryId =
  | 'brand'
  | 'product-education'
  | 'customer-info'
  | 'informational';

export type SearchIntent =
  | 'informational'
  | 'commercial'
  | 'transactional'
  | 'navigational';

export type EditorialStatus =
  | 'draft'
  | 'in_review'
  | 'approved'
  | 'published'
  | 'archived';

export interface ContentCategoryMeta {
  id: ContentCategoryId;
  label: string;
  shortLabel: string;
  description: string;
  primaryGoal: string;
  defaultCtaLabel: string;
  defaultCtaPath: string;
}

export interface EditorialLinkRef {
  label: string;
  path: string;
}

export interface EditorialSourceRef {
  label: string;
  url: string;
}

export interface EditorialArticleBlueprint {
  id: number;
  title: string;
  seoTitle: string;
  metaDescription: string;
  slug: string;
  category: ContentCategoryId;
  targetKeyword: string;
  secondaryKeywords: string[];
  searchIntent: SearchIntent;
  suggestedH2s: string[];
  internalLinks: EditorialLinkRef[];
  relatedProductSlugs: string[];
  draftOutlineMarkdown: string;
  sourceGuidance: string;
}

export interface EditorialArticleRecord {
  id: string;
  title: string;
  seoTitle: string;
  metaDescription: string;
  slug: string;
  category: ContentCategoryId;
  excerpt: string;
  contentMarkdown: string;
  featuredImageUrl: string | null;
  featuredImageAlt: string;
  authorName: string;
  publisherName: string;
  canonicalUrl: string | null;
  targetKeyword: string;
  searchIntent: SearchIntent;
  internalLinks: EditorialLinkRef[];
  relatedProductSlugs: string[];
  sources: EditorialSourceRef[];
  status: EditorialStatus;
  approvedBy: string | null;
  approvedAt: string | null;
  createdBy: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export const CONTENT_CATEGORIES: readonly ContentCategoryMeta[] = [
  {
    id: 'brand',
    label: 'Brand Story & Cold-Press Craft',
    shortLabel: 'Brand Content',
    description:
      'BRIELLE JUICI PRESS origins in Accra, cold-press methodology, and zero-sugar, zero-water product standards.',
    primaryGoal: 'Build brand trust, authority, and clear identity across organic and AI search.',
    defaultCtaLabel: 'Explore Our Craft',
    defaultCtaPath: '/about',
  },
  {
    id: 'product-education',
    label: 'Product & Ingredient Guides',
    shortLabel: 'Product Education',
    description:
      'Factual juice package comparisons, verified ingredient profiles, bottle count selection, and chilled serving guidance.',
    primaryGoal: 'Support commercial evaluation and guide buyers toward the right cold-pressed package.',
    defaultCtaLabel: 'Browse Catalog',
    defaultCtaPath: '/menu',
  },
  {
    id: 'customer-info',
    label: 'Ordering, Delivery & Store Policies',
    shortLabel: 'Customer Info',
    description:
      'Practical instructions covering online checkout, Accra delivery fees and hours, MTN Mobile Money, Cash on Delivery, and cancellations.',
    primaryGoal: 'Capture high-intent operational queries and reduce checkout hesitation.',
    defaultCtaLabel: 'Start Ordering',
    defaultCtaPath: '/order',
  },
  {
    id: 'informational',
    label: 'Fruit Juice Craft & Storage Insights',
    shortLabel: 'Informational',
    description:
      'Educational articles on fruit selection, pressing hygiene, cold-chain storage best practices, and responsible beverage choices.',
    primaryGoal: 'Capture top-of-funnel discovery queries cleanly without unsupported health claims.',
    defaultCtaLabel: 'Read Customer Reviews',
    defaultCtaPath: '/reviews',
  },
] as const;

export const CONTENT_CATEGORY_MAP: Record<ContentCategoryId, ContentCategoryMeta> = {
  brand: CONTENT_CATEGORIES[0],
  'product-education': CONTENT_CATEGORIES[1],
  'customer-info': CONTENT_CATEGORIES[2],
  informational: CONTENT_CATEGORIES[3],
};

export const ARTICLE_STATUS_LABELS: Record<EditorialStatus, string> = {
  draft: 'Draft',
  in_review: 'In Review',
  approved: 'Approved',
  published: 'Published',
  archived: 'Archived',
};

export const ALLOWED_EDITORIAL_TRANSITIONS: Record<EditorialStatus, readonly EditorialStatus[]> = {
  draft: ['draft', 'in_review', 'archived'],
  in_review: ['in_review', 'draft', 'approved', 'archived'],
  approved: ['approved', 'in_review', 'published', 'archived'],
  published: ['published', 'approved', 'archived'],
  archived: ['archived', 'draft'],
};

export function canTransitionArticleStatus(
  fromStatus: EditorialStatus,
  toStatus: EditorialStatus,
  hasApproval: boolean
): boolean {
  if (!ALLOWED_EDITORIAL_TRANSITIONS[fromStatus].includes(toStatus)) {
    return false;
  }
  if (toStatus === 'published' && !hasApproval) {
    return false;
  }
  return true;
}

const EDITORIAL_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isValidEditorialSlug(slug: string): boolean {
  const clean = slug.trim();
  return clean.length >= 3 && clean.length <= 140 && EDITORIAL_SLUG_REGEX.test(clean);
}

export function normalizeEditorialSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 140);
}

export function hasPublishableArticleFields(article: {
  title: string;
  seoTitle: string;
  metaDescription: string;
  slug: string;
  contentMarkdown: string;
}): { ok: true } | { ok: false; reason: string } {
  if (article.title.trim().length < 5) {
    return { ok: false, reason: 'Article title must be at least 5 characters before publishing.' };
  }
  if (article.seoTitle.trim().length < 5) {
    return { ok: false, reason: 'SEO title must be at least 5 characters before publishing.' };
  }
  if (article.metaDescription.trim().length < 20) {
    return { ok: false, reason: 'Meta description must be at least 20 characters before publishing.' };
  }
  if (!isValidEditorialSlug(article.slug)) {
    return { ok: false, reason: 'Slug must be lowercase kebab-case (letters, numbers, hyphens).' };
  }
  if (article.contentMarkdown.trim().length < 120) {
    return { ok: false, reason: 'Article body requires complete editorial copy (120+ characters) before publishing.' };
  }
  return { ok: true };
}

export function buildArticleExcerpt(markdown: string, fallback = ''): string {
  const source = markdown
    .split('\n')
    .map((line) => line.replace(/^#{1,6}\s+/, '').replace(/^[-*]\s+/, '').trim())
    .filter((line) => line.length > 20)
    .join(' ');
  const raw = (source || fallback).replace(/\s+/g, ' ').trim();
  if (raw.length <= 180) return raw;
  return `${raw.slice(0, 177).trimEnd()}...`;
}

export type MarkdownBlock =
  | { type: 'h2'; text: string }
  | { type: 'h3'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; items: string[] }
  | { type: 'quote'; text: string };

/**
 * Safely parses restricted structural Markdown into display blocks without raw HTML evaluation.
 */
export function parseStructuredMarkdown(markdown: string): MarkdownBlock[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let paragraphBuffer: string[] = [];
  let listBuffer: string[] = [];

  const flushParagraph = () => {
    if (paragraphBuffer.length > 0) {
      blocks.push({ type: 'paragraph', text: paragraphBuffer.join(' ').trim() });
      paragraphBuffer = [];
    }
  };

  const flushList = () => {
    if (listBuffer.length > 0) {
      blocks.push({ type: 'list', items: listBuffer });
      listBuffer = [];
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }

    if (line.startsWith('### ')) {
      flushParagraph();
      flushList();
      blocks.push({ type: 'h3', text: line.slice(4).trim() });
      continue;
    }

    if (line.startsWith('## ') || line.startsWith('# ')) {
      flushParagraph();
      flushList();
      blocks.push({ type: 'h2', text: line.replace(/^#{1,2}\s+/, '').trim() });
      continue;
    }

    if (line.startsWith('- ') || line.startsWith('* ')) {
      flushParagraph();
      listBuffer.push(line.slice(2).trim());
      continue;
    }

    if (line.startsWith('> ')) {
      flushParagraph();
      flushList();
      blocks.push({ type: 'quote', text: line.slice(2).trim() });
      continue;
    }

    flushList();
    paragraphBuffer.push(line);
  }

  flushParagraph();
  flushList();
  return blocks;
}

export const INITIAL_ARTICLE_BLUEPRINTS: readonly EditorialArticleBlueprint[] = [
  // Category 1: Brand Content (5)
  {
    id: 1,
    title: 'Inside BRIELLE JUICI PRESS: How We Craft 100% Cold-Pressed Juice in Accra',
    seoTitle: 'How BRIELLE Crafts 100% Cold-Pressed Fruit Juice in Accra',
    metaDescription:
      'Discover how BRIELLE JUICI PRESS presses fresh Ghanaian fruit in Adjei-Kojo, Accra with zero added sugar and zero added water.',
    slug: 'inside-brielle-cold-pressed-juice-craft-accra',
    category: 'brand',
    targetKeyword: 'cold-pressed juice Accra Ghana',
    secondaryKeywords: ['BRIELLE JUICI PRESS craft', 'pure fruit juice Accra', 'no added sugar juice Ghana'],
    searchIntent: 'informational',
    suggestedH2s: [
      'What 100% Cold-Pressed Means at BRIELLE',
      'Why We Never Add Refined Sugar or Water',
      'Fresh Pressing & Chilled Dispatch from Adjei-Kojo',
    ],
    internalLinks: [
      { label: 'About BRIELLE JUICI PRESS', path: '/about' },
      { label: 'Browse the Full Menu', path: '/menu' },
      { label: 'Contact & Visit Adjei-Kojo', path: '/contact' },
    ],
    relatedProductSlugs: ['the-royal-box', 'the-golden-box'],
    draftOutlineMarkdown:
      '## What 100% Cold-Pressed Means at BRIELLE\nDescribe hydraulic pressing versus high-heat preparation using verified store operations.\n\n## Why We Never Add Refined Sugar or Water\nExplain BRIELLE product policy: only fruit and verified natural ingredients.\n\n## Fresh Pressing & Chilled Dispatch from Adjei-Kojo\nLink to Accra delivery schedule and storefront ordering.',
    sourceGuidance: 'Ground strictly in BRIELLE About page facts and verified ingredients; do not invent machinery metrics or medical claims.',
  },
  {
    id: 2,
    title: 'The BRIELLE Standard: Zero Added Sugar, Zero Added Water, Zero Shortcuts',
    seoTitle: 'Zero Added Sugar & Water Juice Standard | BRIELLE JUICI PRESS',
    metaDescription:
      'Learn what sets BRIELLE JUICI PRESS apart: clean ingredient labels, whole fruit blends, and transparent bottling in 350ml formats.',
    slug: 'brielle-standard-zero-added-sugar-zero-water',
    category: 'brand',
    targetKeyword: 'no added sugar fruit juice Ghana',
    secondaryKeywords: ['pure natural juice beverages', 'undiluted fruit juice Accra', 'BRIELLE juice standards'],
    searchIntent: 'informational',
    suggestedH2s: [
      'Reading a Clean Juice Label in Ghana',
      'Whole-Fruit Sweetness Without Dilution',
      'How Verified Blends Appear Across Our Packages',
    ],
    internalLinks: [
      { label: 'Brand Story & Philosophy', path: '/about' },
      { label: 'Explore Active Packages', path: '/menu' },
    ],
    relatedProductSlugs: ['the-festive-box'],
    draftOutlineMarkdown:
      '## Reading a Clean Juice Label in Ghana\nExplain how added syrups and water differ from 100% fruit blends.\n\n## Whole-Fruit Sweetness Without Dilution\nReference verified fruit pairings listed on BRIELLE product pages.\n\n## How Verified Blends Appear Across Our Packages\nConnect readers to live catalog entries.',
    sourceGuidance: 'Cite CODEX STAN 247 (General Standard for Fruit Juices and Nectars) if defining 100% fruit juice standards externally.',
  },
  {
    id: 3,
    title: 'What Makes BRIELLE JUICI PRESS Different for Events & Corporate Gifting',
    seoTitle: 'Corporate & Festive Juice Boxes in Accra | Why Choose BRIELLE',
    metaDescription:
      'Compare BRIELLE JUICI PRESS festive and bulk juice boxes for corporate gifting, office wellness days, and family celebrations in Accra.',
    slug: 'why-choose-brielle-corporate-gifting-accra',
    category: 'brand',
    targetKeyword: 'corporate juice gifting Accra',
    secondaryKeywords: ['Christmas juice hamper Ghana', 'office fruit juice delivery Accra', 'bulk cold-pressed bottles'],
    searchIntent: 'commercial',
    suggestedH2s: [
      'Uniform 350ml Bottles Ready for Serving',
      'Curated Variety Across Signature Blends',
      'Custom Event & Bulk Order Coordination',
    ],
    internalLinks: [
      { label: 'Request Bulk & Corporate Orders', path: '/order' },
      { label: 'View THE ROYAL BOX (60 Bottles)', path: '/catalog/the-royal-box' },
    ],
    relatedProductSlugs: ['the-royal-box', 'the-golden-box'],
    draftOutlineMarkdown:
      '## Uniform 350ml Bottles Ready for Serving\nSummarize bottle packaging format for sharing without decanting.\n\n## Curated Variety Across Signature Blends\nDescribe verified blend variety included in festive packages.\n\n## Custom Event & Bulk Order Coordination\nGuide procurement and event planners directly to /order.',
    sourceGuidance: 'Use verified package sizes (24, 40, 60 x 350ml bottles) and real pricing only.',
  },
  {
    id: 4,
    title: 'From Adjei-Kojo to Your Door: Meet the Accra Team Behind BRIELLE',
    seoTitle: 'Adjei-Kojo Accra Juice Pressery | About BRIELLE JUICI PRESS',
    metaDescription:
      'Get to know BRIELLE JUICI PRESS in Adjei-Kojo, Accra—our daily 8am–8pm preparation hours, ordering support, and delivery coverage.',
    slug: 'adjei-kojo-accra-pressery-brielle-story',
    category: 'brand',
    targetKeyword: 'BRIELLE JUICI PRESS Adjei-Kojo Accra',
    secondaryKeywords: ['fresh juice shop Adjei-Kojo', 'Accra cold-pressed pressery', 'BRIELLE contact hours'],
    searchIntent: 'navigational',
    suggestedH2s: [
      'Where Our Accra Pressery Operates',
      'Daily Preparation and Dispatch Hours',
      'How to Reach Customer Support Directly',
    ],
    internalLinks: [
      { label: 'Contact & Directions', path: '/contact' },
      { label: 'Read Verified Customer Reviews', path: '/reviews' },
    ],
    relatedProductSlugs: ['the-festive-box'],
    draftOutlineMarkdown:
      '## Where Our Accra Pressery Operates\nShare verified address details (Janelle Apartment, Adjei-Kojo, Accra).\n\n## Daily Preparation and Dispatch Hours\nState verified opening hours (Monday–Sunday, 8:00 AM–8:00 PM).\n\n## How to Reach Customer Support Directly\nLink phone, WhatsApp, and contact FAQ.',
    sourceGuidance: 'Only use verified address, hours, email, and phone numbers present on /contact.',
  },
  {
    id: 5,
    title: 'Customer Trust in Fresh Beverages: How BRIELLE Verifies Product Quality',
    seoTitle: 'Fresh Beverage Quality & Packaging Standards | BRIELLE JUICI PRESS',
    metaDescription:
      'How BRIELLE JUICI PRESS maintains consistent 350ml chilled packaging, transparent ingredients, and verified customer reviews in Ghana.',
    slug: 'how-brielle-verifies-fresh-beverage-quality',
    category: 'brand',
    targetKeyword: 'trusted fresh juice brand Ghana',
    secondaryKeywords: ['chilled juice delivery Accra', 'transparent fruit juice labels', 'BRIELLE reviews'],
    searchIntent: 'informational',
    suggestedH2s: [
      'Transparent Ingredient & Package Listings',
      'Sealed 350ml Bottles Built for Cold Dispatch',
      'Real Feedback from Accra Customers',
    ],
    internalLinks: [
      { label: 'Verified Customer Reviews', path: '/reviews' },
      { label: 'About BRIELLE', path: '/about' },
    ],
    relatedProductSlugs: ['the-golden-box'],
    draftOutlineMarkdown:
      '## Transparent Ingredient & Package Listings\nExplain how catalog pages list exact bottle counts and ingredients.\n\n## Sealed 350ml Bottles Built for Cold Dispatch\nDescribe practical handling without invented lab certifications.\n\n## Real Feedback from Accra Customers\nInvite visitors to inspect verified reviews at /reviews.',
    sourceGuidance: 'Do not fabricate third-party awards, FDA/GSA certification numbers, or invented review quotes.',
  },

  // Category 2: Product Education (6)
  {
    id: 6,
    title: 'Royal vs Golden vs Festive Box: Which BRIELLE Juice Package Fits Your Occasion?',
    seoTitle: 'Royal vs Golden vs Festive Box Comparison | BRIELLE JUICI PRESS',
    metaDescription:
      'Side-by-side factual comparison of THE ROYAL BOX (60 bottles), THE GOLDEN BOX (40 bottles), and THE FESTIVE BOX (24 bottles) in GHS.',
    slug: 'royal-vs-golden-vs-festive-box-comparison',
    category: 'product-education',
    targetKeyword: 'BRIELLE juice boxes comparison',
    secondaryKeywords: ['Royal Box 60 bottles', 'Golden Box 40 bottles', 'Festive Box 24 bottles'],
    searchIntent: 'commercial',
    suggestedH2s: [
      'Bottle Counts & Total Volume Compared (24, 40, and 60 × 350ml)',
      'Pricing Overview in Ghanaian Cedis (GHS)',
      'Choosing the Right Box for Homes vs Events',
    ],
    internalLinks: [
      { label: 'THE ROYAL BOX (60 × 350ml)', path: '/catalog/the-royal-box' },
      { label: 'THE GOLDEN BOX (40 × 350ml)', path: '/catalog/the-golden-box' },
      { label: 'THE FESTIVE BOX (24 × 350ml)', path: '/catalog/the-festive-box' },
    ],
    relatedProductSlugs: ['the-royal-box', 'the-golden-box', 'the-festive-box'],
    draftOutlineMarkdown:
      '## Bottle Counts & Total Volume Compared\nCompare 24 × 350ml (8.4L), 40 × 350ml (14L), and 60 × 350ml (21L).\n\n## Pricing Overview in Ghanaian Cedis\nState verified current prices (GH₵ 599, GH₵ 999, GH₵ 1,499) cleanly.\n\n## Choosing the Right Box for Homes vs Events\nGive clear headcount planning guidance.',
    sourceGuidance: 'Ensure figures match live PostgreSQL pricing whenever updated.',
  },
  {
    id: 7,
    title: 'Inside THE ROYAL BOX: Complete Guide to BRIELLE’s 60-Bottle Flagship Collection',
    seoTitle: 'THE ROYAL BOX (60 × 350ml) Buyer’s Guide | BRIELLE JUICI PRESS',
    metaDescription:
      'Explore everything inside THE ROYAL BOX: 60 chilled 350ml cold-pressed bottles, flavor profiles, pricing, and bulk event serving ideas.',
    slug: 'guide-to-the-royal-box-60-bottles',
    category: 'product-education',
    targetKeyword: 'THE ROYAL BOX BRIELLE JUICI PRESS',
    secondaryKeywords: ['60 bottles cold-pressed juice Accra', 'corporate festive hamper Ghana'],
    searchIntent: 'commercial',
    suggestedH2s: [
      'Pack Specification & Verified Ingredients',
      'Best Occasions for a 60-Bottle Hamper',
      'Delivery & Chilled Storage Planning',
    ],
    internalLinks: [
      { label: 'Order THE ROYAL BOX', path: '/catalog/the-royal-box' },
      { label: 'Need More Than 60 Bottles? Bulk Orders', path: '/order' },
    ],
    relatedProductSlugs: ['the-royal-box'],
    draftOutlineMarkdown:
      '## Pack Specification & Verified Ingredients\nDetail 60 × 350ml format and verified package ingredient list.\n\n## Best Occasions for a 60-Bottle Hamper\nOutline corporate gifting, year-end dinners, and large family hosting.\n\n## Delivery & Chilled Storage Planning\nLink to Accra delivery threshold (free above GH₵ 150) and refrigerator space planning.',
    sourceGuidance: 'Use verified description and ingredients from the catalog record for the-royal-box.',
  },
  {
    id: 8,
    title: 'Inside THE GOLDEN BOX: 40-Bottle Executive Juice Guide for Teams & Families',
    seoTitle: 'THE GOLDEN BOX (40 × 350ml) Guide | BRIELLE JUICI PRESS',
    metaDescription:
      'A closer look at THE GOLDEN BOX by BRIELLE JUICI PRESS: 40 chilled 350ml bottles across six signature cold-pressed blends.',
    slug: 'guide-to-the-golden-box-40-bottles',
    category: 'product-education',
    targetKeyword: 'THE GOLDEN BOX cold-pressed juice',
    secondaryKeywords: ['40 bottles juice box Ghana', 'executive fruit juice hamper Accra'],
    searchIntent: 'commercial',
    suggestedH2s: [
      'What Is Included in THE GOLDEN BOX',
      'Flavor Balance Across Six Signature Blends',
      'When to Choose 40 Bottles Over 24 or 60',
    ],
    internalLinks: [
      { label: 'View THE GOLDEN BOX', path: '/catalog/the-golden-box' },
      { label: 'Compare All Packages', path: '/menu' },
    ],
    relatedProductSlugs: ['the-golden-box', 'the-royal-box'],
    draftOutlineMarkdown:
      '## What Is Included in THE GOLDEN BOX\nSummarize 40 × 350ml capacity and verified ingredients (pineapple, passionfruit, citrus, ginger, watermelon, soursop, banana, mint).\n\n## Flavor Balance Across Six Signature Blends\nDescribe Cool Tropics, Golden Passion, Crimson Gold, Ginger Zing, Tropic Mist, and Sweet Melon flavors accurately.\n\n## When to Choose 40 Bottles Over 24 or 60\nPractical sizing checklist.',
    sourceGuidance: 'Avoid claiming weight-loss or disease benefits for soursop, ginger, or hibiscus.',
  },
  {
    id: 9,
    title: 'Inside THE FESTIVE BOX: Why 24 Chilled 350ml Bottles Suit Intimate Gatherings',
    seoTitle: 'THE FESTIVE BOX (24 × 350ml) Guide | BRIELLE JUICI PRESS',
    metaDescription:
      'Discover THE FESTIVE BOX from BRIELLE JUICI PRESS: 24 cold-pressed 350ml fruit juice bottles for dinner tables and wellness gifting.',
    slug: 'guide-to-the-festive-box-24-bottles',
    category: 'product-education',
    targetKeyword: 'THE FESTIVE BOX 24 bottles juice',
    secondaryKeywords: ['24 pack fresh juice Accra', 'holiday juice gift box Ghana'],
    searchIntent: 'commercial',
    suggestedH2s: [
      'Pack Details, Ingredients & Flavor Variety',
      'Ideal Sizing for Household & Dinner Hosting',
      'Ordering Online for Same-Region Accra Delivery',
    ],
    internalLinks: [
      { label: 'View THE FESTIVE BOX', path: '/catalog/the-festive-box' },
      { label: 'Ordering & Delivery FAQ', path: '/contact#faq' },
    ],
    relatedProductSlugs: ['the-festive-box', 'the-golden-box'],
    draftOutlineMarkdown:
      '## Pack Details, Ingredients & Flavor Variety\nSummarize 24 × 350ml bottles and verified blends.\n\n## Ideal Sizing for Household & Dinner Hosting\nHelp customers estimate servings per guest.\n\n## Ordering Online for Same-Region Accra Delivery\nLink directly to /catalog/the-festive-box and checkout guide.',
    sourceGuidance: 'Keep serving calculations purely arithmetic (24 bottles of 350ml = 8.4 liters).',
  },
  {
    id: 10,
    title: 'Ingredient Spotlight: Pineapple, Watermelon, Passionfruit, Ginger & Soursop in BRIELLE Blends',
    seoTitle: 'Fresh Fruit Ingredients Used in BRIELLE Cold-Pressed Juices',
    metaDescription:
      'Explore the tasting profiles and culinary roles of pineapple, watermelon, passionfruit, ginger, hibiscus, beetroot, soursop, and mint in BRIELLE blends.',
    slug: 'ingredient-spotlight-pineapple-watermelon-passionfruit-ginger',
    category: 'product-education',
    targetKeyword: 'natural fruit juice ingredients Ghana',
    secondaryKeywords: ['pineapple ginger juice Accra', 'soursop beetroot juice blends'],
    searchIntent: 'informational',
    suggestedH2s: [
      'Bright Tropical Bases: Pineapple, Passionfruit & Soursop',
      'Crisp & Botanical Notes: Watermelon, Mint & Citrus',
      'Earthy Spice Pairings: Fresh Ginger, Beetroot & Hibiscus',
    ],
    internalLinks: [
      { label: 'Explore the Full Menu', path: '/menu' },
      { label: 'THE GOLDEN BOX Ingredients', path: '/catalog/the-golden-box' },
    ],
    relatedProductSlugs: ['the-golden-box', 'the-festive-box', 'the-royal-box'],
    draftOutlineMarkdown:
      '## Bright Tropical Bases\nFocus strictly on taste, aroma, texture, and flavor balance across BRIELLE blends.\n\n## Crisp & Botanical Notes\nExplain sweetness and refreshing balance without medical claims.\n\n## Earthy Spice Pairings\nDescribe culinary pairing of ginger, hibiscus, and beetroot.',
    sourceGuidance: 'Describe taste and culinary pairing only; never claim medicinal or therapeutic effects.',
  },
  {
    id: 11,
    title: 'How to Store and Serve Cold-Pressed Fruit Juice for Peak Freshness at Home',
    seoTitle: 'How to Store & Serve Fresh Cold-Pressed Juice Properly',
    metaDescription:
      'Practical refrigeration, temperature control, and gentle shaking guidelines for keeping unpasteurized fresh fruit juices crisp.',
    slug: 'how-to-store-and-serve-cold-pressed-fruit-juice',
    category: 'product-education',
    targetKeyword: 'how to store cold-pressed juice',
    secondaryKeywords: ['cold-pressed juice refrigeration', 'how long does fresh juice stay chilled'],
    searchIntent: 'informational',
    suggestedH2s: [
      'Keep Bottles Continuously Refrigerated',
      'Why Natural Fruit Sediment Settles — Shake Gently Before Pouring',
      'Best Serving Temperatures & Glassware Tips',
    ],
    internalLinks: [
      { label: 'Browse Chilled Juice Packages', path: '/menu' },
      { label: 'Contact Support for Event Scheduling', path: '/contact' },
    ],
    relatedProductSlugs: ['the-festive-box', 'the-royal-box'],
    draftOutlineMarkdown:
      '## Keep Bottles Continuously Refrigerated\nProvide safe food-handling guidance aligned with FDA/USDA cold-storage advice.\n\n## Why Natural Fruit Sediment Settles\nExplain physical separation in unclarified whole-fruit juice.\n\n## Best Serving Temperatures & Glassware Tips\nRecommend serving chilled from the fridge over heavy dilution with ice.',
    sourceGuidance: 'Cite FDA raw/unpasteurized juice handling guidance and do not invent an unverified shelf-life number.',
  },

  // Category 3: Customer Information (5)
  {
    id: 12,
    title: 'How to Order BRIELLE JUICI PRESS Online in Ghana: Step-by-Step Guide',
    seoTitle: 'How to Order Cold-Pressed Juice Online | BRIELLE JUICI PRESS',
    metaDescription:
      'Step-by-step instructions to browse BRIELLE JUICI PRESS packages, add boxes to your cart, apply promo codes, and complete checkout in Accra.',
    slug: 'how-to-order-brielle-juici-press-online',
    category: 'customer-info',
    targetKeyword: 'order fresh juice online Accra',
    secondaryKeywords: ['buy BRIELLE JUICI PRESS online', 'Accra juice checkout guide'],
    searchIntent: 'transactional',
    suggestedH2s: [
      'Step 1: Choose Your Package on Menu or Catalog',
      'Step 2: Enter Your Accra Delivery Details & Apply Any Promo Code',
      'Step 3: Pay via MTN Mobile Money or Cash on Delivery',
    ],
    internalLinks: [
      { label: 'Open Menu', path: '/menu' },
      { label: 'Read Order & Payment FAQs', path: '/contact#faq' },
    ],
    relatedProductSlugs: ['the-festive-box', 'the-golden-box'],
    draftOutlineMarkdown:
      '## Step 1: Choose Your Package\nWalk through adding a box to the cart from /menu or /catalog/[slug].\n\n## Step 2: Enter Delivery Details\nExplain Accra delivery address entry and promo validation.\n\n## Step 3: Payment & Confirmation\nDescribe MTN MoMo phone prompt approval and COD cleanly.',
    sourceGuidance: 'Document only active verified checkout methods (MTN Mobile Money and Cash on Delivery).',
  },
  {
    id: 13,
    title: 'Juice Delivery in Accra: Coverage Hours, Fees & Free-Delivery Thresholds Explained',
    seoTitle: 'Accra Juice Delivery Fees, Hours & Areas | BRIELLE JUICI PRESS',
    metaDescription:
      'Everything you need to know about BRIELLE JUICI PRESS delivery across Accra: 8:00 AM–8:00 PM hours, standard rates, and free delivery threshold.',
    slug: 'juice-delivery-accra-hours-fees-thresholds',
    category: 'customer-info',
    targetKeyword: 'fresh juice delivery Accra',
    secondaryKeywords: ['juice delivery fees Accra', 'free juice delivery threshold Ghana'],
    searchIntent: 'transactional',
    suggestedH2s: [
      'Daily Dispatch Window from Adjei-Kojo',
      'Standard Delivery Fee & Free Delivery Threshold',
      'Coordinating Scheduled Event or Office Deliveries',
    ],
    internalLinks: [
      { label: 'View Delivery FAQs', path: '/contact#faq' },
      { label: 'Submit a Bulk Delivery Request', path: '/order' },
    ],
    relatedProductSlugs: ['the-royal-box', 'the-festive-box'],
    draftOutlineMarkdown:
      '## Daily Dispatch Window from Adjei-Kojo\nDocument 8:00 AM–8:00 PM Monday–Sunday hours.\n\n## Standard Delivery Fee & Free Delivery Threshold\nReference live fee (GH₵ 10 standard, free above GH₵ 150) accurately.\n\n## Coordinating Scheduled Event or Office Deliveries\nLink directly to /order and WhatsApp dispatch contact.',
    sourceGuidance: 'Match live commerce config values cleanly; remind editors to keep fee examples synced with settings.',
  },
  {
    id: 14,
    title: 'Paying with MTN Mobile Money vs Cash on Delivery at BRIELLE Checkout',
    seoTitle: 'MTN Mobile Money & Cash on Delivery Checkout | BRIELLE JUICI PRESS',
    metaDescription:
      'Learn how direct MTN Mobile Money handset authorization works at BRIELLE JUICI PRESS and when Cash on Delivery is available.',
    slug: 'mtn-mobile-money-and-cash-on-delivery-checkout',
    category: 'customer-info',
    targetKeyword: 'MTN Mobile Money juice order Ghana',
    secondaryKeywords: ['MoMo checkout Accra', 'Cash on Delivery fresh juice Ghana'],
    searchIntent: 'transactional',
    suggestedH2s: [
      'How Direct MTN MoMo Handset Prompts Work',
      'Why You Never Enter Your MoMo PIN on Our Website',
      'Choosing Cash on Delivery & What to Expect at the Door',
    ],
    internalLinks: [
      { label: 'Browse Packages to Order', path: '/menu' },
      { label: 'Contact Payment Support', path: '/contact' },
    ],
    relatedProductSlugs: ['the-festive-box'],
    draftOutlineMarkdown:
      '## How Direct MTN MoMo Handset Prompts Work\nExplain entering your Ghanaian MTN number at /checkout and approving the official MoMo prompt on your handset.\n\n## Security Reminder: Never Share Your MoMo PIN Online\nClarify that BRIELLE never collects PINs or OTPs on site.\n\n## Choosing Cash on Delivery\nExplain separate COD lifecycle clearly.',
    sourceGuidance: 'Must reflect real MTN Mobile Money Collections flow implemented in Phase 04/MTN integration.',
  },
  {
    id: 15,
    title: 'Order Cancellations, Payment Verification & Support Policy at BRIELLE',
    seoTitle: 'Order Cancellations & Verification Support | BRIELLE JUICI PRESS',
    metaDescription:
      'Clear guidance on how pending orders, payment retries, order cancellations, and customer inquiries are handled at BRIELLE JUICI PRESS.',
    slug: 'order-cancellations-verification-and-support-policy',
    category: 'customer-info',
    targetKeyword: 'BRIELLE JUICI PRESS refund cancellation policy',
    secondaryKeywords: ['cancel fresh juice order Accra', 'MoMo payment pending help'],
    searchIntent: 'navigational',
    suggestedH2s: [
      'Handling Pending or Timed-Out Mobile Money Prompts',
      'How Order Cancellations Work Before Dispatch',
      'Contacting Support for Order Amendments',
    ],
    internalLinks: [
      { label: 'Contact Customer Support', path: '/contact' },
      { label: 'View FAQs', path: '/contact#faq' },
    ],
    relatedProductSlugs: [],
    draftOutlineMarkdown:
      '## Handling Pending or Timed-Out Mobile Money Prompts\nExplain that orders remain safely pending until MTN confirms payment, avoiding duplicate charges.\n\n## How Order Cancellations Work\nExplain reaching support immediately if delivery details change or an order needs review before preparation.\n\n## Contacting Support\nList verified phone, WhatsApp, and email channels.',
    sourceGuidance: 'State only factual existing order/payment behavior; do not invent arbitrary multi-day refund SLAs without owner sign-off.',
  },
  {
    id: 16,
    title: 'How Seasonal & Bulk Package Availability Works at BRIELLE JUICI PRESS',
    seoTitle: 'Festive Boxes & Wholesale Juice Availability | BRIELLE JUICI PRESS',
    metaDescription:
      'How stock availability updates across THE ROYAL BOX, THE GOLDEN BOX, THE FESTIVE BOX, and custom bulk orders in Accra.',
    slug: 'seasonal-and-bulk-package-availability-guide',
    category: 'customer-info',
    targetKeyword: 'bulk fresh juice order Accra',
    secondaryKeywords: ['wholesale cold-pressed juice Ghana', 'Christmas juice boxes availability'],
    searchIntent: 'commercial',
    suggestedH2s: [
      'Checking Real-Time Catalog Stock Status',
      'Planning Large Corporate or Event Quantities Early',
      'Using the Custom Bulk Order Form',
    ],
    internalLinks: [
      { label: 'Bulk Orders Page', path: '/order' },
      { label: 'Browse Live Catalog', path: '/menu' },
    ],
    relatedProductSlugs: ['the-royal-box', 'the-golden-box', 'the-festive-box'],
    draftOutlineMarkdown:
      '## Checking Real-Time Catalog Stock Status\nExplain how product detail pages display live stock state (In Stock vs Out of Stock).\n\n## Planning Large Corporate Quantities Early\nGuide event teams to submit custom bulk specs early.\n\n## Using the Custom Bulk Order Form\nExplain fields on /order.',
    sourceGuidance: 'Reference live /catalog/[slug] stock display and /order form accurately.',
  },

  // Category 4: Informational Articles (4)
  {
    id: 17,
    title: 'Cold-Pressed vs Concentrates & Juice Drinks: Understanding Beverage Labels',
    seoTitle: 'Cold-Pressed Juice vs Concentrates & Juice Drinks Explained',
    metaDescription:
      'Understand the practical difference between 100% cold-pressed fruit juice, reconstituted juice from concentrate, and sweetened fruit drinks.',
    slug: 'cold-pressed-vs-concentrates-and-juice-drinks',
    category: 'informational',
    targetKeyword: 'cold pressed juice vs juice from concentrate',
    secondaryKeywords: ['100 percent juice vs fruit drink', 'how to read juice labels'],
    searchIntent: 'informational',
    suggestedH2s: [
      'How 100% Cold-Pressed Juice Differs from Juice Drinks',
      'What "From Concentrate" Means on Packaged Cartons',
      'Checklist for Checking Ingredient Lists Before Buying',
    ],
    internalLinks: [
      { label: 'See BRIELLE Cold-Pressed Blends', path: '/menu' },
      { label: 'About Our Pressing Process', path: '/about' },
    ],
    relatedProductSlugs: ['the-festive-box'],
    draftOutlineMarkdown:
      '## How 100% Cold-Pressed Juice Differs from Juice Drinks\nDefine fruit-juice percentage and absence of added syrups/water using official food labeling definitions.\n\n## What From Concentrate Means\nDescribe thermal evaporation and re-dilution neutrally.\n\n## Checklist for Checking Ingredient Lists\nHelp consumers inspect added sugars and water.',
    sourceGuidance: 'Cite FAO/WHO Codex Alimentarius STAN 247 or FDA fruit juice labeling rules; avoid disparaging competitors or health claims.',
  },
  {
    id: 18,
    title: 'Planning Drinks for Christmas Dinners, Office Mixers & Family Hosting in Accra',
    seoTitle: 'Guide to Planning Cold-Pressed Juice for Events in Accra',
    metaDescription:
      'Calculate how many 350ml cold-pressed juice bottles to order for family dinners, Christmas parties, and corporate meetings in Accra.',
    slug: 'planning-cold-pressed-juice-for-events-accra',
    category: 'informational',
    targetKeyword: 'party drinks planning Accra Ghana',
    secondaryKeywords: ['non-alcoholic drinks for events Accra', 'how many juice bottles per guest'],
    searchIntent: 'commercial',
    suggestedH2s: [
      'Estimating Bottles per Guest for Short vs Full-Day Gatherings',
      'Why Multi-Flavor 350ml Assortments Simplify Serving',
      'Matching Event Guest Counts to Festive Box Tiers',
    ],
    internalLinks: [
      { label: 'Explore THE ROYAL BOX (60 Bottles)', path: '/catalog/the-royal-box' },
      { label: 'Explore THE GOLDEN BOX (40 Bottles)', path: '/catalog/the-golden-box' },
      { label: 'Explore THE FESTIVE BOX (24 Bottles)', path: '/catalog/the-festive-box' },
      { label: 'Custom Event Quotes', path: '/order' },
    ],
    relatedProductSlugs: ['the-royal-box', 'the-golden-box', 'the-festive-box'],
    draftOutlineMarkdown:
      '## Estimating Bottles per Guest\nProvide clear guest-count math for 24, 40, and 60 bottles.\n\n## Why Multi-Flavor 350ml Assortments Simplify Serving\nHighlight hygiene, zero glass waste, and chilled grab-and-go convenience.\n\n## Matching Guest Counts to Box Tiers\nLink cleanly to the three live festive hampers.',
    sourceGuidance: 'Keep recommendations practical and arithmetically grounded.',
  },
  {
    id: 19,
    title: 'Cold-Chain Awareness in Warm Climates: Why Chilled Fruit Juice Transport Matters',
    seoTitle: 'Why Cold-Chain Transport Matters for Fresh Juice in Ghana',
    metaDescription:
      'Learn how keeping fresh unpasteurized fruit juice chilled from pressery to refrigerator helps preserve crisp taste and food quality.',
    slug: 'cold-chain-awareness-fresh-juice-warm-climates',
    category: 'informational',
    targetKeyword: 'chilled juice cold chain preservation',
    secondaryKeywords: ['storing fresh juice warm weather', 'unpasteurized juice temperature safety'],
    searchIntent: 'informational',
    suggestedH2s: [
      'Temperature Sensitivity of Unpasteurized Fruit Blends',
      'From Delivery Courier to Your Refrigerator',
      'Simple Office & Event Cooler Best Practices',
    ],
    internalLinks: [
      { label: 'Order Fresh from Accra Menu', path: '/menu' },
      { label: 'Delivery Hours & Support', path: '/contact' },
    ],
    relatedProductSlugs: ['the-golden-box'],
    draftOutlineMarkdown:
      '## Temperature Sensitivity of Unpasteurized Fruit Blends\nExplain general food safety temperature-danger-zone concepts clearly.\n\n## From Delivery Courier to Your Refrigerator\nEncourage immediate refrigeration upon receipt.\n\n## Simple Office & Event Cooler Best Practices\nPractical ice-chest and chiller tips for outdoor Accra gatherings.',
    sourceGuidance: 'Cite public food-safety temperature guidelines (e.g., WHO Five Keys to Safer Food / FDA); avoid fabricated internal sensor telemetry.',
  },
  {
    id: 20,
    title: 'Flavor Pairing Guide: Matching Tropical Fruit Blends with Brunch, Lunch & Dessert',
    seoTitle: 'Tropical Cold-Pressed Juice Pairing Guide | BRIELLE JUICI PRESS',
    metaDescription:
      'Discover culinary pairing ideas for pineapple, watermelon, passionfruit, ginger, and hibiscus fruit juices across meals and hosting tables.',
    slug: 'tropical-cold-pressed-juice-food-pairing-guide',
    category: 'informational',
    targetKeyword: 'fruit juice food pairing ideas',
    secondaryKeywords: ['brunch non-alcoholic juice pairings', 'tropical fruit mocktail base ideas'],
    searchIntent: 'informational',
    suggestedH2s: [
      'Light & Crisp Pairings with Watermelon and Mint Blends',
      'Spiced Notes: Ginger & Pineapple Alongside Rich Dishes',
      'Vibrant Afternoon Refreshment with Hibiscus & Passionfruit',
    ],
    internalLinks: [
      { label: 'Browse BRIELLE Menu', path: '/menu' },
      { label: 'Explore THE FESTIVE BOX', path: '/catalog/the-festive-box' },
    ],
    relatedProductSlugs: ['the-festive-box', 'the-golden-box'],
    draftOutlineMarkdown:
      '## Light & Crisp Pairings\nDiscuss taste acidity and sweetness balance with breakfast dishes.\n\n## Spiced Notes Alongside Rich Dishes\nExplain how ginger spice cuts through savory grilled meals.\n\n## Vibrant Afternoon Refreshment\nDescribe serving hibiscus, citrus, and passionfruit over afternoon platters.',
    sourceGuidance: 'Stick strictly to culinary flavor profiles; zero health or nutrition claims.',
  },
] as const;
