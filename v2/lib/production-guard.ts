import { cookies } from "next/headers";

import { isProductionSessionValid, PRODUCTION_COOKIE } from "./production-session";

/** True when this request carries a live production-page session. */
export async function hasProductionSession(): Promise<boolean> {
  const jar = await cookies();
  return isProductionSessionValid(jar.get(PRODUCTION_COOKIE)?.value);
}
