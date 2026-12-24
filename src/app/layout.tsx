import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Inter, JetBrains_Mono } from "next/font/google";
import { Providers } from "@/components/providers";
import { Shell } from "@/components/layout/Shell";
import { INDEXABLE_ROBOTS, SITE_INFO, resolveSiteUrl } from "@/lib/seo/site-config";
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

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#050508",
};

const googleSiteVerification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim();
const bingSiteVerification = process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION?.trim();

export const metadata: Metadata = {
  metadataBase: new URL(resolveSiteUrl()),
  applicationName: SITE_INFO.brandName,
  title: {
    default: SITE_INFO.defaultTitle,
    template: `%s | ${SITE_INFO.brandName}`,
  },
  description: SITE_INFO.defaultDescription,
  keywords: [
    "BRIELLE JUICI PRESS",
    "100% cold-pressed juice",
    "fresh juice delivery Accra",
    "cold-pressed fruit juice Ghana",
    "Christmas festive juice boxes Ghana",
    "no added sugar juice",
  ],
  authors: [{ name: SITE_INFO.brandName }],
  creator: SITE_INFO.brandName,
  publisher: SITE_INFO.brandName,
  robots: INDEXABLE_ROBOTS,
  openGraph: {
    title: SITE_INFO.defaultTitle,
    description: SITE_INFO.defaultDescription,
    url: "/",
    siteName: SITE_INFO.brandName,
    locale: SITE_INFO.locale,
    type: "website",
    images: [
      {
        url: SITE_INFO.defaultOgImagePath,
        width: 1200,
        height: 630,
        alt: `${SITE_INFO.brandName} — ${SITE_INFO.tagline}`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_INFO.defaultTitle,
    description: SITE_INFO.defaultDescription,
    images: [SITE_INFO.defaultOgImagePath],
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
    icon: "/favicon.ico",
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  let nonce: string | undefined;
  try {
    nonce = (await headers()).get("x-nonce")?.trim() || undefined;
  } catch {
    nonce = undefined;
  }

  return (
    <html
      lang="en-GH"
      suppressHydrationWarning
      className={`${inter.variable} ${jetbrainsMono.variable} dark font-sans`}
    >
      <body className="min-h-dvh bg-[#050508] text-white antialiased selection:bg-white selection:text-black">
        <Providers cspNonce={nonce}>
          <Shell>{children}</Shell>
        </Providers>
      </body>
    </html>
  );
}
