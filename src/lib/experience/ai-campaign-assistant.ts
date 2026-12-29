import 'server-only';
import { listProducts } from '@/lib/commerce/catalog';
import type { CatalogProduct } from '@/lib/commerce/types';
import type {
  ExperienceAdMetricSummary,
  ExperienceCampaignAiVariant,
  ExperienceCampaignObjective,
  ExperienceCampaignRecord,
} from './types';

export type AiCampaignTask =
  | 'campaign_ideas'
  | 'headlines_and_ctas'
  | 'product_descriptions'
  | 'audience_and_schedule'
  | 'social_captions'
  | 'creative_direction'
  | 'ab_variations'
  | 'content_calendar'
  | 'performance_summary';

export interface AiCampaignAssistantResponse {
  task: AiCampaignTask;
  generatorMode: 'llm_connected' | 'grounded_brand_engine';
  requiresHumanAuthorization: true;
  headlineSuggestions: string[];
  ctaSuggestions: string[];
  productDescriptions: Array<{
    productName: string;
    slug: string;
    priceGhs: number | null;
    shortBlurb: string;
    longDescription: string;
  }>;
  contentCalendarSuggestions: Array<{
    dayLabel: string;
    channel: string;
    headline: string;
    ctaLabel: string;
  }>;
  audienceSegments: Array<{ label: string; rationale: string }>;
  scheduleSuggestion: {
    recommendedWindow: string;
    cadenceNote: string;
  };
  socialCaptions: Array<{ channel: string; caption: string; hashtags: string[] }>;
  creativeDirections: string[];
  variants: ExperienceCampaignAiVariant[];
  performanceSummary: string;
  editableDraftPatch: {
    title?: string;
    eyebrow?: string;
    headline?: string;
    subheadline?: string;
    body?: string;
    ctaLabel?: string;
    ctaHref?: string;
    landingPath?: string;
    hashtags?: string[];
    aiVariants?: ExperienceCampaignAiVariant[];
  };
}

function objectiveHook(objective: ExperienceCampaignObjective, focusName: string): string {
  switch (objective) {
    case 'festive_gifting':
      return `Gift pure Ghanaian harvest wellness with ${focusName}`;
    case 'product_launch':
      return `Meet our freshest small-batch press: ${focusName}`;
    case 'retention':
      return `Restock your weekly chilled ritual with ${focusName}`;
    case 'brand_awareness':
      return `100% cold-pressed fruit, zero added sugar or water`;
    case 'sales_conversion':
    default:
      return `Order chilled ${focusName} today — free Accra delivery over GH₵ 150`;
  }
}

async function tryExternalLlmEnhancement(prompt: string): Promise<string | null> {
  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (!openAiKey && !geminiKey) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7500);

  try {
    if (openAiKey) {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0.65,
          max_tokens: 450,
          messages: [
            {
              role: 'system',
              content:
                'You are BRIELLE JUICI PRESS Creative Director in Accra, Ghana. Keep copy grounded in 100% cold-pressed fruit juice with zero added sugar or water. Never invent sales stats or fake discounts.',
            },
            { role: 'user', content: prompt },
          ],
        }),
      });
      if (!res.ok) return null;
      const body = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      return body.choices?.[0]?.message?.content?.trim() || null;
    }

    if (geminiKey) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
          }),
        }
      );
      if (!res.ok) return null;
      const body = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      return body.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function generateAiCampaignSuggestions(params: {
  task: AiCampaignTask;
  objective: ExperienceCampaignObjective;
  productSlug?: string;
  campaign?: ExperienceCampaignRecord | null;
  metrics: ExperienceAdMetricSummary[];
  customGoal?: string;
}): Promise<AiCampaignAssistantResponse> {
  let products: CatalogProduct[] = [];
  try {
    products = await listProducts();
  } catch {
    products = [];
  }

  const targetProduct =
    (params.productSlug
      ? products.find((p) => p.slug === params.productSlug)
      : undefined) ??
    products.find((p) => p.isBestSeller) ??
    products[0];

  const productName = targetProduct?.name ?? 'Cold-Pressed Signature Blends';
  const productSubtitle =
    targetProduct?.subtitle || '100% raw cold-pressed fruit bottles pressed fresh in Accra';
  const landingPath = targetProduct ? `/catalog/${targetProduct.slug}` : '/menu';
  const hook = objectiveHook(params.objective, productName);
  const priceLabel = targetProduct ? `GH₵ ${targetProduct.price.toFixed(2)}` : 'Fresh Daily Press';

  const llmDraft = await tryExternalLlmEnhancement(
    `Create concise Ghanaian cold-pressed juice marketing angle for ${productName} (${productSubtitle}). Task: ${params.task}. Objective: ${params.objective}. Custom note: ${params.customGoal || 'None'}.`
  );

  const websiteMetrics = params.metrics.filter((m) => m.source === 'website_telemetry');
  const externalMetrics = params.metrics.filter((m) => m.source !== 'website_telemetry');
  const totalImpr = params.metrics.reduce((acc, m) => acc + (m.impressions ?? 0), 0);
  const totalClicks = params.metrics.reduce((acc, m) => acc + (m.clicks ?? 0), 0);
  const totalConv = params.metrics.reduce((acc, m) => acc + (m.conversions ?? 0), 0);
  const totalSpend = params.metrics.reduce((acc, m) => acc + (m.spendAmount ?? 0), 0);

  const performanceSummary =
    params.metrics.length === 0
      ? 'No live telemetry or connected external ad metrics have been recorded for this campaign yet. Metrics remain empty until real storefront impressions/clicks occur or an external OAuth ad account syncs verified data.'
      : `Recorded ${totalImpr} verified impressions, ${totalClicks} clicks (${totalImpr > 0 ? ((totalClicks / totalImpr) * 100).toFixed(2) : '0.00'}% CTR), and ${totalConv} conversions across ${websiteMetrics.length} website records and ${externalMetrics.length} connected external records${totalSpend > 0 ? ` with GH₵ ${totalSpend.toFixed(2)} synced spend` : ''}.`;

  const variants: ExperienceCampaignAiVariant[] = [
    {
      id: 'variant-a',
      label: 'Variant A — Purity & Craft',
      headline: `${productName}: Zero Shortcuts.`,
      subheadline: `${productSubtitle}. Bottled chilled within 24 hours in Accra.`,
      ctaLabel: 'Order Fresh Today',
      caption: `Pressed pure without a single grain of sugar or drop of water. Discover ${productName} (${priceLabel}).`,
    },
    {
      id: 'variant-b',
      label: 'Variant B — Urgency & Delivery',
      headline: `Chilled Cold-Pressed Drops Across Accra`,
      subheadline: `${hook}. Same-day cold-chain dispatch before 3 PM.`,
      ctaLabel: 'Shop Signature Menu',
      caption: `Your morning ritual just got fresher. Free Accra delivery on orders over GH₵ 150.`,
    },
  ];

  const headlineSuggestions = [
    `${productName} — Pure Cold-Pressed Craft`,
    `Zero Sugar. Zero Water. Pure ${productName}.`,
    hook,
  ];

  const ctaSuggestions = [
    targetProduct ? `Order ${targetProduct.name}` : 'Explore Cold-Pressed Menu',
    'Claim Free Accra Delivery',
    'Send a Festive Box',
  ];

  const audienceSegments = [
    {
      label: 'Accra Wellness & Gym Professionals (East Legon, Airport, Osu, Cantonments)',
      rationale: 'High affinity for zero-added-sugar cold-pressed immunity blends.',
    },
    {
      label: 'Corporate Hospitality & Executive Gifting Planners',
      rationale: 'Ideal for multi-bottle Festive Boxes and recurring office crate orders.',
    },
    {
      label: 'Weekend Family & Host Buyers',
      rationale: 'Converts well on Thursday–Saturday chilled delivery bundles.',
    },
  ];

  const socialCaptions = [
    {
      channel: 'instagram',
      caption: `${productName} pressed pure from whole Ghanaian fruit — zero water, zero sugar, chilled straight to your doorstep in Accra.${params.customGoal ? ` ${params.customGoal}` : ''}`,
      hashtags: ['#BrielleJuiciPress', '#ColdPressedAccra', '#PureFruitZeroSugar'],
    },
    {
      channel: 'tiktok',
      caption: `Watch how crisp cold-pressed ${productName} turns fresh fruit into pure daily energy without dilution.`,
      hashtags: ['#AccraEats', '#ColdPressedJuice', '#BrielleFresh'],
    },
  ];

  const creativeDirections = [
    'Frame matte black background with crisp lime rim lighting around frosted chilled bottle condensation.',
    'Pair a 6-second hydraulic press pour loop on desktop with a fast static hero poster fallback on cellular connections.',
    'Highlight 0% added sugar / 0% added water proof badges directly beside primary CTA.',
  ];

  const featuredList = products.slice(0, 3);
  const productDescriptions = (
    featuredList.length > 0
      ? featuredList
      : targetProduct
        ? [targetProduct]
        : []
  ).map((p) => ({
    productName: p.name,
    slug: p.slug,
    priceGhs: typeof p.price === 'number' ? p.price : null,
    shortBlurb: `${p.name} — 100% cold-pressed (${p.subtitle || 'Zero added sugar or water'}).`,
    longDescription: `Pressed fresh daily in Accra using ${(p.ingredients ?? []).slice(0, 5).join(', ') || 'whole tropical fruits'}. Bottled chilled (${priceLabel}) with zero preservatives.`,
  }));

  const contentCalendarSuggestions = [
    {
      dayLabel: 'Thursday · Morning Launch',
      channel: 'Website Homepage Publicity + Instagram',
      headline: `${productName} Fresh Drop`,
      ctaLabel: ctaSuggestions[0],
    },
    {
      dayLabel: 'Friday · Midday Reminder',
      channel: 'Promo Banner + WhatsApp / Social Reel',
      headline: `Chilled Accra Dispatch Before 3 PM`,
      ctaLabel: 'Order Cold-Pressed Boxes',
    },
    {
      dayLabel: 'Sunday · Wellness Reset',
      channel: 'Email & Story Sequence',
      headline: `Weekly Cleanse & Family Crates (${productName})`,
      ctaLabel: ctaSuggestions[1] ?? 'Shop Menu',
    },
  ];

  return {
    task: params.task,
    generatorMode: llmDraft ? 'llm_connected' : 'grounded_brand_engine',
    requiresHumanAuthorization: true,
    headlineSuggestions,
    ctaSuggestions,
    productDescriptions,
    contentCalendarSuggestions,
    audienceSegments,
    scheduleSuggestion: {
      recommendedWindow: 'Thursday 07:00 GMT through Sunday 20:00 GMT (peak Accra grocery & weekend gifting)',
      cadenceNote: 'Launch Homepage Publicity before paid ad push so landing traffic matches featured campaign offers.',
    },
    socialCaptions,
    creativeDirections,
    variants,
    performanceSummary,
    editableDraftPatch: {
      title: params.campaign?.title || `${productName} Spotlight Campaign`,
      eyebrow: 'PURE. FRESH. POWERFUL.',
      headline: headlineSuggestions[0],
      subheadline: llmDraft || `${productSubtitle}. ${hook}.`,
      body: `Crafted daily in Accra with real fruits (${targetProduct?.ingredients.slice(0, 4).join(', ') || 'pineapple, watermelon, ginger, lime'}). Free cold-chain delivery over GH₵ 150.`,
      ctaLabel: ctaSuggestions[0],
      ctaHref: landingPath,
      landingPath,
      hashtags: ['#BrielleJuiciPress', '#ColdPressedAccra', '#PureFreshPowerful'],
      aiVariants: variants,
    },
  };
}
