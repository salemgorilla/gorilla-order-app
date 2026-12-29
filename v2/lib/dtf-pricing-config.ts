/**
 * DTF PRICING — the shop's by-size transfer table, as data.
 *
 * Gabe, 2026-12-18: price DTF by the print's SQUARE INCHES and the run size
 * ("instead of # of colors by quantity"), and 2026-12-29: "Use new pricing"
 * in this app, then: "I want to upcharge whatever Ninja charges me. So one
 * point five is the markup." It is not the older Printavo DTF matrix, which
 * charged a left chest and a full back the same.
 *
 * ── WHERE A CELL COMES FROM ───────────────────────────────────────────────
 * The 18 Dec workbook's cost sheet, with x 1.5 in place of its "just under
 * retail, never below cost x 1.25":
 *
 *   transfer        Ninja's by-size cost for the band's biggest print, plus
 *                   5% waste, x 1.5
 *   labor           press time and 10 minutes of setup spread over the run,
 *                   at $75 an hour, NOT marked up
 *   then            $3.00 at least, rounded up to the next $0.25
 *
 * ── THE SHAPE ─────────────────────────────────────────────────────────────
 * Quantity tiers down, size bands across. Every cell is ONE PRINT, per
 * piece. A left chest plus a full back is two cells added together. The
 * rules beside it are the ones screen printing already uses here:
 *
 *   tier lookup     step-down: 20 pieces price at the 12 row
 *   never pay more  a bigger tier's minimum never costs more than your count
 *   the blank       supplier price x (1 + garmentMarkup), as elsewhere
 *   retail          every dollar figure plus 3% (lib/retail.ts)
 *
 * Ink colours, white underbase and garment colour change nothing: a transfer
 * is full colour with its own white.
 */

import { retail2 } from "./retail";

export type DtfSizeBand = {
  /** The biggest print in this band, in square inches. */
  maxSquareInches: number;
  label: string;
};

export type DtfTier = {
  minQuantity: number;
  /** One print, per piece, one entry per size band. */
  perPieceByBand: number[];
};

export const dtfSizeBands: DtfSizeBand[] = [
  { maxSquareInches: 16, label: "Up to 16 sq in" },
  { maxSquareInches: 36, label: "17 to 36 sq in" },
  { maxSquareInches: 64, label: "37 to 64 sq in" },
  { maxSquareInches: 100, label: "65 to 100 sq in" },
  { maxSquareInches: 154, label: "101 to 154 sq in" },
  { maxSquareInches: 204, label: "155 to 204 sq in" },
  { maxSquareInches: 260, label: "205 to 260 sq in" },
  { maxSquareInches: 330, label: "261 to 330 sq in" },
];

/**
 * THE TABLE BEFORE RETAIL. Edit numbers HERE. The app prices from
 * `dtfPricingConfig` below, which is this plus the 3% retail uplift.
 */
export const engineDtfConfig = {
  tiers: [
    { minQuantity: 1, perPieceByBand: [15.0, 16.75, 19.5, 23.0, 28.0, 32.5, 38.0, 44.25] },
    { minQuantity: 2, perPieceByBand: [8.75, 10.5, 13.25, 16.75, 21.75, 26.25, 31.75, 38.0] },
    { minQuantity: 6, perPieceByBand: [4.5, 6.5, 9.0, 12.5, 17.5, 22.0, 27.5, 34.0] },
    { minQuantity: 12, perPieceByBand: [3.5, 5.5, 8.0, 11.5, 16.5, 21.0, 26.5, 32.75] },
    { minQuantity: 24, perPieceByBand: [3.0, 4.5, 7.0, 10.25, 14.75, 19.0, 24.0, 29.75] },
    { minQuantity: 48, perPieceByBand: [3.0, 4.25, 6.25, 9.5, 13.75, 17.75, 22.5, 28.0] },
    { minQuantity: 96, perPieceByBand: [3.0, 4.0, 6.0, 9.0, 13.25, 17.0, 21.5, 26.75] },
    { minQuantity: 192, perPieceByBand: [3.0, 3.75, 6.0, 9.0, 13.0, 16.75, 21.5, 26.75] },
    { minQuantity: 350, perPieceByBand: [3.0, 3.75, 6.0, 9.0, 13.0, 16.75, 21.5, 26.75] },
  ] as DtfTier[],

  /**
   * Gabe, 2026-12-29: "for the setup, let's just do $20 per image." Each
   * different piece of art on the quote pays one, however many garments it
   * goes on; the same art in two spots is one image. A repeat design pays
   * none. It replaces his $45 per quote. The table above still carries 10
   * minutes of setup labor as well; 0 here makes the table the whole charge.
   */
  setupFeePerImage: 20,

  /**
   * THE ONE PLACE the DTF blank's markup lives, as "cost x (1 + this)".
   * The 18 Dec table's column said 140 (cost x 1.4). Gabe, 2026-12-29, on
   * hearing that: "Let's do 1.5." So 0.5 at every quantity, and the
   * catalogue serves it (garmentMarkups in lib/apparel-pricing-config.ts).
   */
  garmentMarkup: 0.5,
};

/** The same table at retail: prints and setup plus 3%, to the cent. */
export const dtfPricingConfig: typeof engineDtfConfig = {
  ...engineDtfConfig,
  tiers: engineDtfConfig.tiers.map((tier) => ({
    ...tier,
    perPieceByBand: tier.perPieceByBand.map(retail2),
  })),
  setupFeePerImage: retail2(engineDtfConfig.setupFeePerImage),
};
