import { createHmac, timingSafeEqual } from "node:crypto";

import { getAdminSecret } from "./admin-auth";

/**
 * The production page's sign-in: the shop's ADMIN_SECRET, not the kiosk PIN.
 *
 * The kiosk PIN is four digits on a machine in the lobby, and its own route
 * says what it guards: "staff mode does not expose ... other customers'
 * orders". The production page exposes exactly that — every customer's name,
 * email, phone and print files — so it sits behind the long secret that
 * already guards the routes that spend money or send mail.
 *
 * After one correct entry the browser holds a signed cookie for 12 hours, so
 * the secret is typed once a shift, not once a page.
 *
 * The cookie is `<expiry ms>.<HMAC-SHA256(secret, "production:" + expiry)>`.
 * Changing ADMIN_SECRET signs everyone out, which is what rotating it is for.
 */

export const PRODUCTION_COOKIE = "gp_production";
export const PRODUCTION_SESSION_MS = 12 * 60 * 60 * 1000;

function sign(expiresAt: number, secret: string): string {
  return createHmac("sha256", secret).update(`production:${expiresAt}`).digest("hex");
}

export function createProductionSession(
  now = Date.now(),
  secret = getAdminSecret()
): { value: string; expiresAt: number } | null {
  if (!secret) return null;
  const expiresAt = now + PRODUCTION_SESSION_MS;
  return { value: `${expiresAt}.${sign(expiresAt, secret)}`, expiresAt };
}

export function isProductionSessionValid(
  cookieValue: string | undefined | null,
  now = Date.now(),
  secret = getAdminSecret()
): boolean {
  if (!secret || !cookieValue) return false;

  const [expiresRaw, signature] = cookieValue.split(".");
  const expiresAt = Number(expiresRaw);

  if (!Number.isFinite(expiresAt) || expiresAt <= now || !signature) return false;
  // A cookie that claims to outlive a full session was not issued here.
  if (expiresAt > now + PRODUCTION_SESSION_MS) return false;

  const expected = Buffer.from(sign(expiresAt, secret), "utf8");
  const provided = Buffer.from(signature, "utf8");

  return expected.length === provided.length && timingSafeEqual(expected, provided);
}
