import type { GarmentRow } from "./apparel-pricing-config";
import {
  EMBROIDERY_STITCH_BANDS,
  embroideryPricingConfig,
  type EmbroideryTier,
} from "./embroidery-pricing-config";
import { EMBROIDERY_MINIMUM } from "./print-minimums";

/**
 * EMBROIDERY on the apparel flow: the hats and beanies on the short lists.
 *
 * It is a print method, like DTF (lib/dtf.ts), so the cart, rush, artwork,
 * email and Printavo quote are the apparel flow's own. Two things differ:
 *
 *   The GARMENT picks it. A hat is always embroidered and nothing else here
 *   is, so there is no method to choose and the two never share a quote.
 *
 *   The STITCH COUNT prices it. A customer rarely knows theirs, so it starts
 *   at the first band, the page says what that covers, and the shop counts
 *   the real number from the artwork before anyone pays.
 */

/** One place, on every hat and beanie. The id is the placement chart's own. */
export const EMBROIDERY_LOCATIONS = ["Front"];

export const DEFAULT_STITCHES: number = EMBROIDERY_STITCH_BANDS[0];

export function isEmbroideryQuote(quote: { printMethod?: string; promo?: string }): boolean {
  return quote.printMethod === "embroidery" && !quote.promo;
}

/** The band a stitch count is charged in: the smallest one that covers it. */
export function stitchBandFor(stitches: number | undefined): number {
  const wanted = Number(stitches) || DEFAULT_STITCHES;
  return (
    EMBROIDERY_STITCH_BANDS.find((band) => wanted <= band) ??
    EMBROIDERY_STITCH_BANDS[EMBROIDERY_STITCH_BANDS.length - 1]
  );
}

/** "Up to 5,000 stitches" */
export const stitchBandLabel = (band: number): string =>
  `Up to ${band.toLocaleString("en-US")} stitches`;

/** "Embroidered, up to 5,000 stitches": how it reads on every surface. */
export function describeEmbroidery(quote: { embroideryStitches?: number }): string {
  const label = stitchBandLabel(stitchBandFor(quote.embroideryStitches));
  return `Embroidered, ${label.charAt(0).toLowerCase()}${label.slice(1)}`;
}

/**
 * Digitizing, in the customer's words. No figure on purpose: see "what is not
 * in it" in lib/embroidery-pricing-config.ts.
 */
export const DIGITIZING_NOTE =
  "A new design has a one-time charge to turn your art into stitches. It isn't in this price. We'll tell you what it is with your proof, before you pay.";

/** On the shop's email and production note only. */
export const EMBROIDERY_SHOP_NOTE =
  "Count the stitches against the band priced here. Digitizing is NOT in the price: add it for a new design.";

const round2 = (n: number) => Math.round(n * 100) / 100;

function tiersAscending(): EmbroideryTier[] {
  return [...embroideryPricingConfig.tiers].sort((a, b) => a.minQuantity - b.minQuantity);
}

/** The next run size at which the stitching gets cheaper, or null. */
export function nextEmbroideryBreak(quantity: number): number | null {
  return tiersAscending().find((tier) => tier.minQuantity > quantity)?.minQuantity ?? null;
}

/**
 * Price the run. The embroidery sibling of priceApparelRun
 * (lib/apparel-pricing.ts), with the same two rules: step-down tiers, and
 * never more than a bigger run would cost.
 */
export function priceEmbroideryRun(input: {
  quantity: number;
  stitches: number;
  /** The blanks for the whole run at one of the catalogue's run-size prices. */
  garmentTotalAt: (row: GarmentRow) => number;
}): {
  garmentRow: GarmentRow;
  garmentTotal: number;
  printUnitPrice: number;
  printTierQuantity: number;
  printTotal: number;
  setupTotal: number;
} {
  const quantity = Math.max(1, Math.floor(input.quantity));
  const band = EMBROIDERY_STITCH_BANDS.findIndex((most) => most === stitchBandFor(input.stitches));
  const tiers = tiersAscending();
  const own = tiers.filter((tier) => tier.minQuantity <= quantity).pop() ?? tiers[0];
  const candidates = [own, ...tiers.filter((tier) => tier.minQuantity > quantity && tier !== own)];

  let best: ReturnType<typeof priceEmbroideryRun> | null = null;
  for (const tier of candidates) {
    const printUnitPrice = tier.perPieceByBand[band];
    const printTierQuantity = Math.max(quantity, tier.minQuantity);
    const printTotal = round2(printUnitPrice * printTierQuantity);
    const garmentTotal = round2(input.garmentTotalAt(tier.garmentRow));
    if (best === null || printTotal + garmentTotal < best.printTotal + best.garmentTotal) {
      best = {
        garmentRow: tier.garmentRow,
        garmentTotal,
        printUnitPrice,
        printTierQuantity,
        printTotal,
        setupTotal: 0,
      };
    }
  }

  return best!;
}

/** The sentence under a run that is too small, or null when it is not. */
export function embroideryMinimumMessage(pieces: number): string | null {
  const have = Math.max(0, Math.floor(pieces) || 0);
  if (have >= EMBROIDERY_MINIMUM) return null;
  return `Embroidery starts at ${EMBROIDERY_MINIMUM} pieces. You have ${have}, so add ${
    EMBROIDERY_MINIMUM - have
  } more.`;
}
