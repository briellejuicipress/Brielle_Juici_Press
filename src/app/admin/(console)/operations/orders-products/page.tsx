import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SITE_URL } from "@/data/site";
import { ADMIN_COOKIE_NAME, readAdminSession } from "@/lib/admin-auth";
import { getContentHistory, getSiteContent } from "@/lib/content-store";
import { isContentStoreConfigured, isImageStoreConfigured } from "@/lib/content-schema";
import { OrdersProductsClient } from "@/components/admin/OrdersProductsClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Orders & Products" };

export default async function Page() {
  const jar = await cookies();
  if (!readAdminSession(jar.get(ADMIN_COOKIE_NAME)?.value)) redirect("/admin/login?reason=session_required");
  const [content, history] = await Promise.all([getSiteContent(), getContentHistory()]);
  return <OrdersProductsClient initialContent={content} initialHistory={history} storeConfigured={isContentStoreConfigured()} imagesConfigured={isImageStoreConfigured()} siteUrl={SITE_URL} />;
}
