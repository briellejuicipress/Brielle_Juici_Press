import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { Providers } from "@/components/providers";
import { Shell } from "@/components/layout/Shell";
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

export const metadata: Metadata = {
  title: "BRIELLE JUICI PRESS | 100% Cold-Pressed Fruit Juice",
  description: "Pure. Fresh. Powerful. 100% cold-pressed fruit juices in Ghana. No added sugar. No added water. Just pure goodness in every bottle.",
  keywords: ["cold-pressed juice", "fresh juice delivery", "Ghana juice", "BRIELLE JUICI PRESS", "Accra juice"],
  icons: {
    icon: "/favicon.ico",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en-GH"
      suppressHydrationWarning
      className={`${inter.variable} ${jetbrainsMono.variable} dark font-sans`}
    >
      <body className="min-h-dvh bg-[#050508] text-white antialiased selection:bg-white selection:text-black">
        <Providers>
          <Shell>{children}</Shell>
        </Providers>
      </body>
    </html>
  );
}
