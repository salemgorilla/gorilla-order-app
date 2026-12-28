import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { themeStylesheet } from "../lib/season";
import { SNOWMAN_PIECES, springClock } from "../lib/spring";

/** The Snow Day snowman (Gabe, 2026-12-28). Every instant is explicit. */
const at = (iso: string) => springClock(new Date(iso));

describe("the days to spring", () => {
  it("77 on the first day of the theme, 42 on the last", () => {
    assert.equal(at("2027-01-02T17:00:00Z").days, 77);
    assert.equal(at("2027-01-04T17:00:00Z").days, 75);
    assert.equal(at("2027-02-06T17:00:00Z").days, 42);
  });
  it("turns over at midnight in Salem, not UTC", () => {
    assert.equal(at("2027-01-05T04:59:59Z").days, 75);
    assert.equal(at("2027-01-05T05:00:00Z").days, 74);
  });
  it("counts the leap day", () => {
    assert.equal(at("2028-01-04T17:00:00Z").days, 76);
  });
  it("reaches zero on the day, then looks to next year", () => {
    assert.equal(at("2027-03-20T17:00:00Z").days, 0);
    assert.equal(at("2027-03-21T17:00:00Z").days, 365);
  });
});

describe("the snowman", () => {
  it("goes up in order each minute and stands finished before he starts again", () => {
    const start = Date.parse("2027-01-10T17:00:00Z");
    const seen = Array.from({ length: 61 }, (_, s) => springClock(new Date(start + s * 1000)).pieces);
    assert.equal(seen[0], 1);
    for (let s = 1; s < 60; s++) assert.ok(seen[s] - seen[s - 1] === 0 || seen[s] - seen[s - 1] === 1, `second ${s}`);
    assert.ok(seen.filter((n) => n === SNOWMAN_PIECES.length).length >= 15);
    assert.equal(seen[60], 1);
  });
  it("shows for Snow Day and no other theme, and takes no taps", () => {
    assert.deepEqual(themeStylesheet().match(/html\[data-theme="[^"]+"\] \.snowman\{/g), [
      'html[data-theme="snow-day"] .snowman{',
    ]);
    const src = readFileSync(new URL("../components/SpringSnowman.tsx", import.meta.url), "utf8");
    assert.match(src, /aria-hidden="true" className="snowman pointer-events-none"/);
  });
});

describe("half a heavy fall on a phone", () => {
  it("New Year's keeps its 18, Snow Day 13, light falls are left alone", () => {
    const phone = themeStylesheet().split("\n").filter((l) => l.startsWith("@media (max-width:639px)"));
    assert.equal(phone.length, 2);
    assert.match(phone[0], /new-year.*nth-child\(n\+19\)/);
    assert.match(phone[1], /snow-day.*nth-child\(n\+14\)/);
  });
});
