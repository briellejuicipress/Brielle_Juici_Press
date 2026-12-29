import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import {
  Cormorant_Garamond,
  DM_Sans,
  Inter,
  JetBrains_Mono,
  Playfair_Display,
  Plus_Jakarta_Sans,
} from "next/font/google";
import { Providers } from "@/components/providers";
import { Shell } from "@/components/layout/Shell";
import { INDEXABLE_ROBOTS, SITE_INFO, resolveSiteUrl } from "@/lib/seo/site-config";
import { DEFAULT_BRAND_SETTINGS } from "@/lib/experience/defaults";
import { buildBrandCssVariables } from "@/lib/experience/brand-system";
import { getStorefrontExperience } from "@/lib/experience/server";
import "./globals.css";

export const dynamic = "force-dynamic";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-jetbrains-mono",
});

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
  variable: "--font-cormorant",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
  variable: "--font-playfair",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-jakarta",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  display: "swap",
  variable: "--font-dm-sans",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#050508",
};

const googleSiteVerification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim();
const bingSiteVerification = process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION?.trim();

function withIconCacheVersion(url: string, cacheVersion: number): string {
  if (!url || cacheVersion <= 1 || url === "/favicon.ico") return url;
  return `${url}${url.includes("?") ? "&" : "?"}v=${cacheVersion}`;
}

export async function generateMetadata(): Promise<Metadata> {
  const experience = await getStorefrontExperience("/").catch(() => null);
  const brand = experience?.brand ?? DEFAULT_BRAND_SETTINGS;
  const iconsCfg = brand.iconographyManifest;
  const v = iconsCfg?.cacheVersion ?? 1;
  const ogImg =
    iconsCfg?.defaultOgImageUrl || brand.defaultOgImageUrl || SITE_INFO.defaultOgImagePath;

  return {
    metadataBase: new URL(resolveSiteUrl()),
    applicationName: brand.brandName || SITE_INFO.brandName,
    title: {
      default: brand.defaultSeoTitle || SITE_INFO.defaultTitle,
      template: `%s | ${brand.brandName || SITE_INFO.brandName}`,
    },
    description: brand.defaultSeoDescription || SITE_INFO.defaultDescription,
    keywords: [
      "BRIELLE JUICI PRESS",
      "100% cold-pressed juice",
      "fresh juice delivery Accra",
      "natural juice beverages",
      "cold-pressed fruit juice Ghana",
      "Christmas festive juice boxes Ghana",
      "no added sugar juice",
    ],
    authors: [{ name: brand.brandName || SITE_INFO.brandName }],
    creator: brand.brandName || SITE_INFO.brandName,
    publisher: brand.brandName || SITE_INFO.brandName,
    robots: INDEXABLE_ROBOTS,
    openGraph: {
      title: brand.defaultSeoTitle || SITE_INFO.defaultTitle,
      description: brand.defaultSeoDescription || SITE_INFO.defaultDescription,
      url: "/",
      siteName: brand.brandName || SITE_INFO.brandName,
      locale: SITE_INFO.locale,
      type: "website",
      images: [
        {
          url: ogImg,
          width: 1200,
          height: 630,
          alt: `${brand.brandName || SITE_INFO.brandName} — ${brand.tagline || SITE_INFO.tagline}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: brand.defaultSeoTitle || SITE_INFO.defaultTitle,
      description: brand.defaultSeoDescription || SITE_INFO.defaultDescription,
      images: [iconsCfg?.socialShareImageUrl || ogImg],
    },
    ...(googleSiteVerification || bingSiteVerification
      ? {
          verification: {
            ...(googleSiteVerification ? { google: googleSiteVerification } : {}),
            ...(bingSiteVerification
              ? { other: { "msvalidate.01": bingSiteVerification } }
              : {}),
          },
        }
      : {}),
    icons: {
      icon: withIconCacheVersion(iconsCfg?.faviconUrl || "/favicon.ico", v),
      shortcut: withIconCacheVersion(iconsCfg?.browserTabIconUrl || "/favicon.ico", v),
      apple: withIconCacheVersion(iconsCfg?.appleTouchIconUrl || "/logo.png", v),
    },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  let nonce: string | undefined;
  try {
    nonce = (await headers()).get("x-nonce")?.trim() || undefined;
  } catch {
    nonce = undefined;
  }

  const experience = await getStorefrontExperience("/").catch(() => null);
  const brand = experience?.brand ?? DEFAULT_BRAND_SETTINGS;
  const cssVars = buildBrandCssVariables(brand);

  return (
    <html
      lang="en-GH"
      suppressHydrationWarning
      className={`${inter.variable} ${jetbrainsMono.variable} ${cormorant.variable} ${playfair.variable} ${plusJakarta.variable} ${dmSans.variable} dark font-sans`}
    >
      <body
        style={cssVars as React.CSSProperties}
        className="min-h-dvh bg-background text-foreground antialiased selection:bg-white selection:text-black"
      >
        <Providers cspNonce={nonce} brandSettings={brand}>
          <Shell>{children}</Shell>
        </Providers>
      </body>
    </html>
  );
}
