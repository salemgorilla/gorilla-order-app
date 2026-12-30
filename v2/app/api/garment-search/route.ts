import { NextResponse } from "next/server";

import { searchGarments } from "../../../lib/garment-search";
import { rateLimited, requestKey } from "../../../lib/rate-limit";

/**
 * The garment search behind "Is there something you didn't see?".
 *
 * Public, and answers with brand, style and name alone: never a price, and
 * never which supplier has it (lib/garment-search.ts).
 */
export async function GET(request: Request) {
  if (rateLimited("garment-search", requestKey(request), 120)) {
    return NextResponse.json(
      { results: [], more: false, error: "Too many searches. Wait a minute and try again." },
      { status: 429 }
    );
  }

  const query = new URL(request.url).searchParams.get("q") ?? "";
  return NextResponse.json(searchGarments(query), {
    headers: { "Cache-Control": "s-maxage=3600, stale-while-revalidate=86400" },
  });
}
