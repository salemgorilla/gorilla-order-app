import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * 2026-12-07: the counter kiosk's art upload QR said "not switched on for
 * this deployment" on the live site, while customers' artwork was landing in
 * the same blob store. The phone hand-off and drop-off routes still gated on
 * BLOB_READ_WRITE_TOKEN, which a store connected over OIDC never has
 * (lib/blob-health.ts). They now ask the same question the upload route does.
 */
for (const file of [
  "app/api/handoff/route.ts",
  "app/api/dropoff/files/route.ts",
  "app/api/dropoff/done/route.ts",
]) {
  test(`${file} does not switch itself off for a missing static token`, () => {
    const src = readFileSync(file, "utf8");
    assert.doesNotMatch(src, /if \(!process\.env\.BLOB_READ_WRITE_TOKEN\)/);
    assert.match(src, /readClientUploadsReady\(\)/);
  });
}
