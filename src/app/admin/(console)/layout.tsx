import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SITE_URL } from "@/data/site";
import { ADMIN_COOKIE_NAME, readAdminSession } from "@/lib/admin-auth";
import { getSiteContent } from "@/lib/content-store";
import { isContentStoreConfigured, isImageStoreConfigured } from "@/lib/content-schema";
import { AdminShell } from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { default: "Admin Console", template: "%s | Admin Console" },
  robots: { index: false, follow: false },
};

export default async function AdminConsoleLayout({ children }: { children: React.ReactNode }) {
  const jar = await cookies();
  if (!readAdminSession(jar.get(ADMIN_COOKIE_NAME)?.value)) {
    redirect("/admin/login?reason=session_required");
  }

  const content = await getSiteContent();

  return (
    <AdminShell
      brandName={content.brand.brandName}
      siteUrl={SITE_URL}
      storeConfigured={isContentStoreConfigured()}
      imagesConfigured={isImageStoreConfigured()}
    >
      {children}
    </AdminShell>
  );
}
