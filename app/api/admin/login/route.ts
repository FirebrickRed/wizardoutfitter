import { NextResponse } from "next/server";
import { ADMIN_COOKIE } from "@/lib/admin-auth";

export async function POST(request: Request) {
  const form = await request.formData();
  const password = String(form.get("password") ?? "");
  const expected = process.env.ADMIN_PASSWORD;

  // Return to the page the form came from (relative paths only — no open redirect).
  const requested = String(form.get("next") ?? "/account/review");
  const next = requested.startsWith("/") && !requested.startsWith("//") ? requested : "/account/review";

  if (!expected || password !== expected) {
    return NextResponse.redirect(new URL(`${next}?error=1`, request.url), { status: 303 });
  }

  const res = NextResponse.redirect(new URL(next, request.url), { status: 303 });
  res.cookies.set(ADMIN_COOKIE, expected, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 8, // 8 hours
  });
  return res;
}
