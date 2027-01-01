"use client";

import { usePathname } from "next/navigation";
import { SITE_URL } from "@/data/site";
import type { SiteContent } from "@/lib/content-schema";
import type { AdminState } from "@/lib/admin-state";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { WhatsAppFab } from "./WhatsAppFab";

function to24Hour(value: string, fallback: string): string {
  const match = value.match(/(\d{1,2}):(\d{2})\s*(am|pm)/i);
  if (!match) return fallback;
  let hour = Number(match[1]) % 12;
  if (match[3].toLowerCase() === "pm") hour += 12;
  return `${String(hour).padStart(2, "0")}:${match[2]}`;
}

function buildOrganizationJsonLd(content: SiteContent, adminState?: AdminState) {
  const absolute = (path: string) => (path.startsWith("http") ? path : `${SITE_URL}${path}`);
  const sameAs = adminState?.social.profiles.filter((p) => p.active && p.url).map((p) => p.url) ?? [];

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: content.brand.brandName,
        url: SITE_URL,
        description: content.brand.description,
        logo: { "@type": "ImageObject", url: absolute(content.images.logo) },
        email: content.contact.email,
        telephone: content.contact.internationalPhone,
        ...(sameAs.length ? { sameAs } : {}),
      },
      {
        "@type": "LocalBusiness",
        "@id": `${SITE_URL}/#localbusiness`,
        name: content.brand.brandName,
        description: content.brand.description,
        url: SITE_URL,
        image: absolute(content.images.royalBox),
        telephone: content.contact.internationalPhone,
        email: content.contact.email,
        address: {
          "@type": "PostalAddress",
          streetAddress: content.location.street,
          addressLocality: content.location.city,
          addressRegion: content.location.region,
          addressCountry: content.location.countryCode,
        },
        openingHoursSpecification: [
          {
            "@type": "OpeningHoursSpecification",
            dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
            opens: to24Hour(content.hours.time, "08:00"),
            closes: to24Hour(content.hours.time.split("-")[1] ?? "", "20:00"),
          },
        ],
      },
    ],
  };
}

function isCampaignActive(adminState?: AdminState) {
  if (!adminState) return null;
  const campaign = adminState.campaigns.find((c) => c.status === "active") ?? adminState.campaigns.find((c) => c.status === "scheduled");
  if (!campaign) return null;
  const today = new Date().toISOString().slice(0, 10);
  if (campaign.startsAt && campaign.startsAt > today) return null;
  if (campaign.endsAt && campaign.endsAt < today) return null;
  return campaign;
}

export function SiteChrome({
  content,
  adminState,
  children,
}: {
  content: SiteContent;
  adminState?: AdminState;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  if (pathname.startsWith("/admin")) {
    return <>{children}</>;
  }

  const organizationJsonLd = buildOrganizationJsonLd(content, adminState);
  const motionOff = adminState?.theme.motionEnabled === false;
  const showAnnouncement = adminState?.theme.announcementBarEnabled && adminState.theme.announcementText;
  const activeCampaign = isCampaignActive(adminState);
  const showCampaign = activeCampaign && activeCampaign.placement === "sitewide_banner" && (activeCampaign.headline || activeCampaign.body);

  return (
    <div className={`flex min-h-dvh flex-col bg-[#050508] text-white ${motionOff ? "motion-off" : ""}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }} />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-black focus:shadow-lg"
      >
        Skip to main content
      </a>
      {showAnnouncement && (
        <div className="border-b border-lime-400/20 bg-lime-400/10 px-4 py-2 text-center text-xs font-medium text-lime-100">
          {adminState?.theme.announcementText}
        </div>
      )}
      {showCampaign && (
        <div className="border-b border-white/10 bg-white/[0.04] px-4 py-2.5 text-center text-xs text-neutral-200">
          <span className="font-semibold text-white">{activeCampaign.headline}</span>
          {activeCampaign.body ? <span className="text-neutral-300"> — {activeCampaign.body}</span> : null}
          {activeCampaign.ctaLabel && activeCampaign.ctaHref ? (
            <a href={activeCampaign.ctaHref} className="ml-2 font-semibold text-lime-300 underline underline-offset-4">{activeCampaign.ctaLabel}</a>
          ) : null}
        </div>
      )}
      <SiteHeader content={content} />
      <div id="main-content" className="flex-1">
        {children}
      </div>
      <SiteFooter content={content} adminState={adminState} />
      <WhatsAppFab content={content} adminState={adminState} />
    </div>
  );
}
