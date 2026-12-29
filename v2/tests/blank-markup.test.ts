/**
 * THE BLANK SELLS AT COST x PRINTAVO'S COLUMN.
 *
 * Gabe, 2026-12-29, shown that Printavo reads 150 as cost x 1.5 while the
 * app charged cost x 2.5: "Match Printavo, x 1.5". This pins the multiple
 * itself, on the real quote that settled it, and that the rules around the
 * blank kept working: the run size the print is charged at did not move.
 */
import { strict as assert } from "node:assert";
import { describe, test } from "node:test";

import { calculateApparelPricing } from "../lib/apparel-pricing";
import { apparelPricingConfig, garmentMarkupKey } from "../lib/apparel-pricing-config";
import { catalogSizePrices } from "../lib/ss-activewear";

const cents = (n: number) => Math.round(n * 100 + 1e-6) / 100;

describe("the blank's markup matches Printavo", () => {
  test("150, 140 and 130 are x 1.5, x 1.4 and x 1.3, and nothing else", () => {
    assert.deepEqual(
      [...new Set(apparelPricingConfig.tiers.map((t) => garmentMarkupKey(t.garmentMarkup)))].sort(),
      ["130", "140", "150"]
    );
    // Printavo billed a $6.08 hat at 140 as $8.51. The app adds its 3%.
    assert.equal(cents(6.08 * 1.4), 8.51);
    assert.equal(catalogSizePrices(6.08).priceByMarkup["140"], cents(6.08 * 1.4 * 1.03));
    assert.equal(catalogSizePrices(10).markedUpPrice, 15.45);
  });

  test("a run costs one blank cost a piece less, and nothing else moved", () => {
    // Every tier's blank fell by the same amount, so the never-pay-more
    // comparison with the next price break comes out as it did. At a count
    // where two breaks are within a cent a piece of each other, rounding can
    // pick the other one, which is why this allows a cent a piece.
    for (const cost of [2.49, 4.19, 9.6]) {
      const at = (extra: number) => ({
        "150": cents(cost * (1.5 + extra) * 1.03),
        "140": cents(cost * (1.4 + extra) * 1.03),
        "130": cents(cost * (1.3 + extra) * 1.03),
      });
      for (let quantity = 1; quantity <= 900; quantity += 1) {
        for (const inkColors of ["1 color", "3 colors"]) {
          const price = (garmentPriceByMarkup: Record<string, number>) =>
            calculateApparelPricing({
              quantity,
              garmentPriceByMarkup,
              printLocations: ["Front"],
              inkColors,
              hasUnderbase: true,
            });
          const now = price(at(0));
          const before = price(at(1));
          const drop = before.total - now.total;
          assert.ok(
            Math.abs(drop - cost * 1.03 * quantity) <= 0.0101 * quantity,
            `${quantity} at $${cost}: fell $${drop.toFixed(2)}`
          );
          assert.equal(now.setupTotal, before.setupTotal);
        }
      }
    }
  });
});
