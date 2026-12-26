export type AnalyticsConsentState = 'unset' | 'granted' | 'denied';

export interface Ga4ItemInput {
  id: string;
  name: string;
  category?: string | null;
  variant?: string | null;
  price: number;
  quantity?: number;
  index?: number;
  listId?: string;
  listName?: string;
}

export interface Ga4PurchaseInput {
  transactionId: string;
  value: number;
  shipping?: number;
  coupon?: string | null;
  paymentType?: 'mtn_momo' | 'cash_on_delivery';
  items: Ga4ItemInput[];
}

export interface Ga4CommandTarget {
  (...args: unknown[]): void;
}

const GA_MEASUREMENT_ID_PATTERN = /^G-[A-Z0-9]{6,14}$/i;
export const ANALYTICS_CONSENT_STORAGE_KEY = 'brielle-analytics-consent';
const PURCHASE_DEDUPE_PREFIX = 'brielle-ga4-purchase:';
export const ANALYTICS_CONSENT_EVENT = 'brielle:analytics-consent-changed';

const sessionTrackedPurchases = new Set<string>();

export function resolveGaMeasurementId(
  value: string | undefined = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID
): string | null {
  const trimmed = value?.trim();
  if (!trimmed || !GA_MEASUREMENT_ID_PATTERN.test(trimmed)) return null;
  return trimmed;
}

export function isNonTrackableRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return (
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname.startsWith('/api/')
  );
}

const SENSITIVE_QUERY_KEYS = new Set([
  'email',
  'phone',
  'msisdn',
  'token',
  'code',
  'password',
  'secret',
  'otp',
  'reference',
  'orderid',
]);

/**
 * Strips potentially identifying or auth-related query params before sending page_path to analytics.
 */
export function sanitizeAnalyticsPagePath(pathname: string, rawSearch = ''): string {
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  if (!rawSearch) return cleanPath;

  const params = new URLSearchParams(rawSearch.startsWith('?') ? rawSearch.slice(1) : rawSearch);
  const kept = new URLSearchParams();
  for (const [key, value] of params.entries()) {
    if (SENSITIVE_QUERY_KEYS.has(key.toLowerCase())) continue;
    if (value.includes('@')) continue;
    kept.append(key, value);
  }
  const qs = kept.toString();
  return qs ? `${cleanPath}?${qs}` : cleanPath;
}

export function roundGhsValue(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.round(value * 100) / 100;
}

export function toGa4Item(input: Ga4ItemInput) {
  return {
    item_id: String(input.id).slice(0, 120),
    item_name: String(input.name).slice(0, 160),
    item_brand: 'BRIELLE JUICI PRESS',
    ...(input.category ? { item_category: String(input.category).slice(0, 100) } : {}),
    ...(input.variant ? { item_variant: String(input.variant).slice(0, 100) } : {}),
    price: roundGhsValue(input.price),
    quantity: Math.max(1, Math.floor(Number(input.quantity ?? 1) || 1)),
    ...(typeof input.index === 'number' ? { index: input.index } : {}),
    ...(input.listId ? { item_list_id: input.listId } : {}),
    ...(input.listName ? { item_list_name: input.listName } : {}),
  };
}

export function readStoredAnalyticsConsent(): AnalyticsConsentState {
  if (typeof window === 'undefined') return 'unset';
  try {
    const raw = window.localStorage.getItem(ANALYTICS_CONSENT_STORAGE_KEY);
    if (raw === 'granted' || raw === 'denied') return raw;
  } catch {
    // Ignore storage read errors
  }
  return 'unset';
}

export function writeStoredAnalyticsConsent(next: Exclude<AnalyticsConsentState, 'unset'>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ANALYTICS_CONSENT_STORAGE_KEY, next);
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new CustomEvent(ANALYTICS_CONSENT_EVENT, { detail: next }));
}

/**
 * Ensures the global `dataLayer` and `gtag` stub exist using native `arguments`
 * objects, which gtag.js requires when draining queued commands.
 */
export function ensureGtagStub(
  target: { dataLayer?: unknown[]; gtag?: Ga4CommandTarget } | undefined =
    typeof window !== 'undefined' ? window : undefined
): Ga4CommandTarget | null {
  if (!target) return null;
  target.dataLayer = target.dataLayer || [];
  if (typeof target.gtag !== 'function') {
    const dataLayer = target.dataLayer;
    target.gtag = function gtag() {
      // gtag.js ignores plain Array items and only processes native Arguments objects.
      // eslint-disable-next-line prefer-rest-params
      dataLayer.push(arguments);
    };
  }
  return target.gtag;
}

function getGtag(): Ga4CommandTarget | null {
  if (typeof window === 'undefined') return null;
  if (isNonTrackableRoute(window.location.pathname)) return null;
  if (readStoredAnalyticsConsent() !== 'granted') return null;
  const gaId = resolveGaMeasurementId();
  if (!gaId) return null;
  const maybeGtag = (window as unknown as { gtag?: Ga4CommandTarget }).gtag;
  return typeof maybeGtag === 'function' ? maybeGtag : null;
}

export function trackPageView(pathname: string, rawSearch = '', title?: string): void {
  const gtag = getGtag();
  if (!gtag || isNonTrackableRoute(pathname)) return;
  const pagePath = sanitizeAnalyticsPagePath(pathname, rawSearch);
  gtag('event', 'page_view', {
    page_path: pagePath,
    page_location: `${window.location.origin}${pagePath}`,
    ...(title ? { page_title: title.slice(0, 180) } : {}),
  });
}

export function trackViewItemList(
  listId: string,
  listName: string,
  items: Ga4ItemInput[]
): void {
  const gtag = getGtag();
  if (!gtag || items.length === 0) return;
  gtag('event', 'view_item_list', {
    item_list_id: listId,
    item_list_name: listName,
    items: items.slice(0, 24).map((item, idx) =>
      toGa4Item({ ...item, index: item.index ?? idx, listId, listName })
    ),
  });
}

export function trackSelectItem(
  listId: string,
  listName: string,
  item: Ga4ItemInput
): void {
  const gtag = getGtag();
  if (!gtag) return;
  gtag('event', 'select_item', {
    item_list_id: listId,
    item_list_name: listName,
    items: [toGa4Item({ ...item, listId, listName })],
  });
}

export function trackViewItem(item: Ga4ItemInput): void {
  const gtag = getGtag();
  if (!gtag) return;
  const qty = Math.max(1, item.quantity ?? 1);
  gtag('event', 'view_item', {
    currency: 'GHS',
    value: roundGhsValue(item.price * qty),
    items: [toGa4Item(item)],
  });
}

export function trackAddToCart(item: Ga4ItemInput): void {
  const gtag = getGtag();
  if (!gtag) return;
  const qty = Math.max(1, item.quantity ?? 1);
  gtag('event', 'add_to_cart', {
    currency: 'GHS',
    value: roundGhsValue(item.price * qty),
    items: [toGa4Item({ ...item, quantity: qty })],
  });
}

export function trackRemoveFromCart(item: Ga4ItemInput): void {
  const gtag = getGtag();
  if (!gtag) return;
  const qty = Math.max(1, item.quantity ?? 1);
  gtag('event', 'remove_from_cart', {
    currency: 'GHS',
    value: roundGhsValue(item.price * qty),
    items: [toGa4Item({ ...item, quantity: qty })],
  });
}

export function trackBeginCheckout(items: Ga4ItemInput[], value: number, coupon?: string | null): void {
  const gtag = getGtag();
  if (!gtag || items.length === 0) return;
  gtag('event', 'begin_checkout', {
    currency: 'GHS',
    value: roundGhsValue(value),
    ...(coupon ? { coupon: coupon.trim().slice(0, 64) } : {}),
    items: items.map((item, idx) => toGa4Item({ ...item, index: idx })),
  });
}

export function hasTrackedPurchase(transactionId: string): boolean {
  const cleanId = transactionId.trim();
  if (!cleanId) return true;
  if (sessionTrackedPurchases.has(cleanId)) return true;
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(`${PURCHASE_DEDUPE_PREFIX}${cleanId}`) === '1';
  } catch {
    return false;
  }
}

export function markPurchaseTracked(transactionId: string): void {
  const cleanId = transactionId.trim();
  if (!cleanId) return;
  sessionTrackedPurchases.add(cleanId);
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${PURCHASE_DEDUPE_PREFIX}${cleanId}`, '1');
  } catch {
    // Ignore storage errors
  }
}

export function trackPurchaseOnce(input: Ga4PurchaseInput): boolean {
  const cleanId = input.transactionId.trim();
  if (!cleanId || hasTrackedPurchase(cleanId)) return false;

  const gtag = getGtag();
  if (!gtag) return false;

  markPurchaseTracked(cleanId);
  gtag('event', 'purchase', {
    transaction_id: cleanId.slice(0, 100),
    value: roundGhsValue(input.value),
    currency: 'GHS',
    tax: 0,
    shipping: roundGhsValue(input.shipping ?? 0),
    ...(input.coupon ? { coupon: input.coupon.trim().slice(0, 64) } : {}),
    ...(input.paymentType ? { payment_type: input.paymentType } : {}),
    items: input.items.map((item, idx) => toGa4Item({ ...item, index: idx })),
  });
  return true;
}

export function clearPurchaseDedupeForTesting(): void {
  sessionTrackedPurchases.clear();
}
