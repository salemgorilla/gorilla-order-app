import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { newYearClock } from "../lib/new-year";
import { themeStylesheet } from "../lib/season";

/** The New Year's countdown (Gabe, 2026-12-28). Every instant is explicit. */
const at = (iso: string) => newYearClock(new Date(iso));

describe("the countdown runs to midnight in Salem", () => {
  it("days out", () => {
    // 1:42:11 PM in Salem on the 28th.
    const c = at("2026-12-28T18:42:11Z");
    assert.deepEqual([c.year, c.landed, c.days, c.time], [2027, false, 3, "10:17:49"]);
  });
  it("is still counting at midnight UTC, five hours early", () => {
    const c = at("2027-01-01T00:00:00Z");
    assert.deepEqual([c.year, c.landed, c.days, c.time], [2027, false, 0, "05:00:00"]);
  });
  it("the last second, then the new year", () => {
    assert.equal(at("2027-01-01T04:59:59Z").time, "00:00:01");
    const c = at("2027-01-01T05:00:00Z");
    assert.deepEqual([c.year, c.landed, c.drop], [2027, true, 1]);
  });
});

describe("the ball", () => {
  it("starts each minute at the top and only ever goes down", () => {
    const start = Date.parse("2027-01-01T04:59:00Z");
    let last = -1;
    for (let s = 0; s < 60; s++) {
      const { drop } = newYearClock(new Date(start + s * 1000));
      if (s === 0) assert.equal(drop, 0);
      assert.ok(drop > last && drop < 1, `second ${s}`);
      last = drop;
    }
  });
  it("shows for New Year's and no other theme, and takes no taps", () => {
    assert.deepEqual(themeStylesheet().match(/html\[data-theme="[^"]+"\] \.new-year\{/g), [
      'html[data-theme="new-year"] .new-year{',
    ]);
    const src = readFileSync(new URL("../components/NewYearBall.tsx", import.meta.url), "utf8");
    assert.match(src, /aria-hidden="true"\s+className="new-year pointer-events-none"/);
  });
});
