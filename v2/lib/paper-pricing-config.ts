/**
 * Paper printing prices: 4over COST, plus the shop's markup.
 *
 * THIS FILE IS THE ONLY PLACE PAPER PRICES LIVE. The catalogue (lib/paper.ts)
 * says what can be ordered; this says what it costs. Same split as
 * signs-pricing-config.ts, for the same reason: prices change far more often
 * than products do, and changing one should never risk breaking the other.
 *
 * ── WHERE THE NUMBERS COME FROM ───────────────────────────────────────────
 * Gabe, 2026-10-23: the shop prints paper through its 4over trade-partner
 * account, and the customer price is "4over cost + my markup". So the table
 * below holds what 4over charges the SHOP (dollars, for the whole run), and
 * lib/paper-pricing.ts adds the markup. Nothing here is a sell price.
 *
 * ── THE TABLE IS EMPTY ON PURPOSE ─────────────────────────────────────────
 * This repository has no 4over credentials and has never seen a 4over price.
 * Inventing a cost would be worse than having none: stickers and signs
 * generate a payment link automatically, and the same mistake here would take
 * real money for a guessed figure. With no cost for an option, that option is
 * a QUOTE REQUEST (no price shown, no payment link), and the shop prices it by
 * hand. Entries are added only from 4over's own price list.
 *
 * Filling the table in is one row per option the shop sells: the key is built
 * by paperCostKey() in lib/paper-pricing.ts, so a typo in a stock name is a
 * missing price (a quote request), never a wrong one.
 */

import { fourOverProducts } from "./paper-4over-catalog";
import { fourOverCostSheets } from "./paper-4over-sheets";

/**
 * Flip to true ONLY when the table and markup below are real and a test order
 * has been reconciled against the Printavo invoice to the cent.
 *
 * Left false deliberately: while it is false NO paper option is priced, whatever
 * the table holds.
 */
export const pricesConfirmed = false;

/**
 * The shop's markup over 4over cost, as a fraction (0.4 = cost + 40%).
 *
 * `null` means Gabe has not set one. A priced option with no markup is not
 * priced: the engine refuses rather than sell at cost by accident.
 */
export const paperMarkup: { default: number | null; byProduct: Partial<Record<string, number>> } = {
  default: null,
  byProduct: {},
};

/**
 * 4over cost for a whole run, in dollars, by paperCostKey(spec).
 *
 * e.g. "business-cards|3.5\" x 2\"|14pt Matte|Double-sided|500": 21.85
 * (an illustration of the key shape only; no real cost has been entered).
 */
export const paperCostTable: Readonly<Record<string, number>> = {};

/**
 * 4over cost of each finishing option, added to the run cost, in dollars.
 *
 * A missing entry means the option cannot be priced, so an order that ticks it
 * is a quote request.
 */
export const paperFinishingCost: Readonly<Record<string, number>> = {};

/**
 * BUSINESS CARD PRICES — Gabe's own price sheet, 2026-12-15 ("use these
 * prices, use margins for our backend info").
 *
 * Each row: quantity, the shop's cost per card and the shop's total cost.
 * The customer price is twice the total cost (PAPER_MARKUP_MULTIPLIER). Cost is shop-only: it goes in
 * the Printavo PRODUCTION note with the margin, never on anything a customer
 * sees (not the customer note, not the shop email the shop replies from).
 *
 * A shown price does NOT bill: paper still raises no payment link
 * (lib/order-flow.ts, app/api/quote/route.ts). The shop invoices by hand.
 *
 * The sheet gives one price per quantity, the same for single and double
 * sided (Gabe, same day: "I guess they're the same price either option").
 */
export type PaperSheetRow = {
  quantity: number;
  /** Shop cost per card, as on the sheet. */
  costEach: number;
  /** Shop cost for the whole run, as on the sheet. */
  costTotal: number;
  /** Customer price for the whole run: PAPER_MARKUP_MULTIPLIER x costTotal. */
  retail: number;
};

/**
 * THE PAPER MARKUP — Gabe, 2026-12-15: "100% markup", then, asked whether
 * that meant double his cost: "double yes". Every paper product, the
 * business and rack cards that went live earlier that day included, sells at
 * twice what 4over charges the shop for the whole run. (Before this the two
 * card sheets used 4over's "Markup Price" column, about 11x cost.)
 */
export const PAPER_MARKUP_MULTIPLIER = 2;

const roundCents = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

/** One run size from 4over: cost each, cost for the run, and the price at 2x. */
export function costRow(quantity: number, costEach: number, costTotal: number): PaperSheetRow {
  return { quantity, costEach, costTotal, retail: roundCents(costTotal * PAPER_MARKUP_MULTIPLIER) };
}

export const businessCardSheet: readonly PaperSheetRow[] = [
  costRow(25, 0.21, 5.25),
  costRow(50, 0.125, 6.25),
  costRow(100, 0.0825, 8.25),
  costRow(250, 0.037, 9.25),
  costRow(500, 0.0338, 16.91),
  costRow(1000, 0.0216, 21.64),
  costRow(2500, 0.0122, 30.44),
];

/**
 * RACK CARD PRICES — Gabe's own price sheet, 2026-12-15 ("Run Size", "Price
 * Per Unit", "Total Price", "Markup Price"). Spec on the sheet: 3.5" x 8.5",
 * 16PT C2S, 4/4 (color both sides), UV on the 4-color side, no drill hole.
 * Only the cost columns are kept; the customer pays twice the total cost.
 * Same rules as business cards: retail shown, cost and margin shop-only,
 * same price printed or blank on back.
 *
 * The sheet runs 25 to 75,000. All run sizes are offered (Gabe: "go all the
 * way to 80k"); 80,000 in this size is not on the sheet, so it is a hand quote.
 */
export const rackCardSheet: readonly PaperSheetRow[] = [
  costRow(25, 0.693, 17.32),
  costRow(50, 0.4088, 20.44),
  costRow(75, 0.3184, 23.88),
  costRow(100, 0.2591, 25.91),
  costRow(250, 0.1699, 42.46),
  costRow(500, 0.1172, 58.58),
  costRow(1000, 0.0679, 67.92),
  costRow(2500, 0.045, 112.45),
  costRow(5000, 0.0351, 175.68),
  costRow(10000, 0.0337, 337.01),
  costRow(15000, 0.0332, 497.54),
  costRow(20000, 0.0329, 657.24),
  costRow(25000, 0.0326, 816.15),
  costRow(30000, 0.0325, 974.21),
  costRow(35000, 0.0323, 1131.48),
  costRow(40000, 0.0322, 1287.92),
  costRow(45000, 0.0321, 1443.55),
  costRow(50000, 0.032, 1598.35),
  costRow(55000, 0.0319, 1752.35),
  costRow(60000, 0.0318, 1905.52),
  costRow(65000, 0.0317, 2057.88),
  costRow(70000, 0.0316, 2209.41),
  costRow(75000, 0.0315, 2360.14),
];

/**
 * RACK CARDS 4" x 9" — Gabe's second rack card sheet, same day, same stock,
 * colors and coating. Note the 100 row: the sheet's cost per card there
 * ($0.5369) is higher than at 75 ($0.3390), so 100 sells well above 75.
 * Kept exactly as the sheet shows it (Gabe: "that is their pricing they will
 * charge me that rate so we have to keep it"). Full sheet, 25 to 80,000.
 */
export const rackCardLargeSheet: readonly PaperSheetRow[] = [
  costRow(25, 0.773, 19.32),
  costRow(50, 0.4622, 23.11),
  costRow(75, 0.339, 25.42),
  costRow(100, 0.5369, 53.69),
  costRow(250, 0.3229, 80.72),
  costRow(500, 0.1786, 89.29),
  costRow(1000, 0.1031, 103.14),
  costRow(2500, 0.0663, 165.78),
  costRow(5000, 0.051, 254.82),
  costRow(10000, 0.0506, 505.59),
  costRow(15000, 0.0503, 753.82),
  costRow(20000, 0.05, 999.5),
  costRow(25000, 0.0497, 1242.63),
  costRow(30000, 0.0494, 1483.25),
  costRow(35000, 0.0492, 1721.31),
  costRow(40000, 0.0479, 1916.1),
  costRow(45000, 0.0487, 2189.81),
  costRow(50000, 0.0484, 2420.27),
  costRow(55000, 0.0481, 2648.18),
  costRow(60000, 0.0479, 2873.54),
  costRow(65000, 0.0476, 3096.36),
  costRow(70000, 0.0474, 3316.64),
  costRow(75000, 0.0471, 3534.41),
  costRow(80000, 0.0469, 3749.61),
];

/** Each sheet, keyed by the product|size|stock part of paperCostKey(). */
const sheets: readonly (readonly [string, readonly PaperSheetRow[]])[] = [
  ['business-cards|3.5" x 2" (US standard)|16pt UV Coated', businessCardSheet],
  ['rack-cards|3.5" x 8.5"|16pt UV Coated', rackCardSheet],
  ['rack-cards|4" x 9"|16pt UV Coated', rackCardLargeSheet],
  // Every other paper product, read from 4over (generated files).
  ...fourOverProducts.map(
    (product) =>
      [
        `${product.id}|${product.size.label}|${product.stock}`,
        (fourOverCostSheets[product.id] ?? []).map(([quantity, costEach, costTotal]) =>
          costRow(quantity, costEach, costTotal)
        ),
      ] as const
  ),
];

const sheetRows = sheets.flatMap(([prefix, sheet]) =>
  ["Single-sided", "Double-sided"].flatMap((side) =>
    sheet.map((row) => [`${prefix}|${side}|${row.quantity}`, row] as const)
  )
);

/** Customer price for the whole run, by paperCostKey(spec). `null` = hand quote. */
export const paperRetailPrices: Readonly<Record<string, number | null>> = Object.fromEntries(
  sheetRows.map(([key, row]) => [key, row.retail])
);

/** Shop-only cost of each priced option, by paperCostKey(spec). Never shown to a customer. */
export const paperShopCosts: Readonly<
  Record<string, { costEach: number; costTotal: number }>
> = Object.fromEntries(
  sheetRows.map(([key, row]) => [key, { costEach: row.costEach, costTotal: row.costTotal }])
);

export type PaperPricingConfig = {
  pricesConfirmed: boolean;
  markup: typeof paperMarkup;
  costs: Readonly<Record<string, number>>;
  finishingCosts: Readonly<Record<string, number>>;
  /** Retail sell prices by paperCostKey. Optional so older fixtures still type. */
  retail?: Readonly<Record<string, number | null>>;
  /** Shop-only cost of a retail-priced option, by paperCostKey. */
  shopCosts?: Readonly<Record<string, { costEach: number; costTotal: number }>>;
};

export const paperPricingConfig: PaperPricingConfig = {
  pricesConfirmed,
  markup: paperMarkup,
  costs: paperCostTable,
  finishingCosts: paperFinishingCost,
  retail: paperRetailPrices,
  shopCosts: paperShopCosts,
};
