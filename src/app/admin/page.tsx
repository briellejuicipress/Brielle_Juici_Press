import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SITE_URL } from "@/data/site";
import { ADMIN_COOKIE_NAME, readAdminSession } from "@/lib/admin-auth";
import { isContentStoreConfigured, isImageStoreConfigured } from "@/lib/content-schema";
import { getContentHistory, getSiteContent } from "@/lib/content-store";
import { AdminDashboard } from "./admin-dashboard";
import { SignOutButton } from "./sign-out-button";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Website Dashboard",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const jar = await cookies();
  if (!readAdminSession(jar.get(ADMIN_COOKIE_NAME)?.value)) {
    redirect("/admin/login?reason=session_required");
  }

  const [content, history] = await Promise.all([
    getSiteContent(),
    getContentHistory(),
  ]);

  return (
    <AdminDashboard
      initialContent={content}
      initialHistory={history}
      storeConfigured={isContentStoreConfigured()}
      imagesConfigured={isImageStoreConfigured()}
      brandName={content.brand.brandName}
      siteUrl={SITE_URL}
      signOutControl={<SignOutButton />}
    />
  );
}
