/**
 * HATS AND BEANIES: THE WHOLE ORDERS, 2027-01-02.
 *
 * Gabe: "Write them out", and "Use $20 a piece" for 6 to 11. Holds the worked
 * orders to the cent by card and by bank, the total to never dropping as the
 * count goes up, and a design over 5,000 stitches to no total anywhere.
 *
 * The hat prices here are the finished ones a customer sees. The shop's own
 * figures are never in this repo.
 */
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";

import { combinedTierQuantity, quoteApparelCart, withApparelRush } from "../lib/apparel-cart";
import { apparelBankSaving } from "../lib/bank-saving";
import { buildQuoteEmail } from "../lib/email";
import {
  UNPRICED_GARMENT_COPY,
  handPriced,
  unpricedGarmentPricing,
  withholdUnpricedGarments,
} from "../lib/garment-cost";
import { decideKioskRegister } from "../lib/kiosk-register";
import { payLessSaving } from "../lib/pay-in-person";
import { buildPrintavoQuotePlan } from "../lib/printavo";
import { cents } from "../lib/retail";

const HATS: Record<string, Record<string, number>> = {
  VC300A: { "1": 5.79, "144": 5.41 },
  LP101: { "1": 9.12, "144": 8.51 },
  "6089M": { "1": 10.04, "144": 9.37 },
  SP12: { "1": 4.33, "144": 4.04 },
};

const quote = (style: string, quantity: number, repeatDesign = false, stitches = 5000) =>
  quoteApparelCart(
    [
      {
        id: style,
        garmentLabel: "Hat",
        colorName: "Black",
        catalogStyle: style,
        garmentPriceByRow: HATS[style],
        quantity,
      },
    ],
    {
      printLocations: ["Front"],
      inkColors: "1 color",
      hasUnderbase: false,
      embroidery: { stitches, repeatDesign },
    }
  );
const bank = (priced: ReturnType<typeof quoteApparelCart>) =>
  cents(priced.total - apparelBankSaving(priced));

describe("the worked orders, to the cent", () => {
  const rows = readFileSync(new URL("./fixtures/embroidery-orders.csv", import.meta.url), "utf8")
    .trim()
    .split(/\r?\n/)
    .slice(1);

  test("there are 37", () => assert.equal(rows.length, 37));

  for (const text of rows) {
    test(text, () => {
      const [style, pieces, newDesign, card, byBank] = text.split(",");
      const priced = quote(style, Number(pieces), newDesign === "no");
      assert.equal(priced.total, Number(card));
      assert.equal(bank(priced), Number(byBank));
    });
  }
});

test("no total drops as the count goes up, by card or by bank", () => {
  for (const style of Object.keys(HATS)) {
    for (const repeatDesign of [false, true]) {
      let last = { card: 0, bank: 0 };
      for (let quantity = 6; quantity <= 1200; quantity += 1) {
        const priced = quote(style, quantity, repeatDesign);
        const now = { card: priced.total, bank: bank(priced) };
        assert.ok(now.card >= last.card && now.bank >= last.bank, `${style} at ${quantity}`);
        last = now;
      }
    }
  }
});

test("the server works out the same bank saving from the payload", () => {
  const priced = quote("LP101", 144);
  const order = {
    product: { type: "T-Shirts & Apparel", quantity: 144, printMethod: "EMBROIDERY" },
    pricing: { ...priced, quoteRequired: false },
  };
  assert.equal(payLessSaving(order), apparelBankSaving(priced));
});

describe("over 5,000 stitches there is no total anywhere", () => {
  const priced = withApparelRush(quote("VC300A", 24, false, 5001), {
    needBy: "2026-09-17",
    lane: "slow",
    today: "2026-09-04",
  });
  const payload = (pricing: Record<string, unknown>) => ({
    customer: { customerName: "Dana", email: "dana@example.com" },
    production: { deliveryMethod: "Pickup", needBy: "2026-09-17" },
    product: {
      type: "T-Shirts & Apparel",
      garmentType: "Classic Dad Hat",
      quantity: 24,
      garmentColor: "Black",
      printLocations: ["Front"],
      printMethod: "EMBROIDERY",
      embroideryRepeatDesign: false,
      embroideryStitches: 5001,
      inkColors: "Embroidered, over 5,000 stitches",
      sizeBreakdown: "One size",
      supplier: { productName: "Classic Dad Hat", catalogStyle: "VC300A" },
    },
    pricing,
  });
  const order = payload(unpricedGarmentPricing(priced));

  test("the quote says so, and the payload carries a zero", () => {
    assert.equal(priced.priceByHand, "stitches");
    assert.equal(priced.printTotal, 0);
    assert.equal(priced.bankPart, undefined);
    assert.equal(order.pricing.total, 0);
    assert.equal(order.pricing.quoteRequired, true);
    assert.equal(handPriced(order.pricing), "stitches");
    assert.equal(quote("VC300A", 24).priceByHand, undefined);
    assert.doesNotMatch(JSON.stringify(UNPRICED_GARMENT_COPY.stitches), /\$/);
  });

  test("the server withholds a figure a browser still sends", () => {
    for (const sent of [payload({ ...priced, quoteRequired: false }), order]) {
      const kept = withholdUnpricedGarments(sent) as typeof order;
      assert.equal(kept.pricing.total, 0);
      assert.equal(handPriced(kept.pricing), "stitches");
      // 24 x 5.79, and the digitizing.
      assert.deepEqual(kept.pricing.workedOut, { garments: 138.96, printing: 0, setup: 35, rush: true });
    }
  });

  test("a garment with no price either is still the garment's own notice", () => {
    const noHat = { ...priced, lines: [{ quantity: 24, garmentTotal: 0, garmentUnitPrice: 0 }] };
    assert.equal(handPriced(unpricedGarmentPricing(noHat)), null);
  });

  test("Printavo and the shop's email ask for a price and name none as the total", () => {
    const plan = JSON.stringify(
      buildPrintavoQuotePlan({ quoteNumber: "GS-EMB", order, artworkAnalysis: null })
    );
    assert.match(plan, /EMBROIDERY NEEDS PRICING/);
    assert.match(plan, /PRICE TO BE CONFIRMED/);
    assert.match(plan, /EMBROIDERY NEEDS A PRICE - DO NOT APPROVE THIS TOTAL/);
    assert.doesNotMatch(plan, /Total: \$|Each: \$|GARMENT COST MISSING|is in the price/);
    assert.doesNotMatch(plan, /"price":[1-9]/);

    const email = JSON.stringify(
      buildQuoteEmail({
        quoteNumber: "GS-EMB",
        receivedAt: "2026-09-04T12:00:00Z",
        artworkAnalysis: null,
        order,
      } as never)
    );
    assert.match(email, /NEEDS A PRICE\. Add it before you quote or approve a price/);
    assert.match(email, /Garments \(worked out\): \$138\.96/);
    assert.doesNotMatch(email, /is in the price|Estimated Total: \$|GARMENT COST/i);
  });

  test("the counter terminal is told before anyone approves it", () => {
    const register = (priceByHand: "stitches" | "tees" | null) =>
      decideKioskRegister({
        kiosk: { mode: "staff" },
        printavoCreated: true,
        quoteId: "1",
        publicUrl: "https://example.com/pay",
        isPaper: false,
        counterBill: null,
        priceByHand,
      } as never);
    assert.equal(register("stitches")?.priceByHand, "stitches");
    assert.equal(register("tees")?.priceByHand, "tees");
    assert.equal(register(null)?.priceByHand, undefined);
  });
});

test("the next break named is the tees' for tees alone, and never on a hat", () => {
  const hats = quote("SP12", 1000);
  assert.ok(hats.bankPart);
  assert.equal(combinedTierQuantity(hats), 2496);
  const tees = quoteApparelCart(
    [{ id: "a", garmentLabel: "Basic Tee", colorName: "White", catalogStyle: "39", garmentUnitPrice: 4.82, quantity: 1000 }],
    { printLocations: ["Front"], inkColors: "1 color", hasUnderbase: false }
  );
  assert.equal(combinedTierQuantity(tees), null);
});
