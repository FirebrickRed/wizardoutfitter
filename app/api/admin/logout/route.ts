import { NextResponse } from "next/server";
import { ADMIN_COOKIE } from "@/lib/admin-auth";

export async function POST(request: Request) {
  const res = NextResponse.redirect(new URL("/account", request.url), { status: 303 });
  res.cookies.delete(ADMIN_COOKIE);
  return res;
}
