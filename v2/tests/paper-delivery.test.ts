import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  checkPaperDate,
  earliestPaperArrival,
  estimatePaperArrival,
  GROUND_DAYS,
  paperDateMessage,
  productionDays,
  transitDays,
} from "../lib/paper-delivery";
import { earliestNeedBy } from "../lib/turnaround";

/**
 * Gabe, 2026-12-15: tell the customer whether the paper order reaches them
 * by their date. 4over: 4 business days, 1 PM cutoff, ships from Moonachie
 * NJ; closed Dec 24 and 25. The shop places the order the next business day.
 */
const TUE = "2026-12-15";

describe("the arrival date", () => {
  it("business cards to Alabama by ground skip the Christmas closure", () => {
    const a = estimatePaperArrival({ productId: "business-cards", method: "ground", state: "AL", today: TUE });
    assert.deepEqual(a, { orderedOn: "2026-12-16", shipsOn: "2026-12-21", arrivesOn: "2026-12-28" });
  });

  it("next day air lands the day after it ships", () => {
    const a = estimatePaperArrival({ productId: "business-cards", method: "nextday", state: "AL", today: TUE });
    assert.equal(a?.arrivesOn, "2026-12-22");
  });

  it("booklets and calendars wait a day for the proof", () => {
    assert.equal(productionDays("booklets"), 5);
    assert.equal(productionDays("calendars"), 5);
    assert.equal(productionDays("flyers"), 4);
  });

  it("Alaska and Hawaii have no next day air", () => {
    assert.equal(transitDays("nextday", "AK"), null);
    assert.equal(transitDays("nextday", "HI"), null);
    assert.equal(transitDays("2day", "HI"), 3);
  });

  it("every state and DC has a ground band", () => {
    assert.equal(Object.keys(GROUND_DAYS).length, 51);
  });

  it("the date picker floor is the next-day-air arrival", () => {
    assert.equal(earliestPaperArrival(TUE), "2026-12-22");
    assert.equal(earliestNeedBy("paper", TUE), "2026-12-22");
  });
});

describe("does it make the date?", () => {
  it("on time", () => {
    const c = checkPaperDate({ productId: "postcards", deliveryMethod: "Ship", shipZip: "36104", method: "ground", needBy: "2026-12-30", today: TUE });
    assert.equal(c?.kind, "on-time");
  });

  it("late by ground, and names the speed that makes it", () => {
    const c = checkPaperDate({ productId: "postcards", deliveryMethod: "Ship", shipZip: "36104", method: "ground", needBy: "2026-12-23", today: TUE });
    assert.equal(c?.kind, "late");
    assert.ok(c?.kind === "late" && c.faster?.method === "2day");
    const m = paperDateMessage(c, { pickup: false, method: "ground", needBy: "2026-12-23", priceOf: () => "$24.33" });
    assert.equal(m?.ok, false);
    assert.match(String(m?.text), /2-day air \(\$24\.33\) gets it there by Wed, Dec 23/);
  });

  it("too soon for any speed says to call", () => {
    const c = checkPaperDate({ productId: "postcards", deliveryMethod: "Ship", shipZip: "36104", method: "ground", needBy: "2026-12-21", today: TUE });
    assert.ok(c?.kind === "late" && c.faster === null);
    assert.match(String(paperDateMessage(c, { pickup: false, method: "ground", needBy: "2026-12-21" })?.text), /Call or email us/);
  });

  it("pickup arrives at the shop by ground to Massachusetts", () => {
    const c = checkPaperDate({ productId: "business-cards", deliveryMethod: "Pickup", needBy: "2026-12-22", today: TUE });
    assert.equal(c?.kind, "on-time");
    assert.match(String(paperDateMessage(c, { pickup: true, method: "ground", needBy: "2026-12-22" })?.text), /Ready to pick up in Salem: about Tue, Dec 22/);
  });

  it("no ZIP yet: nothing to say", () => {
    assert.equal(checkPaperDate({ productId: "postcards", deliveryMethod: "Ship", shipZip: "", today: TUE }), null);
  });
});
