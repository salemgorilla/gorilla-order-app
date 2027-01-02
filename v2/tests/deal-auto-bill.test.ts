/**
 * THE BLACK FRIDAY DEALS PAY IN FULL AT CHECKOUT (lib/auto-bill.ts).
 *
 * Gabe, 2026-11-23: "they can pay in full at checkout with any of these
 * Black Friday deals. As well as the 50 hoody deal." A deal takes a card only
 * at its own fixed price, worked out on the server, on the same rules as
 * stickers: no kiosk, no special order, a Printavo quote, under the ceiling.
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  decideDealAutoBill,
  dealServerTotal,
  isFixedPriceDealOrder,
  shopPaymentNote,
} from "../lib/auto-bill";
import { HOODIE_SPECIAL } from "../lib/hoodie-special";
import { TEE_DEAL_SWITCH } from "../lib/tee-deal";

// The deals are off (tests/tee-deals-ended.test.ts). Their rules are kept, and checked here as if on.
TEE_DEAL_SWITCH.open = true;

const teeOrder = (product: Record<string, unknown> = {}, pricing: Record<string, unknown> = {}) => ({
  product: {
    type: "T-Shirts & Apparel",
    promo: "tees-24-2c",
    quantity: 24,
    garmentColor: "Navy",
    printLocations: ["Front"],
    inkColors: "1 color",
    sizeBreakdown: "M-12, L-12",
    supplier: { catalogStyle: "16" },
    ...product,
  },
  pricing: { promo: "tees-24-2c", unitPrice: 11.01, total: 264.24, setupTotal: 0, ...pricing },
});

const hoodieOrder = (product: Record<string, unknown> = {}, pricing: Record<string, unknown> = {}) => ({
  product: {
    type: "T-Shirts & Apparel",
    promo: "hoodie-50",
    quantity: 50,
    garmentColor: "Black",
    printLocations: ["Front", "Back"],
    inkColors: "Front 2 colors · Back 1 color",
    ...product,
  },
  pricing: { unitPrice: 23, total: 1150, ...pricing },
});

const open = "2026-11-25";
const decide = (order: Record<string, unknown>, extra: Partial<Parameters<typeof decideDealAutoBill>[0]> = {}) =>
  decideDealAutoBill({ order, kioskSession: false, printavoCreated: true, today: open, ...extra });

describe("which orders are deals", () => {
  test("the tee deals and the hoodie special, nothing else", () => {
    assert.equal(isFixedPriceDealOrder(teeOrder()), true);
    assert.equal(isFixedPriceDealOrder(hoodieOrder()), true);
    assert.equal(isFixedPriceDealOrder(teeOrder({ promo: "" })), false);
    assert.equal(isFixedPriceDealOrder({ product: { type: "Custom Stickers" } }), false);
  });

  test("the server works out the deal's total itself", () => {
    assert.equal(dealServerTotal(teeOrder()), 264.24);
    assert.equal(dealServerTotal(teeOrder({ promo: "tees-12-1c" })), 130.32);
    assert.equal(dealServerTotal(hoodieOrder()), 1150);
    assert.equal(dealServerTotal(hoodieOrder({ printLocations: ["Front"], quantity: 60 })), 1260);
  });
});

describe("a deal that fits pays in full", () => {
  test("tee deal", () => {
    assert.deepEqual(decide(teeOrder()), {
      bill: true,
      deposit: false,
      reason: "fixed deal price, paid in full up front",
    });
  });
  test("hoodie special", () => {
    assert.equal(decide(hoodieOrder()).bill, true);
    assert.equal(decide(hoodieOrder()).deposit, false);
  });
  test("a deal is never a deposit, however big (Gabe, 2026-11-24: 100% up front)", () => {
    // Big specials go to a regular quote since 2026-12-29 (the regular price
    // is lower), so the size is let through here to test the deposit rule.
    const original = HOODIE_SPECIAL.regularIsLowerFrom;
    try {
      HOODIE_SPECIAL.regularIsLowerFrom = null;
      const big = hoodieOrder({ quantity: 200 }, { total: 4600 });
      assert.deepEqual(
        { bill: decide(big).bill, deposit: decide(big).deposit },
        { bill: true, deposit: false }
      );
    } finally {
      HOODIE_SPECIAL.regularIsLowerFrom = original;
    }
    for (const order of [teeOrder(), teeOrder({ promo: "tees-12-1c", quantity: 12, garmentColor: "White", sizeBreakdown: "M-6, L-6", supplier: { catalogStyle: "16" } }, { promo: "tees-12-1c", unitPrice: 10.86, total: 130.32 }), hoodieOrder()]) {
      assert.equal(decide(order).deposit, false);
    }
  });
});

describe("what never takes a card", () => {
  test("a price that is not the deal's", () => {
    assert.equal(decide(teeOrder({}, { total: 200 })).bill, false);
    assert.equal(decide(teeOrder({}, { unitPrice: 9 })).bill, false);
    assert.equal(decide(hoodieOrder({}, { total: 100 })).bill, false);
  });
  test("an order that does not fit the deal", () => {
    assert.equal(decide(teeOrder({ inkColors: "2 colors" })).bill, false); // 2 inks on a dark tee
    assert.equal(decide(teeOrder({ sizeBreakdown: "M-24, L-1" })).bill, false);
    assert.equal(decide(teeOrder({ supplier: { catalogStyle: "39" } })).bill, false);
    assert.equal(decide(hoodieOrder({ quantity: 40 }, { total: 1320 })).bill, false);
  });
  test("the counter, a special order, no Printavo quote", () => {
    assert.equal(decide(teeOrder(), { kioskSession: true }).bill, false);
    assert.equal(decide(teeOrder({ specialOrder: true })).bill, false);
    assert.equal(decide(teeOrder(), { printavoCreated: false }).bill, false);
  });
  // No end date since 2026-12-01 (Gabe: "The special does not end today"):
  // the special bills on any day. Give it a date and it stops the day after.
  test("the hoodie special bills past December 1 while it has no end date", () => {
    assert.equal(HOODIE_SPECIAL.lastDay, null);
    assert.equal(decide(hoodieOrder(), { today: "2026-12-02" }).bill, true);
  });
  test("the hoodie special after its last day, when it has one", () => {
    const original = HOODIE_SPECIAL.lastDay;
    try {
      HOODIE_SPECIAL.lastDay = "2026-12-01";
      assert.equal(decide(hoodieOrder(), { today: "2026-12-01" }).bill, true);
      assert.equal(decide(hoodieOrder(), { today: "2026-12-02" }).bill, false);
    } finally {
      HOODIE_SPECIAL.lastDay = original;
    }
  });
  test("an ordinary apparel quote", () => {
    assert.equal(decide(teeOrder({ promo: "" })).bill, false);
  });
});

describe("the shop's email", () => {
  test("says a deal was charged, or why not", () => {
    const order = teeOrder();
    assert.match(
      shopPaymentNote({ order, signs: null, stickers: null, deal: decide(order) })!,
      /Charged automatically/
    );
    const kiosk = decide(order, { kioskSession: true });
    assert.match(shopPaymentNote({ order, signs: null, stickers: null, deal: kiosk })!, /NOT charged/);
  });
});
