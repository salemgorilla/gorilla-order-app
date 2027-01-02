import { describeInkColors } from "./apparel-pricing";
import { dtfPricingConfig, dtfSizeBands, type DtfTier } from "./dtf-pricing-config";
import { describeEmbroidery, isEmbroideryQuote } from "./embroidery";
import { inkChangeCount, inkChangeLabel } from "./ink-changes";

/**
 * DTF (direct-to-film transfers) on the apparel flow.
 *
 * It is a PRINT METHOD, not a product: the garment, sizes, cart, rush,
 * artwork, email and Printavo quote are the apparel flow's own, and the
 * website, the counter kiosk and the Pro Desk all render that one flow. What
 * changes is how the print is asked for (a size per placement, no ink count)
 * and which table prices it (lib/dtf-pricing-config.ts).
 */

/** "embroidery" is the hats' and is never picked: see lib/embroidery.ts. */
export type PrintMethod = "screen" | "dtf" | "embroidery";

/** Inches. */
export type DtfSize = { width: number; height: number };

type DtfQuoteFields = {
  printMethod?: PrintMethod;
  /** A flat-rate offer is screen printed, whatever was picked before it. */
  promo?: string;
  printLocations: string[];
  /** Sparse: a placement with no entry prints at its usual size. */
  dtfSizes?: Record<string, DtfSize>;
  /** How many different images: see `dtfImageCount`. */
  dtfImages?: number | null;
  garmentType?: string;
};

/** Longest side a transfer can be typed at; the table stops at 330 sq in. */
export const DTF_MAX_SIDE_INCHES = 22;
export const DTF_MAX_SQUARE_INCHES =
  dtfSizeBands[dtfSizeBands.length - 1].maxSquareInches;

/**
 * The size each placement starts at, inside the placement chart's range
 * (lib/print-placements.ts). Full front and full back are 11 x 14, the size
 * the price table was worked out on.
 */
const DEFAULT_SIZES: Record<string, DtfSize> = {
  "Left Chest": { width: 4, height: 4 },
  "Center Chest": { width: 8, height: 8 },
  Front: { width: 11, height: 14 },
  "Oversize Front": { width: 14, height: 16 },
  "Collar Back": { width: 3, height: 3 },
  "Upper Back": { width: 12, height: 5 },
  Back: { width: 11, height: 14 },
  "Oversize Back": { width: 14, height: 16 },
  "Left Sleeve": { width: 3, height: 3 },
  "Right Sleeve": { width: 3, height: 3 },
  // What a quote said before a customer could pick which (2027-01-01).
  Sleeve: { width: 3, height: 3 },
};

export function isDtfQuote(quote: { printMethod?: string; promo?: string }): boolean {
  return quote.printMethod === "dtf" && !quote.promo;
}

export function defaultDtfSize(location: string): DtfSize {
  return DEFAULT_SIZES[location] ?? DEFAULT_SIZES.Front;
}

export function dtfSizeFor(
  location: string,
  sizes: Record<string, DtfSize> | undefined
): DtfSize {
  return sizes?.[location] ?? defaultDtfSize(location);
}

export function dtfSquareInches(size: DtfSize): number {
  return Math.round(size.width * size.height * 100) / 100;
}

/** Which size band a print falls in, or null when the table does not hold it. */
export function dtfBandIndex(size: DtfSize): number | null {
  const area = dtfSquareInches(size);
  if (!(size.width > 0) || !(size.height > 0)) return null;
  if (size.width > DTF_MAX_SIDE_INCHES || size.height > DTF_MAX_SIDE_INCHES) return null;

  const index = dtfSizeBands.findIndex((band) => area <= band.maxSquareInches);
  return index === -1 ? null : index;
}

/** What is wrong with one placement's size, in the customer's words. */
export function dtfSizeProblem(location: string, size: DtfSize): string | null {
  if (!(size.width > 0) || !(size.height > 0)) {
    return `Enter the width and height of the ${location} print.`;
  }
  if (dtfBandIndex(size) === null) {
    return `The ${location} print is bigger than we price online. Keep it to ${DTF_MAX_SQUARE_INCHES} sq in and ${DTF_MAX_SIDE_INCHES}" on a side, or ask for a special order.`;
  }
  return null;
}

/** The first size problem on the quote, or null. */
export function dtfQuoteProblem(quote: DtfQuoteFields): string | null {
  for (const location of quote.printLocations) {
    const problem = dtfSizeProblem(location, dtfSizeFor(location, quote.dtfSizes));
    if (problem) return problem;
  }
  return null;
}

/**
 * How many different pieces of art the quote prints: setup is charged on
 * each. Unanswered means a different image per placement, so setup is never
 * quoted low; the customer can say the same art goes in more than one spot.
 */
export function dtfImageCount(quote: Pick<DtfQuoteFields, "printLocations" | "dtfImages">): number {
  const placements = Math.max(1, quote.printLocations.length);
  const said = Math.floor(quote.dtfImages ?? placements);
  return Math.min(placements, Math.max(1, said || placements));
}

/** "2 images", off a submitted order. */
export function dtfImagesLabel(product: { dtfImages?: unknown }): string {
  const images = Math.max(1, Math.floor(Number(product.dtfImages)) || 1);
  return `${images} image${images === 1 ? "" : "s"}`;
}

export function formatDtfSize(size: DtfSize): string {
  return `${size.width}" x ${size.height}"`;
}

/** "Full color DTF: Left Chest 4" x 4", Back 11" x 14"" */
export function describeDtfPrints(quote: DtfQuoteFields): string {
  const prints = quote.printLocations.map(
    (location) => `${location} ${formatDtfSize(dtfSizeFor(location, quote.dtfSizes))}`
  );
  return prints.length ? `Full color DTF: ${prints.join(", ")}` : "Full color DTF";
}

/**
 * How the print reads on every surface: the DTF sizes on a DTF quote, the
 * stitches on an embroidered one, the ink colours otherwise. One function, so the summary, the review card, the
 * confirmation, the email and Printavo cannot describe different prints.
 */
export function describePrint(
  quote: DtfQuoteFields & {
    inkColors: string;
    inkColorsByLocation?: Record<string, string>;
    embroideryStitches?: number;
    inkChanges?: number;
    whiteBaseOff?: string[];
  }
): string {
  if (isEmbroideryQuote(quote)) return describeEmbroidery(quote);
  if (isDtfQuote(quote)) return describeDtfPrints(quote);

  // With the ink count, so every screen, the email and the Printavo rows that
  // name the ink name the swap too.
  const changes = inkChangeLabel(inkChangeCount(quote));
  return changes ? `${describeInkColors(quote)}, ${changes}` : describeInkColors(quote);
}

const round2 = (n: number) => Math.round(n * 100) / 100;

function tiersAscending(): DtfTier[] {
  return [...dtfPricingConfig.tiers].sort((a, b) => a.minQuantity - b.minQuantity);
}

/** The next run size at which a transfer gets cheaper, or null. */
export function nextDtfBreak(quantity: number): number | null {
  return tiersAscending().find((tier) => tier.minQuantity > quantity)?.minQuantity ?? null;
}

/**
 * Price the run. The DTF sibling of priceApparelRun (lib/apparel-pricing.ts)
 * with the same two rules: read the tier by step-down, and never charge more
 * than a bigger run would cost. The blank costs the same at every
 * DTF tier, so it never changes the choice.
 *
 * A size the table does not hold is charged at its biggest band so the
 * figure on screen is never low; validation refuses the quote either way.
 */
export function priceDtfRun(input: {
  quantity: number;
  sizes: DtfSize[];
  /** Different pieces of art, each with its own setup. One per size if not given. */
  images?: number;
  /** We have printed this design as DTF before: no setup. */
  repeatDesign?: boolean;
}): {
  printUnitPrice: number;
  printTierQuantity: number;
  printTotal: number;
  setupTotal: number;
  /** One entry per print, the same order as `sizes`. */
  printPrices: number[];
} {
  const quantity = Math.max(1, Math.floor(input.quantity));
  const bands = (input.sizes.length ? input.sizes : [defaultDtfSize("Front")]).map(
    (size) => dtfBandIndex(size) ?? dtfSizeBands.length - 1
  );

  const tiers = tiersAscending();
  const own = tiers.filter((tier) => tier.minQuantity <= quantity).pop() ?? tiers[0];
  const candidates = [own, ...tiers.filter((tier) => tier.minQuantity > quantity)];

  let best: { tier: DtfTier; unit: number; count: number; total: number } | null = null;

  for (const tier of candidates) {
    const unit = round2(bands.reduce((sum, band) => sum + tier.perPieceByBand[band], 0));
    const count = Math.max(quantity, tier.minQuantity);
    const total = round2(unit * count);

    if (best === null || total < best.total) best = { tier, unit, count, total };
  }

  return {
    printUnitPrice: best!.unit,
    printTierQuantity: best!.count,
    printTotal: best!.total,
    setupTotal: input.repeatDesign
      ? 0
      : round2(dtfPricingConfig.setupFeePerImage * (input.images ?? bands.length)),
    printPrices: bands.map((band) => best!.tier.perPieceByBand[band]),
  };
}
