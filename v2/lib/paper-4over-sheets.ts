/**
 * 4OVER COST SHEETS — GENERATED from gorilla-lab/4over/products.json. Do not
 * edit by hand. Each row is what 4over charges the shop for the whole run
 * (cost each, cost total), read from the product page on 2026-12-15 at the
 * spec in lib/paper-4over-catalog.ts. The customer price is twice the cost
 * (costRow, PAPER_MARKUP_MULTIPLIER in lib/paper-pricing-config.ts).
 */

export const fourOverCostSheets: Readonly<Record<string, readonly (readonly [number, number, number])[]>> = {
  "greeting-cards": [
    [25, 2.7312, 68.28],
    [50, 1.6514, 82.57],
    [75, 1.355, 101.62],
    [100, 1.2068, 120.68],
    [250, 0.6542, 163.56],
    [500, 0.3652, 182.6],
    [1000, 0.2255, 225.48],
    [2500, 0.1486, 371.57],
    [5000, 0.1178, 589.09],
    [10000, 0.1142, 1141.68],
  ],
};
