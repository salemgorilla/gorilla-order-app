/**
 * DTF on the apparel flow (lib/dtf.ts, lib/dtf-pricing-config.ts).
 *
 * Gabe, 2026-12-29: "I need to add a DTF section to our quoting app" and
 * "Use new pricing", repriced that afternoon. Pins: every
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
import { GARMENT_MARKUP } from "../lib/garment-markup";
import { catalogSizePrices } from "../lib/ss-activewear";
import {
  describePrint,
  dtfBandIndex,
  dtfImageCount,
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

/** The shop's DTF pricing workbook as of 2026-12-29, retyped, not imported. */
const TABLE: Array<[number, number[]]> = [
  [1, [15, 16.75, 19.5, 23, 28, 32.5, 38, 44.25]],
  [2, [8.75, 10.5, 13.25, 16.75, 21.75, 26.25, 31.75, 38]],
  [6, [4.5, 6.5, 9, 12.5, 17.5, 22, 27.5, 34]],
  [12, [3.5, 5.5, 8, 11.5, 16.5, 21, 26.5, 32.75]],
  [24, [3, 4.5, 7, 10.25, 14.75, 19, 24, 29.75]],
  [48, [3, 4.25, 6.25, 9.5, 13.75, 17.75, 22.5, 28]],
  [96, [3, 4, 6, 9, 13.25, 17, 21.5, 26.75]],
  [192, [3, 3.75, 6, 9, 13, 16.75, 21.5, 26.75]],
  [350, [3, 3.75, 6, 9, 13, 16.75, 21.5, 26.75]],
];

const LEFT_CHEST: DtfSize = { width: 4, height: 4 };
const FULL: DtfSize = { width: 11, height: 14 };

/** $3.00 + $14.75 a piece, each at retail: 3.09 + 15.19. */
const CHEST_AND_BACK_AT_24 = 18.28;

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
    assert.equal(engineDtfConfig.setupFeePerImage, 20);
    assert.equal(dtfPricingConfig.setupFeePerImage, 20.6);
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

  test("setup per image, whatever the garments, and none on a repeat design", () => {
    const both = dtf({ printLocations: ["Left Chest", "Back"] });
    // Gabe: "$20 per image". Different art front and back is two.
    assert.equal(cart(both, 24).setupTotal, 41.2);
    assert.equal(cart(dtf(), 24).setupTotal, 20.6);
    // The same art in both spots is one, and a stale answer cannot exceed the spots.
    assert.equal(cart({ ...both, dtfImages: 1 }, 24).setupTotal, 20.6);
    assert.equal(cart(dtf({ dtfImages: 3 }), 24).setupTotal, 20.6);
    assert.equal(cart({ ...both, dtfRepeatDesign: true }, 24).setupTotal, 0);
    const twoGarments = quoteApparelCart(
      [
        { id: "a", garmentLabel: "Tee", colorName: "White", garmentUnitPrice: 10, quantity: 12 },
        { id: "b", garmentLabel: "Hoodie", colorName: "Black", garmentUnitPrice: 20, quantity: 12 },
      ],
      apparelPrintSpec(both, [])
    );
    assert.equal(twoGarments.setupTotal, 41.2);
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

  test("the blank is the smallest run's price at every quantity", () => {
    // Gabe, 2026-12-29. If the screen print blank ever moves, DTF moves with
    // it: this stops that happening unnoticed.
    assert.equal(GARMENT_MARKUP[dtfPricingConfig.garmentRow], 0.5);
    const { priceByRow } = catalogSizePrices(6.08);
    assert.equal(priceByRow[dtfPricingConfig.garmentRow], 9.39);
    const big = quoteApparelCart(
      [{ id: "a", garmentLabel: "Tee", colorName: "White", garmentPriceByRow: priceByRow, quantity: 3000 }],
      apparelPrintSpec(dtf(), [])
    );
    assert.equal(big.garmentUnitPrice, 9.39);
    const quote = quoteApparelCart(
      [{ id: "a", garmentLabel: "Tee", colorName: "White", garmentPriceByRow: priceByRow, quantity: 24 }],
      apparelPrintSpec(dtf(), [])
    );
    assert.equal(quote.garmentTotal, 225.36);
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
            dtfImages: dtfImageCount(quote),
            supplier: { productName: "Basic Tee", catalogStyle: "39", sku: "X" },
          },
          pricing: { ...pricing, quoteRequired: false },
        };
        const plan = buildPrintavoQuotePlan({ quoteNumber: "GS-DTF", order, artworkAnalysis: null });
        assert.equal(printavoBill(plan).preTax, pricing.total);
        assert.equal(isStickerOrder(order as never), false);
        const text = JSON.stringify(plan);
        assert.match(text, /DTF setup \(first run, 2 images\)/);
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
        onOpenRequest={noop}
      quoteFirstCards={[]}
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
    assert.doesNotMatch(html, /Ink colors/);
  });

  test("two placements ask how many different images, one placement or a repeat does not", () => {
    const two = { printLocations: ["Left Chest", "Back"] };
    const html = render(dtf(two));
    assert.match(html, /How many different images/);
    assert.match(html, /\$20\.60 setup per image/);
    assert.doesNotMatch(render(dtf()), /How many different images/);
    assert.doesNotMatch(render(dtf({ ...two, dtfRepeatDesign: true })), /How many different images/);
  });

  test("screen printing keeps its ink question and shows no sizes", () => {
    const html = render({ ...defaultApparelQuote });
    assert.match(html, /Ink colors/);
    assert.doesNotMatch(html, /data-testid="dtf-sizes"/);
  });
});
