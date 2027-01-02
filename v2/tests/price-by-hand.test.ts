/**
 * TEES FROM 2,000 GO TO THE SHOP FOR A PRICE. Gabe, 2027-01-02, asked whether
 * tee orders of 2,000 or more should: "Yes to both."
 *
 * 1,999 has a total and 2,000 has none, counted over every piece on the order,
 * and no surface shows, sends or files a figure as the total.
 */
import { strict as assert } from "node:assert";
import { describe, test } from "node:test";

import {
  combinedTierQuantity,
  nextRunBreak,
  quoteApparelCart,
  type ApparelCartLine,
  type ApparelCartPrintSpec,
} from "../lib/apparel-cart";
import { buildQuoteEmail } from "../lib/email";
import {
  UNPRICED_GARMENT_COPY,
  handPriced,
  unpricedGarmentPricing,
  withholdUnpricedGarments,
} from "../lib/garment-cost";
import { areTeesByHand, TEES_BY_HAND_FROM } from "../lib/price-by-hand";
import { buildPrintavoQuotePlan } from "../lib/printavo";

const flat = (price: number) => ({ "1": price, "144": price, "2496": price });
const tees = (quantity: number, catalogStyle = "39"): ApparelCartLine => ({
  id: `tee-${quantity}`,
  garmentLabel: "Basic Tee",
  colorName: "White",
  catalogStyle,
  garmentPriceByRow: flat(4.82),
  quantity,
});
const hoodies = (quantity: number): ApparelCartLine => ({
  id: `hoodie-${quantity}`,
  garmentLabel: "Hoodie",
  colorName: "White",
  catalogStyle: "395",
  garmentPriceByRow: flat(20),
  quantity,
});
const FRONT: ApparelCartPrintSpec = {
  printLocations: ["Front"],
  inkColors: "1 color",
  hasUnderbase: false,
};
const DTF: ApparelCartPrintSpec = { ...FRONT, dtf: { sizes: [{ width: 11, height: 14 }] } };

describe("which orders", () => {
  test("1,999 tees have a price and 2,000 do not", () => {
    assert.equal(TEES_BY_HAND_FROM, 2000);
    const under = quoteApparelCart([tees(1999)], FRONT);
    assert.equal(under.priceByHand, undefined);
    assert.ok(under.total > 0);
    for (const quantity of [2000, 2496, 5001]) {
      assert.equal(quoteApparelCart([tees(quantity)], FRONT).priceByHand, "tees");
    }
  });

  test("every piece on the order counts, and hoodies alone never do", () => {
    const by = (lines: ApparelCartLine[]) => quoteApparelCart(lines, FRONT).priceByHand;
    assert.equal(by([tees(1500), hoodies(499)]), undefined);
    assert.equal(by([tees(1500), hoodies(500)]), "tees");
    assert.equal(by([tees(1000), tees(1000, "16")]), "tees");
    assert.equal(by([hoodies(2000)]), undefined);
    assert.equal(by([hoodies(6000)]), undefined);
  });

  test("transfers on tees count too, and a name stands in for a style", () => {
    assert.equal(quoteApparelCart([tees(2000)], DTF).priceByHand, "tees");
    assert.equal(quoteApparelCart([tees(1999)], DTF).priceByHand, undefined);
    assert.equal(areTeesByHand([{ quantity: 2000, garmentLabel: "Youth Tee" }]), true);
    assert.equal(areTeesByHand([{ quantity: 2000, garmentLabel: "Polo" }]), false);
    assert.equal(areTeesByHand([]), false);
  });

  test("no screen names a next price that is not there", () => {
    const mixed = quoteApparelCart([tees(900), hoodies(900)], FRONT);
    assert.equal(combinedTierQuantity(mixed), null);
    const polo = { ...hoodies(1800), garmentLabel: "Jersey Polo", catalogStyle: "G8800" };
    assert.equal(nextRunBreak(quoteApparelCart([polo], FRONT), 1800), 2496);
    assert.equal(nextRunBreak(quoteApparelCart([hoodies(1800)], FRONT), 1800), null);
    assert.equal(nextRunBreak(quoteApparelCart([tees(500)], FRONT), 500), 840);
  });
});

describe("no total anywhere", () => {
  const priced = quoteApparelCart([tees(2000)], FRONT);
  const payload = (pricing: Record<string, unknown>) => ({
    customer: { customerName: "Dana", email: "dana@example.com" },
    production: { deliveryMethod: "Pickup", needBy: "2099-09-17" },
    product: {
      type: "T-Shirts & Apparel",
      garmentType: "Basic Tee",
      quantity: 2000,
      garmentColor: "White",
      printLocations: ["Front"],
      inkColors: "1 color",
      sizeBreakdown: "",
      supplier: { productName: "Basic Tee", catalogStyle: "39" },
    },
    pricing,
  });
  const order = payload(unpricedGarmentPricing(priced));

  test("the payload carries a zero and the reason", () => {
    assert.equal(order.pricing.total, 0);
    assert.equal(order.pricing.quoteRequired, true);
    assert.equal(handPriced(order.pricing), "tees");
    assert.doesNotMatch(JSON.stringify(UNPRICED_GARMENT_COPY.tees), /\$/);
  });

  test("the server withholds a figure an old tab still sends, with its lines or without", () => {
    const { lines: _lines, ...bare } = priced;
    for (const pricing of [
      { ...priced, priceByHand: undefined, quoteRequired: false },
      { ...bare, priceByHand: undefined, quoteRequired: false },
      order.pricing,
    ]) {
      const kept = withholdUnpricedGarments(payload(pricing)) as typeof order;
      assert.equal(kept.pricing.total, 0);
      assert.equal(handPriced(kept.pricing), "tees");
      assert.deepEqual(kept.pricing.workedOut, {
        garments: priced.garmentTotal,
        printing: priced.printTotal,
        setup: 25,
        rush: false,
      });
    }
    const small = payload({ ...quoteApparelCart([tees(1999)], FRONT), quoteRequired: false });
    small.product.quantity = 1999;
    assert.equal(withholdUnpricedGarments(small), small);
  });

  test("Printavo and the shop's email say to price it, and name no total", () => {
    const plan = JSON.stringify(
      buildPrintavoQuotePlan({ quoteNumber: "GS-BIG", order, artworkAnalysis: null })
    );
    assert.match(plan, /2,000 OR MORE WITH TEES - NEEDS PRICING/);
    assert.match(plan, /PRICE TO BE CONFIRMED/);
    assert.match(plan, /PRICE THIS ORDER BY HAND - DO NOT APPROVE THIS TOTAL/);
    assert.doesNotMatch(plan, /Total: \$|Each: \$|GARMENT COST MISSING|EMBROIDERY/);
    assert.doesNotMatch(plan, /"price":[1-9]/);

    const email = JSON.stringify(
      buildQuoteEmail({
        quoteNumber: "GS-BIG",
        receivedAt: "2027-01-02T12:00:00Z",
        artworkAnalysis: null,
        order,
      } as never)
    );
    assert.match(email, /PRICE BY HAND \*\*\*: 2,000 pieces or more with tees/);
    assert.doesNotMatch(email, /Estimated Total: \$|GARMENT COST|EMBROIDERY/i);
  });
});
