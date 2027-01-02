/**
 * BLACK FRIDAY TEE DEALS (lib/tee-deal.ts): exactly 12 or 24 Gildan 5000s
 * (Gabe, 2026-11-24: "Gildan 5000 for both"), one front print, one fixed price under the full price, no setup fee.
 *
 * Gabe, 2026-11-23: "everything will be canned pricing ... so it'll always be
 * the same price", "They can't add more, they can't add less", and "2 color
 * is strictly 2 color. No 3 color no underbase after 1 color images."
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { calculateApparelPricing } from "../lib/apparel-pricing";
import { buildPrintavoQuotePlan } from "../lib/printavo";
import {
  TEE_DEALS,
  TEE_DEAL_SWITCH,
  quoteTeeDeal,
  teeDealFor,
  teeDealNote,
  teeDealProblem,
  teeDealSubmissionProblem,
  teeDealTotal,
} from "../lib/tee-deal";

// The deals are off (tests/tee-deals-ended.test.ts). Their rules are kept, and checked here as if on.
TEE_DEAL_SWITCH.open = true;

const twelve = teeDealFor("tees-12-1c")!;
const oneColor = teeDealFor("tees-24-1c")!;
const twoColor = teeDealFor("tees-24-2c")!;

const spec = (extra: Partial<Parameters<typeof teeDealProblem>[1]> = {}) => ({
  catalogStyle: "16",
  garmentColor: "White",
  printLocations: ["Front"],
  inkColors: "1 color",
  sizeBreakdown: "M-12, L-12",
  ...extra,
});

describe("the deals' numbers", () => {
  test("three deals at Gabe's fixed prices, each under the regular price it shows", () => {
    assert.deepEqual(TEE_DEALS.map((d) => d.id), ["tees-12-1c", "tees-24-1c", "tees-24-2c"]);
    assert.deepEqual(TEE_DEALS.map((d) => d.quantity), [12, 24, 24]);
    assert.equal(teeDealTotal(twelve), 130.32);
    assert.equal(teeDealTotal(oneColor), 187.68);
    assert.equal(teeDealTotal(twoColor), 264.24);
    for (const deal of TEE_DEALS) assert.ok(teeDealTotal(deal) < deal.regularPrice, deal.id);
  });

  // The struck-through price has to be what the app charges for the same
  // order. White Gildan 5000 on the usual size mix, as the page prices it.
  test("the regular price shown is the app's own price for the same order", () => {
    const WHITE_BLANK = { "1": 4.75, "144": 4.45, "2496": 4.1 };
    for (const [deal, inkColors] of [
      [twelve, "1 color"],
      [oneColor, "1 color"],
      [twoColor, "2 colors"],
    ] as const) {
      const regular = calculateApparelPricing({
        quantity: deal.quantity,
        garmentPriceByRow: WHITE_BLANK,
        printLocations: ["Front"],
        inkColors,
        hasUnderbase: false,
        listed: "tee",
      });
      assert.equal(regular.total, deal.regularPrice, deal.id);
    }
  });

  test("the shop's note works the saving out, it does not promise a round one", () => {
    assert.match(teeDealNote(twoColor), /\$51\.92 off the regular \$316\.16/);
  });

  test("the 12-tee deal is 1-color art on any Gildan 5000 color", () => {
    const heavy = { catalogStyle: "16" };
    assert.equal(teeDealProblem(twelve, spec({ ...heavy, sizeBreakdown: "M-6, L-6" })), null);
    // Gabe, 2026-11-28: "Same price, all colors."
    for (const garmentColor of ["Black", "Navy", "Red", "Sport Grey"]) {
      assert.equal(teeDealProblem(twelve, spec({ ...heavy, sizeBreakdown: "M-6, L-6", garmentColor })), null, garmentColor);
    }
    assert.match(
      teeDealProblem(twelve, spec({ ...heavy, sizeBreakdown: "M-6, L-6", garmentColor: "Black", inkColors: "2 colors" }))!,
      /1 color/
    );
    assert.match(teeDealProblem(twelve, spec({ ...heavy, sizeBreakdown: "M-12, L-12" }))!, /exactly 12/);
    assert.match(teeDealProblem(twelve, spec({ catalogStyle: "39", sizeBreakdown: "M-6, L-6" }))!, /Heavy Cotton Tee/);
    // The price did not move with the blank.
    assert.equal(teeDealTotal(twelve), 130.32);
  });

  test("all three deals are on the Gildan 5000 (S&S style 16)", () => {
    assert.deepEqual(TEE_DEALS.map((d) => d.style), ["16", "16", "16"]);
    assert.equal(twelve.blank, "Gildan 5000");
    assert.equal(oneColor.garment, "Heavy Cotton Tee");
    assert.equal(twoColor.blank, "Gildan 5000");
    assert.equal(quoteTeeDeal(twoColor, { colorName: "Navy", sizeBreakdown: "M-24" }).lines[0].catalogStyle, "16");
    assert.match(teeDealProblem(oneColor, spec({ catalogStyle: "39" }))!, /Heavy Cotton Tee/);
  });

  test("the quote is one row, 24 x the flat price, nothing else", () => {
    for (const deal of TEE_DEALS) {
      for (const colorName of ["White", "Black"]) {
        const q = quoteTeeDeal(deal, { colorName, sizeBreakdown: "S-4, M-8, L-8, 2XL-4" });
        assert.equal(q.lines.length, 1);
        assert.equal(q.lines[0].quantity, deal.quantity);
        assert.equal(q.lines[0].garmentUnitPrice, deal.unitPrice);
        assert.equal(q.total, teeDealTotal(deal));
        assert.equal(q.setupTotal, 0);
        assert.equal(q.printTotal, 0);
        assert.equal(q.rushFee, 0);
      }
    }
  });
});

describe("what fits each deal", () => {
  test("1-color deal: 1 ink, light tees only", () => {
    assert.equal(teeDealProblem(oneColor, spec()), null);
    assert.equal(teeDealProblem(oneColor, spec({ garmentColor: "Ash" })), null);
    assert.match(teeDealProblem(oneColor, spec({ garmentColor: "Black" }))!, /light tees/);
    assert.match(teeDealProblem(oneColor, spec({ garmentColor: "Sport Grey" }))!, /2-color deal/);
    assert.match(teeDealProblem(oneColor, spec({ inkColors: "2 colors" }))!, /1 color/);
  });

  test("2-color deal: 2 inks on a light tee, 1-color art on a dark one, never 3", () => {
    assert.equal(teeDealProblem(twoColor, spec({ inkColors: "2 colors" })), null);
    assert.equal(teeDealProblem(twoColor, spec({ inkColors: "1 color", garmentColor: "Black" })), null);
    assert.match(
      teeDealProblem(twoColor, spec({ inkColors: "2 colors", garmentColor: "Black" }))!,
      /underbase counts as a color/
    );
    assert.ok(teeDealProblem(twoColor, spec({ inkColors: "3 colors" })));
    assert.ok(teeDealProblem(twoColor, spec({ inkColors: "5+ colors / Full color / Not sure" })));
  });

  test("sizes must add up to exactly 24, S to 3XL", () => {
    assert.match(teeDealProblem(oneColor, spec({ sizeBreakdown: "" }))!, /exactly 24/);
    assert.match(teeDealProblem(oneColor, spec({ sizeBreakdown: "M-12, L-11" }))!, /add 1/);
    assert.match(teeDealProblem(oneColor, spec({ sizeBreakdown: "M-12, L-13" }))!, /take off 1/);
    assert.equal(teeDealProblem(oneColor, spec({ sizeBreakdown: "S-2, M-6, L-6, XL-4, 2XL-4, 3XL-2" })), null);
    assert.match(teeDealProblem(oneColor, spec({ sizeBreakdown: "M-20, 4XL-4" }))!, /4XL/);
  });

  test("one front print on the deal's tee, one garment", () => {
    assert.ok(teeDealProblem(oneColor, spec({ printLocations: ["Back"] })));
    assert.ok(teeDealProblem(oneColor, spec({ printLocations: ["Front", "Back"] })));
    assert.equal(teeDealProblem(oneColor, spec({ printLocations: ["Left Chest"] })), null);
    assert.ok(teeDealProblem(oneColor, spec({ catalogStyle: "7584" })));
    assert.ok(teeDealProblem(oneColor, spec({ extraLines: 1 })));
  });

  test("a per-placement ink count is the one that counts", () => {
    assert.ok(teeDealProblem(oneColor, spec({ inkColorsByLocation: { Front: "2 colors" } })));
  });
});

describe("the quote endpoint's check", () => {
  const product = (extra: Record<string, unknown> = {}) => ({
    promo: "tees-24-2c",
    promoName: "24 Tees, 2-Color Front",
    quantity: 24,
    garmentColor: "White",
    printLocations: ["Front"],
    inkColors: "2 colors",
    sizeBreakdown: "M-12, L-12",
    supplier: { catalogStyle: "16" },
    ...extra,
  });
  const pricing = { promo: "tees-24-2c", unitPrice: 11.01, total: 264.24, setupTotal: 0 };

  test("passes a deal quote that fits", () => {
    assert.equal(teeDealSubmissionProblem(product(), pricing), null);
  });
  test("ignores a quote with no tee deal on it", () => {
    assert.equal(teeDealSubmissionProblem(product({ promo: "" }), undefined), null);
    assert.equal(teeDealSubmissionProblem(product({ promo: "hoodie-50" }), undefined), null);
  });
  test("refuses one that skipped the form", () => {
    assert.ok(teeDealSubmissionProblem(product({ garmentColor: "Black" }), pricing));
    assert.ok(teeDealSubmissionProblem(product({ quantity: 25 }), pricing));
    assert.ok(teeDealSubmissionProblem(product({ sizeBreakdown: "M-24, L-1" }), pricing));
    assert.ok(teeDealSubmissionProblem(product({ supplier: { catalogStyle: "7584" } }), pricing));
    assert.ok(teeDealSubmissionProblem(product({ supplier: { catalogStyle: "39" } }), pricing));
    assert.ok(teeDealSubmissionProblem(product(), { ...pricing, total: 200 }));
    assert.ok(teeDealSubmissionProblem(product(), { ...pricing, unitPrice: 9 }));
    assert.ok(teeDealSubmissionProblem(product(), undefined));
  });
});

describe("Printavo", () => {
  test("one row, 24 x the flat price, and the note says it is the deal", () => {
    const deal = twoColor;
    const q = quoteTeeDeal(deal, { colorName: "White", sizeBreakdown: "M-12, L-12" });
    const plan = buildPrintavoQuotePlan({
      quoteNumber: "GS-TEE",
      artworkAnalysis: null,
      order: {
        customer: { customerName: "Dana", email: "dana@example.com" },
        production: { deliveryMethod: "Pickup", needBy: "2026-12-20" },
        product: {
          type: "T-Shirts & Apparel",
          garmentType: "Heavy Cotton Tee",
          garmentColor: "White",
          quantity: 24,
          printLocations: ["Front"],
          inkColors: "2 colors",
          sizeBreakdown: "M-12, L-12",
          promo: deal.id,
          promoName: deal.name,
          supplier: { catalogStyle: "16", source: "S&S Activewear" },
        },
        pricing: { ...q, promo: deal.id, quoteRequired: false },
      },
    });
    const goods = plan.lineItems.reduce((s, l) => s + l.price * Math.max(1, l.quantity), 0);
    const fees = plan.feeLineItems.reduce((s, f) => s + f.price, 0);
    assert.equal(Math.round((goods + fees) * 100) / 100, 264.24);
    assert.match(JSON.stringify(plan), /24 Tees, 2-Color Front: flat \$11\.01 each/);
  });
});
