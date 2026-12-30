/**
 * WHAT PAPER COSTS THE SHOP, AND THE MULTIPLE IT SELLS AT. SERVER ONLY.
 *
 * The order page never loads this file: what it charges is in
 * lib/paper-customer-prices.ts (re-exported here), finished prices and nothing
 * about how they were reached.
 * tests/shop-figures-stay-on-the-server.test.ts fails if a page can reach this
 * one, and holds every customer price to the sheets here, to the cent.
 */
import { fourOverProducts } from "./paper-4over-catalog";
import { fourOverCostSheets } from "./paper-4over-sheets";

export * from "./paper-customer-prices";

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
export const paperCostSheets: readonly (readonly [string, readonly PaperSheetRow[]])[] = [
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

/** Cost of each priced option, by paperCostKey(spec). Never shown to a customer. */
export const paperShopCosts: Readonly<
  Record<string, { costEach: number; costTotal: number }>
> = Object.fromEntries(
  paperCostSheets.flatMap(([prefix, sheet]) =>
    ["Single-sided", "Double-sided"].flatMap((side) =>
      sheet.map(
        (row) =>
          [
            `${prefix}|${side}|${row.quantity}`,
            { costEach: row.costEach, costTotal: row.costTotal },
          ] as const
      )
    )
  )
);
