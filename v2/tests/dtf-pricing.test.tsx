/**
 * DTF on the apparel flow (lib/dtf.ts, lib/dtf-pricing-config.ts).
 *
 * Gabe, 2026-12-29: "I need to add a DTF section to our quoting app" and
 * "Use new pricing", the by-size table finished on 2026-12-18. Pins: every
 * cell of that table, the size bands, the screen print prices staying where
 * they were, and one figure on the screen, in the email and on the Printavo
 * quote.
 */
import assert from "node:assert/strict";
import test, { describe } from "node:test";

import { renderToStaticMarkup } from "react-dom/server";

import ApparelBuilder from "../features/apparel/ApparelBuilder";
import { defaultApparelQuote, type ApparelQuote } from "../lib/apparel";
import { quoteApparelCart, withApparelRush } from "../lib/apparel-cart";
import { apparelPrintSpec, newExtraGarmentLine } from "../lib/apparel-cart-lines";
import { garmentMarkupKey, garmentMarkups } from "../lib/apparel-pricing-config";
import { catalogSizePrices } from "../lib/ss-activewear";
import {
  describePrint,
  dtfBandIndex,
  dtfQuoteProblem,
  isDtfQuote,
  nextDtfBreak,
  priceDtfRun,
  type DtfSize,
} from "../lib/dtf";
import { dtfPricingConfig, dtfSizeBands, engineDtfConfig } from "../lib/dtf-pricing-config";
import { buildPrintavoQuotePlan } from "../lib/printavo";
import { retail2 } from "../lib/retail";
import { isStickerOrder } from "../lib/sticker-repricing";
import { getApparelFieldErrors } from "../lib/validation";
import { printavoBill } from "./helpers/printavo-bill";

/** The approved table, retyped from the CSV Gabe was sent, not imported. */
const TABLE: Array<[number, number[]]> = [
  [1, [25.25, 26.5, 27.75, 29, 31.25, 33.75, 36.75, 40]],
  [2, [14, 15.25, 16.5, 17.75, 20, 23.25, 27.75, 33]],
  [6, [6.25, 7.75, 9, 11, 15.25, 19, 23.5, 29]],
  [12, [4.5, 5.75, 7, 10, 14.25, 18, 22.5, 27.75]],
  [24, [3.5, 4.5, 6, 8.75, 12.5, 16, 20.25, 25.25]],
  [48, [3, 4.25, 5.5, 8.25, 11.75, 15, 19, 23.5]],
  [96, [3, 4, 5.25, 7.75, 11.25, 14.25, 18.25, 22.5]],
  [192, [3, 4, 5.25, 7.75, 11.25, 14.25, 18.25, 22.5]],
  [350, [3, 4, 5.25, 7.75, 11, 14.25, 18, 22.5]],
];

const LEFT_CHEST: DtfSize = { width: 4, height: 4 };
const FULL: DtfSize = { width: 11, height: 14 };

/** $3.50 + $12.50 a piece, each at retail: 3.61 + 12.88. */
const CHEST_AND_BACK_AT_24 = 16.49;

const dtf = (overrides: Partial<ApparelQuote> = {}): ApparelQuote => ({
  ...defaultApparelQuote,
  printMethod: "dtf",
  ...overrides,
});

const cart = (quote: ApparelQuote, quantity: number, blank = 10) =>
  quoteApparelCart(
    [{ id: "a", garmentLabel: "Basic Tee", colorName: quote.garmentColor, garmentUnitPrice: blank, quantity }],
    apparelPrintSpec(quote, [])
  );

describe("the DTF table", () => {
  test("every cell is the approved one", () => {
    assert.deepEqual(
      engineDtfConfig.tiers.map((tier) => [tier.minQuantity, tier.perPieceByBand]),
      TABLE
    );
  });

  test("the app charges it at retail: plus 3%, like every other price", () => {
    dtfPricingConfig.tiers.forEach((tier, row) =>
      assert.deepEqual(tier.perPieceByBand, TABLE[row][1].map(retail2))
    );
    assert.equal(engineDtfConfig.setupFeeFirstRun, 45);
    assert.equal(dtfPricingConfig.setupFeeFirstRun, 46.35);
  });

  test("a bigger run is never dearer per piece, a bigger print never cheaper", () => {
    const { tiers } = dtfPricingConfig;
    for (let row = 0; row < tiers.length; row += 1) {
      for (let band = 0; band < dtfSizeBands.length; band += 1) {
        if (row > 0) {
          assert.ok(tiers[row].perPieceByBand[band] <= tiers[row - 1].perPieceByBand[band]);
        }
        if (band > 0) {
          assert.ok(tiers[row].perPieceByBand[band] >= tiers[row].perPieceByBand[band - 1]);
        }
      }
    }
  });
});

describe("size bands", () => {
  test("each band's edge, and a hair over it", () => {
    dtfSizeBands.forEach((band, index) => {
      assert.equal(dtfBandIndex({ width: band.maxSquareInches / 20, height: 20 }), index);
      const over = dtfBandIndex({ width: (band.maxSquareInches + 0.4) / 20, height: 20 });
      assert.equal(over, index === dtfSizeBands.length - 1 ? null : index + 1);
    });
  });

  test("a print the table does not hold is refused, not guessed", () => {
    assert.equal(dtfBandIndex({ width: 0, height: 4 }), null);
    assert.equal(dtfBandIndex({ width: 23, height: 2 }), null);
    assert.match(dtfQuoteProblem(dtf({ dtfSizes: { Front: { width: 20, height: 20 } } })) ?? "", /bigger than we price/);
    assert.match(dtfQuoteProblem(dtf({ dtfSizes: { Front: { width: 0, height: 4 } } })) ?? "", /Enter the width/);
    assert.equal(dtfQuoteProblem(dtf()), null);
  });
});

describe("pricing a run", () => {
  test("a left chest plus a full back is two cells added", () => {
    const run = priceDtfRun({ quantity: 24, sizes: [LEFT_CHEST, FULL] });
    assert.equal(run.printUnitPrice, CHEST_AND_BACK_AT_24);
    assert.equal(run.printTierQuantity, 24);
  });

  test("never pay more than a bigger run: 20 pieces at the 24 rate when it is less", () => {
    for (let quantity = 1; quantity <= 400; quantity += 1) {
      for (const size of [LEFT_CHEST, FULL, { width: 15, height: 22 }]) {
        assert.ok(
          priceDtfRun({ quantity, sizes: [size] }).printTotal <=
            priceDtfRun({ quantity: quantity + 1, sizes: [size] }).printTotal,
          `${quantity} costs more than ${quantity + 1}`
        );
      }
    }
  });

  test("next price break", () => {
    assert.equal(nextDtfBreak(12), 24);
    assert.equal(nextDtfBreak(350), null);
  });

  test("setup once per quote, and none on a repeat design", () => {
    const both = dtf({ printLocations: ["Left Chest", "Back"] });
    assert.equal(cart(both, 24).setupTotal, 46.35);
    assert.equal(cart({ ...both, dtfRepeatDesign: true }, 24).setupTotal, 0);
    const twoGarments = quoteApparelCart(
      [
        { id: "a", garmentLabel: "Tee", colorName: "White", garmentUnitPrice: 10, quantity: 12 },
        { id: "b", garmentLabel: "Hoodie", colorName: "Black", garmentUnitPrice: 20, quantity: 12 },
      ],
      apparelPrintSpec(both, [])
    );
    assert.equal(twoGarments.setupTotal, 46.35);
    // One run of 24, not two of 12.
    assert.equal(twoGarments.printUnitPrice, CHEST_AND_BACK_AT_24);
  });

  test("colour count, garment colour and underbase change nothing", () => {
    const base = cart(dtf({ garmentColor: "White" }), 24).total;
    assert.equal(cart(dtf({ garmentColor: "Black" }), 24).total, base);
    assert.equal(cart(dtf({ inkColors: "4 colors", inkColorsByLocation: { Front: "3 colors" } }), 24).total, base);
    const spec = apparelPrintSpec(dtf({ garmentColor: "Black" }), [
      { ...newExtraGarmentLine(), colorName: "Black" },
    ]);
    assert.equal(spec.hasUnderbase, false);
  });

  test("the blank uses the DTF markup, and the catalogue serves it", () => {
    assert.ok(garmentMarkups().includes(dtfPricingConfig.garmentMarkup));
    // A $6.08 blank sells at cost x 1.4 in Printavo ($8.51), plus the 3%.
    const { priceByMarkup } = catalogSizePrices(6.08);
    assert.equal(priceByMarkup[garmentMarkupKey(dtfPricingConfig.garmentMarkup)], 8.77);
    const quote = quoteApparelCart(
      [{ id: "a", garmentLabel: "Tee", colorName: "White", garmentPriceByMarkup: priceByMarkup, quantity: 24 }],
      apparelPrintSpec(dtf(), [])
    );
    assert.equal(quote.garmentTotal, 210.48);
  });
});

describe("screen printing is untouched", () => {
  test("DTF answers left on a screen print quote do not move it", () => {
    const plain = cart({ ...defaultApparelQuote }, 24);
    const leftovers = cart(
      { ...defaultApparelQuote, dtfSizes: { Front: LEFT_CHEST }, dtfRepeatDesign: true },
      24
    );
    assert.deepEqual(leftovers, plain);
    assert.equal(plain.setupTotal, 25.75);
  });

  test("a flat-rate offer is never DTF", () => {
    assert.equal(isDtfQuote({ printMethod: "dtf", promo: "hoodie-50" }), false);
  });
});

describe("the form's rules", () => {
  const order = {
    customer: { customerName: "Dana Test", email: "dana@example.com" },
    artwork: { file: { name: "art.png" } },
    production: { needBy: "2027-02-01" },
  };
  const errors = (quote: ApparelQuote) =>
    getApparelFieldErrors({ ...quote, hasUnderbase: false }, order, 0, "2026-11-21");

  test("no colour minimum on DTF: 3 pieces go through, and still do not in screen print", () => {
    assert.deepEqual(errors(dtf({ quantity: 3 })), {});
    assert.match(errors({ ...defaultApparelQuote, quantity: 3 }).quantity ?? "", /starts at 12/);
  });

  test("an unpriceable size blocks the quote under the print question", () => {
    assert.match(
      errors(dtf({ quantity: 24, dtfSizes: { Front: { width: 20, height: 20 } } })).printLocations ?? "",
      /special order/
    );
  });
});

describe("what the shop receives", () => {
  const quote = dtf({
    garmentColor: "Black",
    printLocations: ["Left Chest", "Back"],
    dtfSizes: { Back: { width: 12, height: 15 } },
  });

  test("the sizes are in the words every surface reads", () => {
    assert.equal(describePrint(quote), 'Full color DTF: Left Chest 4" x 4", Back 12" x 15"');
    assert.equal(describePrint({ ...defaultApparelQuote }), "1 color");
  });

  for (const quantity of [1, 5, 11, 23, 24, 47, 100, 350]) {
    for (const needBy of ["2026-09-17", "2026-10-14"]) {
      test(`${quantity} pieces, in hand ${needBy}: the Printavo quote is the screen's total`, () => {
        const pricing = withApparelRush(cart(quote, quantity, 13.37), {
          needBy,
          lane: "slow",
          today: "2026-09-04",
        });
        const order = {
          customer: { customerName: "Sweep", email: "sweep@example.com" },
          production: { needBy, deliveryMethod: "Pickup" },
          product: {
            type: "T-Shirts & Apparel",
            garmentType: "T-Shirts",
            quantity,
            garmentColor: "Black",
            printLocations: quote.printLocations,
            printMethod: "DTF",
            inkColors: describePrint(quote),
            supplier: { productName: "Basic Tee", catalogStyle: "39", sku: "X" },
          },
          pricing: { ...pricing, quoteRequired: false },
        };
        const plan = buildPrintavoQuotePlan({ quoteNumber: "GS-DTF", order, artworkAnalysis: null });
        assert.equal(printavoBill(plan).preTax, pricing.total);
        assert.equal(isStickerOrder(order as never), false);
        const text = JSON.stringify(plan);
        assert.match(text, /DTF setup \(first run of this design\)/);
        assert.match(text, /DTF TRANSFERS, NOT SCREEN PRINT/);
        assert.doesNotMatch(text, /Screens \/ setup/);
      });
    }
  }
});

describe("the builder, which the order page, kiosk and Pro Desk all render", () => {
  const noop = () => {};
  const render = (apparelQuote: ApparelQuote) =>
    renderToStaticMarkup(
      <ApparelBuilder
        apparelQuote={apparelQuote}
        artworkAnalysis={null}
        ssCatalogStatus="idle"
        hasSsProducts={false}
        filteredSsProducts={[]}
        apparelCategories={[]}
        selectedApparelCategory=""
        selectedSsProduct={null}
        selectedSsColor={null}
        selectedSsSize={null}
        sizeOptionsForBreakdown={["S", "M", "L"]}
        sizeQuantities={{}}
        onSelectCategory={noop}
        onSelectProduct={noop}
        onSelectColor={noop}
        onSelectSize={noop}
        onSelectGarmentType={noop}
        onSelectFallbackGarmentColor={noop}
        onTogglePrintLocation={noop}
        onSelectInkColors={noop}
        onSelectLocationInkColors={noop}
        onUpdatePrintMethod={noop}
        onUpdateSpecialOrder={noop}
        onUpdateSizeQuantity={noop}
        onSetSizeQuantity={noop}
        onResetSizeBreakdown={noop}
        onSetRoughQuantity={noop}
        sizesEntered={false}
      />
    );

  test("DTF asks for sizes and drops the ink question", () => {
    const html = render(dtf({ printLocations: ["Left Chest", "Back"] }));
    assert.match(html, /data-testid="dtf-sizes"/);
    assert.match(html, /Priced as up to 16 sq in/);
    assert.match(html, /Priced as 101 to 154 sq in/);
    assert.doesNotMatch(html, /Ink Colors/);
  });

  test("screen printing keeps its ink question and shows no sizes", () => {
    const html = render({ ...defaultApparelQuote });
    assert.match(html, /Ink Colors/);
    assert.doesNotMatch(html, /data-testid="dtf-sizes"/);
  });
});
