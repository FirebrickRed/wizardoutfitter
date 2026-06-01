import "server-only";

import { cookies } from "next/headers";

export const ADMIN_COOKIE = "wo_admin";

/**
 * Single-admin gate (pre-alpha). The login cookie holds the admin password
 * (httpOnly, so not readable by client JS) and is compared server-side. Forging
 * it requires knowing the password, so this is secure enough for one admin.
 * Replace with real auth + roles when accounts land.
 */
export async function isAdmin(): Promise<boolean> {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false;
  const store = await cookies();
  return store.get(ADMIN_COOKIE)?.value === expected;
}
