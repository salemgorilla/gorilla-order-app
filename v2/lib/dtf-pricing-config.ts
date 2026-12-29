/**
 * DTF PRICING — the shop's by-size transfer table, as data.
 *
 * Gabe, 2026-12-18: price DTF by the print's SQUARE INCHES and the run size
 * ("instead of # of colors by quantity"), and 2026-12-29: "Use new pricing"
 * in this app. This file is that table, cell for cell. It is not the older
 * Printavo DTF matrix, which charged a left chest and a full back the same.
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
 * THE TABLE AS GABE APPROVED IT. Edit numbers HERE. The app prices from
 * `dtfPricingConfig` below, which is this plus the 3% retail uplift.
 */
export const engineDtfConfig = {
  tiers: [
    { minQuantity: 1, perPieceByBand: [25.25, 26.5, 27.75, 29.0, 31.25, 33.75, 36.75, 40.0] },
    { minQuantity: 2, perPieceByBand: [14.0, 15.25, 16.5, 17.75, 20.0, 23.25, 27.75, 33.0] },
    { minQuantity: 6, perPieceByBand: [6.25, 7.75, 9.0, 11.0, 15.25, 19.0, 23.5, 29.0] },
    { minQuantity: 12, perPieceByBand: [4.5, 5.75, 7.0, 10.0, 14.25, 18.0, 22.5, 27.75] },
    { minQuantity: 24, perPieceByBand: [3.5, 4.5, 6.0, 8.75, 12.5, 16.0, 20.25, 25.25] },
    { minQuantity: 48, perPieceByBand: [3.0, 4.25, 5.5, 8.25, 11.75, 15.0, 19.0, 23.5] },
    { minQuantity: 96, perPieceByBand: [3.0, 4.0, 5.25, 7.75, 11.25, 14.25, 18.25, 22.5] },
    { minQuantity: 192, perPieceByBand: [3.0, 4.0, 5.25, 7.75, 11.25, 14.25, 18.25, 22.5] },
    { minQuantity: 350, perPieceByBand: [3.0, 4.0, 5.25, 7.75, 11.0, 14.25, 18.0, 22.5] },
  ] as DtfTier[],

  /**
   * Gabe: "$45 setup per quote for a first run of a design". Once per quote,
   * whatever the number of prints or garments. A repeat design pays none.
   * Set to 0 if the table's own prices are to be the whole charge.
   */
  setupFeeFirstRun: 45,

  /**
   * THE ONE PLACE the DTF blank's markup lives, as "cost x (1 + this)".
   * The table's column says 140, which in Printavo means cost x 1.4. Gabe,
   * 2026-12-29, on whether the app should do the same: "Match Printavo".
   * So 0.4, and the catalogue serves it (garmentMarkups in
   * lib/apparel-pricing-config.ts).
   */
  garmentMarkup: 0.4,
};

/** The same table at retail: prints and setup plus 3%, to the cent. */
export const dtfPricingConfig: typeof engineDtfConfig = {
  ...engineDtfConfig,
  tiers: engineDtfConfig.tiers.map((tier) => ({
    ...tier,
    perPieceByBand: tier.perPieceByBand.map(retail2),
  })),
  setupFeeFirstRun: retail2(engineDtfConfig.setupFeeFirstRun),
};
