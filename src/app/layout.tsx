import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { WhatsAppFab } from "@/components/WhatsAppFab";
import { SITE_CONFIG, SITE_URL } from "@/data/site";
import "./globals.css";

const inter = localFont({
  src: "./fonts/inter-latin-wght-normal.woff2",
  weight: "100 900",
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = localFont({
  src: "./fonts/jetbrains-mono-latin-wght-normal.woff2",
  weight: "100 800",
  variable: "--font-mono",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#050508",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_CONFIG.brandName} | 100% Cold-Pressed Fruit Juice in Accra, Ghana`,
    template: `%s | ${SITE_CONFIG.brandName}`,
  },
  description: SITE_CONFIG.description,
  applicationName: SITE_CONFIG.brandName,
  authors: [{ name: SITE_CONFIG.brandName }],
  keywords: [
    "BRIELLE JUICI PRESS",
    "cold-pressed juice Accra",
    "fresh fruit juice Ghana",
    "natural juice beverages",
    "no added sugar juice",
    "THE ROYAL BOX",
    "THE GOLDEN BOX",
    "THE FESTIVE BOX",
  ],
  robots: {
    index: true,
    follow: true,
  },
  verification: {
    google: SITE_CONFIG.verification.google,
    other: SITE_CONFIG.verification.bing
      ? { "msvalidate.01": SITE_CONFIG.verification.bing }
      : undefined,
  },
  openGraph: {
    type: "website",
    locale: "en_GH",
    url: SITE_URL,
    siteName: SITE_CONFIG.brandName,
    title: `${SITE_CONFIG.brandName} | 100% Cold-Pressed Fruit Juice in Accra, Ghana`,
    description: SITE_CONFIG.description,
    images: [
      {
        url: "/products/the-royal-box.png",
        width: 1024,
        height: 1024,
        alt: "BRIELLE JUICI PRESS — 100% Cold-Pressed Fruit Juices in Accra",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_CONFIG.brandName} | 100% Cold-Pressed Fruit Juice in Accra, Ghana`,
    description: SITE_CONFIG.description,
    images: ["/products/the-royal-box.png"],
  },
  icons: {
    icon: "/favicon.ico",
  },
};

const organizationJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_CONFIG.brandName,
      url: SITE_URL,
      description: SITE_CONFIG.description,
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/logo.png`,
        width: 512,
        height: 512,
      },
      email: SITE_CONFIG.contact.email,
      telephone: SITE_CONFIG.contact.internationalPhone,
    },
    {
      "@type": "LocalBusiness",
      "@id": `${SITE_URL}/#localbusiness`,
      name: SITE_CONFIG.brandName,
      description: SITE_CONFIG.description,
      url: SITE_URL,
      image: `${SITE_URL}/products/the-royal-box.png`,
      telephone: SITE_CONFIG.contact.internationalPhone,
      email: SITE_CONFIG.contact.email,
      address: {
        "@type": "PostalAddress",
        streetAddress: SITE_CONFIG.location.street,
        addressLocality: SITE_CONFIG.location.city,
        addressRegion: SITE_CONFIG.location.region,
        addressCountry: SITE_CONFIG.location.countryCode,
      },
      openingHoursSpecification: [
        {
          "@type": "OpeningHoursSpecification",
          dayOfWeek: [
            "Monday",
            "Tuesday",
            "Wednesday",
            "Thursday",
            "Friday",
            "Saturday",
            "Sunday",
          ],
          opens: "08:00",
          closes: "20:00",
        },
      ],
      priceRange: "GH₵ 20 – GH₵ 1,499",
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en-GH"
      className={`${inter.variable} ${jetbrainsMono.variable} dark`}
    >
      <body className="min-h-dvh bg-[#050508] text-white antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(organizationJsonLd),
          }}
        />
        <div className="flex min-h-dvh flex-col bg-[#050508] text-white">
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-black focus:shadow-lg"
          >
            Skip to main content
          </a>
          <SiteHeader />
          <div id="main-content" className="flex-1">
            {children}
          </div>
          <SiteFooter />
        </div>
        <WhatsAppFab />
      </body>
    </html>
  );
}
