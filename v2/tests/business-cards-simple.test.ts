/**
 * Business cards, made "really simple" (Gabe, 2026-12-15): US standard size,
 * 16 pt, UV coated, in the quantities on his price sheet. The customer picks
 * only a quantity and single or double sided.
 *
 * Prices are Gabe's own sheet: retail is what the customer sees, cost and
 * margin are shop-only. A shown price never bills: paper raises no payment
 * link.
 */

import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  BUSINESS_CARD_SIZE,
  BUSINESS_CARD_STOCK,
  DOUBLE_SIDED,
  SINGLE_SIDED,
  defaultPaperSpec,
  paperProductById,
  paperSidesChoices,
  validatePaperSpec,
  type PaperSpec,
} from "../lib/paper";
import {
  describePaperSpecWithPrice,
  paperCostKey,
  paperSellPrice,
  priceForPaper,
} from "../lib/paper-pricing";
import {
  businessCardSheet,
  paperPricingConfig,
  paperRetailPrices,
} from "../lib/paper-pricing-config";
import { paperShopCostLines } from "../lib/paper-shop-costs";

const cards = paperProductById("business-cards")!;

describe("business cards offer one standard spec", () => {
  test("US standard size, 16 pt UV coated, no finishing extras", () => {
    assert.deepEqual(cards.sizes.map((s) => s.label), [BUSINESS_CARD_SIZE]);
    assert.equal(cards.sizes[0].widthInches, 3.5);
    assert.equal(cards.sizes[0].heightInches, 2);
    assert.deepEqual(cards.stocks, [BUSINESS_CARD_STOCK]);
    assert.deepEqual(cards.finishing, []);
  });

  test("quantities are the ones on Gabe's sheet only", () => {
    assert.deepEqual(cards.quantities, [25, 50, 100, 250, 500, 1000, 2500]);
    for (const quantity of [10, 750, 5000, 10000]) {
      assert.ok(validatePaperSpec({ ...defaultPaperSpec("business-cards"), quantity }).quantity);
    }
  });

  test("the default spec is valid, so a customer only has to pick a quantity", () => {
    assert.deepEqual(validatePaperSpec(defaultPaperSpec("business-cards")), {});
  });

  test("an old stock or size from before the change is refused", () => {
    assert.ok(validatePaperSpec({ ...defaultPaperSpec("business-cards"), stock: "14pt Matte" }).stock);
    assert.ok(validatePaperSpec({ ...defaultPaperSpec("business-cards"), size: '3.5" x 2"' }).size);
  });
});

describe("the retail price table", () => {
  test("has exactly one entry per quantity and side, and every key matches a real spec", () => {
    const expected = cards.quantities.flatMap((quantity) =>
      ([SINGLE_SIDED, DOUBLE_SIDED] as const).map((sides) =>
        paperCostKey({ ...defaultPaperSpec("business-cards"), quantity, sides })
      )
    );
    const businessCardKeys = Object.keys(paperRetailPrices).filter((key) =>
      key.startsWith("business-cards|")
    );
    assert.deepEqual(businessCardKeys.sort(), expected.sort());
  });

  test("an entry that is not a positive number is no price (hand quote)", () => {
    for (const bad of [null, 0, -5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const spec = { ...defaultPaperSpec("business-cards"), quantity: 500 };
      const config = { ...paperPricingConfig, retail: { [paperCostKey(spec)]: bad } };
      assert.equal(paperSellPrice(spec, config), null, String(bad));
    }
  });

  test("a set retail price is shown as-is, per quantity and side", () => {
    const spec: PaperSpec = { ...defaultPaperSpec("business-cards"), quantity: 1000, sides: DOUBLE_SIDED };
    const other: PaperSpec = { ...spec, sides: SINGLE_SIDED };
    const config = {
      ...paperPricingConfig,
      retail: { [paperCostKey(spec)]: 64.5, [paperCostKey(other)]: 49 },
    };

    assert.deepEqual(priceForPaper(spec, config), { ok: true, retail: true, sell: 64.5 });
    assert.equal(paperSellPrice(other, config), 49);
    assert.equal(paperSellPrice({ ...spec, quantity: 500 }, config), null);
  });

  test("matches Gabe's sheet at twice cost (Gabe: double yes), row for row, on both sides", () => {
    const sheet: Array<[number, number, number, number]> = [
      [25, 0.21, 5.25, 10.5],
      [50, 0.125, 6.25, 12.5],
      [100, 0.0825, 8.25, 16.5],
      [250, 0.037, 9.25, 18.5],
      [500, 0.0338, 16.91, 33.82],
      [1000, 0.0216, 21.64, 43.28],
      [2500, 0.0122, 30.44, 60.88],
    ];
    assert.deepEqual(
      businessCardSheet.map((r) => [r.quantity, r.costEach, r.costTotal, r.retail]),
      sheet
    );
    for (const [quantity, , , retail] of sheet) {
      for (const sides of [SINGLE_SIDED, DOUBLE_SIDED] as const) {
        assert.equal(
          paperSellPrice({ ...defaultPaperSpec("business-cards"), quantity, sides }),
          retail,
          `${quantity} ${sides}`
        );
      }
    }
  });

  test("every retail price is above cost", () => {
    for (const row of businessCardSheet) assert.ok(row.retail > row.costTotal, String(row.quantity));
  });

  test("shop-only cost lines give cost and margin", () => {
    const lines = paperShopCostLines({ ...defaultPaperSpec("business-cards"), quantity: 1000 });
    assert.deepEqual(lines, [
      "Our cost: $0.0216 each, $21.64 total",
      "Retail: $43.28",
      "Margin: $21.64 (50.0% of retail)",
    ]);
    // A run size off the sheet has no listed price, so no cost lines.
    assert.deepEqual(paperShopCostLines({ ...defaultPaperSpec("business-cards"), quantity: 7 }), []);
  });

  test("it does not need the 4over cost switch, and does not turn it on", () => {
    const spec = { ...defaultPaperSpec("business-cards"), quantity: 500 };
    const config = { ...paperPricingConfig, pricesConfirmed: false, retail: { [paperCostKey(spec)]: 40 } };
    assert.equal(paperSellPrice(spec, config), 40);
    assert.equal(paperPricingConfig.pricesConfirmed, false);
  });

  test("the shop email and Printavo description carry the listed price", () => {
    const spec = { ...defaultPaperSpec("business-cards"), quantity: 2500, notes: "rush" };
    const config = { ...paperPricingConfig, retail: { [paperCostKey(spec)]: 1234.5 } };
    const lines = describePaperSpecWithPrice(spec, config);

    assert.ok(lines.includes("Listed price: $1,234.50 (not yet charged)"));
    assert.equal(lines.at(-1), "Notes: rush", "the price sits above the notes");
    assert.ok(
      !describePaperSpecWithPrice({ ...defaultPaperSpec("business-cards"), quantity: 7 }).some((line) =>
        line.startsWith("Listed price")
      )
    );
  });
});

describe("blank on back", () => {
  test("business cards offer printed back or blank back, mapped to the stored sides", () => {
    assert.deepEqual(paperSidesChoices("business-cards"), [
      { sides: DOUBLE_SIDED, label: "Printed on back" },
      { sides: SINGLE_SIDED, label: "Blank on back" },
    ]);
  });

  test("blank on back is the same price as printed on back", () => {
    for (const quantity of cards.quantities) {
      const spec = { ...defaultPaperSpec("business-cards"), quantity };
      assert.equal(
        paperSellPrice({ ...spec, sides: SINGLE_SIDED }),
        paperSellPrice({ ...spec, sides: DOUBLE_SIDED }),
        String(quantity)
      );
      assert.ok(paperSellPrice({ ...spec, sides: SINGLE_SIDED }) !== null);
    }
  });

  test("4over products offer printed or blank on the second side, or state their one way", () => {
    assert.deepEqual(
      paperSidesChoices("postcards").map((choice) => choice.label),
      ["Printed on back", "Blank on back"]
    );
    assert.deepEqual(
      paperSidesChoices("greeting-cards").map((choice) => choice.label),
      ["Printed inside", "Blank inside"]
    );
    assert.equal(paperProductById("envelopes")?.sidesFixed, "Printed on the front");
  });
});
