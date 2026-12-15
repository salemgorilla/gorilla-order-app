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
 * Each row: quantity, the shop's cost per card, the shop's total cost, and
 * the RETAIL price the customer pays for the whole run. Retail is shown to the
 * customer as-is (it is not rebuilt from cost). Cost is shop-only: it goes in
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
  /** Customer price for the whole run. */
  retail: number;
};

export const businessCardSheet: readonly PaperSheetRow[] = [
  { quantity: 25, costEach: 0.21, costTotal: 5.25, retail: 57.75 },
  { quantity: 50, costEach: 0.125, costTotal: 6.25, retail: 68.75 },
  { quantity: 100, costEach: 0.0825, costTotal: 8.25, retail: 90.75 },
  { quantity: 250, costEach: 0.037, costTotal: 9.25, retail: 101.75 },
  { quantity: 500, costEach: 0.0338, costTotal: 16.91, retail: 186.0 },
  { quantity: 1000, costEach: 0.0216, costTotal: 21.64, retail: 238.04 },
  { quantity: 2500, costEach: 0.0122, costTotal: 30.44, retail: 334.84 },
];

/**
 * RACK CARD PRICES — Gabe's own price sheet, 2026-12-15 ("Run Size", "Price
 * Per Unit", "Total Price", "Markup Price"). Spec on the sheet: 3.5" x 8.5",
 * 16PT C2S, 4/4 (color both sides), UV on the 4-color side, no drill hole.
 * "Markup Price" is the retail the customer pays; the rest is shop cost.
 * Same rules as business cards: retail shown, cost and margin shop-only,
 * same price printed or blank on back.
 *
 * The full sheet is kept (25 to 75,000). Only the run sizes listed on the
 * product in lib/paper.ts are offered; the rest are here so offering more is
 * a one-line change there.
 */
export const rackCardSheet: readonly PaperSheetRow[] = [
  { quantity: 25, costEach: 0.693, costTotal: 17.32, retail: 190.57 },
  { quantity: 50, costEach: 0.4088, costTotal: 20.44, retail: 224.87 },
  { quantity: 75, costEach: 0.3184, costTotal: 23.88, retail: 262.66 },
  { quantity: 100, costEach: 0.2591, costTotal: 25.91, retail: 284.98 },
  { quantity: 250, costEach: 0.1699, costTotal: 42.46, retail: 467.1 },
  { quantity: 500, costEach: 0.1172, costTotal: 58.58, retail: 644.39 },
  { quantity: 1000, costEach: 0.0679, costTotal: 67.92, retail: 747.12 },
  { quantity: 2500, costEach: 0.045, costTotal: 112.45, retail: 1236.98 },
  { quantity: 5000, costEach: 0.0351, costTotal: 175.68, retail: 1932.44 },
  { quantity: 10000, costEach: 0.0337, costTotal: 337.01, retail: 3707.14 },
  { quantity: 15000, costEach: 0.0332, costTotal: 497.54, retail: 5472.94 },
  { quantity: 20000, costEach: 0.0329, costTotal: 657.24, retail: 7229.69 },
  { quantity: 25000, costEach: 0.0326, costTotal: 816.15, retail: 8977.68 },
  { quantity: 30000, costEach: 0.0325, costTotal: 974.21, retail: 10716.34 },
  { quantity: 35000, costEach: 0.0323, costTotal: 1131.48, retail: 12446.24 },
  { quantity: 40000, costEach: 0.0322, costTotal: 1287.92, retail: 14167.09 },
  { quantity: 45000, costEach: 0.0321, costTotal: 1443.55, retail: 15879.04 },
  { quantity: 50000, costEach: 0.032, costTotal: 1598.35, retail: 17581.8 },
  { quantity: 55000, costEach: 0.0319, costTotal: 1752.35, retail: 19275.81 },
  { quantity: 60000, costEach: 0.0318, costTotal: 1905.52, retail: 20960.76 },
  { quantity: 65000, costEach: 0.0317, costTotal: 2057.88, retail: 22636.67 },
  { quantity: 70000, costEach: 0.0316, costTotal: 2209.41, retail: 24303.53 },
  { quantity: 75000, costEach: 0.0315, costTotal: 2360.14, retail: 25961.5 },
];

/**
 * RACK CARDS 4" x 9" — Gabe's second rack card sheet, same day, same stock,
 * colors and coating. Note the 100 row: the sheet's cost per card there
 * ($0.5369) is higher than at 75 ($0.3390), so 100 retails well above 75.
 * Copied as the sheet shows it; Gabe was asked whether it is right. Full
 * sheet kept (25 to 80,000); lib/paper.ts decides which run sizes are offered.
 */
export const rackCardLargeSheet: readonly PaperSheetRow[] = [
  { quantity: 25, costEach: 0.773, costTotal: 19.32, retail: 212.57 },
  { quantity: 50, costEach: 0.4622, costTotal: 23.11, retail: 254.22 },
  { quantity: 75, costEach: 0.339, costTotal: 25.42, retail: 279.66 },
  { quantity: 100, costEach: 0.5369, costTotal: 53.69, retail: 590.56 },
  { quantity: 250, costEach: 0.3229, costTotal: 80.72, retail: 887.92 },
  { quantity: 500, costEach: 0.1786, costTotal: 89.29, retail: 982.23 },
  { quantity: 1000, costEach: 0.1031, costTotal: 103.14, retail: 1134.55 },
  { quantity: 2500, costEach: 0.0663, costTotal: 165.78, retail: 1823.59 },
  { quantity: 5000, costEach: 0.051, costTotal: 254.82, retail: 2802.99 },
  { quantity: 10000, costEach: 0.0506, costTotal: 505.59, retail: 5561.5 },
  { quantity: 15000, costEach: 0.0503, costTotal: 753.82, retail: 8292.05 },
  { quantity: 20000, costEach: 0.05, costTotal: 999.5, retail: 10994.48 },
  { quantity: 25000, costEach: 0.0497, costTotal: 1242.63, retail: 13668.95 },
  { quantity: 30000, costEach: 0.0494, costTotal: 1483.25, retail: 16315.75 },
  { quantity: 35000, costEach: 0.0492, costTotal: 1721.31, retail: 18934.43 },
  { quantity: 40000, costEach: 0.0479, costTotal: 1916.1, retail: 21077.1 },
  { quantity: 45000, costEach: 0.0487, costTotal: 2189.81, retail: 24087.9 },
  { quantity: 50000, costEach: 0.0484, costTotal: 2420.27, retail: 26622.99 },
  { quantity: 55000, costEach: 0.0481, costTotal: 2648.18, retail: 29129.95 },
  { quantity: 60000, costEach: 0.0479, costTotal: 2873.54, retail: 31608.96 },
  { quantity: 65000, costEach: 0.0476, costTotal: 3096.36, retail: 34059.99 },
  { quantity: 70000, costEach: 0.0474, costTotal: 3316.64, retail: 36483.06 },
  { quantity: 75000, costEach: 0.0471, costTotal: 3534.41, retail: 38878.47 },
  { quantity: 80000, costEach: 0.0469, costTotal: 3749.61, retail: 41245.75 },
];

/** Each sheet, keyed by the product|size|stock part of paperCostKey(). */
const sheets: readonly (readonly [string, readonly PaperSheetRow[]])[] = [
  ['business-cards|3.5" x 2" (US standard)|16pt UV Coated', businessCardSheet],
  ['rack-cards|3.5" x 8.5"|16pt UV Coated', rackCardSheet],
  ['rack-cards|4" x 9"|16pt UV Coated', rackCardLargeSheet],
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
