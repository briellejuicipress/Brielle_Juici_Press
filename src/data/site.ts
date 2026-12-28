export interface NavItem {
  label: string;
  href: "/" | "/products" | "/about" | "/delivery" | "/contact";
}

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://briellejuicipress.com"
).replace(/\/+$/, "");

export const SITE_CONFIG = {
  brandName: "BRIELLE JUICI PRESS",
  shortName: "BRIELLE",
  subMark: "JUICI PRESS",
  tagline: "Pure. Fresh. Powerful.",
  description:
    "100% cold-pressed fruit juices and curated festive boxes crafted daily in Adjei-Kojo, Accra, Ghana. Zero added sugar, zero added water, cold-chain delivered.",
  location: {
    street: "Janelle Apartment, Adjei-Kojo",
    city: "Accra",
    region: "Greater Accra",
    country: "Ghana",
    countryCode: "GH",
    fullAddress: "Janelle Apartment, Adjei-Kojo, Accra, Greater Accra, Ghana",
  },
  hours: {
    days: "Monday – Sunday",
    time: "8:00am – 8:00pm",
    summary: "Monday – Sunday, 8:00am – 8:00pm",
  },
  contact: {
    primaryPhone: "0593953835",
    secondaryPhone: "0248021918",
    internationalPhone: "+233593953835",
    email: "briellejuicipress.info@gmail.com",
    whatsappNumber: "233593953835",
  },
  delivery: {
    currency: "GHS",
    currencySymbol: "GH₵",
    standardFeeGhs: 10,
    freeThresholdGhs: 150,
    coverage: "Accra & Greater Accra",
    paymentMethods: [
      "MTN Mobile Money (MoMo)",
      "Cash on Delivery (eligible orders)",
      "Bank Transfer / Invoice (corporate & wholesale)",
    ],
  },
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
    bing: process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION,
  },
  navItems: [
    { label: "Home", href: "/" },
    { label: "About Us", href: "/about" },
    { label: "Our Products", href: "/products" },
    { label: "Ordering & Delivery", href: "/delivery" },
    { label: "Contact Us", href: "/contact" },
  ] satisfies NavItem[],
} as const;

export function buildWhatsAppUrl(message?: string): string {
  const base = `https://wa.me/${SITE_CONFIG.contact.whatsappNumber}`;
  if (!message) return base;
  return `${base}?text=${encodeURIComponent(message)}`;
}
