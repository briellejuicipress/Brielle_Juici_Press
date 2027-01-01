import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SITE_URL } from "@/data/site";
import { ADMIN_COOKIE_NAME, readAdminSession } from "@/lib/admin-auth";
import { getSiteContent } from "@/lib/content-store";
import { AnalyticsClient } from "@/components/admin/AnalyticsClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Analytics" };

export default async function Page() {
  const jar = await cookies();
  if (!readAdminSession(jar.get(ADMIN_COOKIE_NAME)?.value)) redirect("/admin/login?reason=session_required");
  const content = await getSiteContent();
  const boxCount = content.products.curatedBoxes.length;
  const blendCount = content.products.signatureBlends.length;
  return <AnalyticsClient siteUrl={SITE_URL} productCount={boxCount + blendCount} boxCount={boxCount} blendCount={blendCount} />;
}
