import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  ADMIN_PENDING_COOKIE_NAME,
  adminCookieOptions,
  clientIp,
  clearFailures,
  createAdminSession,
  getCooldown,
  recordFailure,
  verifyPendingMfaToken,
  verifyTotp,
} from "@/lib/admin-auth";
import { safeAdminRedirect } from "@/lib/safe-redirect";

export async function POST(request: Request) {
  const ip = clientIp(request);
  const cooldown = getCooldown(`mfa:${ip}`);
  if (cooldown > 0) {
    return NextResponse.json({ ok: false, retryAfterSeconds: cooldown }, { status: 429 });
  }

  const jar = await cookies();
  if (!verifyPendingMfaToken(jar.get(ADMIN_PENDING_COOKIE_NAME)?.value)) {
    return NextResponse.json({ ok: false, error: "Session challenge expired. Start again." }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as { code?: string; next?: string };
  const code = (body.code ?? "").trim();
  const secret = process.env.ADMIN_TOTP_SECRET ?? "";

  if (!verifyTotp(secret, code)) {
    const retryAfterSeconds = recordFailure(`mfa:${ip}`);
    return NextResponse.json(
      { ok: false, error: "Invalid or expired authenticator code.", retryAfterSeconds },
      { status: 401 }
    );
  }

  clearFailures(`mfa:${ip}`);
  const redirectTo = safeAdminRedirect(body.next);
  const response = NextResponse.json({ ok: true, redirectTo });
  const session = adminCookieOptions();
  response.cookies.set(session.name, createAdminSession(), session);
  response.cookies.set(ADMIN_PENDING_COOKIE_NAME, "", { maxAge: 0, path: "/" });
  return response;
}
