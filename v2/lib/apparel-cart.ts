import {
  locationColorCounts,
  nextPrintBreak,
  priceApparelRun,
  sleeveExtraUnit,
  type PrintSplit,
  type BankPart,
} from "./apparel-pricing";
import { apparelPricingConfig, type GarmentRow } from "./apparel-pricing-config";
import { priceDtfRun, type DtfSize } from "./dtf";
import { dtfPricingConfig } from "./dtf-pricing-config";
import { priceEmbroideryRun } from "./embroidery";
import { apparelBankSaving } from "./bank-saving";
import { hasTeePrintPrices, isTee } from "./print-placements";
import { areTeesByHand, TEES_BY_HAND_FROM, type PriceByHand } from "./price-by-hand";
import { engineTerms } from "./retail";
import { applyRush } from "./rush";
import type { TurnaroundLane } from "./turnaround";

/**
 * Several garments in one apparel quote — 24 tees AND 12 hoodies, one
 * print, one invoice.
 *
 * Signs got a cart in #51; apparel never did, and the handoff named the
 * customer it cost: Stacey Beer submitted three separate times trying to
 * get one order priced. A real team order is rarely one garment.
 *
 * ── THE SHAPE, AND THE ASSUMPTION IN IT ───────────────────────────────────
 * A line is a GARMENT: style, colour, and its own size counts. The print
 * spec — locations, ink colours, the artwork — is shared across the whole
 * quote, because that is what a team order is: one design, several
 * garments. (The other possible shape, several designs on one garment, is
 * a different product and would be a different cart. Gabe approved "an
 * apparel cart" without picking; this is the shape a print shop orders in,
 * and it is stated here so it can be argued with.)
 *
 * ── THE PRICING DECISION, STATED SO IT CAN BE REVERSED ────────────────────
 * SETUP IS CHARGED ONCE FOR THE QUOTE, not once per line. The same screens
 * print the tees and the hoodies — charging setup twice would bill for
 * screens nobody burned. That is the honest default and the whole economic
 * point of ordering together, but it IS a pricing-model choice on numbers
 * still awaiting sign-off, so it lives here as one flag rather than buried
 * in arithmetic.
 *
 * PRINTING is per piece across the COMBINED count, so the quantity tier is
 * read from the total: 20 tees and 20 hoodies is a 40-piece run and gets
 * the 24+ rate, which is exactly what the press does. Within that row the
 * tees take their own list and the hoodies the matrix (2027-01-02).
 *
 * ── THE INVARIANT ─────────────────────────────────────────────────────────
 * A ONE-LINE CART PRICES EXACTLY AS THE SINGLE-GARMENT CONFIGURATOR DOES
 * TODAY, to the cent. The committed apparel price sheet and the audit
 * driver both describe that flow, and neither should have to be
 * regenerated because a cart appeared. Pinned by name in the tests.
 */

export const apparelCartRules = {
  /**
   * One set of screens for the whole quote. Set false to bill setup per
   * garment line instead — Gabe's call if the shop really does re-burn.
   */
  shareSetupAcrossLines: true,
};

export type ApparelCartLine = {
  id: string;
  /** What the customer sees: "Premium Soft Tee". */
  garmentLabel: string;
  colorName: string;
  /**
   * The S&S style number, when the line knows it. lib/printavo.ts files a
   * cart's garment rows under GORILLA-APPAREL-<style> — the same SKU a
   * single-garment order has always used — so "how many 5000s did we sell"
   * has one answer whether the shirt came in on its own or in a cart.
   */
  catalogStyle?: string;
  /**
   * The blank's price for every stretch of run sizes (lib/apparel-blend.ts
   * garmentPriceByRow) — the cart picks the run's tier and, with it,
   * which of these each line is charged at. Clean 2dp units.
   */
  garmentPriceByRow?: Record<string, number>;
  /**
   * One per-shirt price regardless of tier — for callers without a
   * catalogue colour (tests, the invoice sweep). Ignored when
   * garmentPriceByRow is present. On the OUTPUT lines this is always
   * set: the resolved unit at the charged run size, which is what Printavo
   * bills the line at.
   */
  garmentUnitPrice?: number;
  quantity: number;
  /**
   * "M-12, L-6" — this garment's own sizes, when the customer entered them.
   *
   * Per LINE, not per quote. Until 8 Sep only the first garment had a size
   * grid, so a cart's hoodies had no sizes to carry and every row on the
   * Printavo invoice was filed under `size_other` — including the tees,
   * whose breakdown the customer HAD typed. Gabe found the missing grid
   * from the other end: "When I added another garment in the apparel
   * button, there was no way to enter the size breakdown."
   */
  sizeBreakdown?: string;
};

export type ApparelCartPrintSpec = {
  printLocations: string[];
  inkColors: string;
  /** Per-location ink overrides; a location without one uses `inkColors`. */
  inkColorsByLocation?: Record<string, string>;
  hasUnderbase: boolean;
  /** Placements printed without the white base (lib/white-base.ts). */
  whiteBaseOff?: string[];
  /**
   * Present on a DTF quote (lib/dtf.ts): one size per print location. The
   * print is then priced by square inches and the ink fields are not read.
   */
  dtf?: { sizes: DtfSize[]; images?: number; repeatDesign?: boolean };
  /** Ink colours swapped part way through the run. Screen printing only. */
  inkChanges?: number;
  /** Present on a hat quote (lib/embroidery.ts): priced by stitches. */
  embroidery?: { stitches: number; repeatDesign?: boolean };
};

export type ApparelCartQuote = {
  lines: Array<ApparelCartLine & { garmentUnitPrice: number; garmentTotal: number }>;
  /** Which of the blank's prices was charged; null on a flat-price deal. */
  garmentRow: GarmentRow | null;
  /** Pieces across every line — what the print tier is read from. */
  quantity: number;
  garmentTotal: number;
  /**
   * Weighted average across the lines. Present so a cart quote is a
   * SUPERSET of ApparelPricingResult — every surface that reads the
   * single-garment shape keeps working unchanged, which is what makes
   * routing the live flow through this engine a no-op.
   */
  garmentUnitPrice: number;
  underbaseFeePerPiece: number;
  printUnitPrice: number;
  /** See ApparelPricingResult: part of printTotal, on every shirt ordered. */
  sleeveExtraUnit?: number;
  printTotal: number;
  setupTotal: number;
  /** Ink changes, at the flat fee each. Not a screen, so not in setupTotal. */
  inkChangeTotal?: number;
  total: number;
  /** Across the whole quote. Meaningless per garment; useful as a headline. */
  unitPrice: number;
  inkColorCount: number;
  /** One entry per location — what each placement is charged for. */
  colorsByLocation: number[];
  locationCount: number;
  /** See ApparelPricingResult — the count the print charge was computed at. */
  printTierQuantity: number;
  /**
   * Two print prices on one run: what is on the tee list, and the rest
   * (priceApparelRun). Absent on every other quote, where printUnitPrice is
   * the one price. The Printavo printing row reads it.
   */
  printSplit?: PrintSplit;
  /** See BankPart (lib/apparel-pricing.ts). Read by lib/bank-saving.ts. */
  bankPart?: BankPart;
  /**
   * The shop prices this order: no screen may show `total`
   * (lib/garment-cost.ts). Absent on every priced order.
   */
  priceByHand?: PriceByHand;
  /**
   * Rush scheduling, when the need-by date calls for one — see
   * withApparelRush. Zero on an ordinary quote; always present so the
   * payload carries the field rather than depending on a spread.
   */
  rushFee?: number;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

export function quoteApparelCart(
  lines: ApparelCartLine[],
  print: ApparelCartPrintSpec
): ApparelCartQuote {
  const usable = lines.filter((line) => line.quantity > 0);
  const quantity = usable.reduce((sum, line) => sum + line.quantity, 0);

  /**
   * Nothing ordered is nothing owed.
   *
   * Without this the engine's own Math.max(1, quantity) floor invents a
   * single phantom shirt, and an empty cart quotes the under-24 print
   * rate plus a full set of screens — $33 for an order containing no
   * garments. A figure nobody set, on a screen a customer reads as a
   * price. (Found by the empty-cart test, which is why it exists.)
   */
  if (quantity === 0) {
    return {
      lines: [],
      quantity: 0,
      garmentRow: apparelPricingConfig.baseGarmentRow,
      garmentTotal: 0,
      garmentUnitPrice: 0,
      underbaseFeePerPiece: 0,
      printUnitPrice: 0,
      printTotal: 0,
      setupTotal: 0,
      total: 0,
      unitPrice: 0,
      inkColorCount: 0,
      colorsByLocation: [],
      locationCount: 0,
      printTierQuantity: 0,
    };
  }

  /**
   * The engine, called ONCE for the whole quote.
   *
   * Not once per line and summed: setup would multiply (see the rule
   * above) and each line would be tiered on its own count, so 20 tees and
   * 20 hoodies would pay the under-24 rate twice instead of the 40-piece
   * rate once. The press does not work that way and neither does this.
   *
   * garmentUnitPrice is passed as the weighted average of the lines, so
   * the engine's garmentTotal equals the sum of the lines' own totals.
   */
  // Each line's blank at a given run size: its own 2dp unit, or the single
  // figure it came with. Summed per line — never a cart-wide average, which
  // is the "average of things that do not average" the invoice was fixed
  // for (#109).
  const unitAt = (line: ApparelCartLine, row: GarmentRow): number =>
    line.garmentPriceByRow
      ? line.garmentPriceByRow[row] ?? 0
      : line.garmentUnitPrice ?? 0;

  const locationCount = Math.max(1, print.printLocations.length);
  // One count per placement — see locationColorCounts. A spec with no
  // per-location settings resolves to the same number on every location,
  // which is exactly what this used to compute.
  const colorsByLocation = print.dtf || print.embroidery
    ? []
    : locationColorCounts({
        printLocations: print.printLocations,
        inkColors: print.inkColors,
        inkColorsByLocation: print.inkColorsByLocation,
        hasUnderbase: print.hasUnderbase,
        whiteBaseOff: print.whiteBaseOff,
      });

  // THE CORE, shared with the single-garment engine: the tier is chosen
  // for the COMBINED count (20 tees and 20 hoodies is a 40-piece run, which
  // is what the press does), never-pay-more included, and every line's
  // blank is then charged at that tier's price.
  const totalAt = (lines: ApparelCartLine[], row: GarmentRow) =>
    lines.reduce((sum, line) => sum + unitAt(line, row) * line.quantity, 0);
  const garmentTotalAt = (row: GarmentRow) => totalAt(usable, row);
  /** The same blanks before the 3%, each price taken back on its own. */
  const bankTotalAt = (lines: ApparelCartLine[], row: GarmentRow) =>
    lines.reduce((sum, line) => sum + engineTerms(unitAt(line, row)) * line.quantity, 0);

  // Tees, hoodies, zips and crewnecks print off the tee list, beside whatever
  // else is on the run. Only a tee's blank leaves the tier's own price.
  const onList = usable.filter(hasTeePrintPrices);
  const tees = onList.filter(isTee);
  const sweatshirts = onList.filter((line) => !isTee(line));
  const others = usable.filter((line) => !hasTeePrintPrices(line));
  const screenRun =
    print.dtf || print.embroidery
      ? null
      : priceApparelRun({
          quantity,
          colorsByLocation,
          garmentTotalAt: (row) => totalAt(others, row),
          printLocations: print.printLocations,
          listed: {
            quantity: onList.reduce((sum, line) => sum + line.quantity, 0),
            garmentTotalAt: (rows) => ({
              card: totalAt(tees, rows.tee) + totalAt(sweatshirts, rows.sweatshirt),
              bank: bankTotalAt(tees, rows.tee) + bankTotalAt(sweatshirts, rows.sweatshirt),
            }),
          },
        });

  // DTF and embroidery: the same cart, priced by print size or by stitches
  // instead of ink colours.
  const stitched = print.embroidery
    ? priceEmbroideryRun({
        quantity,
        ...print.embroidery,
        garmentTotalAt,
        garmentBankAt: (row) => bankTotalAt(usable, row),
      })
    : null;
  const run = stitched
    ? stitched
    : print.dtf
    ? {
        ...priceDtfRun({
          quantity,
          sizes: print.dtf.sizes,
          images: print.dtf.images,
          repeatDesign: print.dtf.repeatDesign,
        }),
        garmentRow: dtfPricingConfig.garmentRow,
        garmentTotal: round2(garmentTotalAt(dtfPricingConfig.garmentRow)),
      }
    : {
        ...screenRun!,
        garmentRow: tees.length < usable.length ? screenRun!.tier.garmentRow : screenRun!.teeGarmentRow,
      };

  const row = run.garmentRow;
  const rowOf = (line: ApparelCartLine): GarmentRow =>
    screenRun && isTee(line) ? screenRun.teeGarmentRow : row;

  // Already inside run.printTotal; carried so the screens and Printavo can
  // name it. Screen printing only: DTF is priced by size, stitches by count.
  const sleeveUnit =
    print.dtf || print.embroidery ? 0 : sleeveExtraUnit(print.printLocations);

  // Setup, per the rule: once for the quote, or once per garment line. DTF
  // setup is per image by Gabe's own words, and digitizing is once per design,
  // so the flag reaches neither.
  const setupTotal = apparelCartRules.shareSetupAcrossLines || print.dtf || print.embroidery
    ? run.setupTotal
    : round2(run.setupTotal * Math.max(1, usable.length));

  const inkChangeTotal =
    print.dtf || print.embroidery
      ? 0
      : round2(Math.max(0, print.inkChanges ?? 0) * apparelPricingConfig.inkChangeFee);

  const total = round2(run.garmentTotal + run.printTotal + setupTotal + inkChangeTotal);
  const priceByHand: PriceByHand | null = stitched
    ? stitched.toQuote
      ? "stitches"
      : null
    : areTeesByHand(usable)
    ? "tees"
    : null;

  return {
    lines: usable.map((line) => ({
      ...line,
      garmentUnitPrice: unitAt(line, rowOf(line)),
      garmentTotal: round2(unitAt(line, rowOf(line)) * line.quantity),
    })),
    quantity,
    garmentRow: row,
    garmentTotal: run.garmentTotal,
    garmentUnitPrice: round2(run.garmentTotal / quantity),
    underbaseFeePerPiece: 0,
    printUnitPrice: run.printUnitPrice,
    ...(sleeveUnit > 0 ? { sleeveExtraUnit: sleeveUnit } : {}),
    printTotal: run.printTotal,
    setupTotal: round2(setupTotal),
    ...(inkChangeTotal > 0 ? { inkChangeTotal } : {}),
    total,
    unitPrice: quantity > 0 ? round2(total / quantity) : 0,
    inkColorCount: colorsByLocation.length ? Math.max(...colorsByLocation) : 0,
    colorsByLocation,
    locationCount,
    printTierQuantity: run.printTierQuantity,
    ...(screenRun?.printSplit ? { printSplit: screenRun.printSplit } : {}),
    ...(screenRun?.bankPart ? { bankPart: screenRun.bankPart } : {}),
    ...(stitched?.bankPart ? { bankPart: stitched.bankPart } : {}),
    ...(priceByHand ? { priceByHand } : {}),
  };
}

/** What the quote saves by ordering together, for the screen to say. */
export function describeCartSaving(quote: ApparelCartQuote): string | null {
  if (quote.lines.length < 2 || !apparelCartRules.shareSetupAcrossLines) {
    return null;
  }

  // Ordering the same lines separately would repeat the screens.
  const repeated = round2(
    (quote.setupTotal / Math.max(1, 1)) * (quote.lines.length - 1)
  );
  if (repeated <= 0) return null;

  return `One set of screens covers all ${quote.lines.length} garments — ordering them separately would add $${repeated.toFixed(
    2
  )} in setup.`;
}

/** Every piece prints off the tee list. */
export function allOnTeeList(quote: {
  bankPart?: BankPart;
  lines?: Array<Parameters<typeof hasTeePrintPrices>[0]>;
}): boolean {
  return Boolean(quote.bankPart) && (quote.lines ?? []).every(hasTeePrintPrices);
}

/**
 * The next run size at which the printing gets cheaper, or null: for naming the
 * lever on screen. Null too where the next one has no price to show.
 */
export function nextRunBreak(
  quote: Parameters<typeof allOnTeeList>[0],
  quantity: number
): number | null {
  const next = nextPrintBreak(quantity, allOnTeeList(quote));
  const tees = (quote.lines ?? []).some(isTee);
  return tees && next !== null && next >= TEES_BY_HAND_FROM ? null : next;
}

/** The tier the combined run reaches. */
export function combinedTierQuantity(quote: ApparelCartQuote): number | null {
  return nextRunBreak(quote, quote.quantity);
}

/**
 * The same quote with rush scheduling applied, when the date calls for one.
 *
 * The sibling of withSignsRush, and here for the same reason: this
 * composition lived in a useMemo that no test could mount, and it is the
 * step where the quote and the invoice get their chance to disagree. Rush
 * rides on the GOODS — garments, printing and screens — and lands in the
 * total every surface reads, so the sticky bar, the review card, the
 * confirmation and the payload cannot answer differently.
 *
 * Apparel is MA-exempt outright, so there is no taxable base to adjust here
 * the way the signs version adjusts `feeTotal`.
 */
export function withApparelRush(
  quote: ApparelCartQuote,
  when: { needBy: string; lane: TurnaroundLane; today?: string }
): ApparelCartQuote {
  const rush = applyRush({
    // The price before the 3%: rush is a flat fee (lib/bank-saving.ts).
    goodsSubtotal: round2(quote.total - apparelBankSaving(quote)),
    needBy: when.needBy,
    lane: when.lane,
    today: when.today,
  });

  const total = round2(quote.total + rush.fee);

  return {
    ...quote,
    rushFee: rush.fee,
    total,
    unitPrice: round2(total / Math.max(1, quote.quantity)),
  };
}
