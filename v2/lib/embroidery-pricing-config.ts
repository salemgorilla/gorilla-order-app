/**
 * EMBROIDERY PRICING: the shop's stitch-count table, as data.
 *
 * Gabe, 2026-12-30: "Use our old embroidery pricing for now". It is the
 * embroidery matrix exported from Printavo on 2026-08-22.
 *
 * "For now" means it will change: edit `engineEmbroideryConfig` and nothing
 * else in the app has to move.
 *
 * ── THE SHAPE ─────────────────────────────────────────────────────────────
 * Run sizes down, stitch counts across. A cell is one design in one place,
 * per piece. The rules beside it are the ones screen printing already uses:
 *
 *   tier lookup     step-down: 24 pieces price at the 12 row
 *   never pay more  a bigger run never costs less than yours does
 *   the blank       the catalogue's price for the run (`garmentRow`)
 *   retail          every dollar figure plus 3% (lib/retail.ts)
 *
 * ── THE GAPS ──────────────────────────────────────────────────────────────
 * The sheet has no column for 5,001 to 6,000 stitches, 11,001 to 12,000, or
 * 13,001 to 19,999. A count in a gap is charged at the next column up, so the
 * bands below start where the one before them ends. At 6 pieces the sheet's
 * 11,000 cell is under its 10,000 one. It is copied as it stands.
 *
 * ── DIGITIZING ────────────────────────────────────────────────────────────
 * The one-time work of turning a new design into stitches, once per quote.
 * Gabe, 2026-12-31: "show $35". It is the figure the customer sees, so it does
 * NOT take the 3% uplift. None on a design the shop has stitched before.
 */

import type { GarmentRow } from "./apparel-pricing-config";
import { retail2 } from "./retail";

/** The most stitches each column covers. */
export const EMBROIDERY_STITCH_BANDS = [
  5000, 7000, 8000, 9000, 10000, 11000, 13000, 20000,
] as const;

/** What a customer is charged for a new design, once. Already at retail. */
export const DIGITIZING_FEE = 35;

export type EmbroideryTier = {
  minQuantity: number;
  /** Per piece, one entry per stitch band. */
  perPieceByBand: number[];
  /** Which of the blank's prices goes with this run size. */
  garmentRow: GarmentRow;
};

/**
 * THE TABLE BEFORE RETAIL. Edit numbers HERE. The app prices from
 * `embroideryPricingConfig` below, which is this plus the 3% retail uplift.
 */
export const engineEmbroideryConfig = {
  tiers: [
    { minQuantity: 6, perPieceByBand: [6.25, 6.9, 7.49, 8.14, 8.76, 8.5, 10.0, 17.5], garmentRow: "1" },
    { minQuantity: 12, perPieceByBand: [5.5, 6.05, 6.6, 7.15, 7.7, 8.25, 9.75, 17.25], garmentRow: "1" },
    { minQuantity: 48, perPieceByBand: [5.0, 5.4, 5.8, 6.2, 6.6, 7.0, 8.25, 16.0], garmentRow: "1" },
    { minQuantity: 144, perPieceByBand: [4.6, 5.0, 5.4, 5.8, 6.2, 6.6, 7.85, 15.6], garmentRow: "144" },
    { minQuantity: 432, perPieceByBand: [4.2, 4.6, 5.0, 5.4, 5.8, 6.2, 7.4, 15.2], garmentRow: "144" },
    { minQuantity: 731, perPieceByBand: [3.8, 4.2, 4.6, 5.0, 5.4, 5.8, 7.0, 14.8], garmentRow: "144" },
    { minQuantity: 1000, perPieceByBand: [3.5, 3.86, 4.22, 4.58, 4.94, 5.3, 6.5, 14.3], garmentRow: "144" },
  ] as EmbroideryTier[],
};

/** The same table at retail: every cell plus 3%, to the cent. */
export const embroideryPricingConfig: typeof engineEmbroideryConfig = {
  tiers: engineEmbroideryConfig.tiers.map((tier) => ({
    ...tier,
    perPieceByBand: tier.perPieceByBand.map(retail2),
  })),
};
