import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { TEE_DEAL_CARDS } from "../lib/deals";
import { TEE_DEALS, TEE_DEAL_SWITCH, teeDealNote, teeDealTotal } from "../lib/tee-deal";
import { getApparelFieldErrors } from "../lib/validation";

/**
 * Gabe, 2026-11-28, on the 12-tee Black Friday deal: "Can you say all colors
 * for shirts in 12 shirt offer? No limit for the shirt color." and, asked
 * whether dark shirts stay at $130.32: "Same price, all colors". A dark tee's
 * white underbase is then a second screen at 12 pieces, under the regular
 * two-colour minimum of 24, so the deal has to carry it past that minimum.
 */
const [twelve, oneColor24] = TEE_DEALS;
// The deals are off (tests/tee-deals-ended.test.ts). Their rules are kept, and checked here as if on.
TEE_DEAL_SWITCH.open = true;


function order() {
  return {
    production: { needBy: "2026-12-21" },
    customer: { customerName: "Dana", email: "dana@example.com" },
    artwork: { file: {} },
  } as never;
}

function twelveTeeQuote(garmentColor: string) {
  return {
    specialOrder: false,
    specialOrderNotes: "",
    quantity: 12,
    totalQuantity: 12,
    printLocations: ["Front"],
    inkColors: "1 color",
    hasUnderbase: garmentColor !== "White",
    promo: twelve.id,
    garmentColor,
    catalogStyle: "16",
    sizeBreakdown: "S-2, M-4, L-4, XL-2",
  };
}

describe("the 12-tee deal takes every shirt color at one price", () => {
  it("a dark tee is not refused by the 24-piece two-color minimum", () => {
    for (const color of ["Black", "Navy", "Red"]) {
      const errors = getApparelFieldErrors(twelveTeeQuote(color), order(), 12, "2026-11-28");
      assert.equal(errors.quantity, undefined, color);
      assert.equal(errors.printLocations, undefined, color);
    }
  });

  it("the price stays $130.32 and the shop is told the underbase is free", () => {
    assert.equal(teeDealTotal(twelve), 130.32);
    assert.equal(twelve.maxInks, 1);
    assert.match(teeDealNote(twelve), /dark tee gets the white underbase at no charge/);
  });

  it("the deals card no longer says light only, and the 24-tee 1-color deal still does", () => {
    const card = TEE_DEAL_CARDS.find((d) => d.id === "tees-12-1color")!;
    assert.match(card.item, /any color/);
    assert.doesNotMatch(card.item, /light/);
    assert.equal(oneColor24.maxScreens, 1);
    assert.match(TEE_DEAL_CARDS.find((d) => d.id === "tees-24-1color")!.item, /light color/);
  });
});
