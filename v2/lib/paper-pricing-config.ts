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
 * Gabe, same day: "Single costs less. I'll add that matrix now." So this first
 * sheet is DOUBLE sided, and single sided has its own sheet. Until that sheet
 * is entered, single sided has no price (a hand quote), never the double
 * sided price.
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
  // Double sided.
  { quantity: 25, costEach: 0.21, costTotal: 5.25, retail: 57.75 },
  { quantity: 50, costEach: 0.125, costTotal: 6.25, retail: 68.75 },
  { quantity: 100, costEach: 0.0825, costTotal: 8.25, retail: 90.75 },
  { quantity: 250, costEach: 0.037, costTotal: 9.25, retail: 101.75 },
  { quantity: 500, costEach: 0.0338, costTotal: 16.91, retail: 186.0 },
  { quantity: 1000, costEach: 0.0216, costTotal: 21.64, retail: 238.04 },
  { quantity: 2500, costEach: 0.0122, costTotal: 30.44, retail: 334.84 },
];

const BC = 'business-cards|3.5" x 2" (US standard)|16pt UV Coated';
/** Single sided sheet: empty until Gabe sends it (single sided is then a hand quote). */
export const businessCardSingleSheet: readonly PaperSheetRow[] = [];

const sheetKeys = (side: string, sheet: readonly PaperSheetRow[]) =>
  sheet.map((row) => [`${BC}|${side}|${row.quantity}`, row] as const);
const businessCardRows = [
  ...sheetKeys("Single-sided", businessCardSingleSheet),
  ...sheetKeys("Double-sided", businessCardSheet),
];

/** Customer price for the whole run, by paperCostKey(spec). `null` = hand quote. */
export const paperRetailPrices: Readonly<Record<string, number | null>> = Object.fromEntries(
  businessCardRows.map(([key, row]) => [key, row.retail])
);

/** Shop-only cost of each priced option, by paperCostKey(spec). Never shown to a customer. */
export const paperShopCosts: Readonly<
  Record<string, { costEach: number; costTotal: number }>
> = Object.fromEntries(
  businessCardRows.map(([key, row]) => [key, { costEach: row.costEach, costTotal: row.costTotal }])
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
