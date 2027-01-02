import type { BankPart } from "./apparel-pricing";
import type { GarmentRow } from "./apparel-pricing-config";
import {
  DIGITIZING_FEE,
  EMBROIDERY_MAX_STITCHES,
  EMBROIDERY_STITCH_BANDS,
  embroideryPricingConfig,
  type EmbroideryTier,
} from "./embroidery-pricing-config";
import { EMBROIDERY_MINIMUM } from "./print-minimums";
import { engineTerms } from "./retail";

/**
 * EMBROIDERY on the apparel flow: the hats and beanies on the short lists.
 *
 * It is a print method, like DTF (lib/dtf.ts), so the cart, rush, artwork,
 * email and Printavo quote are the apparel flow's own. Two things differ:
 *
 *   The GARMENT picks it. A hat is always embroidered and nothing else here
 *   is, so there is no method to choose and the two never share a quote.
 *
 *   The STITCH COUNT decides whether the price covers it. A customer rarely
 *   knows theirs, so it starts inside the price, the page says what that
 *   covers, and the shop counts the real number from the artwork before anyone
 *   pays.
 */

/** One place, on every hat and beanie. The id is the placement chart's own. */
export const EMBROIDERY_LOCATIONS = ["Front"];

export const DEFAULT_STITCHES: number = EMBROIDERY_STITCH_BANDS[0];

export function isEmbroideryQuote(quote: { printMethod?: string; promo?: string }): boolean {
  return quote.printMethod === "embroidery" && !quote.promo;
}

/** Inside the price, or over what it covers. */
export function stitchBandFor(stitches: number | undefined): number {
  const wanted = Number(stitches) || DEFAULT_STITCHES;
  return wanted <= EMBROIDERY_MAX_STITCHES ? EMBROIDERY_STITCH_BANDS[0] : EMBROIDERY_STITCH_BANDS[1];
}

/** "Up to 5,000 stitches", or "Over 5,000 stitches" */
export const stitchBandLabel = (band: number): string =>
  `${band > EMBROIDERY_MAX_STITCHES ? "Over" : "Up to"} ${EMBROIDERY_MAX_STITCHES.toLocaleString("en-US")} stitches`;

/**
 * Does the shop price this one by hand? It does when the design takes more
 * stitches than the price covers (lib/embroidery-pricing-config.ts). What the
 * screens, the email and Printavo say instead of a total is in
 * lib/garment-cost.ts.
 */
export function isEmbroideryToQuote(stitches: number | undefined): boolean {
  return stitchBandFor(stitches) > EMBROIDERY_MAX_STITCHES;
}

/** "Embroidered, up to 5,000 stitches": how it reads on every surface. */
export function describeEmbroidery(quote: { embroideryStitches?: number }): string {
  const label = stitchBandLabel(stitchBandFor(quote.embroideryStitches));
  return `Embroidered, ${label.charAt(0).toLowerCase()}${label.slice(1)}`;
}

const DIGITIZING_MONEY = `$${DIGITIZING_FEE.toFixed(2)}`;

/**
 * Digitizing, in the customer's words, beside every hat total. It is IN the
 * total, like screens and DTF setup are, so the page, the shop's email and the
 * Printavo quote all carry one figure.
 */
export function digitizingNote(quote: { embroideryRepeatDesign?: boolean }): string {
  return quote.embroideryRepeatDesign
    ? "No digitizing charge, because we've stitched this design before. We check before confirming."
    : `Includes a one-time ${DIGITIZING_MONEY} digitizing charge to turn a new design into stitches. Reorders of the same design don't pay it again.`;
}

/** On a deal whose set price leaves digitizing out (lib/deals.ts). */
export const DIGITIZING_EXTRA = `Digitizing is extra: ${DIGITIZING_MONEY} one time for a new design, nothing if we've embroidered it before.`;

/** On the shop's email and production note only. */
export function embroideryShopNote(product: {
  embroideryRepeatDesign?: unknown;
  embroideryStitches?: unknown;
}): string {
  if (isEmbroideryToQuote(Number(product.embroideryStitches) || undefined)) {
    return `Customer says the design is over 5,000 stitches, so it is not priced. ${
      product.embroideryRepeatDesign
        ? "They also say we have stitched it before: check before you leave digitizing off."
        : `Digitizing is ${DIGITIZING_MONEY} one time, unless we have the design on file.`
    }`;
  }
  return `Count the stitches: the price covers up to 5,000. ${
    product.embroideryRepeatDesign
      ? `Customer says we have stitched this design before, so no digitizing was charged: check, and add ${DIGITIZING_MONEY} if it is new.`
      : `The one-time ${DIGITIZING_MONEY} digitizing charge is in the price: take it off if we have the design on file.`
  }`;
}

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
  /** The shop has stitched this design before: no digitizing. */
  repeatDesign?: boolean;
  /** The blanks for the whole run at one of the catalogue's run-size prices. */
  garmentTotalAt: (row: GarmentRow) => number;
  /** The same blanks before the 3%. */
  garmentBankAt?: (row: GarmentRow) => number;
}): {
  garmentRow: GarmentRow;
  garmentTotal: number;
  printUnitPrice: number;
  printTierQuantity: number;
  printTotal: number;
  setupTotal: number;
  /** True when there is no embroidery price: the order carries no total. */
  toQuote: boolean;
  /** What paying by bank saves, price by price (lib/bank-saving.ts). */
  bankPart?: BankPart;
} {
  const quantity = Math.max(1, Math.floor(input.quantity));
  const setupTotal = input.repeatDesign ? 0 : DIGITIZING_FEE;
  const tiers = tiersAscending();
  const own = tiers.filter((tier) => tier.minQuantity <= quantity).pop() ?? tiers[0];
  if (isEmbroideryToQuote(input.stitches)) {
    return {
      garmentRow: own.garmentRow,
      garmentTotal: round2(input.garmentTotalAt(own.garmentRow)),
      printUnitPrice: 0,
      printTierQuantity: quantity,
      printTotal: 0,
      setupTotal,
      toQuote: true,
    };
  }
  const candidates = [own, ...tiers.filter((tier) => tier.minQuantity > quantity && tier !== own)];

  let best: ReturnType<typeof priceEmbroideryRun> | null = null;
  for (const tier of candidates) {
    const printUnitPrice = tier.perPiece;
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
        setupTotal,
        toQuote: false,
        ...(input.garmentBankAt
          ? {
              bankPart: {
                card: round2(garmentTotal + printTotal),
                saving: round2(
                  garmentTotal +
                    printTotal -
                    input.garmentBankAt(tier.garmentRow) -
                    engineTerms(printUnitPrice) * printTierQuantity
                ),
              },
            }
          : {}),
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
