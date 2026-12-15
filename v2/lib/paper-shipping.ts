/**
 * PAPER SHIPPING — WHAT 4OVER CHARGES THE SHOP TO SHIP IT, PASSED ON AT COST.
 *
 * Gabe, 2026-12-15: "we also have to add shipping ... simulate various orders
 * and the cost of shipping to each state, usa only", and, asked whether the
 * customer pays it at cost or marked up: "At cost".
 *
 * ── WHERE THE NUMBERS COME FROM ───────────────────────────────────────────
 * 4over shows a shipping price only for an address on the order, so on
 * 2026-12-15 one reference order (Standard Greeting Cards, 7" x 10" flat, 14pt)
 * was priced at eight run sizes to one address in every state (the state
 * capitol). Those prices are lib/paper-shipping-data.ts: REF_RATES[state]
 * [method] at REF_RUNS. Each paper product carries `shipEquivalent`: how many
 * of those reference cards one of its pieces weighs as (area x stock). The
 * shipping for an order is the reference price for that many cards, read off
 * the state's table (straight line between two measured run sizes; past the
 * last one, in proportion).
 *
 * So the figure is an ESTIMATE of 4over's charge, not 4over's quote. It is
 * labelled that way everywhere it is shown, and the shop email and Printavo
 * note say which method, state and run it was read for.
 *
 * Local pickup: 4over still ships to the shop in Salem, so pickup orders carry
 * the ground price 4over quoted to the shop's own default address (SHOP row).
 */

import { stateFromZip } from "./us-zip-state";
import { REF_RATES, REF_RUNS, SHOP_STATE } from "./paper-shipping-data";

/** The reference card is 7" x 10" flat (4over Standard Greeting Cards). */
const REFERENCE_CARD_SQ_IN = 70;

export const PAPER_SHIP_METHODS = [
  { id: "ground", label: "Ground" },
  { id: "2day", label: "2-day air" },
  { id: "nextday", label: "Next day air" },
] as const;

export type PaperShipMethod = (typeof PAPER_SHIP_METHODS)[number]["id"];

export const isPaperShipMethod = (value: unknown): value is PaperShipMethod =>
  PAPER_SHIP_METHODS.some((method) => method.id === value);

const cents = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

/** Reference price for `cards` reference cards, by straight line between runs. */
function referencePrice(curve: readonly number[], cards: number): number {
  const runs = REF_RUNS;
  if (cards <= runs[0]) return curve[0];
  for (let i = 1; i < runs.length; i += 1) {
    if (cards <= runs[i]) {
      const t = (cards - runs[i - 1]) / (runs[i] - runs[i - 1]);
      return curve[i - 1] + t * (curve[i] - curve[i - 1]);
    }
  }
  const last = runs.length - 1;
  return (curve[last] * cards) / runs[last];
}

export type PaperShippingQuote =
  | {
      ok: true;
      price: number;
      state: string;
      method: PaperShipMethod;
      pickup: boolean;
      /**
       * One line for the shop email and the Printavo description. The
       * customer can read the description, so it names no supplier and no
       * cost: just the figure, the speed and where it goes.
       */
      note: string;
    }
  | { ok: false; reason: string };

export function quotePaperShipping(input: {
  /** Reference cards the whole run weighs as: quantity x product shipEquivalent. */
  referenceCards: number;
  deliveryMethod: string;
  shipZip?: string;
  method?: PaperShipMethod;
}): PaperShippingQuote {
  const pickup = input.deliveryMethod !== "Ship";
  const method: PaperShipMethod = pickup ? "ground" : input.method ?? "ground";
  const state = pickup ? "MA" : stateFromZip(input.shipZip);

  if (!state) return { ok: false, reason: "enter a US ZIP to price shipping" };
  // Pickup reads the shop's own row (4over to 47 Canal St); DC reads Maryland.
  const table = REF_RATES[pickup ? SHOP_STATE : state === "DC" ? "MD" : state];
  if (!table) return { ok: false, reason: `no shipping table for ${state}` };
  const curve = table[method];
  if (!curve || !(input.referenceCards > 0)) {
    return { ok: false, reason: "this option has no shipping estimate" };
  }

  const price = cents(referencePrice(curve, input.referenceCards));
  const label = PAPER_SHIP_METHODS.find((m) => m.id === method)!.label;
  return {
    ok: true,
    price,
    state,
    method,
    pickup,
    note: pickup
      ? `Shipping: $${price.toFixed(2)} to our Salem shop for pickup (estimate)`
      : `Shipping: $${price.toFixed(2)} ${label} to ${state} (estimate)`,
  };
}

/**
 * Shipping for a paper spec, from what the order says about delivery.
 * `paperProductById` is passed in to keep this file free of the catalogue
 * (and the catalogue free of shipping).
 */
export function paperShippingFor(
  spec: { productId: string; size: string; quantity: number; shipMethod?: string },
  production: { deliveryMethod?: string; shipZip?: string },
  product:
    | {
        sizes: { label: string; widthInches: number; heightInches: number }[];
        shipStockFactor?: number;
      }
    | undefined
): PaperShippingQuote {
  const size = product?.sizes.find((s) => s.label === spec.size);
  const factor = product?.shipStockFactor;
  if (!product || !size || typeof factor !== "number" || !(factor > 0)) {
    return { ok: false, reason: "this option has no shipping estimate" };
  }
  const referenceCards =
    ((size.widthInches * size.heightInches) / REFERENCE_CARD_SQ_IN) * factor * spec.quantity;
  return quotePaperShipping({
    referenceCards,
    deliveryMethod: production.deliveryMethod ?? "Pickup",
    shipZip: production.shipZip,
    method: isPaperShipMethod(spec.shipMethod) ? spec.shipMethod : "ground",
  });
}
