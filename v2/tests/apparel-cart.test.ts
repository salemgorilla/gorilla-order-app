/**
 * The apparel cart — several garments in one quote.
 *
 * The first describe block is the load-bearing one: a ONE-LINE cart must
 * price exactly as the single-garment configurator does today, or the
 * committed price sheet and the audit driver stop describing the product.
 */
import { strict as assert } from "node:assert";
import { describe, test } from "node:test";

import {
  apparelCartRules,
  combinedTierQuantity,
  describeCartSaving,
  quoteApparelCart,
  type ApparelCartLine,
} from "../lib/apparel-cart";
import { calculateApparelPricing } from "../lib/apparel-pricing";

const FRONT_ONE_COLOR = {
  printLocations: ["Front"],
  inkColors: "1 color",
  hasUnderbase: false,
};

const line = (
  id: string,
  garmentUnitPrice: number,
  quantity: number
): ApparelCartLine => ({
  id,
  garmentLabel: `Garment ${id}`,
  colorName: "White",
  garmentUnitPrice,
  quantity,
});

describe("THE INVARIANT: one line prices exactly as today", () => {
  /**
   * 24 tees at a fixed $3.49 unit, front, one colour. Under the matrix
   * (6 Sep) that prints at the 24 row's 1c cell, $4.50 × 24 = $108, plus
   * one $25 screen: $216.76. A cart of one must not move it by a cent.
   *
   * RETAIL, 2026-11-11 (+3% on every print cell and the screen fee; the
   * $3.49 garment unit is an INPUT here, so it is not scaled): the 1c cell is
   * $4.64 × 24 = $111.36 and the screen $25.75, so $83.76 + $111.36 + $25.75
   * = $220.87. The old-book figures in the comments below carry their retail
   * value in the assertions.
   *
   * THE 2027 MATRIX, 2026-12-29: the 1c cell at 24 is $7.85, $8.09 retail, so
   * $83.76 + $194.16 + $25.75 = $303.67.
   */
  test("24 tees at $3.49 is $303.67, as one garment is ($297.16 old book)", () => {
    const cart = quoteApparelCart([line("a", 3.49, 24)], FRONT_ONE_COLOR);

    assert.equal(cart.total.toFixed(2), "303.67");
    assert.equal(cart.garmentTotal.toFixed(2), "83.76");
    assert.equal(cart.printTotal.toFixed(2), "194.16"); // 24 x $8.09 ($188.40 old book)
    assert.equal(cart.setupTotal.toFixed(2), "25.75"); // $25.00 old book
  });

  test("and matches the engine directly, across the whole grid", () => {
    // Not one example: every tier boundary, both ink counts, both
    // location counts. A cart of one IS the old flow.
    for (const quantity of [1, 23, 24, 49, 50, 99, 100, 249, 250]) {
      for (const inkColors of ["1 color", "3 colors"]) {
        for (const printLocations of [["Front"], ["Front", "Back"]]) {
          const spec = { printLocations, inkColors, hasUnderbase: false };
          const cart = quoteApparelCart([line("a", 4.1, quantity)], spec);
          const direct = calculateApparelPricing({
            quantity,
            garmentUnitPrice: 4.1,
            ...spec,
          });

          assert.equal(
            cart.total.toFixed(2),
            direct.total.toFixed(2),
            `${quantity} @ ${inkColors} ${printLocations.length}loc`
          );
        }
      }
    }
  });
});

describe("several garments, one run", () => {
  // Neither is a tee, so both print at the standard price. Tees beside other
  // garments have two: tests/tee-print-prices.test.ts.
  const twoLines = [line("crew", 3.49, 20), line("hoodie", 14.0, 20)];

  test("the print tier is read from the COMBINED count", () => {
    // 20 + 20 is a 40-piece run, tiered as one — the matrix's 24 row
    // ($7.85 old book, $8.09 retail), not two 12-row runs at $9.90 ($10.20).
    // This is what the press actually does.
    //
    // Never-pay-more (4 Sep) still rides it: the 48 row's minimum, 48 ×
    // $6.97 = $334.56, is dearer than 40 × $8.09 = $323.60, so the run stays
    // on its own tier this time.
    const cart = quoteApparelCart(twoLines, FRONT_ONE_COLOR);

    assert.equal(cart.quantity, 40);
    assert.equal(cart.printTierQuantity, 40);
    assert.equal(cart.printUnitPrice.toFixed(2), "8.09");
    assert.equal(cart.printTotal.toFixed(2), "323.60");
  });

  test("setup is charged ONCE — the same screens print both", () => {
    const cart = quoteApparelCart(twoLines, FRONT_ONE_COLOR);

    assert.equal(apparelCartRules.shareSetupAcrossLines, true);
    assert.equal(cart.setupTotal.toFixed(2), "25.75"); // $25.00 old book
  });

  test("each line keeps its own garment total", () => {
    const cart = quoteApparelCart(twoLines, FRONT_ONE_COLOR);

    assert.equal(cart.lines[0].garmentTotal.toFixed(2), "69.80");
    assert.equal(cart.lines[1].garmentTotal.toFixed(2), "280.00");
    assert.equal(cart.garmentTotal.toFixed(2), "349.80");
  });

  test("the grand total is the three parts, to the cent", () => {
    const cart = quoteApparelCart(twoLines, FRONT_ONE_COLOR);

    // $349.80 garments (inputs, not scaled) + $185.60 print + $25.75 setup.
    // Was $554.80 in the old book ($349.80 + $180.00 + $25.00), and $614.80
    // while the print sat at the 40-piece figure — see the tier test above.
    assert.equal(cart.total.toFixed(2), "699.15");
    assert.equal(
      (cart.garmentTotal + cart.printTotal + cart.setupTotal).toFixed(2),
      cart.total.toFixed(2)
    );
  });

  test("ordering together beats ordering separately", () => {
    // The reason the cart exists, as arithmetic: separately, each 20-piece
    // run pays its own screens and its own (24-piece, never-pay-more) print
    // figure; together they reach the 50-piece rate and burn one set.
    // The saving was $105.00 before never-pay-more softened the separate
    // runs' cliff; it was $75.50, then $61.00 in the old book and is $62.87
    // at retail, and still the whole point.
    const together = quoteApparelCart(twoLines, FRONT_ONE_COLOR).total;
    const apart =
      quoteApparelCart([twoLines[0]], FRONT_ONE_COLOR).total +
      quoteApparelCart([twoLines[1]], FRONT_ONE_COLOR).total;

    assert.ok(together < apart, `${together} should beat ${apart}`);
    // Apart, each 20-piece run prints at the 24 row's minimum (never pay
    // more) and burns its own screen: $624.02 against $561.15 together
    // ($615.80 against $554.80 in the old book).
    assert.equal((apart - together).toFixed(2), "90.47");
  });

  test("the saving is named for the screen, not left implied", () => {
    assert.match(
      describeCartSaving(quoteApparelCart(twoLines, FRONT_ONE_COLOR)) ?? "",
      /One set of screens covers all 2 garments/
    );
  });

  test("a single-line cart claims no saving", () => {
    assert.equal(
      describeCartSaving(quoteApparelCart([line("a", 3.49, 24)], FRONT_ONE_COLOR)),
      null
    );
  });
});

describe("empty and edge carts", () => {
  test("an empty cart is ZERO — no phantom shirt, no screens", () => {
    /**
     * This test found a real defect. The pricing engine floors quantity at
     * 1 (so a real order never divides by zero), which meant an empty cart
     * quoted one shirt's print rate plus a full set of screens: $33 for an
     * order containing nothing. Nothing ordered is nothing owed.
     */
    const cart = quoteApparelCart([], FRONT_ONE_COLOR);

    assert.equal(cart.quantity, 0);
    assert.equal(cart.total, 0);
    assert.equal(cart.setupTotal, 0);
    assert.equal(cart.printTotal, 0);
    assert.equal(cart.unitPrice, 0);
    assert.equal(cart.lines.length, 0);
  });

  test("a cart of only zero-quantity lines is also zero", () => {
    const cart = quoteApparelCart(
      [line("a", 3.49, 0), line("b", 14, 0)],
      FRONT_ONE_COLOR
    );

    assert.equal(cart.total, 0);
  });

  test("zero-quantity lines drop out rather than distorting the tier", () => {
    const cart = quoteApparelCart(
      [line("a", 3.49, 24), line("b", 14, 0)],
      FRONT_ONE_COLOR
    );

    assert.equal(cart.lines.length, 1);
    assert.equal(cart.quantity, 24);
    assert.equal(cart.total.toFixed(2), "303.67"); // $297.16 old book
  });

  test("the next tier is named so the screen can offer it", () => {
    assert.equal(combinedTierQuantity(quoteApparelCart([line("a", 4, 40)], FRONT_ONE_COLOR)), 48);
    assert.equal(combinedTierQuantity(quoteApparelCart([line("a", 4, 400)], FRONT_ONE_COLOR)), 840);
    assert.equal(combinedTierQuantity(quoteApparelCart([line("a", 4, 6000)], FRONT_ONE_COLOR)), null);
  });
});
