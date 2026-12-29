import 'server-only';
import { listProducts } from '@/lib/commerce/catalog';
import type { CatalogProduct } from '@/lib/commerce/types';
import {
  SOCIAL_FORMAT_LABELS,
  SOCIAL_PLATFORM_CAPABILITIES,
} from './social-capabilities';
import type {
  ExperienceBrandSettingsRecord,
  ExperienceCampaignRecord,
  ExperienceSocialAccountDto,
  ExperienceSocialMetricSummary,
  SocialPlatform,
  SocialPostFormat,
} from './types';

export type AiSocialTask =
  | 'caption_generation'
  | 'content_ideation'
  | 'hashtag_suggestions'
  | 'campaign_planning'
  | 'content_repurposing'
  | 'video_descriptions'
  | 'creative_recommendations'
  | 'weekly_content_calendar'
  | 'performance_summary';

export interface AiSocialCalendarSlot {
  dayLabel: string;
  suggestedTimeAccra: string;
  platform: SocialPlatform;
  contentFormat: SocialPostFormat;
  title: string;
  caption: string;
  hashtags: string[];
  ctaLabel: string;
  ctaUrl: string;
}

export interface AiSocialAssistantResponse {
  task: AiSocialTask;
  generatorMode: 'llm_connected' | 'grounded_brand_engine';
  requiresHumanAuthorization: true;
  platformCaptions: Array<{
    platform: SocialPlatform;
    caption: string;
    charCount: number;
    maxLimit: number;
  }>;
  contentIdeas: Array<{ title: string; format: SocialPostFormat; angle: string }>;
  hashtagGroups: Array<{ label: string; tags: string[] }>;
  videoCopy: {
    title: string;
    hook: string;
    description: string;
  };
  creativeRecommendations: string[];
  weeklyCalendarPlan: AiSocialCalendarSlot[];
  performanceSummary: string;
  editablePostPatch: {
    title?: string;
    caption?: string;
    videoTitle?: string;
    videoDescription?: string;
    hashtags?: string[];
    ctaLabel?: string;
    ctaUrl?: string;
  };
}

async function trySocialLlm(prompt: string): Promise<string | null> {
  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (!openAiKey && !geminiKey) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);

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
                'You are BRIELLE JUICI PRESS Social Media Lead in Accra, Ghana. Ground all copy in 100% cold-pressed juice purity (zero added sugar, zero added water). Never invent engagement numbers or fake medical claims.',
            },
            { role: 'user', content: prompt },
          ],
        }),
      });
      if (!res.ok) return null;
      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      return json.choices?.[0]?.message?.content?.trim() || null;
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
      const json = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      return json.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
    }

    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function generateAiSocialSuggestions(params: {
  task: AiSocialTask;
  targetPlatforms: SocialPlatform[];
  contentFormat: SocialPostFormat;
  brand: ExperienceBrandSettingsRecord;
  accounts: ExperienceSocialAccountDto[];
  metrics: ExperienceSocialMetricSummary[];
  campaign?: ExperienceCampaignRecord | null;
  productSlug?: string;
  sourceCopy?: string;
  customPrompt?: string;
}): Promise<AiSocialAssistantResponse> {
  let products: CatalogProduct[] = [];
  try {
    products = await listProducts();
  } catch {
    products = [];
  }

  const product =
    (params.productSlug
      ? products.find((p) => p.slug === params.productSlug)
      : undefined) ??
    products.find((p) => p.isBestSeller) ??
    products[0];

  const productName = product?.name ?? 'Cold-Pressed Signature Blends';
  const productPrice = product ? `GH₵ ${product.price.toFixed(2)}` : 'Chilled Accra Delivery';
  const landingUrl = params.campaign?.landingPath || (product ? `/catalog/${product.slug}` : '/menu');
  const brandTagline = params.brand.tagline || 'PURE. FRESH. POWERFUL.';
  const voiceTone =
    params.brand.brandVoiceGuidelines?.tone ||
    'Warm, vibrant, grounded in 100% pure Ghanaian harvest vitality.';
  const signatureTags = params.brand.brandVoiceGuidelines?.signatureHashtags?.length
    ? params.brand.brandVoiceGuidelines.signatureHashtags
    : ['#BrielleJuiciPress', '#PureFreshPowerful', '#ColdPressedAccra'];

  const campaignTitle = params.campaign?.headline || `${productName} — Pressed Fresh Daily`;
  const customContext = [params.sourceCopy?.trim(), params.customPrompt?.trim()]
    .filter(Boolean)
    .join(' · ');

  const llmNote = await trySocialLlm(
    `Write a concise social angle for BRIELLE JUICI PRESS (${brandTagline}). Voice: ${voiceTone}. Focus: ${productName} (${productPrice}). Format: ${SOCIAL_FORMAT_LABELS[params.contentFormat]}. Platforms: ${params.targetPlatforms.join(', ')}. Extra note: ${customContext || 'Standard launch'}.`
  );

  const hashtagGroups = [
    {
      label: 'BRIELLE Core Brand',
      tags: signatureTags.slice(0, 6),
    },
    {
      label: 'Accra & Cold-Pressed Wellness',
      tags: ['#ZeroAddedSugar', '#ZeroAddedWater', '#AccraEats', '#GhanaWellness', '#FreshlyPressed'],
    },
    {
      label: 'Campaign & Format Discovery',
      tags: [
        params.contentFormat === 'reel' || params.contentFormat === 'short_video'
          ? '#Shorts'
          : '#ColdPressedJuice',
        '#ChilledDelivery',
        '#MorningRitual',
        '#DrinkPure',
      ],
    },
  ];

  const combinedTags = Array.from(
    new Set([...hashtagGroups[0].tags, ...hashtagGroups[1].tags.slice(0, 4)])
  );

  const baseInstagramCaption = llmNote
    ? `${llmNote.slice(0, 380)}\n\n${brandTagline} — 100% pure cold-pressed ${productName} (${productPrice}). Order chilled in Accra with free delivery over GH₵ 150.`
    : `${brandTagline}\n\nReal Ghanaian fruit pressed cold in small batches — zero added sugar, zero added water.\n\nTaste ${productName} (${productPrice}) delivered cold across Accra today.`;

  const platformCaptions = params.targetPlatforms.map((platform) => {
    const cap = SOCIAL_PLATFORM_CAPABILITIES[platform];
    let text = baseInstagramCaption;
    if (platform === 'x') {
      text = `${brandTagline} Cold-pressed ${productName} — 100% fruit, zero added sugar or water (${productPrice}). Order chilled at briellejuicipress.com`;
    } else if (platform === 'youtube') {
      text = `${campaignTitle}\n\nPressed fresh in Accra with zero added sugar or water. Discover ${productName} (${productPrice}) and explore chilled delivery across Accra at ${landingUrl}.`;
    } else if (platform === 'tiktok') {
      text = `POV: Real fruit pressed cold in Accra — no added water, no sugar, just pure ${productName}. Grab yours via link in bio!`;
    } else if (platform === 'pinterest') {
      text = `Brielle Cold-Pressed Ritual: ${productName}. Nutrient-dense fruit harvest bottle — zero added sugar, zero preservatives. Click through to order in Accra.`;
    } else if (platform === 'facebook') {
      text = `${campaignTitle}\n\nFresh harvest bottles cold-pressed daily in Accra with zero added sugar or water. Featuring ${productName} (${productPrice}) — free Accra delivery on orders above GH₵ 150.`;
    }
    const clipped = text.slice(0, cap.maxCaptionLength);
    return {
      platform,
      caption: clipped,
      charCount: clipped.length,
      maxLimit: cap.maxCaptionLength,
    };
  });

  const contentIdeas: AiSocialAssistantResponse['contentIdeas'] = [
    {
      title: `Behind the Cold Press: ${productName} Batch`,
      format: 'reel',
      angle:
        '3-second macro pour into condensation-rimmed 350ml bottle with zero-sugar purity text overlay in Brielle Lime.',
    },
    {
      title: `Why Zero Added Water Changes Cold-Pressed Taste`,
      format: 'educational_content',
      angle:
        'Educational comparison graphic explaining cold hydraulic extraction vs. diluted heat pasteurization.',
    },
    {
      title: `${campaignTitle} Spotlight & Bundle Offer`,
      format: 'promotional_campaign',
      angle:
        'High-contrast obsidian bottle hero featuring delivery-threshold reminder (Free Accra Delivery > GH₵ 150).',
    },
    {
      title: `Weekend Accra Morning Hydration Check-In`,
      format: 'story',
      angle: 'Chilled cooler unpack + direct CTA link to /menu (note: interactive IG Business Story post).',
    },
  ];

  const videoCopy = {
    title: `${productName} Cold-Pressed in Accra | ${brandTagline}`.slice(0, 100),
    hook: 'Wait until you see how much real fruit goes into one 350ml BRIELLE bottle — zero water, zero sugar.',
    description: `${campaignTitle}\n\nBRIELLE JUICI PRESS crafts 100% pure cold-pressed fruit juices and festive boxes in Accra, Ghana.\n• Blend Focus: ${productName}\n• Price: ${productPrice}\n• Order Chilled Online: https://briellejuicipress.com${landingUrl}\n\n#BrielleJuiciPress #ColdPressedAccra #Shorts`,
  };

  const creativeRecommendations = [
    `Palette Lock: Shoot bottles against deep matte obsidian (#040805) or forest emerald (#09120b) backdrops and accent captions in Brielle Lime (#84cc16 / #a3e635).`,
    `Product Focus: Keep condensation droplets crisp on the 350ml label with sliced fresh pineapple, watermelon, or mint visible in foreground depth of field.`,
    `Safe Typography Zones: Reserve the bottom 25% & right margin of 9:16 Reels/Shorts/TikTok clips clear of Cormorant wordmark text so native platform UI icons never cover CTAs.`,
    `Format Compliance: ${params.targetPlatforms
      .map(
        (p) =>
          `${SOCIAL_PLATFORM_CAPABILITIES[p].displayName} (${SOCIAL_PLATFORM_CAPABILITIES[p].restrictionsSummary.split('.')[0]})`
      )
      .join(' · ')}`,
  ];

  const weeklyCalendarPlan: AiSocialCalendarSlot[] = [
    {
      dayLabel: 'Monday (Morning Fuel)',
      suggestedTimeAccra: '08:00',
      platform: 'instagram',
      contentFormat: 'reel',
      title: `Monday Press Ritual — ${productName}`,
      caption: platformCaptions.find((c) => c.platform === 'instagram')?.caption || baseInstagramCaption,
      hashtags: combinedTags,
      ctaLabel: 'Order Chilled',
      ctaUrl: landingUrl,
    },
    {
      dayLabel: 'Tuesday (Nutrition Truth)',
      suggestedTimeAccra: '12:30',
      platform: 'x',
      contentFormat: 'educational_content',
      title: 'Zero Added Sugar Cold-Press Breakdown',
      caption: platformCaptions.find((c) => c.platform === 'x')?.caption || baseInstagramCaption.slice(0, 260),
      hashtags: ['#BrielleJuiciPress', '#ZeroAddedSugar', '#AccraWellness'],
      ctaLabel: 'Read Blends',
      ctaUrl: '/menu',
    },
    {
      dayLabel: 'Wednesday (Short-Form Craft)',
      suggestedTimeAccra: '17:30',
      platform: 'tiktok',
      contentFormat: 'short_video',
      title: `Inside Small-Batch Cold Pressing`,
      caption: platformCaptions.find((c) => c.platform === 'tiktok')?.caption || baseInstagramCaption,
      hashtags: ['#ColdPressedAccra', '#BrielleJuiciPress', '#GhanaFoodie'],
      ctaLabel: 'Shop Bottles',
      ctaUrl: '/menu',
    },
    {
      dayLabel: 'Thursday (Pin & Gifting Inspiration)',
      suggestedTimeAccra: '14:00',
      platform: 'pinterest',
      contentFormat: 'product_announcement',
      title: `${productName} Wellness Pin`,
      caption: platformCaptions.find((c) => c.platform === 'pinterest')?.caption || baseInstagramCaption.slice(0, 480),
      hashtags: ['#ColdPressedJuice', '#HealthyDrinks', '#BrielleJuiciPress'],
      ctaLabel: 'View Bottle',
      ctaUrl: landingUrl,
    },
    {
      dayLabel: 'Friday (Weekend Delivery Push)',
      suggestedTimeAccra: '10:30',
      platform: 'facebook',
      contentFormat: 'promotional_campaign',
      title: 'Weekend Chilled Accra Delivery Window',
      caption: platformCaptions.find((c) => c.platform === 'facebook')?.caption || baseInstagramCaption,
      hashtags: combinedTags,
      ctaLabel: 'Order Before 4PM',
      ctaUrl: '/menu',
    },
    {
      dayLabel: 'Saturday (YouTube Shorts Feature)',
      suggestedTimeAccra: '11:00',
      platform: 'youtube',
      contentFormat: 'short_video',
      title: videoCopy.title,
      caption: videoCopy.description,
      hashtags: ['#Shorts', '#BrielleJuiciPress', '#Accra'],
      ctaLabel: 'Explore Catalog',
      ctaUrl: '/catalog',
    },
    {
      dayLabel: 'Sunday (Reset & Seasonal Box)',
      suggestedTimeAccra: '16:00',
      platform: 'instagram',
      contentFormat: 'seasonal_content',
      title: 'Sunday Recovery & Cleanse Box Prep',
      caption: `Reset for a crisp week in Accra with chilled cold-pressed packs delivered straight to your fridge.\n\n${brandTagline}`,
      hashtags: combinedTags,
      ctaLabel: 'Build Your Pack',
      ctaUrl: '/menu',
    },
  ];

  // Honest verified performance summary — NEVER invent unrecorded metrics
  const connectedCount = params.accounts.filter(
    (a) => a.connectionStatus === 'connected'
  ).length;

  let performanceSummary = '';
  if (connectedCount === 0 && params.metrics.length === 0) {
    performanceSummary =
      'No social media OAuth accounts are connected yet and zero verified external engagement rows have been synced. Connect Instagram, Facebook, TikTok, YouTube, X, or Pinterest in Accounts & Security to unlock real engagement summaries.';
  } else {
    const totals = params.metrics.reduce(
      (acc, m) => ({
        impressions: acc.impressions + (m.impressions ?? 0),
        reach: acc.reach + (m.reach ?? 0),
        likes: acc.likes + (m.likes ?? 0),
        comments: acc.comments + (m.comments ?? 0),
        shares: acc.shares + (m.shares ?? 0),
        views: acc.views + (m.views ?? 0),
      }),
      { impressions: 0, reach: 0, likes: 0, comments: 0, shares: 0, views: 0 }
    );
    performanceSummary = `Connected platforms: ${connectedCount}/6. Recorded verified telemetry across ${params.metrics.length} synced snapshot(s): ${totals.impressions} impressions, ${totals.reach} reach, ${totals.views} views, ${totals.likes} likes, ${totals.comments} comments, and ${totals.shares} shares.`;
  }

  return {
    task: params.task,
    generatorMode: llmNote ? 'llm_connected' : 'grounded_brand_engine',
    requiresHumanAuthorization: true,
    platformCaptions,
    contentIdeas,
    hashtagGroups,
    videoCopy,
    creativeRecommendations,
    weeklyCalendarPlan,
    performanceSummary,
    editablePostPatch: {
      title: contentIdeas[0].title,
      caption: platformCaptions[0]?.caption ?? baseInstagramCaption,
      videoTitle: videoCopy.title,
      videoDescription: videoCopy.description,
      hashtags: combinedTags,
      ctaLabel: 'Order Chilled Now',
      ctaUrl: landingUrl,
    },
  };
}
