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
 * TEES HAVE A PRICE LIST OF THEIR OWN, 2027-01-02, in `teeTiers`: a front
 * price and a back price from 12 pieces up (tests/fixtures/tee-print-plan.csv),
 * with the blank at one price at every count. T-shirts, long sleeve tees and
 * tanks, youth and toddler included. HOODIES, ZIPS AND CREWNECKS PRINT OFF IT
 * TOO (hasTeePrintPrices in lib/print-placements.ts), with their blank at the
 * tier's own price. Which print takes which price: teePrintRates() in
 * lib/apparel-pricing.ts. Under 12 pieces, see priceApparelRun()
 * there.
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
 *   oversize        a screen for the Oversize Front or Oversize Back is $50
 *                   in place of $25
 *   ink changes     $30 for each ink colour swapped part way through the run
 *   sleeves         a sleeve costs the front's cell plus $1.00 a shirt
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
   * Which of the blank's prices goes with this run size: the run the price
   * starts at. The catalogue serves one finished price for each.
   */
  garmentRow: GarmentRow;
};

/** One row of the tees' own list: front and back, by colour count 1..7. */
export type TeePrintTier = {
  minQuantity: number;
  /** The print on the front, or on the back when nothing is on the front. */
  frontByColors: number[];
  /** The print on the back of a tee that has one on the front too. */
  backByColors: number[];
};

/**
 * THE SHOP'S OLD PRICE BOOK. Edit numbers HERE. Exported for tests/retail-uplift.test.ts ONLY — never price from it: the app prices
 * from `apparelPricingConfig` below, which is this plus 3% on every dollar
 * figure but the flat fees (Gabe's retail price, 2026-11-11, lib/retail.ts). The blank's 3% goes
 * on its finished price (lib/ss-activewear.ts getMarkedUpPrice).
 */
export const engineApparelConfig = {
  tiers: [
    { minQuantity: 1, perPieceByColors: [21.0, 41.0, 61.0, 71.0, 80.0, 91.0, 101.0], garmentRow: "1" },
    { minQuantity: 12, perPieceByColors: [9.90, 10.73, 11.55, 12.38, 13.20, 14.03, 14.85], garmentRow: "1" },
    { minQuantity: 24, perPieceByColors: [7.85, 8.58, 9.24, 9.90, 10.56, 11.22, 11.88], garmentRow: "1" },
    { minQuantity: 48, perPieceByColors: [6.77, 7.10, 7.43, 7.92, 8.25, 8.67, 8.91], garmentRow: "1" },
    { minQuantity: 72, perPieceByColors: [6.44, 6.77, 7.10, 7.35, 7.59, 7.85, 8.10], garmentRow: "1" },
    { minQuantity: 144, perPieceByColors: [3.96, 4.29, 4.62, 4.95, 5.28, 5.61, 5.94], garmentRow: "144" },
    { minQuantity: 360, perPieceByColors: [3.30, 3.63, 3.96, 4.29, 4.62, 4.95, 5.28], garmentRow: "144" },
    { minQuantity: 840, perPieceByColors: [2.81, 2.97, 3.14, 3.30, 3.47, 3.63, 3.80], garmentRow: "144" },
    { minQuantity: 2496, perPieceByColors: [2.48, 2.57, 2.64, 2.73, 2.81, 2.90, 2.97], garmentRow: "2496" },
    { minQuantity: 5001, perPieceByColors: [1.65, 1.74, 1.82, 1.91, 1.98, 2.07, 2.15], garmentRow: "2496" },
  ] as ApparelMatrixTier[],

  /**
   * Screen prints on tees and sweatshirts, every count from 12 up. Under 12
   * the tiers above still price them too, and the customer pays the lower.
   */
  teeTiers: [
    {
      minQuantity: 12,
      frontByColors: [9.95, 10.53, 11.12, 11.70, 12.28, 12.86, 13.45],
      backByColors: [4.37, 4.95, 5.53, 6.12, 6.70, 7.28, 7.86],
    },
    {
      minQuantity: 24,
      frontByColors: [5.58, 6.16, 6.75, 7.33, 7.91, 8.49, 9.08],
      backByColors: [3.16, 3.74, 4.32, 4.90, 5.49, 6.07, 6.65],
    },
    {
      minQuantity: 48,
      frontByColors: [4.66, 5.24, 5.83, 6.41, 6.99, 7.57, 8.16],
      backByColors: [2.67, 3.25, 3.83, 4.42, 5.00, 5.58, 6.16],
    },
    {
      minQuantity: 72,
      frontByColors: [4.37, 4.85, 5.34, 5.83, 6.31, 6.80, 7.28],
      backByColors: [2.18, 2.67, 3.16, 3.64, 4.13, 4.61, 5.10],
    },
    {
      minQuantity: 144,
      frontByColors: [3.64, 4.03, 4.42, 4.81, 5.19, 5.58, 5.97],
      backByColors: [2.18, 2.57, 2.96, 3.35, 3.74, 4.13, 4.51],
    },
    {
      minQuantity: 360,
      frontByColors: [2.91, 3.30, 3.69, 4.08, 4.47, 4.85, 5.24],
      backByColors: [1.70, 2.09, 2.48, 2.86, 3.25, 3.64, 4.03],
    },
    {
      minQuantity: 840,
      frontByColors: [2.18, 2.57, 2.96, 3.35, 3.74, 4.13, 4.51],
      backByColors: [1.21, 1.60, 1.99, 2.38, 2.77, 3.16, 3.54],
    },
  ] as TeePrintTier[],
  /** A tee's blank on that list: one price, whatever the count. */
  teeGarmentRow: "1" as GarmentRow,

  /** The matrix's widest column. More colours than this quote by hand. */
  maxColorsPerLocation: 7,

  /** Published adder: one screen per colour per location. */
  setupFeePerColorPerLocation: 25,

  /**
   * A screen for an oversize print, IN PLACE OF the $25. The shop's website
   * lists it beside the ordinary screen: "$50 Oversize Screens (larger than
   * 15" x 12")". Gabe, 2027-01-01: "$50 per screen", then "Yes, $50 for backs
   * too".
   */
  setupFeePerOversizeColor: 50,
  /** Which print spots need one (lib/print-placements.ts). */
  oversizeLocations: ["Oversize Front", "Oversize Back"],

  /**
   * Each ink colour swapped for another part way through the run, so the same
   * design prints in different inks on different shirts. The website's "$30
   * Custom Ink Change Fee", confirmed by Gabe on 2026-12-30.
   */
  inkChangeFee: 30,

  /**
   * What a screen printed sleeve costs over the same print on the front, for
   * each shirt ordered, at every run size. Gabe, 2027-01-01: "$1 more a
   * shirt". It is printing, not a fee, so it carries the 3% like the cells.
   */
  sleeveExtraPerPiece: 1,
  /**
   * Which print spots pay it (lib/print-placements.ts), each one on its own:
   * both sleeves pay it twice. "Sleeve" is what a quote said before a customer
   * could pick which.
   */
  sleeveLocations: ["Left Sleeve", "Right Sleeve", "Sleeve"],

  /**
   * The blank price the size grid shows before a run size exists: the
   * smallest run's. The estimate then uses the charged tier's own.
   */
  baseGarmentRow: "1" as GarmentRow,
};

/**
 * The same book at retail: print cells and the sleeve's extra plus 3%, to the cent. Screens, oversize
 * screens and ink changes are flat fees and take none (Gabe, 2027-01-01).
 */
export const apparelPricingConfig: typeof engineApparelConfig = {
  ...engineApparelConfig,
  tiers: engineApparelConfig.tiers.map((tier) => ({
    ...tier,
    perPieceByColors: tier.perPieceByColors.map(retail2),
  })),
  teeTiers: engineApparelConfig.teeTiers.map((tier) => ({
    ...tier,
    frontByColors: tier.frontByColors.map(retail2),
    backByColors: tier.backByColors.map(retail2),
  })),
  sleeveExtraPerPiece: retail2(engineApparelConfig.sleeveExtraPerPiece),
};
