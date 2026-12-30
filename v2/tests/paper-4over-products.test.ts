/**
 * 4over paper products, the 2x markup and shipping at cost (Gabe, 2026-12-15:
 * "add every product to the paper section", "100% markup" = "double yes",
 * shipping "At cost", "usa only").
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { defaultPaperSpec, paperProductById, paperProducts } from "../lib/paper";
import { fourOverProducts } from "../lib/paper-4over-catalog";
import { fourOverCostSheets } from "../lib/paper-4over-sheets";
import {
  paperShippingLines,
  paperShippingQuote,
  paperSellPrice,
} from "../lib/paper-pricing";
import { PAPER_MARKUP_MULTIPLIER } from "../lib/paper-pricing-config";
import { paperShopCostLines } from "../lib/paper-shop-costs";
import { quotePaperShipping } from "../lib/paper-shipping";
import { REF_RATES } from "../lib/paper-shipping-data";
import { stateFromZip } from "../lib/us-zip-state";
import { getPaperFieldErrors } from "../lib/validation";

const cents = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

describe("every 4over product is priced at twice its cost", () => {
  test("the multiplier is 2", () => {
    assert.equal(PAPER_MARKUP_MULTIPLIER, 2);
  });

  for (const product of fourOverProducts) {
    test(`${product.id}: every run size on the sheet, both sides`, () => {
      const sheet = fourOverCostSheets[product.id];
      assert.ok(sheet && sheet.length > 0, "has a cost sheet");
      assert.deepEqual(
        sheet.map(([quantity]) => quantity),
        product.quantities,
        "offers exactly the sheet's run sizes"
      );
      for (const [quantity, , costTotal] of sheet) {
        for (const sides of ["Single-sided", "Double-sided"] as const) {
          const spec = { ...defaultPaperSpec(product.id), quantity, sides };
          assert.equal(paperSellPrice(spec), cents(costTotal * 2), `${quantity} ${sides}`);
        }
      }
    });
  }

  test("greeting cards: 100 cost $120.68, sell $241.36, margin in the shop note only", () => {
    const spec = { ...defaultPaperSpec("greeting-cards"), quantity: 100 };
    assert.equal(paperSellPrice(spec), 241.36);
    assert.deepEqual(paperShopCostLines(spec), [
      "Our cost: $1.2068 each, $120.68 total",
      "Retail: $241.36",
      "Margin: $120.68 (50.0% of retail)",
    ]);
  });

  test("every product can be shipped (has a shipping weight)", () => {
    for (const product of paperProducts) {
      assert.ok((product.shipStockFactor ?? 0) > 0, product.id);
    }
  });
});

describe("state from ZIP", () => {
  test("reads the state from the first three digits", () => {
    assert.equal(stateFromZip("01970"), "MA");
    assert.equal(stateFromZip("90210"), "CA");
    assert.equal(stateFromZip("99501"), "AK");
    assert.equal(stateFromZip("96813"), "HI");
    assert.equal(stateFromZip("20001"), "DC");
    assert.equal(stateFromZip("05633-0004"), "VT");
  });

  test("territories, military and junk are not US states: no shipping price", () => {
    assert.equal(stateFromZip("00601"), null);
    assert.equal(stateFromZip("09001"), null);
    assert.equal(stateFromZip("abc"), null);
    assert.equal(stateFromZip(""), null);
  });

  test("the table covers all 50 states and the shop", () => {
    assert.equal(Object.keys(REF_RATES).length, 51);
    assert.ok(REF_RATES.SHOP);
  });
});

describe("shipping at 4over cost", () => {
  const cards100 = { ...defaultPaperSpec("greeting-cards"), quantity: 100 };

  test("pickup carries what 4over charged to ship to the shop", () => {
    const quote = paperShippingQuote(cards100, { deliveryMethod: "Pickup" });
    assert.ok(quote.ok);
    assert.equal(quote.price, 15.78);
    assert.equal(quote.pickup, true);
  });

  test("shipped: the reference order reads straight off the state's row", () => {
    const ship = (shipMethod: string) =>
      paperShippingQuote({ ...cards100, shipMethod }, { deliveryMethod: "Ship", shipZip: "36104" });
    const ground = ship("ground");
    assert.ok(ground.ok && ground.price === 16.26 && ground.state === "AL");
    const twoDay = ship("2day");
    assert.ok(twoDay.ok && twoDay.price === 25);
    const nextDay = ship("nextday");
    assert.ok(nextDay.ok && nextDay.price === 39.09);
  });

  test("Alaska has no next day by 5pm, so no price for it", () => {
    const quote = paperShippingQuote(
      { ...cards100, shipMethod: "nextday" },
      { deliveryMethod: "Ship", shipZip: "99501" }
    );
    assert.equal(quote.ok, false);
  });

  test("between two measured runs it is a straight line; past the last, in proportion", () => {
    const mid = quotePaperShipping({ referenceCards: 175, deliveryMethod: "Ship", shipZip: "36104" });
    assert.ok(mid.ok);
    assert.equal(mid.price, cents((16.26 + 16.37) / 2));
    const big = quotePaperShipping({ referenceCards: 20000, deliveryMethod: "Ship", shipZip: "36104" });
    assert.ok(big.ok);
    assert.equal(big.price, cents(172.57 * 2));
  });

  test("no ZIP, no shipping price", () => {
    assert.equal(paperShippingQuote(cards100, { deliveryMethod: "Ship", shipZip: "" }).ok, false);
  });

  test("the lines for the email and Printavo name no supplier and no cost", () => {
    const lines = paperShippingLines(cards100, { deliveryMethod: "Ship", shipZip: "01970" });
    assert.equal(lines.length, 3);
    assert.match(lines[0], /^Shipping: \$\d/);
    assert.match(lines[1], /^Listed total with shipping: /);
    // When it arrives (Gabe, 2026-12-15), for the shop to plan by.
    assert.match(lines[2], /estimated arrival \d{4}-\d{2}-\d{2}/);
    for (const line of lines) assert.doesNotMatch(line, /4over|cost/i);
  });

  test("a shipped paper order needs its ZIP", () => {
    const order = {
      customer: { customerName: "A", email: "a@example.com" },
      production: { needBy: "2099-01-01", deliveryMethod: "Ship", shipZip: "" },
    };
    assert.ok(getPaperFieldErrors(defaultPaperSpec("postcards"), order).shipZip);
    assert.equal(
      getPaperFieldErrors(defaultPaperSpec("postcards"), {
        ...order,
        production: { ...order.production, shipZip: "01970" },
      }).shipZip,
      undefined
    );
    assert.ok(paperProductById("postcards"));
  });
});
