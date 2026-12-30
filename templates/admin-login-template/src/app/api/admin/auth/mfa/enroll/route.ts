import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  ADMIN_PENDING_COOKIE_NAME,
  buildOtpauthUri,
  verifyPendingMfaToken,
} from "@/lib/admin-auth";

/** Shows the configured authenticator secret so it can be scanned once into an authenticator app. */
export async function POST() {
  const jar = await cookies();
  if (!verifyPendingMfaToken(jar.get(ADMIN_PENDING_COOKIE_NAME)?.value)) {
    return NextResponse.json({ ok: false, error: "Verify owner credentials first." }, { status: 401 });
  }
  const secret = process.env.ADMIN_TOTP_SECRET;
  if (!secret) {
    return NextResponse.json({ ok: false, error: "Owner MFA is not configured." }, { status: 503 });
  }
  return NextResponse.json({
    ok: true,
    factorId: "owner-totp",
    secret,
    otpauthUri: buildOtpauthUri(secret),
    // Optional: install `qrcode` and return a data URL:
    // qrCode: await QRCode.toDataURL(buildOtpauthUri(secret)),
  });
}
