import {
  apparelPricingConfig,
  type ApparelMatrixTier,
  type GarmentRow,
} from "./apparel-pricing-config";
import { getPrintPlacement } from "./print-placements";

/**
 * The apparel engine — the Printavo matrix (lib/apparel-pricing-config.ts)
 * plus the rules a matrix cannot hold. See the config header for both.
 */

export type ApparelPricingInput = {
  quantity: number;
  /**
   * The blank's per-shirt price for EVERY stretch of run sizes, keyed by the
   * run each starts at (GARMENT_ROWS) — lib/apparel-blend.ts builds it,
   * blended or exact from sizes. The engine picks the tier first, then
   * the blank price that goes with it. Each value is a clean 2dp unit:
   * Printavo stores a unit price and multiplies, so the garment component
   * must always be unit × quantity of a 2dp unit.
   */
  garmentPriceByRow?: Record<string, number>;
  /**
   * One per-shirt price regardless of tier. The pre-matrix shape, kept for
   * callers that have a figure and no catalogue colour (tests, the invoice
   * sweep, a payload being repriced). Ignored when garmentPriceByRow is
   * given.
   */
  garmentUnitPrice?: number;
  printLocations: string[];
  inkColors: string;
  /** Per-location overrides; a location without one uses `inkColors`. */
  inkColorsByLocation?: Record<string, string>;
  /** A white underbase on a dark garment — one more colour. */
  hasUnderbase: boolean;
  /** The garment is a tee (hasTeePrintPrices): front and back price apart. */
  tee?: boolean;
};

export type ApparelPricingResult = {
  garmentUnitPrice: number;
  /** Which of the blank's prices was charged: the run size it starts at. Null
      on a flat-price deal, which has no blank line. */
  garmentRow: GarmentRow | null;
  garmentTotal: number;
  /** Print per piece across ALL locations, at the charged tier. */
  printUnitPrice: number;
  printTotal: number;
  setupTotal: number;
  total: number;
  unitPrice: number;
  locationCount: number;
  /** Colours INCLUDING the underbase — the screen count per location. */
  inkColorCount: number;
  /** One entry per location — what each placement is charged for. */
  colorsByLocation: number[];
  /**
   * Always 0 under the matrix: the underbase is a colour, not a per-piece
   * fee. Kept so every surface that read the field keeps reading a number.
   */
  underbaseFeePerPiece: number;
  /**
   * The piece count the PRINT charge was computed at. Equal to the quantity
   * except just under a price break, where it is the next tier's minimum —
   * never pay more than you would for more shirts. printTotal is always
   * printUnitPrice × this, never × quantity.
   */
  printTierQuantity: number;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * COLOURS PER LOCATION, one entry per placement.
 *
 * ── WHY THIS IS A LIST NOW ────────────────────────────────────────────────
 * Gabe, 2026-09-07: "Each location should offer options for print color
 * amount. An order could be: Front is 2 color, back is 1."
 *
 * Until now one ink count covered the whole order, so a two-colour front
 * forced the back to two colours as well — the customer paid for a screen
 * that was never burned, on every job with an uneven design.
 *
 * ── FALLING BACK, NOT REQUIRING ───────────────────────────────────────────
 * `inkColorsByLocation` is sparse on purpose. A location with no entry uses
 * the order-level `inkColors`, so every payload written before this existed
 * — an open tab, a saved reorder link — prices exactly as it did. That is
 * also why the engine's arithmetic below had to stay equivalent rather than
 * merely similar; tests/apparel-price-sheet.test.ts holds 66 committed
 * totals to that.
 *
 * ── THE UNDERBASE IS PER LOCATION ─────────────────────────────────────────
 * It is a screen of white ink under the art, so a dark shirt printed front
 * AND back needs two of them. Added to each location's count, then capped
 * there — the cap is named maxColorsPerLocation for exactly this reason.
 */
export function locationColorCounts(input: {
  printLocations: string[];
  /** The order-level default, for any location without its own setting. */
  inkColors: string;
  inkColorsByLocation?: Record<string, string>;
  hasUnderbase: boolean;
}): number[] {
  const locations = input.printLocations.length ? input.printLocations : [""];

  return locations.map((location) => {
    const label = input.inkColorsByLocation?.[location] || input.inkColors;

    return Math.min(
      getInkColorCount(label) + (input.hasUnderbase ? 1 : 0),
      apparelPricingConfig.maxColorsPerLocation
    );
  });
}

/**
 * How the shop reads the ink spec back — "2 colors" when every location
 * matches, "Front 2 colors · Back 1 color" when they do not.
 *
 * Uniform orders keep the exact string they have always carried, so the
 * quote email, the Printavo description and the review row are unchanged for
 * every order that does not use this feature.
 */
export function describeInkColors(input: {
  printLocations: string[];
  inkColors: string;
  inkColorsByLocation?: Record<string, string>;
}): string {
  const labels = input.printLocations.map(
    (location) => input.inkColorsByLocation?.[location] || input.inkColors
  );

  if (!labels.length) return input.inkColors;
  if (labels.every((label) => label === labels[0])) return labels[0];

  return input.printLocations
    .map((location, index) => `${location} ${labels[index]}`)
    .join(" · ");
}

/** "3 colors" -> 3; "5+ colors / Full color / Not sure" -> 5. */
export function getInkColorCount(inkColors: string): number {
  const match = String(inkColors).match(/^(\d)/);
  const n = match ? Number(match[1]) : 5;

  return Math.min(Math.max(1, n), apparelPricingConfig.maxColorsPerLocation);
}

function tiersAscending(): ApparelMatrixTier[] {
  return [...apparelPricingConfig.tiers].sort((a, b) => a.minQuantity - b.minQuantity);
}

/** Step-down: the highest tier whose minimum the quantity reaches. */
export function tierFor(quantity: number): ApparelMatrixTier {
  const tiers = tiersAscending();
  let chosen = tiers[0];

  for (const tier of tiers) {
    if (quantity >= tier.minQuantity) chosen = tier;
  }

  return chosen;
}

/** The matrix cell: print per piece, one location, at this colour count. */
export function printPerPieceOneLocation(
  tier: ApparelMatrixTier,
  colors: number,
  rate: PrintRate = "standard"
): number {
  const index = Math.min(Math.max(1, colors), apparelPricingConfig.maxColorsPerLocation) - 1;

  return tier[RATE_CELLS[rate]][index];
}

/** A mixed run's print: pieces and price per piece, tees and the rest. */
export type PrintSplit = {
  tees: { quantity: number; unitPrice: number };
  others: { quantity: number; unitPrice: number };
};

/** Which of a tier's print prices one placement is charged at. */
export type PrintRate = "teeFront" | "teeBack" | "standard";

/**
 * ONE TEE'S PRINTS, EACH WITH ITS PRICE: the front price for the side with the
 * most colours, the back price for the other side, the standard price for a
 * sleeve or any third print. One side printed is always the front price, a
 * back-only order included.
 *
 * A collar print is the back of the shirt when nothing else is printed there,
 * and a third print when something is.
 */
export function teePrintRates(
  printLocations: string[],
  colorsByLocation: number[]
): PrintRate[] {
  if (printLocations.length === 0) return ["teeFront"];

  const sideOf = (area: "front" | "back") =>
    printLocations.findIndex((id) => getPrintPlacement(id)?.area === area);
  const front = sideOf("front");
  const fullBack = sideOf("back");
  const back = fullBack >= 0 ? fullBack : printLocations.indexOf("Collar Back");

  const backLeads =
    back >= 0 && (front < 0 || colorsByLocation[back] > colorsByLocation[front]);
  const main = backLeads ? back : front;
  const other = backLeads ? front : back;

  return printLocations.map((_, index) =>
    index === main ? "teeFront" : index === other ? "teeBack" : "standard"
  );
}

const RATE_CELLS = {
  standard: "perPieceByColors",
  teeFront: "teeFrontByColors",
  teeBack: "teeBackByColors",
} as const;

/** Print per piece across every placement: each is its own pass, summed. */
function printPerPiece(
  tier: ApparelMatrixTier,
  colorsByLocation: number[],
  rates: PrintRate[] | null
): number {
  return round2(
    colorsByLocation.reduce(
      (sum, colors, index) =>
        sum + printPerPieceOneLocation(tier, colors, rates?.[index] ?? "standard"),
      0
    )
  );
}

/**
 * THE CORE — choose the tier and price the run. Shared by the single-garment
 * engine and the cart, so a one-line cart prices exactly as a single garment.
 *
 * `garmentTotalAt(row)` is the blanks' price for the WHOLE run at a given
 * row's price — the caller sums its lines at their own 2dp units, so no division
 * happens here.
 *
 * NEVER PAY MORE THAN YOU WOULD FOR MORE SHIRTS. The candidates are your own
 * tier at your count, and every bigger tier at its minimum: print at that
 * tier's cell × its minimum, the blanks at that tier's price × YOUR count
 * (you buy only the shirts you asked for). The cheapest wins; ties go to
 * your own tier. Without this the matrix has a cliff on the near side of
 * every step — 23 shirts printed for more than 24 — the defect class the
 * invariant tests exist for.
 *
 * TEES BESIDE OTHER GARMENTS. One run, one tier read from the combined count,
 * and each garment's pieces at their own print price. Short of a bigger tier,
 * the pieces missing are charged at the cheaper of the two: that is the least
 * the customer could pay to reach it.
 */
export function priceApparelRun(input: {
  quantity: number;
  /**
   * One entry per print location — its colour count, underbase included.
   * Was `locationCount` plus a single `colors`, which could not express a
   * two-colour front over a one-colour back.
   */
  colorsByLocation: number[];
  garmentTotalAt: (row: GarmentRow) => number;
  /** How many of the pieces are tees, and the price each print takes on one. */
  tees?: { quantity: number; rates: PrintRate[] };
}): {
  tier: ApparelMatrixTier;
  printUnitPrice: number;
  printTierQuantity: number;
  printTotal: number;
  /** Set only when tees and other garments share the run. */
  printSplit: PrintSplit | null;
  garmentTotal: number;
  setupTotal: number;
} {
  const quantity = Math.max(1, Math.floor(input.quantity));
  // At least one location: an order with none still prints something, and a
  // zero here would price the whole run at nothing.
  const colorsByLocation = input.colorsByLocation.length
    ? input.colorsByLocation
    : [1];
  const teeQuantity = Math.min(quantity, Math.max(0, input.tees?.quantity ?? 0));
  const own = tierFor(quantity);

  const candidates = [own, ...tiersAscending().filter((t) => t.minQuantity > quantity)];

  let best: ReturnType<typeof priceApparelRun> | null = null;

  for (const tier of candidates) {
    /**
     * Each placement is its own pass through the matrix, summed — which is
     * what "locations × the cell" always meant, written so the locations can
     * differ. With every location on the same count the two are identical to
     * the cent, and the price sheet proves it.
     */
    const printTierQuantity = Math.max(quantity, tier.minQuantity);
    const teeUnit = printPerPiece(tier, colorsByLocation, input.tees?.rates ?? null);
    const otherUnit = printPerPiece(tier, colorsByLocation, null);
    const printSplit: PrintSplit | null =
      teeQuantity > 0 && teeQuantity < quantity
        ? {
            tees: { quantity: teeQuantity, unitPrice: teeUnit },
            others: { quantity: quantity - teeQuantity, unitPrice: otherUnit },
          }
        : null;
    const printTotal = printSplit
      ? round2(
          teeUnit * teeQuantity +
            otherUnit * (quantity - teeQuantity) +
            Math.min(teeUnit, otherUnit) * (printTierQuantity - quantity)
        )
      : round2((teeQuantity > 0 ? teeUnit : otherUnit) * printTierQuantity);
    // On a mixed run this is the average; printSplit has the two real prices.
    const printUnitPrice = printSplit
      ? round2(printTotal / printTierQuantity)
      : teeQuantity > 0
        ? teeUnit
        : otherUnit;
    const garmentTotal = round2(input.garmentTotalAt(tier.garmentRow));
    // A screen per colour per location — so it is the colours across the
    // whole job, not one location's count multiplied up.
    const setupTotal = round2(
      colorsByLocation.reduce((sum, colors) => sum + colors, 0) *
        apparelPricingConfig.setupFeePerColorPerLocation
    );
    const candidate = {
      tier,
      printUnitPrice,
      printTierQuantity,
      printTotal,
      printSplit,
      garmentTotal,
      setupTotal,
    };

    if (best === null || printTotal + garmentTotal < best.printTotal + best.garmentTotal) {
      best = candidate;
    }
  }

  return best!;
}

export function calculateApparelPricing({
  quantity,
  garmentPriceByRow,
  garmentUnitPrice,
  printLocations,
  inkColors,
  inkColorsByLocation,
  hasUnderbase,
  tee = false,
}: ApparelPricingInput): ApparelPricingResult {
  const safeQuantity = Math.max(1, quantity);
  const locationCount = Math.max(1, printLocations.length);
  const colorsByLocation = locationColorCounts({
    printLocations,
    inkColors,
    inkColorsByLocation,
    hasUnderbase,
  });

  const unitAt = (row: GarmentRow): number =>
    garmentPriceByRow
      ? garmentPriceByRow[row] ?? 0
      : garmentUnitPrice ?? 0;

  const run = priceApparelRun({
    quantity: safeQuantity,
    colorsByLocation,
    garmentTotalAt: (row) => unitAt(row) * safeQuantity,
    tees: tee
      ? { quantity: safeQuantity, rates: teePrintRates(printLocations, colorsByLocation) }
      : undefined,
  });

  const resolvedUnit = unitAt(run.tier.garmentRow);
  const total = round2(run.garmentTotal + run.printTotal + run.setupTotal);

  return {
    garmentUnitPrice: resolvedUnit,
    garmentRow: run.tier.garmentRow,
    garmentTotal: run.garmentTotal,
    printUnitPrice: run.printUnitPrice,
    printTotal: run.printTotal,
    setupTotal: run.setupTotal,
    total,
    unitPrice: total / safeQuantity,
    locationCount,
    colorsByLocation,
    // The most screens any ONE location needs. Equal to every location's
    // count on a uniform order, which is every order that predates
    // per-location ink, so nothing downstream reading this changed meaning.
    inkColorCount: Math.max(...colorsByLocation),
    underbaseFeePerPiece: 0,
    printTierQuantity: run.printTierQuantity,
  };
}
