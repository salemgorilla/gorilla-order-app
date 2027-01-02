import {
  apparelPricingConfig,
  type ApparelMatrixTier,
  type GarmentRow,
  type TeePrintTier,
} from "./apparel-pricing-config";
import { getPrintPlacement } from "./print-placements";
import { engineTerms } from "./retail";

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
  /** Placements printed without it (lib/white-base.ts). */
  whiteBaseOff?: string[];
  /** It takes the tee print prices (hasTeePrintPrices), and which kind it is. */
  listed?: "tee" | "sweatshirt";
};

export type ApparelPricingResult = {
  garmentUnitPrice: number;
  /** Which of the blank's prices was charged: the run size it starts at. Null
      on a flat-price deal, which has no blank line. */
  garmentRow: GarmentRow | null;
  garmentTotal: number;
  /** The matrix's print per piece across ALL locations, at the charged tier. */
  printUnitPrice: number;
  /** What sleeve prints add to each shirt ordered. Absent without one. */
  sleeveExtraUnit?: number;
  printTotal: number;
  /** See BankPart. Absent when nothing was priced off a list of its own. */
  bankPart?: BankPart;
  setupTotal: number;
  /** Set by the cart (lib/apparel-cart.ts) when the run has ink changes. */
  inkChangeTotal?: number;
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
   * printUnitPrice × this, never × quantity, plus sleeveExtraUnit × quantity.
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
export function locationColorCounts(input: InkSpec): number[] {
  const locations = input.printLocations.length ? input.printLocations : [""];
  const base = whiteBaseAt(input);

  return locations.map((location, index) =>
    Math.min(
      getInkColorCount(inkAt(input, location)) + (base[index] ? 1 : 0),
      apparelPricingConfig.maxColorsPerLocation
    )
  );
}

type InkSpec = {
  printLocations: string[];
  /** The order-level default, for any location without its own setting. */
  inkColors: string;
  inkColorsByLocation?: Record<string, string>;
  /** A dark garment is on the run. */
  hasUnderbase: boolean;
  whiteBaseOff?: string[];
};

const inkAt = (
  input: Pick<InkSpec, "inkColors" | "inkColorsByLocation">,
  location: string
): string => input.inkColorsByLocation?.[location] || input.inkColors;

/**
 * Which placements print on a white base, in the order of `printLocations`.
 *
 * Gabe, 2027-01-02: "not all 1 color images on a dark tee need an underbase.
 * That should be optional". So a placement can go without one, and only while
 * its art is a single colour: two or more keep the base whatever the list says.
 */
export function whiteBaseAt(input: InkSpec): boolean[] {
  const locations = input.printLocations.length ? input.printLocations : [""];

  return locations.map(
    (location) =>
      input.hasUnderbase &&
      !(
        input.whiteBaseOff?.includes(location) &&
        getInkColorCount(inkAt(input, location)) === 1
      )
  );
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
  /** As whiteBaseAt reads it: says which prints have the base, once one has not. */
  whiteBaseOff?: string[];
}): string {
  const off = input.printLocations.some((location) => input.whiteBaseOff?.includes(location));
  const base = off ? whiteBaseAt({ ...input, hasUnderbase: true }) : [];
  const labels = input.printLocations.map(
    (location, index) =>
      inkAt(input, location) +
      (!off ? "" : base[index] ? " + white base" : ", no white base")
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
export function printPerPieceOneLocation(tier: ApparelMatrixTier, colors: number): number {
  return tier.perPieceByColors[colorCell(colors)];
}

const colorCell = (colors: number) =>
  Math.min(Math.max(1, colors), apparelPricingConfig.maxColorsPerLocation) - 1;

/** A mixed run's print: what is on the tee print prices, and the rest. */
export type PrintSplit = {
  listed: { quantity: number; unitPrice: number };
  others: { quantity: number; unitPrice: number };
};

/**
 * The part of an order priced off the tee list, or off embroidery's: its card
 * figure, and the 3% in it. Worked out price by price, so a customer paying by
 * bank lands on the list's own prices (lib/bank-saving.ts).
 */
export type BankPart = { card: number; saving: number };

/** Which price one placement on a tee is charged at. */
export type PrintRate = "teeFront" | "teeBack" | "standard";

/**
 * ONE SHIRT'S PRINTS, EACH WITH ITS PRICE, on the tee list. The front print
 * takes the front price and the back print the back price, each at its own
 * colour count. A back with nothing on the front takes the front price, and so does a sleeve, which adds
 * its own extra on top (sleeveExtraUnit).
 *
 * A collar print is the back of the shirt when nothing else is printed there.
 * Beside a full back it is a second print on the same side, which the list does
 * not hold: that one stays on the matrix.
 */
export function teePrintRates(printLocations: readonly string[]): PrintRate[] {
  if (printLocations.length === 0) return ["teeFront"];

  const sideOf = (area: "front" | "back") =>
    printLocations.findIndex((id) => getPrintPlacement(id)?.area === area);
  const front = sideOf("front");
  const fullBack = sideOf("back");
  const back = fullBack >= 0 ? fullBack : printLocations.indexOf("Collar Back");

  return printLocations.map((id, index) => {
    if (index === front || sleeveCount([id]) > 0) return "teeFront";
    if (index === back) return front >= 0 ? "teeBack" : "teeFront";
    return "standard";
  });
}

/**
 * The next run size at which the print gets cheaper, or null. A run priced off
 * the tee list alone follows it, and its last row starts before the matrix's.
 */
export function nextPrintBreak(quantity: number, allOnTheList: boolean): number | null {
  const rows: Array<{ minQuantity: number }> = allOnTheList
    ? apparelPricingConfig.teeTiers
    : apparelPricingConfig.tiers;
  const above = rows.map((row) => row.minQuantity).filter((min) => min > quantity);
  return above.length > 0 ? Math.min(...above) : null;
}

/** The tee list's row for a run this size: none under the first one. */
function teeTierFor(quantity: number): TeePrintTier | null {
  return (
    apparelPricingConfig.teeTiers
      .filter((tier) => tier.minQuantity <= quantity)
      .sort((a, b) => b.minQuantity - a.minQuantity)[0] ?? null
  );
}

/** A figure with the 3% in it, and the same one before it. */
type CardAndBank = { card: number; bank: number };

/**
 * What one piece's prints cost off the tee list. Each cell is turned back on
 * its own, so the bank figure is the list's own price and not a rounding of
 * the sum (lib/bank-saving.ts).
 */
function teePrintPerPiece(
  tier: ApparelMatrixTier,
  teeTier: TeePrintTier,
  colorsByLocation: number[],
  rates: PrintRate[]
): CardAndBank {
  const cells = colorsByLocation.map((colors, index) => {
    const rate = rates[index] ?? "standard";
    if (rate === "standard") return printPerPieceOneLocation(tier, colors);
    return teeTier[rate === "teeFront" ? "frontByColors" : "backByColors"][colorCell(colors)];
  });

  return {
    card: round2(cells.reduce((sum, cell) => sum + cell, 0)),
    bank: round2(cells.reduce((sum, cell) => sum + engineTerms(cell), 0)),
  };
}

/**
 * THE SCREENS: one per colour per placement, at the placement's own rate. An
 * oversize print burns oversize screens, so its colours are $50 each in place
 * of $25; the other placements on the same order stay at $25.
 */
export function screenSetupTotal(
  colorsByLocation: number[],
  printLocations: string[] = []
): number {
  const { setupFeePerColorPerLocation, setupFeePerOversizeColor, oversizeLocations } =
    apparelPricingConfig;

  return round2(
    colorsByLocation.reduce(
      (sum, colors, index) =>
        sum +
        colors *
          (oversizeLocations.includes(printLocations[index])
            ? setupFeePerOversizeColor
            : setupFeePerColorPerLocation),
      0
    )
  );
}

/** How many sleeves an order prints. */
export function sleeveCount(printLocations: readonly string[] = []): number {
  return printLocations.filter((location) =>
    apparelPricingConfig.sleeveLocations.includes(location)
  ).length;
}

/**
 * What the sleeve prints on an order add to each shirt: one extra per sleeve
 * placement. Zero without one.
 */
export function sleeveExtraUnit(printLocations: readonly string[] = []): number {
  return round2(sleeveCount(printLocations) * apparelPricingConfig.sleeveExtraPerPiece);
}

/** Does this order burn oversize screens? For the words beside the figure. */
export function hasOversizeScreens(printLocations: readonly string[]): boolean {
  return printLocations.some((location) =>
    apparelPricingConfig.oversizeLocations.includes(location)
  );
}

/** "oversize screens: front and back", for the shop's setup row. */
export function oversizeScreensLabel(printLocations: readonly string[]): string {
  const sides = apparelPricingConfig.oversizeLocations
    .filter((location) => printLocations.includes(location))
    .map((location) => location.replace(/^Oversize /, "").toLowerCase());

  return `oversize screens: ${sides.join(" and ")}`;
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
 * THE TEE LIST (apparelPricingConfig.teeTiers), from 12 pieces up, prices the
 * prints on tees, hoodies, zips and crewnecks. A tee's blank stays at one price
 * on it; a sweatshirt's keeps the tier's own. Under 12 the list has no row, so
 * they pay the lower of two totals: what the matrix charges, or a later row of
 * the list at its minimum.
 *
 * BESIDE OTHER GARMENTS. One run, one tier read from the combined count, and
 * each garment's pieces at their own print price. Short of a bigger tier, the
 * pieces missing are charged at the cheaper of the two: that is the least the
 * customer could pay to reach it.
 */
export function priceApparelRun(input: {
  quantity: number;
  /**
   * One entry per print location — its colour count, underbase included.
   * Was `locationCount` plus a single `colors`, which could not express a
   * two-colour front over a one-colour back.
   */
  colorsByLocation: number[];
  /** The blanks of every piece that is not in `listed`. */
  garmentTotalAt: (row: GarmentRow) => number;
  /** The same placements by name, in the same order: screen rate and sleeves. */
  printLocations?: string[];
  /** The pieces on the tee list: how many, and their blanks at these prices. */
  listed?: {
    quantity: number;
    garmentTotalAt: (rows: { tee: GarmentRow; sweatshirt: GarmentRow }) => CardAndBank;
  };
}): {
  tier: ApparelMatrixTier;
  printUnitPrice: number;
  printTierQuantity: number;
  sleeveExtraUnit?: number;
  printTotal: number;
  /** Set only when two print prices share the run. */
  printSplit: PrintSplit | null;
  /** Which price of the blank the tees took. */
  teeGarmentRow: GarmentRow;
  /** What is priced off the tee list, and what a bank payment saves on it. */
  bankPart: BankPart | null;
  garmentTotal: number;
  setupTotal: number;
} {
  const quantity = Math.max(1, Math.floor(input.quantity));
  // At least one location: an order with none still prints something, and a
  // zero here would price the whole run at nothing.
  const colorsByLocation = input.colorsByLocation.length
    ? input.colorsByLocation
    : [1];
  const listedQuantity = Math.min(quantity, Math.max(0, input.listed?.quantity ?? 0));
  const otherQuantity = quantity - listedQuantity;
  const teeRates = teePrintRates(input.printLocations ?? []);
  const own = tierFor(quantity);
  // Charged on the shirts ordered, never on a bigger tier's minimum, so a
  // sleeve is the same amount over the front at every count. It is equal in
  // every candidate, so it never moves which one wins.
  const sleeveUnit = sleeveExtraUnit(input.printLocations);
  // A screen per colour per location — so it is the colours across the
  // whole job, not one location's count multiplied up.
  const setupTotal = screenSetupTotal(colorsByLocation, input.printLocations);

  const { teeGarmentRow } = apparelPricingConfig;
  const firstTeeRow = Math.min(...apparelPricingConfig.teeTiers.map((t) => t.minQuantity));
  const tiers = [own, ...tiersAscending().filter((t) => t.minQuantity > quantity)];
  const candidates = tiers.flatMap((tier) => {
    if (listedQuantity === 0) return [{ tier, teeTier: null }];
    const teeTier = teeTierFor(tier.minQuantity);
    const onMatrix = quantity < firstTeeRow;
    return [
      ...(teeTier ? [{ tier, teeTier }] : []),
      ...(onMatrix || !teeTier ? [{ tier, teeTier: null }] : []),
    ];
  });

  let best: ReturnType<typeof priceApparelRun> | null = null;

  for (const { tier, teeTier } of candidates) {
    /**
     * Each placement is its own pass through the matrix, summed — which is
     * what "locations × the cell" always meant, written so the locations can
     * differ. With every location on the same count the two are identical to
     * the cent, and the price sheet proves it.
     */
    const otherUnit = round2(
      colorsByLocation.reduce(
        (sum, colors) => sum + printPerPieceOneLocation(tier, colors),
        0
      )
    );
    const listed = teeTier ? teePrintPerPiece(tier, teeTier, colorsByLocation, teeRates) : null;
    const listedUnit = listed?.card ?? otherUnit;
    const printTierQuantity = Math.max(quantity, tier.minQuantity);
    const missing = printTierQuantity - quantity;
    // The pieces that only fill the bigger tier go to the cheaper garment.
    const listedCharged =
      listedQuantity + (otherQuantity === 0 || (listedQuantity > 0 && listedUnit <= otherUnit) ? missing : 0);
    const cellsTotal = round2(
      listedUnit * listedCharged + otherUnit * (printTierQuantity - listedCharged)
    );
    const mixed = listedQuantity > 0 && otherQuantity > 0;
    const teeRow = listed ? teeGarmentRow : tier.garmentRow;
    const listedBlanks =
      listedQuantity > 0 && input.listed
        ? input.listed.garmentTotalAt({ tee: teeRow, sweatshirt: tier.garmentRow })
        : { card: 0, bank: 0 };
    const listedCard = round2(listedBlanks.card + listedUnit * listedCharged + sleeveUnit * listedQuantity);
    const candidate = {
      tier,
      // On a mixed run this is the average; printSplit has the two real prices.
      printUnitPrice: mixed
        ? round2(cellsTotal / printTierQuantity)
        : listedQuantity > 0
          ? listedUnit
          : otherUnit,
      printTierQuantity,
      ...(sleeveUnit > 0 ? { sleeveExtraUnit: sleeveUnit } : {}),
      printTotal: round2(cellsTotal + sleeveUnit * quantity),
      printSplit:
        mixed && listedUnit !== otherUnit
          ? {
              listed: { quantity: listedQuantity, unitPrice: listedUnit },
              others: { quantity: otherQuantity, unitPrice: otherUnit },
            }
          : null,
      teeGarmentRow: teeRow,
      bankPart: listed
        ? {
            card: listedCard,
            saving: round2(
              listedCard -
                (listedBlanks.bank +
                  listed.bank * listedCharged +
                  engineTerms(apparelPricingConfig.sleeveExtraPerPiece) *
                    sleeveCount(input.printLocations) *
                    listedQuantity)
            ),
          }
        : null,
      garmentTotal: round2(input.garmentTotalAt(tier.garmentRow) + listedBlanks.card),
      setupTotal,
    };

    if (
      best === null ||
      candidate.printTotal + candidate.garmentTotal < best.printTotal + best.garmentTotal
    ) {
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
  whiteBaseOff,
  listed,
}: ApparelPricingInput): ApparelPricingResult {
  const safeQuantity = Math.max(1, quantity);
  const locationCount = Math.max(1, printLocations.length);
  const colorsByLocation = locationColorCounts({
    printLocations,
    inkColors,
    inkColorsByLocation,
    hasUnderbase,
    whiteBaseOff,
  });

  const unitAt = (row: GarmentRow): number =>
    garmentPriceByRow
      ? garmentPriceByRow[row] ?? 0
      : garmentUnitPrice ?? 0;

  const run = priceApparelRun({
    quantity: safeQuantity,
    colorsByLocation,
    garmentTotalAt: (row) => (listed ? 0 : unitAt(row) * safeQuantity),
    printLocations,
    listed: listed
      ? {
          quantity: safeQuantity,
          garmentTotalAt: (rows) => ({
            card: unitAt(rows[listed]) * safeQuantity,
            bank: engineTerms(unitAt(rows[listed])) * safeQuantity,
          }),
        }
      : undefined,
  });

  const garmentRow = listed === "tee" ? run.teeGarmentRow : run.tier.garmentRow;
  const resolvedUnit = unitAt(garmentRow);
  const total = round2(run.garmentTotal + run.printTotal + run.setupTotal);

  return {
    garmentUnitPrice: resolvedUnit,
    garmentRow,
    garmentTotal: run.garmentTotal,
    printUnitPrice: run.printUnitPrice,
    ...(run.sleeveExtraUnit ? { sleeveExtraUnit: run.sleeveExtraUnit } : {}),
    printTotal: run.printTotal,
    ...(run.bankPart ? { bankPart: run.bankPart } : {}),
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
