import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { SiteChrome } from "@/components/SiteChrome";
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
        alt: "BRIELLE JUICI PRESS - 100% Cold-Pressed Fruit Juices in Accra",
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
        <SiteChrome>{children}</SiteChrome>
      </body>
    </html>
  );
}
