import { hasTeePrintPrices } from "./print-placements";

/**
 * GARMENT ORDERS THE SHOP PRICES BY HAND.
 *
 * Gabe, 2027-01-02, asked whether these two go to him for a quote: "Yes to
 * both." They send in like any order and show no total (lib/garment-cost.ts):
 *
 *   "stitches"  a hat or beanie design over 5,000 stitches (lib/embroidery.ts)
 *   "tees"      an order of 2,000 pieces or more with tees in it
 */
export type PriceByHand = "stitches" | "tees";

/** An order with tees in it is priced by hand from this many pieces. */
export const TEES_BY_HAND_FROM = 2000;

/**
 * Counted the way the tees' price rows count: every piece on the order, since
 * one order is one design and one run. So 1,500 tees and 500 hoodies is 2,000,
 * and the whole order goes to the shop. Hoodies alone never do.
 */
export function areTeesByHand(
  lines: Array<{
    quantity: number;
    catalogStyle?: string | null;
    garmentLabel?: string | null;
  }>
): boolean {
  const ordered = lines.filter((line) => line.quantity > 0);
  const pieces = ordered.reduce((sum, line) => sum + line.quantity, 0);
  return pieces >= TEES_BY_HAND_FROM && ordered.some(hasTeePrintPrices);
}
