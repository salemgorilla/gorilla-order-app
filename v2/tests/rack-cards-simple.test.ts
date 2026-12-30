/**
 * Rack cards, done the business card way (Gabe, 2026-12-15): his two price
 * sheets, 3.5 x 8.5 in and 4 x 9 in, 16 pt, UV coated, full color both sides.
 * The customer picks a size, a quantity and printed or blank on back.
 *
 * Retail is what the customer sees; cost and margin are shop-only. A shown
 * price never bills: paper raises no payment link.
 */

import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  DOUBLE_SIDED,
  RACK_CARD_SIZE,
  RACK_CARD_SIZE_LARGE,
  RACK_CARD_STOCK,
  SINGLE_SIDED,
  defaultPaperSpec,
  paperProductById,
  paperSidesChoices,
  paperSidesSamePrice,
  validatePaperSpec,
  type PaperSpec,
} from "../lib/paper";
import { paperSellPrice } from "../lib/paper-pricing";
import {
  paperRetailPrices,
  rackCardLargeSheet,
  rackCardSheet,
} from "../lib/paper-pricing-config";
import { paperShopCostLines } from "../lib/paper-shop-costs";
import { paperProducts } from "../lib/paper";

const rack = paperProductById("rack-cards")!;
const spec = (
  size: string,
  quantity: number,
  sides: PaperSpec["sides"] = DOUBLE_SIDED
): PaperSpec => ({
  ...defaultPaperSpec("rack-cards"),
  size,
  quantity,
  sides,
});

describe("rack cards offer Gabe's two sizes in one stock", () => {
  test("two sizes, one stock, the sheet's run sizes", () => {
    assert.deepEqual(rack.sizes.map((s) => s.label), [RACK_CARD_SIZE, RACK_CARD_SIZE_LARGE]);
    assert.deepEqual(rack.stocks, [RACK_CARD_STOCK]);
    assert.deepEqual(
      rack.quantities,
      rackCardLargeSheet.map((r) => r.quantity),
      "every run size on the 4 x 9 sheet, 25 to 80,000"
    );
    assert.deepEqual(rack.finishing, []);
  });

  test("both sizes are valid, the old stocks are not", () => {
    assert.deepEqual(validatePaperSpec(spec(RACK_CARD_SIZE, 25)), {});
    assert.deepEqual(validatePaperSpec(spec(RACK_CARD_SIZE_LARGE, 1000)), {});
    assert.ok(validatePaperSpec({ ...spec(RACK_CARD_SIZE, 25), stock: "14pt Gloss" }).stock);
    assert.ok(validatePaperSpec(spec(RACK_CARD_SIZE, 90000)).quantity);
  });
});

describe("rack card prices are the sheets, exactly", () => {
  for (const [size, sheet] of [
    [RACK_CARD_SIZE, rackCardSheet],
    [RACK_CARD_SIZE_LARGE, rackCardLargeSheet],
  ] as const) {
    test(`${size}: every run size shows its sheet retail, printed or blank on back`, () => {
      for (const row of sheet) assert.ok(rack.quantities.includes(row.quantity), String(row.quantity));
      for (const row of sheet) {
        assert.equal(paperSellPrice(spec(size, row.quantity, DOUBLE_SIDED)), row.retail);
        assert.equal(paperSellPrice(spec(size, row.quantity, SINGLE_SIDED)), row.retail);
        assert.ok(row.retail > row.costTotal);
      }
    });
  }

  test("spot check: twice the cost on Gabe's sheets", () => {
    assert.equal(paperSellPrice(spec(RACK_CARD_SIZE, 25)), 34.64);
    assert.equal(paperSellPrice(spec(RACK_CARD_SIZE, 1000)), 135.84);
    assert.equal(paperSellPrice(spec(RACK_CARD_SIZE_LARGE, 25)), 38.64);
    assert.equal(paperSellPrice(spec(RACK_CARD_SIZE_LARGE, 1000)), 206.28);
    assert.equal(paperSellPrice(spec(RACK_CARD_SIZE, 5000)), 351.36);
    assert.equal(paperSellPrice(spec(RACK_CARD_SIZE_LARGE, 5000)), 509.64);
  });

  test("3.5 x 8.5 at 80,000 is off the sheet, so a hand quote, not a guessed price", () => {
    assert.equal(paperSellPrice(spec(RACK_CARD_SIZE, 80000)), null);
    assert.equal(paperSellPrice(spec(RACK_CARD_SIZE, 75000)), 4720.28);
    assert.equal(paperSellPrice(spec(RACK_CARD_SIZE_LARGE, 80000)), 7499.22);
  });

  test("4 x 9 at 100 is the sheet's price, kept as the supplier charges it", () => {
    assert.equal(paperSellPrice(spec(RACK_CARD_SIZE_LARGE, 100)), 107.38);
  });

  test("cost and margin go in the shop-only lines", () => {
    const lines = paperShopCostLines(spec(RACK_CARD_SIZE_LARGE, 500)).join("\n");
    assert.match(lines, /89\.29/);
  });
});

describe("every priced key names a real product, size and stock", () => {
  test("a typo in a sheet prefix would leave an option unpriced, so catch it", () => {
    for (const key of Object.keys(paperRetailPrices)) {
      const [id, size, stock, sides] = key.split("|");
      const product = paperProducts.find((p) => p.id === id);
      assert.ok(product, key);
      assert.ok(product.sizes.some((s) => s.label === size), key);
      assert.ok(product.stocks.includes(stock), key);
      assert.ok(sides === SINGLE_SIDED || sides === DOUBLE_SIDED, key);
    }
  });
});

describe("blank on back for rack cards", () => {
  test("offered as printed or blank on back, same price", () => {
    assert.deepEqual(paperSidesChoices("rack-cards"), [
      { sides: DOUBLE_SIDED, label: "Printed on back" },
      { sides: SINGLE_SIDED, label: "Blank on back" },
    ]);
    assert.equal(paperSidesSamePrice("rack-cards"), true);
    assert.equal(paperSidesSamePrice("envelopes"), false);
  });
});
