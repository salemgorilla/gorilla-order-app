/**
 * Embroidery on the apparel flow (lib/embroidery.ts), for the hats and
 * beanies on the short lists.
 *
 * Gabe, 2026-12-30: "Use our old embroidery pricing for now". Pins: every cell
 * of that sheet, a gap charged at the next column up, his 6-piece minimum, his
 * $35 digitizing for a new design ("show $35", 2026-12-31) in the total and
 * once per quote, printed garments staying where they were,
 * and one total on the screen and on the Printavo quote. The blank costs here
 * are made up: the shop's own never go in this repository.
 */
import assert from "node:assert/strict";
import test, { describe } from "node:test";

import { renderToStaticMarkup } from "react-dom/server";

import ApparelBuilder from "../features/apparel/ApparelBuilder";
import ApparelSummaryCard from "../features/apparel/ApparelSummaryCard";
import type { SsCatalogColor, SsCatalogProduct } from "../features/types";
import { defaultApparelQuote, type ApparelQuote } from "../lib/apparel";
import { describeEstimateSizes, garmentPriceByRow } from "../lib/apparel-blend";
import { quoteApparelCart, withApparelRush } from "../lib/apparel-cart";
import {
  apparelPrintSpec,
  extraGarmentLineErrors,
  hasLeftOutGarmentLine,
  newExtraGarmentLine,
  resolveExtraGarmentLines,
} from "../lib/apparel-cart-lines";
import { apparelCatalogItems } from "../lib/apparel-catalog";
import { describePrint } from "../lib/dtf";
import {
  digitizingNote,
  EMBROIDERY_LOCATIONS,
  embroideryMinimumMessage,
  isEmbroideryQuote,
  nextEmbroideryBreak,
  priceEmbroideryRun,
  stitchBandFor,
} from "../lib/embroidery";
import {
  DIGITIZING_FEE,
  EMBROIDERY_STITCH_BANDS,
  embroideryPricingConfig,
  engineEmbroideryConfig,
} from "../lib/embroidery-pricing-config";
import { buildQuoteEmail } from "../lib/email";
import { listedProduct } from "../lib/garment-catalog";
import { GARMENT_MARKUP } from "../lib/garment-markup";
import { garmentOrderLines, listedStyle, type GarmentCosts } from "../lib/garment-price-list";
import { ONE_SIZE, isOneSize } from "../lib/one-size";
import { apparelOffers } from "../lib/order-offers";
import { garmentFamily, isHeadwear, keepOfferedPlacements } from "../lib/print-placements";
import { buildPrintavoQuotePlan } from "../lib/printavo";
import { retail2 } from "../lib/retail";
import { isStickerOrder } from "../lib/sticker-repricing";
import { getApparelFieldErrors } from "../lib/validation";
import { printavoBill } from "./helpers/printavo-bill";

/** The sheet exported from Printavo on 2026-08-22, retyped, not imported. */
const SHEET: Array<[number, number[]]> = [
  [6, [6.25, 6.9, 7.49, 8.14, 8.76, 8.5, 10, 17.5]],
  [12, [5.5, 6.05, 6.6, 7.15, 7.7, 8.25, 9.75, 17.25]],
  [48, [5, 5.4, 5.8, 6.2, 6.6, 7, 8.25, 16]],
  [144, [4.6, 5, 5.4, 5.8, 6.2, 6.6, 7.85, 15.6]],
  [432, [4.2, 4.6, 5, 5.4, 5.8, 6.2, 7.4, 15.2]],
  [731, [3.8, 4.2, 4.6, 5, 5.4, 5.8, 7, 14.8]],
  [1000, [3.5, 3.86, 4.22, 4.58, 4.94, 5.3, 6.5, 14.3]],
];

/** Made up. */
const COSTS: GarmentCosts = {
  readOn: "2026-12-30",
  styles: Object.fromEntries(
    ["VC300A", "LP101", "6089M", "SP12"].map((style) => [style, { ss: { color: [4] } }])
  ),
};

const product = (style: string, category = "Snapbacks") =>
  ({
    ...listedProduct(listedStyle(style)!, COSTS),
    customerLabel: style,
    customerCategory: category,
    catalogNotes: "",
  }) as unknown as SsCatalogProduct;
const hat = product("6089M");
const black = hat.colors.find((color) => color.colorName === "Black")!;

const hats = (overrides: Partial<ApparelQuote> = {}): ApparelQuote => ({
  ...defaultApparelQuote,
  printMethod: "embroidery",
  printLocations: EMBROIDERY_LOCATIONS,
  garmentType: "Flat Bill Snapback",
  garmentColor: "Black",
  sizeBreakdown: ONE_SIZE,
  ...overrides,
});

const cart = (quote: ApparelQuote, quantity: number, color: SsCatalogColor = black) =>
  quoteApparelCart(
    [
      {
        id: "a",
        garmentLabel: "Flat Bill Snapback",
        colorName: color.colorName,
        catalogStyle: "6089M",
        garmentPriceByRow: garmentPriceByRow(color, null, quantity),
        quantity,
        sizeBreakdown: ONE_SIZE,
      },
    ],
    apparelPrintSpec(quote, [])
  );

describe("the embroidery table", () => {
  test("every cell is the August 22 sheet's", () => {
    assert.deepEqual(
      engineEmbroideryConfig.tiers.map((tier) => [tier.minQuantity, tier.perPieceByBand]),
      SHEET
    );
  });

  test("the app charges it at retail, and the blank at the sheet's own markup", () => {
    embroideryPricingConfig.tiers.forEach((tier, row) => {
      assert.deepEqual(tier.perPieceByBand, SHEET[row][1].map(retail2));
      // The sheet's last column: 150% under 144 pieces, 140% from there up.
      assert.equal(GARMENT_MARKUP[tier.garmentRow], tier.minQuantity < 144 ? 0.5 : 0.4);
    });
  });

  test("a stitch count the sheet has no column for is charged at the next one up", () => {
    const at = (stitches: number) => stitchBandFor(stitches);
    assert.deepEqual([1, 5000, 5001, 6000, 6001, 7000], [1, 5000, 5001, 6000, 6001, 7000].filter((n) => at(n) >= n));
    assert.equal(at(5000), 5000);
    assert.equal(at(5001), 7000);
    assert.equal(at(11500), 13000);
    assert.equal(at(13001), 20000);
    assert.equal(at(90000), 20000);
  });
});

describe("pricing a run of hats", () => {
  test("12 at up to 5,000 stitches is the blank at 1.5 plus $5.50, each at retail", () => {
    const quote = cart(hats(), 12);
    // Made-up $4 blank: 6.00 -> 6.18, stitching 5.50 -> 5.67.
    assert.equal(quote.garmentUnitPrice, 6.18);
    assert.equal(quote.printUnitPrice, 5.67);
    assert.equal(quote.setupTotal, 35);
    assert.equal(quote.total, 177.2);
    assert.equal(quote.garmentRow, "1");
  });

  test("24 has no row, so it prices at the 12 one; 144 moves the blank too", () => {
    assert.equal(cart(hats(), 24).printUnitPrice, 5.67);
    const big = cart(hats(), 144);
    assert.equal(big.garmentRow, "144");
    assert.equal(big.garmentUnitPrice, retail2(5.6));
    assert.equal(big.printUnitPrice, retail2(4.6));
  });

  test("more stitches cost more, except the sheet's own dip at 6 pieces", () => {
    for (const quantity of [12, 48, 200, 1200]) {
      const totals = EMBROIDERY_STITCH_BANDS.map((embroideryStitches) => cart(hats({ embroideryStitches }), quantity).total);
      assert.deepEqual(totals, [...totals].sort((a, b) => a - b), `${quantity}`);
    }
  });

  test("never pay more than a bigger run", () => {
    for (const stitches of EMBROIDERY_STITCH_BANDS) {
      for (let quantity = 6; quantity <= 1100; quantity += 1) {
        const at = (n: number) => cart(hats({ embroideryStitches: stitches }), n).total;
        assert.ok(at(quantity) <= at(quantity + 1), `${quantity} at ${stitches}`);
      }
    }
  });

  test("two hats with one design are one run, and the next break is named", () => {
    const lines = [{ ...newExtraGarmentLine(), productId: hat.id, colorName: "Navy", quantity: 24 }];
    const quote = quoteApparelCart(
      [
        { id: "a", garmentLabel: "Hat", colorName: "Black", garmentPriceByRow: garmentPriceByRow(black, null, 24), quantity: 24 },
        ...resolveExtraGarmentLines(lines, [hat]),
      ],
      apparelPrintSpec(hats(), lines)
    );
    assert.equal(quote.printUnitPrice, retail2(5));
    assert.equal(quote.setupTotal, 35);
    assert.equal(quote.lines[1].sizeBreakdown, ONE_SIZE);
    assert.equal(nextEmbroideryBreak(12), 48);
    assert.equal(nextEmbroideryBreak(1000), null);
  });

  test("a color costs nothing extra: thread has no underbase", () => {
    assert.equal(apparelPrintSpec(hats(), []).hasUnderbase, false);
    assert.equal(cart(hats(), 12).total, cart(hats({ garmentColor: "White" }), 12).total);
  });

  test("digitizing is $35 as the customer sees it, once, and nothing on a design we have stitched", () => {
    assert.equal(DIGITIZING_FEE, 35);
    const run = { quantity: 6, stitches: 5000, garmentTotalAt: () => 0 };
    assert.equal(priceEmbroideryRun(run).setupTotal, 35);
    assert.equal(priceEmbroideryRun({ ...run, repeatDesign: true }).setupTotal, 0);
    for (const quantity of [6, 12, 48, 144, 1000]) {
      const again = cart(hats({ embroideryRepeatDesign: true }), quantity);
      assert.equal(again.setupTotal, 0);
      assert.equal(cart(hats(), quantity).total, Math.round((again.total + 35) * 100) / 100);
    }
  });
});

describe("printed garments are untouched", () => {
  test("a stitch count left on a shirt does not move it", () => {
    const line = [{ id: "a", garmentLabel: "Tee", colorName: "White", garmentUnitPrice: 10, quantity: 24 }];
    const plain = quoteApparelCart(line, apparelPrintSpec(defaultApparelQuote, []));
    const left = quoteApparelCart(
      line,
      apparelPrintSpec({ ...defaultApparelQuote, embroideryStitches: 20000, embroideryRepeatDesign: true }, [])
    );
    assert.deepEqual(left, plain);
    assert.equal(plain.setupTotal, 25.75);
  });

  test("a flat-rate offer is never embroidery", () => {
    assert.equal(isEmbroideryQuote({ printMethod: "embroidery", promo: "hoodie-50" }), false);
  });

  test("looking at a hat leaves the shirt's placements alone", () => {
    assert.deepEqual(keepOfferedPlacements(["Left Chest", "Back"], "headwear"), ["Left Chest", "Back"]);
  });
});

describe("the four hats", () => {
  const listed = apparelCatalogItems.filter((item) => isHeadwear(item.style));

  test("are headwear, one size, and priced the same in every color", () => {
    assert.deepEqual(listed.map((item) => item.style), ["VC300A", "LP101", "6089M", "SP12"]);
    for (const { style } of listed) {
      assert.equal(garmentFamily({ catalogStyle: style }), "headwear");
      const { colors } = product(style);
      assert.equal(colors.length, listedStyle(style)!.colors.length);
      for (const color of colors) {
        assert.ok(isOneSize(color));
        assert.equal(color.sizes[0].markedUpPrice, 6.18);
        assert.match(color.frontImage ?? "", /\/\d+_f_fl\.jpg$/);
      }
      assert.equal(new Set(listedStyle(style)!.colors.map((color) => color.photo)).size, colors.length);
      assert.equal(colors[0].colorName, "Black");
    }
  });

  test("no size mix is assumed about one size, so nothing is rounded up", () => {
    assert.equal(garmentPriceByRow(black, null, 12)["1"], 6.18);
    assert.equal(describeEstimateSizes(black), "One size, one price.");
  });

  test("the shop is told who sells it, with its count", () => {
    assert.deepEqual(garmentOrderLines("6089M", "Black", ONE_SIZE, COSTS), [
      "Blank: YP Classics 6089M, order from S&S Activewear, style 6089M, color Black: One size. SanMar has no price for it.",
    ]);
  });
});

describe("hats and shirts never share a quote", () => {
  test("a shirt left on a hat quote is named, never priced or dropped", () => {
    const line = { ...newExtraGarmentLine(), productId: "tee", colorName: "White", quantity: 12 };
    assert.equal(resolveExtraGarmentLines([line], [hat]).length, 0);
    assert.equal(hasLeftOutGarmentLine([line], [hat]), true);
    assert.match(extraGarmentLineErrors([line], [hat])[line.id], /can't go on this quote/);
  });
});

describe("the form's rules", () => {
  const order = {
    customer: { customerName: "Dana Test", email: "dana@example.com" },
    artwork: { file: { name: "art.png" } },
    production: { needBy: "2027-02-01" },
  };
  const errors = (quantity: number) =>
    getApparelFieldErrors({ ...hats({ quantity }), hasUnderbase: false }, order, 0, "2026-11-21");

  test("6 is the minimum, and no ink color rule reaches it", () => {
    assert.deepEqual(errors(6), {});
    assert.equal(errors(5).quantity, "Embroidery starts at 6 pieces. You have 5, so add 1 more.");
    assert.equal(embroideryMinimumMessage(6), null);
  });
});

describe("what the shop receives", () => {
  for (const [quantity, embroideryRepeatDesign] of [6, 11, 12, 47, 48, 143, 144, 1000].flatMap(
    (n) => [[n, false], [n, true]] as Array<[number, boolean]>
  )) {
    for (const needBy of ["2026-09-17", "2026-10-14"]) {
      test(`${quantity} hats, ${embroideryRepeatDesign ? "a reorder" : "a new design"}, in hand ${needBy}: the Printavo quote is the screen's total`, () => {
        const quote = hats({ quantity, embroideryStitches: 8000, embroideryRepeatDesign });
        const pricing = withApparelRush(cart(quote, quantity), { needBy, lane: "slow", today: "2026-09-04" });
        const order = {
          customer: { customerName: "Sweep", email: "sweep@example.com" },
          production: { needBy, deliveryMethod: "Pickup" },
          product: {
            type: "T-Shirts & Apparel",
            garmentType: quote.garmentType,
            quantity,
            garmentColor: "Black",
            printLocations: quote.printLocations,
            printMethod: "EMBROIDERY",
            embroideryRepeatDesign,
            inkColors: describePrint(quote),
            sizeBreakdown: ONE_SIZE,
            supplier: { productName: "Flat Bill Snapback", catalogStyle: "6089M", sku: "X" },
          },
          pricing: { ...pricing, quoteRequired: false },
        };
        const plan = buildPrintavoQuotePlan({ quoteNumber: "GS-EMB", order, artworkAnalysis: null });
        assert.equal(printavoBill(plan).preTax, pricing.total);
        assert.equal(isStickerOrder(order as never), false);
        const text = JSON.stringify(plan);
        assert.match(text, /EMBROIDERY, NOT PRINT/);
        if (embroideryRepeatDesign) {
          assert.match(text, /no digitizing was charged: check, and add \$35\.00/);
          assert.doesNotMatch(text, /Digitizing \(one time/);
        } else {
          assert.match(text, /The one-time \$35\.00 digitizing charge is in the price/);
          assert.match(text, /"description":"Digitizing \(one time, new design\)"[^}]*"price":35\b/);
        }
        assert.match(text, /up to 8,000 stitches/);
        assert.doesNotMatch(text, /Screens \/ setup|Printing \(|Ink:/);
      });
    }
  }

  test("the shop email says embroidery and carries the digitizing", () => {
    const quote = hats({ quantity: 12 });
    const email = JSON.stringify(
      buildQuoteEmail({
        quoteNumber: "GS-EMB",
        receivedAt: "2026-12-31T12:00:00Z",
        artworkAnalysis: null,
        order: {
          customer: { customerName: "Dana", email: "dana@example.com" },
          production: { needBy: "2027-02-01", deliveryMethod: "Pickup" },
          product: {
            type: "T-Shirts & Apparel",
            garmentType: quote.garmentType,
            quantity: 12,
            garmentColor: "Black",
            printLocations: quote.printLocations,
            printMethod: "EMBROIDERY",
            inkColors: describePrint(quote),
            sizeBreakdown: ONE_SIZE,
            supplier: { productName: "Flat Bill Snapback", catalogStyle: "6089M" },
          },
          pricing: { ...cart(quote, 12), quoteRequired: false },
        },
      } as never)
    );
    assert.match(email, /\*\*\* EMBROIDERY \*\*\*/);
    assert.match(email, /Digitizing: \$35\.00/);
    assert.match(email, /digitizing charge is in the price/);
    assert.doesNotMatch(email, /Setup \/ Screens|Ink Colors/);
  });
});

describe("the offers", () => {
  const rows = (quantity: number) => {
    const quote = hats({ quantity });
    const state = {
      quote,
      product: hat,
      color: black,
      sizes: null,
      extraLines: [],
      products: [hat],
      needBy: "",
      lane: "slow" as const,
    };
    return apparelOffers(state, cart(quote, quantity).total);
  };

  test("only a bigger run, at its real price: no ink, transfer or back print", () => {
    const [row, ...others] = rows(40);
    assert.deepEqual(others, []);
    assert.equal(row.id, "apparel_next_run");
    assert.equal(row.delta, Math.round((cart(hats(), 48).total - cart(hats(), 40).total) * 100) / 100);
    assert.deepEqual(rows(3), []);
  });
});

describe("the screens, which the order page, kiosk and Pro Desk all render", () => {
  const noop = () => {};
  const builder = (quote: ApparelQuote) =>
    renderToStaticMarkup(
      <ApparelBuilder
        apparelQuote={quote}
        artworkAnalysis={{ estimatedColorCount: 3 } as never}
        ssCatalogStatus="loaded"
        hasSsProducts
        filteredSsProducts={[hat]}
        quoteFirstCards={[]}
        apparelCategories={["Snapbacks"]}
        selectedApparelCategory="Snapbacks"
        selectedSsProduct={hat}
        selectedSsColor={black}
        selectedSsSize={black.sizes[0]}
        sizeOptionsForBreakdown={[ONE_SIZE]}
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
        onUpdateSizeQuantity={noop}
        onSetSizeQuantity={noop}
        onResetSizeBreakdown={noop}
        onSetRoughQuantity={noop}
        sizesEntered={false}
      />
    );

  test("a hat asks for a count and stitches, and nothing about printing or sizes", () => {
    const html = builder(hats());
    assert.match(html, /data-testid="embroidery-options"/);
    assert.match(html, /This price covers[\s\S]*up to 5,000 stitches/);
    assert.match(html, /We count them from your\s+artwork and confirm your price before you pay/);
    assert.doesNotMatch(html, /Ink Colors|Print Method|Print Locations|Size Breakdown|Auto Color Count|screens|Shirt price/i);
  });

  test("digitizing is $35 on the builder and in the summary's total, and gone on a reorder", () => {
    for (const [quote, row, words] of [
      [hats({ quantity: 12 }), "$35.00", /Includes a one-time \$35\.00 digitizing charge/],
      [hats({ quantity: 12, embroideryRepeatDesign: true }), "$0.00", /No digitizing charge/],
    ] as Array<[ApparelQuote, string, RegExp]>) {
      const pricing = cart(quote, 12);
      const summary = renderToStaticMarkup(
        <ApparelSummaryCard
          garmentColor={black}
          apparelQuote={quote}
          apparelPricing={pricing as never}
          apparelEstimateBasis="assumed"
          artworkAnalysis={null}
        />
      );
      assert.match(digitizingNote(quote), words);
      const said = digitizingNote(quote).replace(/'/g, "&#x27;");
      for (const html of [builder(quote), summary]) assert.ok(html.includes(said));
      assert.ok(summary.replace(/<[^>]+>/g, "").includes(`Digitizing${row}`));
      assert.doesNotMatch(summary, /Not included/);
      assert.match(summary, /at 48 pieces the embroidery rate drops/);
      // The shop's own name is the one "Printing" an embroidery order shows.
      assert.doesNotMatch(summary.replaceAll("Gorilla Printing", ""), /Screens|Printing|shirts|Enter your sizes|Size breakdown/);
    }
  });
});
