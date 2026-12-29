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
 * ── THE SHAPE ─────────────────────────────────────────────────────────────
 * Quantity tiers down, colour count across, a garment markup per tier.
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
 *   the blank       the S&S customer price × (1 + the tier's markup); the
 *                   catalogue serves the price at every markup the matrix
 *                   uses, so cost never reaches the browser
 *
 * ── THE NUMBERS ARE THE DECISION ──────────────────────────────────────────
 * Change a cell here and tests/apparel-price-sheet.test.ts shows the diff;
 * tests/pricing-invariants.test.ts refuses a cell that makes a bigger run
 * cheaper than a smaller one — which is exactly the defect the 22 Aug
 * correction fixed in the original export (D1–D3 in PRICING.md).
 */

import { retail2 } from "./retail";

export type ApparelMatrixTier = {
  /** The run size this row starts at. Rows are ranges: 24 means 24–47. */
  minQuantity: number;
  /** Print per piece, one location, indexed by colour count 1..7. */
  perPieceByColors: number[];
  /**
   * The blank's markup on the S&S customer price at this run size, as a
   * multiplier of cost minus one: 0.5 is "150" in Printavo's column and
   * means the shirt sells for 1.5 × cost.
   *
   * Until 2026-12-29 this file read that column as 150% ON TOP of cost
   * (× 2.5), while Printavo multiplies by it (× 1.5; a $6.08 hat at 140 is
   * $8.51 on a real quote). Asked which the app should charge, Gabe:
   * "Match Printavo, x 1.5".
   */
  garmentMarkup: number;
};

/**
 * THE SHOP'S OLD PRICE BOOK. Edit numbers HERE. Exported for tests/retail-uplift.test.ts ONLY — never price from it: the app prices
 * from `apparelPricingConfig` below, which is this plus 3% on every dollar
 * figure (Gabe's retail price, 2026-11-11, lib/retail.ts). The blank's markup
 * is left alone — it is a multiplier of cost, and the 3% goes on the finished
 * garment price (lib/ss-activewear.ts getMarkedUpPrice).
 */
export const engineApparelConfig = {
  tiers: [
    { minQuantity: 1, perPieceByColors: [21.0, 41.0, 61.0, 71.0, 80.0, 91.0, 101.0], garmentMarkup: 0.5 },
    { minQuantity: 12, perPieceByColors: [9.90, 10.73, 11.55, 12.38, 13.20, 14.03, 14.85], garmentMarkup: 0.5 },
    { minQuantity: 24, perPieceByColors: [7.85, 8.58, 9.24, 9.90, 10.56, 11.22, 11.88], garmentMarkup: 0.5 },
    { minQuantity: 48, perPieceByColors: [6.77, 7.10, 7.43, 7.92, 8.25, 8.67, 8.91], garmentMarkup: 0.5 },
    { minQuantity: 72, perPieceByColors: [6.44, 6.77, 7.10, 7.35, 7.59, 7.85, 8.10], garmentMarkup: 0.5 },
    { minQuantity: 144, perPieceByColors: [3.96, 4.29, 4.62, 4.95, 5.28, 5.61, 5.94], garmentMarkup: 0.4 },
    { minQuantity: 360, perPieceByColors: [3.30, 3.63, 3.96, 4.29, 4.62, 4.95, 5.28], garmentMarkup: 0.4 },
    { minQuantity: 840, perPieceByColors: [2.81, 2.97, 3.14, 3.30, 3.47, 3.63, 3.80], garmentMarkup: 0.4 },
    { minQuantity: 2496, perPieceByColors: [2.48, 2.57, 2.64, 2.73, 2.81, 2.90, 2.97], garmentMarkup: 0.3 },
    { minQuantity: 5001, perPieceByColors: [1.65, 1.74, 1.82, 1.91, 1.98, 2.07, 2.15], garmentMarkup: 0.3 },
  ] as ApparelMatrixTier[],

  /** The matrix's widest column. More colours than this quote by hand. */
  maxColorsPerLocation: 7,

  /** Published adder: one screen per colour per location. */
  setupFeePerColorPerLocation: 25,

  /**
   * The markup the catalogue's headline `markedUpPrice` is served at — the
   * matrix's top tier, which is what a customer sees in the size grid
   * before a run size exists. The estimate re-prices the blank at the
   * chosen tier's markup from `priceByMarkup`.
   */
  baseGarmentMarkup: 0.5,
};

/** "150" for a 0.5 markup: Printavo's own column, the key `priceByMarkup` uses. */
export function garmentMarkupKey(markup: number): string {
  return String(Math.round((1 + markup) * 100));
}

/** Every distinct blank markup the matrix uses, highest first. */
export function garmentMarkups(): number[] {
  return [...new Set(apparelPricingConfig.tiers.map((tier) => tier.garmentMarkup))].sort(
    (a, b) => b - a
  );
}

/** The same book at retail: print cells and the screen fee plus 3%, to the cent. */
export const apparelPricingConfig: typeof engineApparelConfig = {
  ...engineApparelConfig,
  tiers: engineApparelConfig.tiers.map((tier) => ({
    ...tier,
    perPieceByColors: tier.perPieceByColors.map(retail2),
  })),
  setupFeePerColorPerLocation: retail2(engineApparelConfig.setupFeePerColorPerLocation),
};
