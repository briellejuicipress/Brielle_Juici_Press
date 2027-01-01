import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SITE_URL } from "@/data/site";
import { ADMIN_COOKIE_NAME, readAdminSession } from "@/lib/admin-auth";
import { getSiteContent } from "@/lib/content-store";
import { isContentStoreConfigured, isImageStoreConfigured } from "@/lib/content-schema";
import { SettingsSecurityClient } from "@/components/admin/SettingsSecurityClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Settings & Security" };

export default async function Page() {
  const jar = await cookies();
  if (!readAdminSession(jar.get(ADMIN_COOKIE_NAME)?.value)) redirect("/admin/login?reason=session_required");
  const content = await getSiteContent();
  return <SettingsSecurityClient siteUrl={SITE_URL} storeConfigured={isContentStoreConfigured()} imagesConfigured={isImageStoreConfigured()} contentUpdatedAt={content.updatedAt} />;
}
