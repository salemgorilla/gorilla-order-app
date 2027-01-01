/**
 * APPAREL PRICING — the shop's Printavo screen-print matrix, as data.
 *
 * Gabe, 2026-09-06: "I need to use the latest matrix we created for
 * Printavo as the source of our app pricing" — the 22 Aug corrected matrix,
 * markup included. This file IS that matrix. It replaced a formula table
 * ($8 / $6 / $4.75 / $4 / $3.25 by run, +$0.65 a colour, +$2.50 a location,
 * +$0.75 underbase, blank at S&S × 1.4) that had been the app's price since
 * 21 Aug and was confirmed "the default for now" on the 4th — for two days.
 * PRICING.md carries both, and why one replaced the other.
 *
 * THE 2027 MATRIX, 2026-12-29. Printing moved to the matrix worked out from
 * the shop's contract sheet (+10%, x 1.5), the same file made for loading into
 * Printavo (tests/fixtures/printavo-screen-print-2027.csv; Gabe said yes to
 * moving the app and the hoodie special together that day). It starts at 12
 * pieces, so 1 to 11 keep the 22 Aug row, which almost nobody
 * meets: the minimum is 12, and 6 pieces already cost less at the 12 row. It has no
 * 288 row: 288 to 359 price at the 144 row, or at the 360 row's minimum once
 * that is less, so no count in that stretch costs more than a bigger one.
 *
 * TEES HAVE THEIR OWN PRINT PRICES, 2027-01-01. T-shirts, long sleeve tees and
 * tanks price the front and the back from two columns of their own
 * (tests/fixtures/tee-front-2027-01.csv and tee-back-2027-01.csv). The front
 * price goes to the side with the most colours, the back price to the other
 * side at its own count. A sleeve or a third print, and every other garment,
 * stay on `perPieceByColors`, and so do 1 to 11 pieces, which those files do
 * not hold. Which print takes which price: teePrintRates() in
 * lib/apparel-pricing.ts. Which garments are tees: hasTeePrintPrices() in
 * lib/print-placements.ts.
 *
 * ── THE SHAPE ─────────────────────────────────────────────────────────────
 * Quantity tiers down, colour count across, and which price of the blank goes
 * with each tier.
 * Every cell is PRINT PER PIECE FOR ONE LOCATION. Everything the matrix
 * does not hold is a rule beside it, in lib/apparel-pricing.ts:
 *
 *   tier lookup     step-down — 200 pieces price at the 144 row
 *   never pay more  a bigger tier's minimum never costs more than your
 *                   count at your tier (the yard-sign rule, kept)
 *   locations       each placement is its own pass through the matrix at
 *                   the design's colour count ("cost is based on colour per
 *                   print placement" — the matrix's own published basis)
 *   underbase       a white underbase on a dark garment is ONE MORE COLOUR,
 *                   nothing else — it is a screen and a pass like any other
 *   screens         $25 per colour per location, on top (published adder)
 *   the blank       a finished price per run size, worked out on the server
 *                   (lib/garment-markup.ts) and served by the catalogue. This
 *                   file is in the script every visitor downloads, so it says
 *                   which price a tier uses and never how the price was made
 *
 * ── THE NUMBERS ARE THE DECISION ──────────────────────────────────────────
 * Change a cell here and tests/apparel-price-sheet.test.ts shows the diff;
 * tests/pricing-invariants.test.ts refuses a cell that makes a bigger run
 * cheaper than a smaller one — which is exactly the defect the 22 Aug
 * correction fixed in the original export (D1–D3 in PRICING.md).
 */

import { retail2 } from "./retail";

/** The run sizes at which the blank's own price changes, smallest first. */
export const GARMENT_ROWS = ["1", "144", "2496"] as const;
export type GarmentRow = (typeof GARMENT_ROWS)[number];

export type ApparelMatrixTier = {
  /** The run size this row starts at. Rows are ranges: 24 means 24–47. */
  minQuantity: number;
  /** Print per piece, one location, indexed by colour count 1..7. */
  perPieceByColors: number[];
  /**
   * The same, on a T-shirt, long sleeve tee or tank: the print on the side
   * with the most colours, and the print on the other side.
   */
  teeFrontByColors: number[];
  teeBackByColors: number[];
  /**
   * Which of the blank's prices goes with this run size: the run the price
   * starts at. The catalogue serves one finished price for each.
   */
  garmentRow: GarmentRow;
};

/**
 * THE SHOP'S OLD PRICE BOOK. Edit numbers HERE. Exported for tests/retail-uplift.test.ts ONLY — never price from it: the app prices
 * from `apparelPricingConfig` below, which is this plus 3% on every dollar
 * figure (Gabe's retail price, 2026-11-11, lib/retail.ts). The blank's 3% goes
 * on its finished price (lib/ss-activewear.ts getMarkedUpPrice).
 */
export const engineApparelConfig = {
  tiers: [
    {
      minQuantity: 1,
      perPieceByColors: [21.0, 41.0, 61.0, 71.0, 80.0, 91.0, 101.0],
      teeFrontByColors: [21.0, 41.0, 61.0, 71.0, 80.0, 91.0, 101.0],
      teeBackByColors: [21.0, 41.0, 61.0, 71.0, 80.0, 91.0, 101.0],
      garmentRow: "1",
    },
    {
      minQuantity: 12,
      perPieceByColors: [9.90, 10.73, 11.55, 12.38, 13.20, 14.03, 14.85],
      teeFrontByColors: [6.05, 7.35, 8.65, 9.95, 11.25, 12.50, 13.80],
      teeBackByColors: [4.65, 5.90, 7.20, 8.50, 9.80, 11.10, 12.35],
      garmentRow: "1",
    },
    {
      minQuantity: 24,
      perPieceByColors: [7.85, 8.58, 9.24, 9.90, 10.56, 11.22, 11.88],
      teeFrontByColors: [5.05, 5.95, 6.90, 7.80, 8.75, 9.65, 10.60],
      teeBackByColors: [2.85, 3.75, 4.70, 5.60, 6.55, 7.45, 8.40],
      garmentRow: "1",
    },
    {
      minQuantity: 48,
      perPieceByColors: [6.77, 7.10, 7.43, 7.92, 8.25, 8.67, 8.91],
      teeFrontByColors: [4.15, 4.80, 5.40, 6.05, 6.70, 7.35, 8.00],
      teeBackByColors: [2.20, 2.85, 3.50, 4.10, 4.75, 5.40, 6.05],
      garmentRow: "1",
    },
    {
      minQuantity: 72,
      perPieceByColors: [6.44, 6.77, 7.10, 7.35, 7.59, 7.85, 8.10],
      teeFrontByColors: [3.00, 3.45, 3.95, 4.45, 4.95, 5.45, 5.95],
      teeBackByColors: [1.65, 2.15, 2.65, 3.15, 3.60, 4.10, 4.60],
      garmentRow: "1",
    },
    {
      minQuantity: 144,
      perPieceByColors: [3.96, 4.29, 4.62, 4.95, 5.28, 5.61, 5.94],
      teeFrontByColors: [2.45, 2.80, 3.15, 3.50, 3.85, 4.20, 4.50],
      teeBackByColors: [1.10, 1.45, 1.80, 2.15, 2.50, 2.85, 3.20],
      garmentRow: "144",
    },
    {
      minQuantity: 360,
      perPieceByColors: [3.30, 3.63, 3.96, 4.29, 4.62, 4.95, 5.28],
      teeFrontByColors: [2.45, 2.80, 3.15, 3.50, 3.85, 4.20, 4.50],
      teeBackByColors: [1.10, 1.45, 1.80, 2.15, 2.50, 2.85, 3.20],
      garmentRow: "144",
    },
    {
      minQuantity: 840,
      perPieceByColors: [2.81, 2.97, 3.14, 3.30, 3.47, 3.63, 3.80],
      teeFrontByColors: [2.45, 2.80, 3.14, 3.30, 3.47, 3.63, 3.80],
      teeBackByColors: [1.10, 1.45, 1.80, 2.15, 2.50, 2.85, 3.20],
      garmentRow: "144",
    },
    {
      minQuantity: 2496,
      perPieceByColors: [2.48, 2.57, 2.64, 2.73, 2.81, 2.90, 2.97],
      teeFrontByColors: [2.45, 2.57, 2.64, 2.73, 2.81, 2.90, 2.97],
      teeBackByColors: [1.10, 1.45, 1.80, 2.15, 2.50, 2.85, 2.97],
      garmentRow: "2496",
    },
    {
      minQuantity: 5001,
      perPieceByColors: [1.65, 1.74, 1.82, 1.91, 1.98, 2.07, 2.15],
      teeFrontByColors: [1.65, 1.74, 1.82, 1.91, 1.98, 2.07, 2.15],
      teeBackByColors: [1.10, 1.45, 1.80, 1.91, 1.98, 2.07, 2.15],
      garmentRow: "2496",
    },
  ] as ApparelMatrixTier[],

  /** The matrix's widest column. More colours than this quote by hand. */
  maxColorsPerLocation: 7,

  /** Published adder: one screen per colour per location. */
  setupFeePerColorPerLocation: 25,

  /**
   * The blank price the size grid shows before a run size exists: the
   * smallest run's. The estimate then uses the charged tier's own.
   */
  baseGarmentRow: "1" as GarmentRow,
};

/** The same book at retail: print cells and the screen fee plus 3%, to the cent. */
export const apparelPricingConfig: typeof engineApparelConfig = {
  ...engineApparelConfig,
  tiers: engineApparelConfig.tiers.map((tier) => ({
    ...tier,
    perPieceByColors: tier.perPieceByColors.map(retail2),
    teeFrontByColors: tier.teeFrontByColors.map(retail2),
    teeBackByColors: tier.teeBackByColors.map(retail2),
  })),
  setupFeePerColorPerLocation: retail2(engineApparelConfig.setupFeePerColorPerLocation),
};
