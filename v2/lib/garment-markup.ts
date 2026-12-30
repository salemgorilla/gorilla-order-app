/**
 * WHAT A BLANK SELLS FOR, AS A MULTIPLE OF WHAT IT COSTS. SERVER ONLY.
 *
 * Printavo's "Product Markup %" column, one figure per stretch of run sizes.
 * It is shop information, like the cost it multiplies: the order page gets
 * finished prices (lib/ss-activewear.ts catalogSizePrices, served by
 * /api/ss-catalog) and never this file.
 * tests/shop-figures-stay-on-the-server.test.ts fails if a page can reach it.
 *
 * A multiplier of cost minus one: 0.5 is "150" in Printavo's column and means
 * the shirt sells for 1.5 x cost. Until 2026-12-29 the app read that column as
 * 150% ON TOP of cost (x 2.5), while Printavo multiplies by it (x 1.5; a $6.08
 * hat at 140 is $8.51 on a real quote). Asked which the app should charge,
 * Gabe: "Match Printavo, x 1.5".
 */
import type { GarmentRow } from "./apparel-pricing-config";

export const GARMENT_MARKUP: Readonly<Record<GarmentRow, number>> = {
  "1": 0.5,
  "144": 0.4,
  "2496": 0.3,
};
