/**
 * Writes a non-garment order to the shop's own order store as it arrives, so
 * it shows on the production page (app/production).
 *
 * ── IT NEVER BREAKS THE ORDER ─────────────────────────────────────────────
 * Same rule as the usage counts: a customer's order must not wait on, or fail
 * because of, the shop's own list. Every failure is caught and logged, and the
 * write is bounded in time. With no private store configured nothing happens
 * at all.
 *
 * Today this runs BESIDE Printavo, not instead of it: payment still goes by
 * the Printavo link until Gabe picks QuickBooks Payments or Stripe, and the
 * record says so (payment.provider "printavo", paid unknown).
 */

import { isSignsOrder } from "./auto-bill";
import { isPaperProduct } from "./order-flow";
import { paperProductById, paperSpecFromProduct } from "./paper";
import { paperSellPrice, paperShippingQuote } from "./paper-pricing";
import { PAPER_SHIP_METHODS } from "./paper-shipping";
import { buildPrintavoQuotePlan, type ArtworkLink } from "./printavo";
import { isShopOrderStoreConfigured, vercelShopOrderStore, type ShopOrderStore } from "./shop-order-store";
import {
  buildShopOrderRecord,
  isShopOrderFlow,
  totalsFor,
  type ShopOrderFlow,
  type ShopOrderLine,
  type ShopOrderRecord,
} from "./shop-orders";
import { paperSku, SKU } from "./sku";
import { isStickerOrder } from "./sticker-repricing";

type AnyRecord = Record<string, unknown>;

const INTAKE_DEADLINE_MS = 4000;

/** Which shop flow an order is, or null for apparel (which stays on Printavo). */
export function shopFlowFor(order: AnyRecord): ShopOrderFlow | null {
  const product = (order.product ?? {}) as AnyRecord;

  if (isPaperProduct(product)) return "paper";
  if (isStickerOrder(order)) return "stickers";
  if (isSignsOrder(order)) {
    const family = String(product.family || "signs");
    return isShopOrderFlow(family) ? family : "signs";
  }
  return null;
}

/** What to order from 4over, in words, for a paper order. Empty otherwise. */
export function supplierSpecFor(order: AnyRecord): string {
  const product = (order.product ?? {}) as AnyRecord;
  if (!isPaperProduct(product)) return "";

  const spec = paperSpecFromProduct(product);
  if (!spec) return "";

  const catalogue = paperProductById(spec.productId);
  return [
    catalogue?.spec4over ?? catalogue?.label ?? spec.productId,
    `Quantity ${spec.quantity}`,
    `${spec.size}, ${spec.stock}, ${spec.sides}`,
    spec.finishing.length ? `Finishing: ${spec.finishing.join(", ")}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * PAPER IS PRICED HERE, FROM THE SPEC, BECAUSE THE PLAN STILL SAYS $0.
 *
 * The order page shows paper at an instant price, but the quote route still
 * sends paper to Printavo as a hand quote (paperQuoteOrder), so the plan's
 * paper line is $0. The production page must show what the customer was
 * quoted: the listed price for the spec and shipping at 4over cost, both
 * worked out on the server from the spec, never read from the browser.
 * Null when either has no figure; the record then keeps the plan's lines.
 */
export function paperLinesFor(
  order: AnyRecord,
  taxed: boolean
): ShopOrderLine[] | null {
  const product = (order.product ?? {}) as AnyRecord;
  if (!isPaperProduct(product)) return null;

  const spec = paperSpecFromProduct(product);
  if (!spec) return null;

  const price = paperSellPrice(spec);
  if (price === null || !(price > 0)) return null;

  const production = (order.production ?? {}) as AnyRecord;
  const shipping = paperShippingQuote(spec, {
    deliveryMethod: String(production.deliveryMethod ?? ""),
    shipZip: String(production.shipZip ?? ""),
  });
  if (!shipping.ok) return null;

  const catalogue = paperProductById(spec.productId);
  const goods: ShopOrderLine = {
    description: `${catalogue?.label ?? "Paper printing"}\n${spec.size} · ${spec.stock} · ${spec.sides}`,
    itemNumber: paperSku(spec.productId),
    quantity: spec.quantity,
    // Shown to 4 places; the AMOUNT is the listed price itself, so 500 cards
    // at $33.82 add up to $33.82 and not 500 x $0.0676 = $33.80.
    unitPrice: Number((price / spec.quantity).toFixed(4)),
    amount: price,
    taxed,
    kind: "goods",
  };

  return shipping.price > 0
    ? [
        goods,
        {
          // The quote's own note says "(estimate)" and repeats the price; an
          // invoice line names the service and leaves the figure to its column.
          description: shipping.pickup
            ? "Shipping to our Salem shop for pickup"
            : `Shipping, ${PAPER_SHIP_METHODS.find((m) => m.id === shipping.method)?.label ?? "Ground"} to ${shipping.state}`,
          itemNumber: SKU.SHIPPING,
          quantity: 1,
          unitPrice: shipping.price,
          amount: shipping.price,
          taxed: false,
          kind: "shipping",
        },
      ]
    : [goods];
}

/** Swaps in server-priced paper lines and re-totals; other flows untouched. */
export function withPaperPricing(record: ShopOrderRecord, order: AnyRecord): ShopOrderRecord {
  const lines = paperLinesFor(order, record.totals.taxRatePercent !== null);
  if (!lines) return record;
  return { ...record, lines, totals: totalsFor(lines, record.totals.taxRatePercent) };
}

type IntakeInput = {
  quoteNumber: string;
  receivedAt: string;
  order: AnyRecord;
  artworkAnalysis: AnyRecord | null;
  artworkLinks: ArtworkLink[];
  source: string;
  printavo: { quoteId?: string; publicUrl?: string };
};

/** The shop's record for an order, or null for apparel or a failure to build. */
export function buildShopRecordFor(input: IntakeInput): ShopOrderRecord | null {
  const flow = shopFlowFor(input.order);
  if (!flow) return null;

  try {
    const plan = buildPrintavoQuotePlan({
      quoteNumber: input.quoteNumber,
      order: input.order,
      artworkAnalysis: input.artworkAnalysis,
      artworkLinks: input.artworkLinks,
    });

    const built = buildShopOrderRecord({
      quoteNumber: input.quoteNumber,
      receivedAt: input.receivedAt,
      flow,
      order: input.order,
      plan,
      artworkLinks: input.artworkLinks,
      source: input.source,
      supplierSpec: supplierSpecFor(input.order),
      payment:
        input.printavo.quoteId || input.printavo.publicUrl
          ? {
              provider: "printavo",
              reference: input.printavo.quoteId ?? "",
              url: input.printavo.publicUrl ?? "",
              paidAt: null,
              amount: null,
            }
          : null,
    });

    return withPaperPricing(built, input.order);
  } catch (error) {
    console.error(
      `SHOP ORDER RECORD NOT BUILT for ${input.quoteNumber}: ${error instanceof Error ? error.message : String(error)}`
    );
    return null;
  }
}

export async function recordShopOrder(
  input: IntakeInput,
  store: ShopOrderStore | null = isShopOrderStoreConfigured() ? vercelShopOrderStore() : null
): Promise<{ saved: boolean; reason?: string }> {
  if (!store) return { saved: false, reason: "No order store configured." };
  if (!shopFlowFor(input.order)) {
    return { saved: false, reason: "Not a shop order (apparel stays on Printavo)." };
  }

  const record = buildShopRecordFor(input);
  if (!record) return { saved: false, reason: "The order record could not be built." };

  try {
    await Promise.race([
      store.save(record),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("order store took too long")), INTAKE_DEADLINE_MS)
      ),
    ]);
    return { saved: true };
  } catch (error) {
    return { saved: false, reason: error instanceof Error ? error.message : String(error) };
  }
}
