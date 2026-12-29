import { NextResponse } from "next/server";

import { adminSecretMatches, isAdminSecretConfigured } from "../../../../lib/admin-auth";
import {
  createProductionSession,
  PRODUCTION_COOKIE,
  PRODUCTION_SESSION_MS,
} from "../../../../lib/production-session";
import { rateLimited, requestKey } from "../../../../lib/rate-limit";

export const dynamic = "force-dynamic";

/**
 * Sign in to the production page with the shop's ADMIN_SECRET.
 * See lib/production-session.ts for why it is not the kiosk PIN.
 * Five wrong tries a minute per address, the same speed bump the PIN has.
 */
export async function POST(request: Request) {
  if (!isAdminSecretConfigured()) {
    return NextResponse.json(
      { ok: false, message: "The production page is off: ADMIN_SECRET is not set." },
      { status: 503 }
    );
  }

  if (rateLimited("production-login", requestKey(request), 5)) {
    return NextResponse.json(
      { ok: false, message: "Too many tries. Wait a minute and try again." },
      { status: 429 }
    );
  }

  let secret = "";
  try {
    const body = (await request.json()) as { secret?: unknown };
    secret = typeof body.secret === "string" ? body.secret : "";
  } catch {
    // Treated as a wrong answer below.
  }

  if (!adminSecretMatches(secret)) {
    return NextResponse.json({ ok: false, message: "That's not it." }, { status: 401 });
  }

  const session = createProductionSession();
  if (!session) {
    return NextResponse.json({ ok: false, message: "Could not sign in." }, { status: 503 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(PRODUCTION_COOKIE, session.value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: Math.floor(PRODUCTION_SESSION_MS / 1000),
  });
  return response;
}

/** Sign out. */
export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(PRODUCTION_COOKIE, "", { path: "/", maxAge: 0 });
  return response;
}
