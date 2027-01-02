/**
 * Shared schema and types for all editable website content.
 *
 * The public site renders from a single SiteContent object. In production it is
 * loaded from Vercel Blob (instant updates, no rebuild); when no store is
 * configured it falls back to DEFAULT_CONTENT so local builds and CI work.
 */
import { z } from "zod";

export const CONTENT_BLOB_PATH = "site-content.json";
export const DRAFT_CONTENT_BLOB_PATH = "site-content-draft.json";
export const CONTENT_HISTORY_PREFIX = "content-history/";
export const MAX_HISTORY_SNAPSHOTS = 15;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_JSON_BYTES = 256 * 1024;

export const IMAGE_SLOTS = [
  "logo",
  "hero",
  "royalBox",
  "goldenBox",
  "festiveBox",
] as const;
export type ImageSlot = (typeof IMAGE_SLOTS)[number];

export const ALLOWED_IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/avif",
] as const;

export const IMAGE_SLOT_LABELS: Record<ImageSlot, { title: string; hint: string }> = {
  logo: {
    title: "Brand Logo",
    hint: "Used in structured data and social sharing (square PNG recommended).",
  },
  hero: {
    title: "Hero Bottles Image",
    hint: "Main bottle photo on the Home and About pages.",
  },
  royalBox: {
    title: "THE ROYAL BOX Image",
    hint: "Shown on the Home and Products pages.",
  },
  goldenBox: {
    title: "THE GOLDEN BOX Image",
    hint: "Shown on the Home and Products pages.",
  },
  festiveBox: {
    title: "THE FESTIVE BOX Image",
    hint: "Shown on the Home and Products pages.",
  },
};

const shortText = (max = 120) => z.string().trim().min(1).max(max);
const bodyText = (max = 1600) => z.string().trim().min(1).max(max);
const imageSource = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .refine(
    (value) =>
      (value.startsWith("/") && !value.startsWith("//")) ||
      /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i.test(value) ||
      /^https:\/\/briellejuicipress\.com\//i.test(value),
    "Image must be a site path or a hosted image URL."
  );

/** Internal paths or safe external links only; blocks javascript:, data:, and protocol-relative URLs. */
const linkHref = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .refine(
    (value) =>
      (value.startsWith("/") && !value.startsWith("//")) ||
      /^https:\/\/[^\s]+$/i.test(value) ||
      /^mailto:[^\s@]+@[^\s@]+$/i.test(value) ||
      /^tel:\+?\d[\d\s-]*$/i.test(value),
    "Link must be a site path, https:// URL, mailto:, or tel: address."
  );

/** Optional public video background; empty string means no video. */
const videoSource = z
  .string()
  .trim()
  .max(500)
  .refine((value) => {
    if (!value) return true;
    try {
      const url = new URL(value);
      return (
        url.protocol === "https:" &&
        (/\.(mp4|webm|mov)(\?.*)?$/i.test(url.pathname) ||
          /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i.test(value))
      );
    } catch {
      return false;
    }
  }, "Video must be a public HTTPS MP4/WEBM URL, or left empty.");

export const accentTones = ["amber", "lime", "rose", "orange", "emerald", "red"] as const;
export type AccentTone = (typeof accentTones)[number];

export const ACCENT_CLASSES: Record<AccentTone, { gradient: string; dot: string }> = {
  amber: { gradient: "from-amber-400/20 via-amber-500/5 to-transparent", dot: "bg-amber-400" },
  lime: { gradient: "from-lime-400/20 via-lime-500/5 to-transparent", dot: "bg-lime-400" },
  rose: { gradient: "from-rose-500/20 via-rose-500/5 to-transparent", dot: "bg-rose-400" },
  orange: { gradient: "from-orange-400/20 via-orange-500/5 to-transparent", dot: "bg-orange-400" },
  emerald: { gradient: "from-emerald-400/20 via-emerald-500/5 to-transparent", dot: "bg-emerald-400" },
  red: { gradient: "from-red-400/20 via-red-500/5 to-transparent", dot: "bg-red-400" },
};

export const pillarIcons = ["leaf", "droplet", "users", "recycle"] as const;
export type PillarIcon = (typeof pillarIcons)[number];

export const navHrefs = ["/", "/about", "/products", "/delivery", "/contact"] as const;
export type NavHref = (typeof navHrefs)[number];

const navItemSchema = z.object({
  label: shortText(40),
  href: z.enum(navHrefs),
});

const textPairSchema = z.object({
  value: shortText(30),
  label: shortText(80),
});

const highlightSchema = z.object({
  value: shortText(30),
  title: shortText(80),
  subtitle: bodyText(300),
});

const stepSchema = z.object({
  step: shortText(4),
  title: shortText(120),
  description: bodyText(800),
});

const pillarSchema = z.object({
  title: shortText(100),
  description: bodyText(600),
  icon: z.enum(pillarIcons),
});

const tipSchema = z.object({
  title: shortText(120),
  description: bodyText(800),
});

const faqSchema = z.object({
  question: shortText(300),
  answer: bodyText(1600),
  showOnDeliveryPage: z.boolean(),
});

const curatedBoxSchema = z.object({
  id: shortText(60),
  slug: shortText(60),
  name: shortText(100),
  packSize: shortText(80),
  totalVolume: shortText(60),
  priceGhs: z.number().int().min(0).max(100000),
  priceFormatted: shortText(40),
  badge: shortText(60),
  occasion: shortText(200),
  image: imageSource,
  imageAlt: shortText(300),
  description: bodyText(1200),
  ingredients: z.array(shortText(60)).min(1).max(30),
  nutrition: z.object({
    calories: shortText(30),
    carbs: shortText(30),
    protein: shortText(30),
    fat: shortText(30),
  }),
});

const juiceBlendSchema = z.object({
  code: shortText(5),
  slug: shortText(60),
  name: shortText(100),
  pairing: shortText(120),
  category: z.enum(["Classic", "Tropical", "Detox", "Wellness"]),
  priceFromGhs: z.number().int().min(0).max(100000),
  sizes: z.array(shortText(20)).min(1).max(8),
  tastingNote: bodyText(600),
  accent: z.enum(accentTones),
});

const sectionToggleSchema = z.object({
  enabled: z.boolean().default(true),
});

export const HOME_SECTION_IDS = ["hero", "marquee", "boxes", "blends", "highlights", "cta"] as const;
export type HomeSectionId = (typeof HOME_SECTION_IDS)[number];
export const ABOUT_SECTION_IDS = ["story", "metrics", "process", "commitments", "cta"] as const;
export const PRODUCTS_SECTION_IDS = ["intro", "boxes", "blends", "trust"] as const;
export const DELIVERY_SECTION_IDS = ["intro", "steps", "channels", "rates", "comparison", "storage", "faq", "cta"] as const;
export const CONTACT_SECTION_IDS = ["intro", "details", "faqs"] as const;

const homeSectionOrderSchema = z.array(z.enum(HOME_SECTION_IDS)).default([...HOME_SECTION_IDS]);
const aboutSectionOrderSchema = z.array(z.enum(ABOUT_SECTION_IDS)).default([...ABOUT_SECTION_IDS]);
const productsSectionOrderSchema = z.array(z.enum(PRODUCTS_SECTION_IDS)).default([...PRODUCTS_SECTION_IDS]);
const deliverySectionOrderSchema = z.array(z.enum(DELIVERY_SECTION_IDS)).default([...DELIVERY_SECTION_IDS]);
const contactSectionOrderSchema = z.array(z.enum(CONTACT_SECTION_IDS)).default([...CONTACT_SECTION_IDS]);

export const siteContentSchema = z.object({
  version: z.literal(1),
  updatedAt: z.string().max(40),
  status: z.enum(["draft", "published"]).default("published"),
  brand: z.object({
    brandName: shortText(80),
    shortName: shortText(30),
    subMark: shortText(40),
    tagline: shortText(80),
    description: bodyText(500),
    footerLine: shortText(160),
    whatsappHeaderLabel: shortText(40),
    whatsappFabLabel: shortText(40),
  }),
  navigation: z.array(navItemSchema).length(5),
  contact: z.object({
    primaryPhone: shortText(30),
    secondaryPhone: shortText(30),
    internationalPhone: shortText(30),
    email: shortText(120),
    whatsappNumber: shortText(20).regex(/^\d+$/, "Use digits only, including country code."),
  }),
  location: z.object({
    street: shortText(160),
    city: shortText(80),
    region: shortText(80),
    country: shortText(80),
    countryCode: shortText(4),
    fullAddress: shortText(260),
  }),
  hours: z.object({
    days: shortText(80),
    time: shortText(80),
    summary: shortText(120),
  }),
  delivery: z.object({
    currency: shortText(10),
    currencySymbol: shortText(10),
    standardFeeGhs: z.number().int().min(0).max(10000),
    freeThresholdGhs: z.number().int().min(0).max(100000),
    coverage: shortText(120),
  }),
  seo: z.object({
    homeTitle: shortText(160),
    aboutTitle: shortText(160),
    productsTitle: shortText(160),
    deliveryTitle: shortText(160),
    contactTitle: shortText(160),
    aboutDescription: bodyText(400),
    productsDescription: bodyText(400),
    deliveryDescription: bodyText(400),
    contactDescription: bodyText(400),
  }),
  images: z.object({
    logo: imageSource,
    hero: imageSource,
    royalBox: imageSource,
    goldenBox: imageSource,
    festiveBox: imageSource,
  }),
  home: z.object({
    heroTitleLine1: shortText(100),
    heroTitleLine2: shortText(100),
    heroDescription: bodyText(600),
    primaryCtaLabel: shortText(60),
    secondaryCtaLabel: shortText(60),
    primaryCtaHref: linkHref.default("/products"),
    secondaryCtaHref: linkHref.default("/contact"),
    heroVideoUrl: videoSource.default(""),
    heroBackgroundStyle: z.enum(["aurora", "image", "video"]).default("aurora"),
    heroBadges: z.array(textPairSchema).length(3),
    freshnessLabel: shortText(40),
    freshnessValue: shortText(60),
    dispatchLabel: shortText(40),
    dispatchValue: shortText(60),
    marqueeItems: z.array(shortText(100)).min(1).max(20),
    boxesEyebrow: shortText(80),
    boxesHeading: shortText(120),
    boxesLinkLabel: shortText(80),
    blendsEyebrow: shortText(80),
    blendsHeading: shortText(120),
    blendsLinkLabel: shortText(80),
    blendPricePrefix: shortText(40),
    blendPriceSuffix: shortText(40),
    highlights: z.array(highlightSchema).min(1).max(8),
    featuredProductSlugs: z.array(shortText(60)).max(12).default([]),
    promoBannerEnabled: z.boolean().default(false),
    promoBannerEyebrow: shortText(80).default("Promotion"),
    promoBannerText: bodyText(300).default(""),
    promoBannerCtaLabel: shortText(60).default("Learn more"),
    promoBannerCtaHref: linkHref.default("/products"),
    brandIntroEyebrow: shortText(80).default("Why Brielle"),
    brandIntroHeading: shortText(140).default("Pure fruit. Real craft."),
    brandIntroBody: bodyText(800).default(""),
    featuredSectionsHeading: shortText(120).default("Featured this week"),
    ctaEyebrow: shortText(80),
    ctaHeadingLine1: shortText(120),
    ctaHeadingLine2: shortText(120),
    ctaDescription: bodyText(600),
    ctaPrimaryLabel: shortText(60),
    ctaSecondaryLabel: shortText(60),
    ctaTertiaryLabel: shortText(60),
    sectionOrder: homeSectionOrderSchema,
    sections: z.object({
      hero: sectionToggleSchema.default({ enabled: true }),
      marquee: sectionToggleSchema.default({ enabled: true }),
      boxes: sectionToggleSchema.default({ enabled: true }),
      blends: sectionToggleSchema.default({ enabled: true }),
      highlights: sectionToggleSchema.default({ enabled: true }),
      cta: sectionToggleSchema.default({ enabled: true }),
    }).default({ hero:{enabled:true}, marquee:{enabled:true}, boxes:{enabled:true}, blends:{enabled:true}, highlights:{enabled:true}, cta:{enabled:true} }),
  }),
  about: z.object({
    eyebrow: shortText(80),
    headingLine1: shortText(120),
    headingLine2: shortText(120),
    intro: bodyText(800),
    businessPhilosophyTitle: shortText(80),
    businessPhilosophyBody: bodyText(600),
    productPhilosophyTitle: shortText(80),
    productPhilosophyBody: bodyText(600),
    metrics: z.array(z.object({ value: shortText(30), label: shortText(80) })).min(1).max(8),
    processEyebrow: shortText(80),
    processHeading: shortText(120),
    pressSteps: z.array(stepSchema).min(1).max(8),
    commitmentsHeading: shortText(120),
    commitmentsSubtitle: shortText(160),
    craftPillars: z.array(pillarSchema).min(1).max(8),
    ctaHeading: shortText(120),
    ctaDescription: bodyText(600),
    ctaPrimaryLabel: shortText(60),
    ctaSecondaryLabel: shortText(60),
    sectionOrder: aboutSectionOrderSchema,
    sections: z.object({
      story: sectionToggleSchema.default({enabled:true}),
      metrics: sectionToggleSchema.default({enabled:true}),
      process: sectionToggleSchema.default({enabled:true}),
      commitments: sectionToggleSchema.default({enabled:true}),
      cta: sectionToggleSchema.default({enabled:true}),
    }).default({story:{enabled:true},metrics:{enabled:true},process:{enabled:true},commitments:{enabled:true},cta:{enabled:true}}),
  }),
  products: z.object({
    eyebrow: shortText(80),
    headingLine1: shortText(120),
    headingLine2: shortText(120),
    intro: bodyText(800),
    whatsappCtaLabel: shortText(60),
    deliveryLinkLabel: shortText(60),
    allTabLabel: shortText(60),
    boxesTabLabel: shortText(60),
    blendsTabLabel: shortText(60),
    boxesEyebrow: shortText(80),
    boxesHeading: shortText(120),
    boxesNote: shortText(160),
    blendsEyebrow: shortText(80),
    blendsHeading: shortText(120),
    wholesaleLinkLabel: shortText(80),
    blendPriceCaption: shortText(120),
    trustStrip: z.array(textPairSchema).min(1).max(8),
    curatedBoxes: z.array(curatedBoxSchema).min(1).max(12),
    signatureBlends: z.array(juiceBlendSchema).min(1).max(16),
    sectionOrder: productsSectionOrderSchema,
    sections: z.object({
      intro: sectionToggleSchema.default({enabled:true}),
      boxes: sectionToggleSchema.default({enabled:true}),
      blends: sectionToggleSchema.default({enabled:true}),
      trust: sectionToggleSchema.default({enabled:true}),
    }).default({intro:{enabled:true},boxes:{enabled:true},blends:{enabled:true},trust:{enabled:true}}),
  }),
  deliveryPage: z.object({
    eyebrow: shortText(80),
    headingLine1: shortText(120),
    headingLine2: shortText(120),
    intro: bodyText(800),
    whatsappCtaLabel: shortText(60),
    callCtaLabel: shortText(60),
    orderStepsEyebrow: shortText(80),
    orderStepsHeading: shortText(120),
    orderingSteps: z.array(stepSchema).min(1).max(8),
    whatsappChannelLabel: shortText(80),
    whatsappChannelNote: shortText(80),
    phoneChannelLabel: shortText(80),
    emailChannelLabel: shortText(80),
    pickupChannelLabel: shortText(80),
    pickupChannelNote: shortText(80),
    hoursCardTitle: shortText(100),
    hoursCardBody: bodyText(600),
    ratesCardTitle: shortText(100),
    ratesCardBody: bodyText(600),
    comparisonEyebrow: shortText(80),
    comparisonHeading: shortText(140),
    quoteLinkLabel: shortText(100),
    customRowName: shortText(100),
    customRowFormat: shortText(120),
    customRowSuitedFor: shortText(200),
    customRowPrice: shortText(80),
    customRowActionLabel: shortText(40),
    storageEyebrow: shortText(80),
    storageHeading: shortText(140),
    storageTips: z.array(tipSchema).min(1).max(10),
    faqEyebrow: shortText(80),
    faqHeading: shortText(140),
    ctaHeading: shortText(140),
    ctaDescription: bodyText(600),
    ctaPrimaryLabel: shortText(60),
    ctaSecondaryLabel: shortText(60),
    sectionOrder: deliverySectionOrderSchema,
    sections: z.object({
      intro: sectionToggleSchema.default({enabled:true}),
      steps: sectionToggleSchema.default({enabled:true}),
      channels: sectionToggleSchema.default({enabled:true}),
      rates: sectionToggleSchema.default({enabled:true}),
      comparison: sectionToggleSchema.default({enabled:true}),
      storage: sectionToggleSchema.default({enabled:true}),
      faq: sectionToggleSchema.default({enabled:true}),
      cta: sectionToggleSchema.default({enabled:true}),
    }).default({intro:{enabled:true},steps:{enabled:true},channels:{enabled:true},rates:{enabled:true},comparison:{enabled:true},storage:{enabled:true},faq:{enabled:true},cta:{enabled:true}}),
  }),
  contactPage: z.object({
    eyebrow: shortText(80),
    heading: shortText(120),
    intro: bodyText(800),
    locationCardTitle: shortText(100),
    phoneCardTitle: shortText(100),
    emailCardTitle: shortText(100),
    hoursCardTitle: shortText(100),
    emailNote: shortText(160),
    hoursNote: shortText(400),
    faqEyebrow: shortText(80),
    faqHeading: shortText(140),
    sectionOrder: contactSectionOrderSchema,
    sections: z.object({
      intro: sectionToggleSchema.default({enabled:true}),
      details: sectionToggleSchema.default({enabled:true}),
      faqs: sectionToggleSchema.default({enabled:true}),
    }).default({intro:{enabled:true},details:{enabled:true},faqs:{enabled:true}}),
  }),
  faqs: z.array(faqSchema).min(1).max(30),
});

export type SiteContent = z.infer<typeof siteContentSchema>;
export type CuratedBox = SiteContent["products"]["curatedBoxes"][number];
export type JuiceBlend = SiteContent["products"]["signatureBlends"][number];
export type FaqItem = SiteContent["faqs"][number];

/** Private Blob store holding site-content.json and rollback snapshots. */
export function isContentStoreConfigured(): boolean {
  return Boolean(process.env.CONTENT_BLOB_READ_WRITE_TOKEN);
}

/** Public Blob store holding uploaded brand and product images. */
export function isImageStoreConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

export function buildWhatsAppUrl(
  whatsappNumber: string,
  message?: string
): string {
  const base = `https://wa.me/${whatsappNumber.replace(/\D/g, "")}`;
  if (!message) return base;
  return `${base}?text=${encodeURIComponent(message)}`;
}

export function formatGhs(amount: number, symbol = "GH₵"): string {
  return `${symbol} ${amount.toLocaleString("en-GH")}`;
}

/**
 * Replaces simple tokens in editable copy so global business details stay in
 * sync everywhere (e.g. {primaryPhone}, {hours}, {fee}, {threshold}).
 */
export function interpolateContent(template: string, content: SiteContent): string {
  const tokens: Record<string, string> = {
    "{brandName}": content.brand.brandName,
    "{shortName}": content.brand.shortName,
    "{tagline}": content.brand.tagline,
    "{primaryPhone}": content.contact.primaryPhone,
    "{secondaryPhone}": content.contact.secondaryPhone,
    "{internationalPhone}": content.contact.internationalPhone,
    "{email}": content.contact.email,
    "{whatsappNumber}": content.contact.whatsappNumber,
    "{street}": content.location.street,
    "{city}": content.location.city,
    "{region}": content.location.region,
    "{country}": content.location.country,
    "{fullAddress}": content.location.fullAddress,
    "{hours}": content.hours.summary,
    "{days}": content.hours.days,
    "{time}": content.hours.time,
    "{coverage}": content.delivery.coverage,
    "{fee}": formatGhs(content.delivery.standardFeeGhs, content.delivery.currencySymbol),
    "{threshold}": formatGhs(content.delivery.freeThresholdGhs, content.delivery.currencySymbol),
  };
  return template.replace(/\{[a-zA-Z]+\}/g, (match) => tokens[match] ?? match);
}

export const CONTENT_TOKENS_HELP =
  "{brandName}, {shortName}, {primaryPhone}, {secondaryPhone}, {email}, {street}, {city}, {hours}, {coverage}, {fee}, {threshold}";
