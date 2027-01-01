import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SITE_URL } from "@/data/site";
import { ADMIN_COOKIE_NAME, readAdminSession } from "@/lib/admin-auth";
import { isContentStoreConfigured, isImageStoreConfigured } from "@/lib/content-schema";
import { getContentHistory, getSiteContent } from "@/lib/content-store";
import { getAdminState } from "@/lib/admin-state-store";
import { OverviewDashboard } from "@/components/admin/OverviewDashboard";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Dashboard Overview" };

export default async function AdminOverviewPage() {
  const jar = await cookies();
  if (!readAdminSession(jar.get(ADMIN_COOKIE_NAME)?.value)) {
    redirect("/admin/login?reason=session_required");
  }
  const [content, history, adminState] = await Promise.all([getSiteContent(), getContentHistory(), getAdminState()]);
  return (
    <OverviewDashboard
      content={content}
      history={history}
      adminState={adminState}
      siteUrl={SITE_URL}
      storeConfigured={isContentStoreConfigured()}
      imagesConfigured={isImageStoreConfigured()}
    />
  );
}
