/**
 * Factory default product/content arrays.
 *
 * The live website reads product data from the runtime `SiteContent` object in
 * `src/lib/content-store.ts` so dashboard edits take effect immediately.
 */
import { DEFAULT_CONTENT } from "./default-content";

export const CURATED_BOXES = DEFAULT_CONTENT.products.curatedBoxes;
export const SIGNATURE_BLENDS = DEFAULT_CONTENT.products.signatureBlends;
export const HOME_HIGHLIGHTS = DEFAULT_CONTENT.home.highlights;
export const ABOUT_METRICS = DEFAULT_CONTENT.about.metrics;
export const CRAFT_PILLARS = DEFAULT_CONTENT.about.craftPillars;
export const PRESS_STEPS = DEFAULT_CONTENT.about.pressSteps;
export const STORAGE_TIPS = DEFAULT_CONTENT.deliveryPage.storageTips;
export const FAQS = DEFAULT_CONTENT.faqs;
