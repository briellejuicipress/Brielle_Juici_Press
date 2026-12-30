import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  ADMIN_PENDING_COOKIE_NAME,
} from "@/lib/admin-auth";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_COOKIE_NAME, "", { maxAge: 0, path: "/" });
  response.cookies.set(ADMIN_PENDING_COOKIE_NAME, "", { maxAge: 0, path: "/" });
  return response;
}
