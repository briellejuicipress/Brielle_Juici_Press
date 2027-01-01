import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { SiteChrome } from "@/components/SiteChrome";
import { SITE_URL } from "@/data/site";
import { getSiteContent } from "@/lib/content-store";
import { getAdminState } from "@/lib/admin-state-store";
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

export async function generateMetadata(): Promise<Metadata> {
  const content = await getSiteContent();
  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: content.seo.homeTitle,
      template: `%s | ${content.brand.brandName}`,
    },
    description: content.brand.description,
    applicationName: content.brand.brandName,
    authors: [{ name: content.brand.brandName }],
    keywords: [
      content.brand.brandName,
      "cold-pressed juice Accra",
      "fresh fruit juice Ghana",
      "natural juice beverages",
      "no added sugar juice",
      ...content.products.curatedBoxes.map((box) => box.name),
    ],
    robots: {
      index: true,
      follow: true,
    },
    verification: {
      google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
      other: process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION
        ? { "msvalidate.01": process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION }
        : undefined,
    },
    openGraph: {
      type: "website",
      locale: "en_GH",
      url: SITE_URL,
      siteName: content.brand.brandName,
      title: content.seo.homeTitle,
      description: content.brand.description,
      images: [
        {
          url: content.images.royalBox,
          width: 1024,
          height: 1024,
          alt: `${content.brand.brandName} - 100% Cold-Pressed Fruit Juices in Accra`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: content.seo.homeTitle,
      description: content.brand.description,
      images: [content.images.royalBox],
    },
    icons: {
      icon: "/favicon.ico",
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [content, adminState] = await Promise.all([getSiteContent(), getAdminState()]);

  return (
    <html
      lang="en-GH"
      className={`${inter.variable} ${jetbrainsMono.variable} dark`}
    >
      <body className="min-h-dvh bg-[#050508] text-white antialiased" data-motion={adminState.theme.motionEnabled ? "on" : "off"}>
        <SiteChrome content={content} adminState={adminState}>{children}</SiteChrome>
      </body>
    </html>
  );
}
