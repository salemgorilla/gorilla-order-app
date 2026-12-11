/**
 * THE GOOGLE ADS QUOTE CONVERSION SENDS A LABEL, NOTHING ELSE, AND NEVER THROWS.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, describe, it } from "node:test";

import {
  GOOGLE_ADS_ID,
  QUOTE_CONVERSION_SEND_TO,
  googleAdsBootstrapScript,
  sendQuoteConversion,
} from "../lib/google-ads";

const globals = globalThis as unknown as { window?: Record<string, unknown> };

afterEach(() => {
  delete globals.window;
});

describe("sendQuoteConversion", () => {
  it("sends one conversion carrying only the send_to label", () => {
    const calls: unknown[][] = [];
    globals.window = { gtag: (...args: unknown[]) => calls.push(args) };

    sendQuoteConversion();

    assert.deepEqual(calls, [["event", "conversion", { send_to: QUOTE_CONVERSION_SEND_TO }]]);
  });

  it("does nothing on the server, or when the tag is blocked", () => {
    assert.doesNotThrow(() => sendQuoteConversion());
    globals.window = {};
    assert.doesNotThrow(() => sendQuoteConversion());
  });

  it("swallows a tag that throws", () => {
    globals.window = {
      gtag: () => {
        throw new Error("blocked");
      },
    };
    assert.doesNotThrow(() => sendQuoteConversion());
  });
});

describe("wiring", () => {
  it("the label belongs to the account the tag configures", () => {
    assert.ok(QUOTE_CONVERSION_SEND_TO.startsWith(`${GOOGLE_ADS_ID}/`));
    assert.match(googleAdsBootstrapScript(), new RegExp(`gtag\\('config', '${GOOGLE_ADS_ID}'\\)`));
  });

  it("the page sends it only off the kiosk, for non-test, non-duplicate submits", () => {
    const page = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
    const at = page.indexOf("sendQuoteConversion();");
    assert.ok(at > 0, "page.tsx calls sendQuoteConversion");
    const guard = page.slice(Math.max(0, at - 400), at);
    assert.match(guard, /!kiosk\.enabled/);
    assert.match(guard, /!result\.duplicate/);
    assert.match(guard, /!isTestIdentity\(/);
    assert.ok(at > page.indexOf('name: "submit_ok"'), "sent after the accepted-submit event");
  });
});
