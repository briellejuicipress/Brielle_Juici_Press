import { NextResponse } from "next/server";
import {
  clientIp,
  clearFailures,
  createPendingMfaToken,
  getCooldown,
  isOwnerConfigured,
  pendingMfaCookieOptions,
  recordFailure,
  verifyPassword,
} from "@/lib/admin-auth";

export async function POST(request: Request) {
  const ip = clientIp(request);
  const cooldown = getCooldown(`login:${ip}`);
  if (cooldown > 0) {
    return NextResponse.json({ ok: false, retryAfterSeconds: cooldown }, { status: 429 });
  }

  if (!isOwnerConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Owner provisioning required before sign-in is available." },
      { status: 503 }
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    email?: string;
    password?: string;
  };
  const email = (body.email ?? "").trim();
  const password = body.password ?? "";
  const expectedEmail = process.env.ADMIN_OWNER_EMAIL?.trim().toLowerCase();
  const storedHash = process.env.ADMIN_PASSWORD_HASH ?? "";

  const valid =
    email.length > 0 &&
    password.length > 0 &&
    (!expectedEmail || email.toLowerCase() === expectedEmail) &&
    verifyPassword(password, storedHash);

  if (!valid) {
    const retryAfterSeconds = recordFailure(`login:${ip}`);
    // Non-enumerating error
    return NextResponse.json(
      { ok: false, error: "Invalid credentials or unauthorized access.", retryAfterSeconds },
      { status: 401 }
    );
  }

  clearFailures(`login:${ip}`);
  const response = NextResponse.json({
    ok: true,
    step: "mfa_verify",
    factors: [{ id: "owner-totp", type: "totp", friendlyName: "Authenticator" }],
  });
  response.cookies.set(pendingMfaCookieOptions().name, createPendingMfaToken(), pendingMfaCookieOptions());
  return response;
}
