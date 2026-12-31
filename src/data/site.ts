/**
 * Static defaults and canonical origin.
 *
 * Live content is loaded at request time by `src/lib/content-store.ts` from
 * Vercel Blob; these exports describe the factory defaults used before the
 * first dashboard edit (and during local builds without blob credentials).
 */
import { buildWhatsAppUrl } from "@/lib/content-schema";
import { DEFAULT_CONTENT } from "./default-content";

export type NavItem = (typeof DEFAULT_CONTENT.navigation)[number];

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://briellejuicipress.com"
).replace(/\/+$/, "");

export const SITE_CONFIG = {
  ...DEFAULT_CONTENT.brand,
  location: DEFAULT_CONTENT.location,
  hours: DEFAULT_CONTENT.hours,
  contact: DEFAULT_CONTENT.contact,
  delivery: DEFAULT_CONTENT.delivery,
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
    bing: process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION,
  },
  navItems: DEFAULT_CONTENT.navigation,
};

export { buildWhatsAppUrl };
