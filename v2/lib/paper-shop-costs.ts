/**
 * The shop's own lines about a paper option. SERVER ONLY, like the figures it
 * reads (lib/paper-pricing-config.ts).
 */
import type { PaperSpec } from "./paper";
import { type PaperPricingConfig, paperPricingConfig, paperShopCosts } from "./paper-pricing-config";
import { formatPaperPrice, paperCostKey, paperSellPrice } from "./paper-pricing";

const roundCents = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

/**
 * SHOP ONLY: what this option costs the shop and the margin on the listed
 * price, for the Printavo production note. Empty when there is no listed price
 * or no cost on file. Never put these lines anywhere a customer can read.
 */
export function paperShopCostLines(
  spec: PaperSpec,
  config: PaperPricingConfig = paperPricingConfig
): string[] {
  const sell = paperSellPrice(spec, config);
  const cost = paperShopCosts[paperCostKey(spec)];
  if (sell === null || !cost || !(cost.costTotal > 0)) return [];

  const margin = roundCents(sell - cost.costTotal);
  const percent = ((margin / sell) * 100).toFixed(1);

  return [
    `Our cost: $${cost.costEach.toFixed(4)} each, ${formatPaperPrice(cost.costTotal)} total`,
    `Retail: ${formatPaperPrice(sell)}`,
    `Margin: ${formatPaperPrice(margin)} (${percent}% of retail)`,
  ];
}
