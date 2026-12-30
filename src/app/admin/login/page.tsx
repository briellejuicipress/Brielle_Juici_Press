import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  ADMIN_COOKIE_NAME,
  isOwnerConfigured,
  readAdminSession,
} from "@/lib/admin-auth";
import { safeAdminRedirect } from "@/lib/safe-redirect";
import { AdminLoginView } from "./view";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Owner Administration", robots: { index: false, follow: false } };

const NOTICES: Record<string, string> = {
  idle_timeout: "Your admin session timed out after 15 minutes of inactivity. Sign in again.",
  session_expired: "Your admin session expired or was revoked. Sign in again.",
  session_required: "Verify your credentials and authenticator code to start a new admin session.",
  signed_out: "You have been signed out of the administrator console.",
};

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const rawNext = typeof params.next === "string" ? params.next : undefined;
  const redirectTarget = safeAdminRedirect(rawNext);

  const jar = await cookies();
  const existing = readAdminSession(jar.get(ADMIN_COOKIE_NAME)?.value);
  if (existing) redirect(redirectTarget);

  const reason = typeof params.reason === "string" ? params.reason : undefined;
  const error = typeof params.error === "string" ? params.error : undefined;

  return (
    <AdminLoginView
      ownerConfigured={isOwnerConfigured()}
      redirectTarget={redirectTarget}
      initialNotice={reason ? NOTICES[reason] ?? null : null}
      initialError={error === "auth_unavailable" ? "Authentication backend is temporarily unavailable." : null}
    />
  );
}

