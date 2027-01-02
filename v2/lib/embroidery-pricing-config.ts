/**
 * EMBROIDERY PRICING: hats and beanies, as data.
 *
 * Gabe, 2027-01-02: "Write them out", and "Use $20 a piece" for 6 to 11, for
 * the test draft. It replaces the stitch-count matrix exported from Printavo on
 * 2026-08-22. Edit `engineEmbroideryConfig` and nothing else in the app has to
 * move.
 *
 * ── THE SHAPE ─────────────────────────────────────────────────────────────
 * One price per piece at each run size: one design in one place, up to
 * EMBROIDERY_MAX_STITCHES. The rules beside it are the ones screen printing
 * already uses:
 *
 *   tier lookup     step-down: 30 pieces price at the 24 row
 *   never pay more  a bigger run never costs less than yours does
 *   the blank       the catalogue's price for the run (`garmentRow`)
 *   retail          every dollar figure plus 3% (lib/retail.ts)
 *
 * ── WHAT IT DOES NOT PRICE ────────────────────────────────────────────────
 * Over EMBROIDERY_MAX_STITCHES the order gets no total, and the shop replies
 * with the price (isEmbroideryToQuote in lib/embroidery.ts). That is A PROPOSAL,
 * 2027-01-02: Gabe has not picked it.
 *
 * ── DIGITIZING ────────────────────────────────────────────────────────────
 * The one-time work of turning a new design into stitches, once per quote.
 * Gabe, 2026-12-31: "show $35". It is the figure the customer sees, so it does
 * NOT take the 3% uplift. None on a design the shop has stitched before.
 */

import type { GarmentRow } from "./apparel-pricing-config";
import { retail2 } from "./retail";

/** The most stitches the prices below cover. */
export const EMBROIDERY_MAX_STITCHES = 5000;

/**
 * What a customer can say about the size of their design: inside the price, or
 * more than it covers.
 */
export const EMBROIDERY_STITCH_BANDS = [
  EMBROIDERY_MAX_STITCHES,
  EMBROIDERY_MAX_STITCHES + 1,
] as const;

/** What a customer is charged for a new design, once. Already at retail. */
export const DIGITIZING_FEE = 35;

export type EmbroideryTier = {
  minQuantity: number;
  /** Per piece, one design in one place. */
  perPiece: number;
  /** Which of the blank's prices goes with this run size. */
  garmentRow: GarmentRow;
};

/**
 * THE TABLE BEFORE RETAIL. Edit numbers HERE. The app prices from
 * `embroideryPricingConfig` below, which is this plus the 3% retail uplift.
 */
export const engineEmbroideryConfig = {
  tiers: [
    { minQuantity: 6, perPiece: 20, garmentRow: "1" },
    { minQuantity: 12, perPiece: 11.5, garmentRow: "1" },
    { minQuantity: 24, perPiece: 9.25, garmentRow: "1" },
    { minQuantity: 48, perPiece: 7.25, garmentRow: "1" },
    { minQuantity: 144, perPiece: 6.5, garmentRow: "144" },
  ] as EmbroideryTier[],
};

/** The same table at retail: every price plus 3%, to the cent. */
export const embroideryPricingConfig: typeof engineEmbroideryConfig = {
  tiers: engineEmbroideryConfig.tiers.map((tier) => ({
    ...tier,
    perPiece: retail2(tier.perPiece),
  })),
};
