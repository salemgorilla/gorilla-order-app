/**
 * PAPER PRICE = 4OVER COST + THE SHOP'S MARKUP — or no price at all.
 *
 * Pure arithmetic over lib/paper-pricing-config.ts. It answers one question:
 * can this option be priced, and if so, for how much. When the answer is no,
 * the flow is a quote request: no price shown, no payment link.
 *
 * ── THE FAILURE IT REFUSES ────────────────────────────────────────────────
 * "Sell at cost" and "sell for $0" are both one missing number away. Every
 * path to a price below requires that the number was actually entered, that it
 * is positive, that the markup was set, and that the shop has switched the
 * whole thing on (`pricesConfirmed`). Anything else is `ok: false` with the
 * reason, and a reason is what lets the shop see WHICH number is missing.
 *
 * Nothing here is wired to billing. A paper order is a quote request until a
 * paper auto-bill decision exists, which needs a real 4over cost table and a
 * test order reconciled against Printavo (see HANDOFF.md).
 */

import { describePaperSpec, paperProductById, type PaperSpec } from "./paper";
import { paperPricingConfig, type PaperPricingConfig } from "./paper-pricing-config";
import { checkPaperDate } from "./paper-delivery";
import { isPaperShipMethod, paperShippingFor } from "./paper-shipping";

export type PaperPrice =
  | {
      ok: true;
      /** What 4over charges the shop, including finishing. */
      cost: number;
      /** The markup applied, as a fraction. */
      markup: number;
      /** What the customer pays, rounded to cents. */
      sell: number;
    }
  | {
      ok: true;
      /** A retail price the shop set directly (paperRetailPrices). */
      retail: true;
      /** What the customer pays for the whole run, in dollars. */
      sell: number;
    }
  | { ok: false; reason: string };

/** The key a spec is looked up under in paperCostTable. */
export function paperCostKey(spec: PaperSpec): string {
  return [spec.productId, spec.size, spec.stock, spec.sides, String(spec.quantity)].join("|");
}

const cents = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

export function priceForPaper(
  spec: PaperSpec,
  config: PaperPricingConfig = paperPricingConfig
): PaperPrice {
  const product = paperProductById(spec.productId);

  // A retail price the shop set for exactly this option (business cards,
  // Gabe 2026-12-15). Only with no finishing ticked, since the retail table
  // prices the bare card; anything else falls through to the cost route.
  const retail = config.retail?.[paperCostKey(spec)];
  if (
    product &&
    spec.finishing.length === 0 &&
    typeof retail === "number" &&
    Number.isFinite(retail) &&
    retail > 0
  ) {
    return { ok: true, retail: true, sell: cents(retail) };
  }

  if (!config.pricesConfirmed) {
    return { ok: false, reason: "paper prices are not confirmed" };
  }

  if (!product) return { ok: false, reason: "unknown paper product" };

  const run = config.costs[paperCostKey(spec)];
  if (typeof run !== "number" || !Number.isFinite(run) || run <= 0) {
    return { ok: false, reason: "no 4over cost for this option" };
  }

  let cost = run;

  for (const item of spec.finishing) {
    const extra = config.finishingCosts[`${spec.productId}|${item}`];
    if (typeof extra !== "number" || !Number.isFinite(extra) || extra < 0) {
      return { ok: false, reason: `no 4over cost for ${item}` };
    }
    cost += extra;
  }

  const markup = config.markup.byProduct[spec.productId] ?? config.markup.default;
  if (typeof markup !== "number" || !Number.isFinite(markup) || markup < 0) {
    return { ok: false, reason: "no markup has been set" };
  }

  return { ok: true, cost: cents(cost), markup, sell: cents(cost * (1 + markup)) };
}

/** The customer price for this spec in dollars, or null when there is none. */
export function paperSellPrice(
  spec: PaperSpec,
  config: PaperPricingConfig = paperPricingConfig
): number | null {
  const price = priceForPaper(spec, config);
  return price.ok ? price.sell : null;
}

/** $1,234.50 — how a listed paper price is written everywhere. */
export const formatPaperPrice = (value: number) =>
  value.toLocaleString("en-US", { style: "currency", currency: "USD" });

/**
 * describePaperSpec plus the listed price, for the shop email and the Printavo
 * description: the shop should invoice the figure the customer was shown.
 * Worked out here on the server from the spec, never from the browser's total.
 */
export function describePaperSpecWithPrice(
  spec: PaperSpec,
  config: PaperPricingConfig = paperPricingConfig
): string[] {
  const lines = describePaperSpec(spec);
  const sell = paperSellPrice(spec, config);
  if (sell === null) return lines;

  const at = lines.findIndex((line) => line.startsWith("Finishing:") || line.startsWith("Notes:"));
  const priceLine = `Listed price: ${formatPaperPrice(sell)} (not yet charged)`;
  return at === -1 ? [...lines, priceLine] : [...lines.slice(0, at), priceLine, ...lines.slice(at)];
}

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
  const cost = config.shopCosts?.[paperCostKey(spec)];
  if (sell === null || !cost || !(cost.costTotal > 0)) return [];

  const margin = cents(sell - cost.costTotal);
  const percent = ((margin / sell) * 100).toFixed(1);

  return [
    `Our cost: $${cost.costEach.toFixed(4)} each, ${formatPaperPrice(cost.costTotal)} total`,
    `Retail: ${formatPaperPrice(sell)}`,
    `Margin: ${formatPaperPrice(margin)} (${percent}% of retail)`,
  ];
}

/** Whether the customer can be shown a price for this spec. */
export function isPaperPriced(
  spec: PaperSpec,
  config: PaperPricingConfig = paperPricingConfig
): boolean {
  return priceForPaper(spec, config).ok;
}

/**
 * Shipping at 4over cost (Gabe, 2026-12-15: "At cost") for this spec and the
 * order's delivery choice, or a reason there is none. Server and browser use
 * the same figure, worked out from the spec, never from a posted total.
 */
export function paperShippingQuote(
  spec: PaperSpec,
  production: { deliveryMethod?: string; shipZip?: string }
) {
  return paperShippingFor(spec, production, paperProductById(spec.productId));
}

/**
 * The shipping and total lines for the shop email and the Printavo
 * description. Empty when the run has no listed price.
 */
export function paperShippingLines(
  spec: PaperSpec,
  production: { deliveryMethod?: string; shipZip?: string; needBy?: string },
  config: PaperPricingConfig = paperPricingConfig
): string[] {
  const sell = paperSellPrice(spec, config);
  if (sell === null) return [];
  const shipping = paperShippingQuote(spec, production);
  if (!shipping.ok) return [`Shipping: not estimated (${shipping.reason}), add at cost`];
  return [
    shipping.note,
    `Listed total with shipping: ${formatPaperPrice(cents(sell + shipping.price))} (not yet charged)`,
    ...paperArrivalLines(spec, production),
  ];
}

/**
 * When the run should arrive, for the shop (Gabe, 2026-12-15): the day to
 * place the 4over order, the day 4over ships, the arrival, and whether that
 * meets the customer's date. Worked out on the server at submit.
 */
export function paperArrivalLines(
  spec: PaperSpec,
  production: { deliveryMethod?: string; shipZip?: string; needBy?: string }
): string[] {
  const check = checkPaperDate({
    productId: spec.productId,
    deliveryMethod: String(production.deliveryMethod ?? ""),
    shipZip: production.shipZip,
    method: isPaperShipMethod(spec.shipMethod) ? spec.shipMethod : "ground",
    needBy: production.needBy,
  });
  if (!check) return [];
  const { orderedOn, shipsOn, arrivesOn } = check.arrival;
  const verdict =
    check.kind === "on-time"
      ? "on time for the need-by date"
      : check.kind === "late"
      ? `AFTER the need-by date${
          check.faster ? ` (${check.faster.method} would arrive ${check.faster.arrival.arrivesOn})` : ""
        }`
      : "no need-by date given";
  return [
    `Order from the print partner by ${orderedOn} (1 PM ET); it ships ${shipsOn}; estimated arrival ${arrivesOn}, ${verdict}.`,
  ];
}
