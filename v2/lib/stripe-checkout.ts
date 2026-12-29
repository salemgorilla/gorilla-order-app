/**
 * STRIPE CHECKOUT for every non-garment order (Gabe, 2026-12-15: "all orders
 * besides garment ... can go to stripe", and he picked Stripe as the least
 * work). The customer pays on our own page in Stripe's embedded checkout.
 *
 * ── STRIPE IS ALSO WHERE A PAID ORDER IS KEPT ─────────────────────────────
 * The checkout session carries the shop's order record (lib/shop-orders.ts)
 * in its metadata, and the production page lists completed sessions. So a
 * paid order needs no second database: Stripe already keeps it, privately,
 * with the payment beside it. Where the job stands ("Ordered from 4over",
 * "Shipped") is kept on the payment's own metadata, which Stripe lets us
 * update after the fact.
 *
 * ── THE CHARGE IS THE SERVER'S FIGURE ─────────────────────────────────────
 * Line items are built from the record, and the record from the server's own
 * pricing (the Printavo plan, or the spec for paper). The browser never names
 * an amount. Over FULL_PAYMENT_CEILING the customer pays DEPOSIT_FRACTION now
 * (Gabe, 2026-09-07), the same rule the Printavo links follow.
 */

import Stripe from "stripe";

import { DEPOSIT_FRACTION, FULL_PAYMENT_CEILING } from "./auto-bill";
import type { ShopOrderStore } from "./shop-order-store";
import {
  isOrderId,
  isShopOrderStatus,
  parseShopOrderRecord,
  sortNewestFirst,
  type ShopOrderRecord,
} from "./shop-orders";

export function stripeSecretKey(env: Record<string, string | undefined> = process.env): string {
  return (env.STRIPE_SECRET_KEY ?? "").trim();
}

export function stripePublishableKey(env: Record<string, string | undefined> = process.env): string {
  return (env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "").trim();
}

/**
 * Both keys, and from the same mode. A live secret with a test publishable
 * key (or the reverse) mounts a checkout that can never complete, so a mixed
 * pair counts as not configured and orders keep their old path.
 */
export function isStripeConfigured(env: Record<string, string | undefined> = process.env): boolean {
  const secret = stripeSecretKey(env);
  const publishable = stripePublishableKey(env);
  if (!secret || !publishable) return false;

  const secretLive = /^(sk|rk)_live_/.test(secret);
  const secretTest = /^(sk|rk)_test_/.test(secret);
  const publishableLive = publishable.startsWith("pk_live_");
  const publishableTest = publishable.startsWith("pk_test_");

  return (secretLive && publishableLive) || (secretTest && publishableTest);
}

export function stripeClient(secret: string = stripeSecretKey()): Stripe {
  return new Stripe(secret);
}

const cents = (dollars: number) => Math.round(dollars * 100);

/** What the customer pays now: everything, or half over the ceiling. */
export function amountDueNow(total: number): { amount: number; deposit: boolean } {
  if (total > FULL_PAYMENT_CEILING) {
    return { amount: Math.round(total * DEPOSIT_FRACTION * 100) / 100, deposit: true };
  }
  return { amount: total, deposit: false };
}

/**
 * The deposit question answered by the order's own billing gate when it has
 * one (stickers and signs), so this and the shop email cannot disagree; the
 * ceiling otherwise.
 */
export function dueFor(total: number, depositOverride?: boolean) {
  if (depositOverride === undefined) return amountDueNow(total);
  return depositOverride
    ? { amount: Math.round(total * DEPOSIT_FRACTION * 100) / 100, deposit: true }
    : { amount: total, deposit: false };
}

type LineItem = Stripe.Checkout.SessionCreateParams.LineItem;

/**
 * The lines the customer sees in checkout.
 *
 * Each line is sent as ONE unit at its whole amount ("500 x Business Cards")
 * rather than 500 units at $0.0676: Stripe prices in whole cents, and 500 x
 * 6.76 cents is $33.80, not the $33.82 the customer was quoted. Tax is its
 * own line so the receipt shows it. A deposit is one line for the deposit.
 */
export function checkoutLineItems(record: ShopOrderRecord, depositOverride?: boolean): LineItem[] {
  const due = dueFor(record.totals.total, depositOverride);

  if (due.deposit) {
    return [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: cents(due.amount),
          product_data: {
            name: `50% deposit on order ${record.id}`,
            description: `Order total ${record.totals.total.toFixed(2)} including tax. The balance is due before the order ships or is collected.`,
          },
        },
      },
    ];
  }

  const items: LineItem[] = record.lines
    .filter((line) => line.amount > 0)
    .map((line) => {
      const [title, ...rest] = line.description.split("\n");
      const name = line.kind === "goods" && line.quantity > 1 ? `${line.quantity} x ${title}` : title;
      const description = rest.join(" · ").trim();

      return {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: cents(line.amount),
          product_data: {
            name: name.slice(0, 250) || "Order item",
            ...(description ? { description: description.slice(0, 500) } : {}),
          },
        },
      };
    });

  if (record.totals.tax > 0) {
    items.push({
      quantity: 1,
      price_data: {
        currency: "usd",
        unit_amount: cents(record.totals.tax),
        product_data: { name: `MA sales tax (${record.totals.taxRatePercent}%)` },
      },
    });
  }

  return items;
}

/** The sum Stripe will charge for these lines, in dollars. */
export function lineItemsTotal(items: LineItem[]): number {
  return (
    items.reduce(
      (sum, item) => sum + (item.price_data?.unit_amount ?? 0) * (item.quantity ?? 1),
      0
    ) / 100
  );
}

// ── The record, carried in metadata ──────────────────────────────────────
// Stripe allows 50 keys of up to 500 characters. The record is split into
// chunks (rec_00, rec_01, ...) beside a few plain keys the dashboard shows.

const CHUNK = 490;
const MAX_CHUNKS = 44;
export const ORDER_MARKER = "gorilla_order";

/** Trims what can go (long notes, then spec text) until the record fits. */
function compactRecord(record: ShopOrderRecord): string {
  let json = JSON.stringify(record);
  if (json.length <= CHUNK * MAX_CHUNKS) return json;

  json = JSON.stringify({ ...record, customerNotes: record.customerNotes.slice(0, 500) });
  if (json.length <= CHUNK * MAX_CHUNKS) return json;

  json = JSON.stringify({
    ...record,
    customerNotes: record.customerNotes.slice(0, 200),
    lines: record.lines.map((line) => ({ ...line, description: line.description.slice(0, 160) })),
  });
  if (json.length <= CHUNK * MAX_CHUNKS) return json;

  throw new Error(`Order ${record.id} is too large to carry in Stripe metadata.`);
}

export function recordToMetadata(record: ShopOrderRecord): Record<string, string> {
  const json = compactRecord(record);
  const metadata: Record<string, string> = {
    [ORDER_MARKER]: "1",
    order_id: record.id,
    flow: record.flow,
  };

  for (let i = 0; i * CHUNK < json.length; i += 1) {
    metadata[`rec_${String(i).padStart(2, "0")}`] = json.slice(i * CHUNK, (i + 1) * CHUNK);
  }

  return metadata;
}

export function recordFromMetadata(metadata: Record<string, string> | null | undefined): ShopOrderRecord | null {
  if (!metadata || metadata[ORDER_MARKER] !== "1") return null;

  const json = Object.keys(metadata)
    .filter((key) => /^rec_\d{2}$/.test(key))
    .sort()
    .map((key) => metadata[key])
    .join("");

  return parseShopOrderRecord(json);
}

// ── Sessions ─────────────────────────────────────────────────────────────

export type StripeCheckoutResult =
  | { ready: true; provider: "stripe"; clientSecret: string; sessionId: string; amount: number; deposit: boolean }
  | { ready: false; provider: "stripe"; error: string };

/** The subset of the Stripe client this module calls, so tests can fake it. */
export type StripeLike = {
  checkout: {
    sessions: {
      create: Stripe["checkout"]["sessions"]["create"];
      list: Stripe["checkout"]["sessions"]["list"];
      retrieve: Stripe["checkout"]["sessions"]["retrieve"];
    };
  };
  paymentIntents: {
    update: Stripe["paymentIntents"]["update"];
  };
};

/**
 * Creates the embedded checkout for a recorded order. Never throws: a
 * payment hiccup must not fail a submission that already reached the shop.
 */
export async function createStripeCheckout(input: {
  record: ShopOrderRecord;
  origin: string;
  /** The billing gate's deposit decision, when the flow has one. */
  deposit?: boolean;
  stripe?: StripeLike;
}): Promise<StripeCheckoutResult> {
  try {
    const stripe = input.stripe ?? stripeClient();
    const lineItems = checkoutLineItems(input.record, input.deposit);
    const due = dueFor(input.record.totals.total, input.deposit);

    if (!lineItems.length || !(due.amount > 0)) {
      return { ready: false, provider: "stripe", error: "nothing to charge" };
    }

    const metadata = recordToMetadata(input.record);

    const session = await stripe.checkout.sessions.create(
      {
        mode: "payment",
        ui_mode: "embedded_page",
        // Stay on our page for cards; only methods that must leave come back
        // through /paid.
        redirect_on_completion: "if_required",
        return_url: `${input.origin}/paid?session_id={CHECKOUT_SESSION_ID}`,
        line_items: lineItems,
        customer_email: input.record.customer.email || undefined,
        client_reference_id: input.record.id,
        metadata,
        payment_intent_data: {
          description: `Gorilla Salem order ${input.record.id}`,
          metadata: { order_id: input.record.id, production_status: "paid" },
        },
      },
      // One session per order number: a double-submitted order reuses it.
      { idempotencyKey: `checkout-${input.record.id}` }
    );

    if (!session.client_secret) {
      return { ready: false, provider: "stripe", error: "Stripe returned no client secret" };
    }

    return {
      ready: true,
      provider: "stripe",
      clientSecret: session.client_secret,
      sessionId: session.id,
      amount: due.amount,
      deposit: due.deposit,
    };
  } catch (error) {
    return {
      ready: false,
      provider: "stripe",
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/** A completed session as the production page's record, payment filled in. */
export function recordFromSession(session: Stripe.Checkout.Session): ShopOrderRecord | null {
  const record = recordFromMetadata(session.metadata as Record<string, string> | null);
  if (!record) return null;

  const intent =
    session.payment_intent && typeof session.payment_intent === "object"
      ? (session.payment_intent as Stripe.PaymentIntent)
      : null;
  const intentId = intent?.id ?? (typeof session.payment_intent === "string" ? session.payment_intent : "");
  const status = intent?.metadata?.production_status;
  const statusAt = intent?.metadata?.production_status_at;
  const paid = session.payment_status === "paid";
  const live = session.livemode;

  return {
    ...record,
    status: isShopOrderStatus(status) ? status : paid ? "paid" : record.status,
    statusChangedAt: statusAt || record.statusChangedAt,
    customer: {
      ...record.customer,
      email: record.customer.email || session.customer_details?.email || "",
      phone: record.customer.phone || session.customer_details?.phone || "",
    },
    payment: {
      provider: "stripe",
      reference: intentId,
      url: intentId
        ? `https://dashboard.stripe.com/${live ? "" : "test/"}payments/${intentId}`
        : "",
      paidAt: paid ? new Date(session.created * 1000).toISOString() : null,
      amount: paid && session.amount_total !== null ? session.amount_total / 100 : null,
    },
  };
}

/**
 * The production page's store when Stripe holds the orders: paid sessions
 * only, newest first; a status change is written to the payment.
 */
export function stripeShopOrderStore(stripe: StripeLike = stripeClient()): ShopOrderStore {
  const recent = async (limit: number) => {
    const page = await stripe.checkout.sessions.list({
      status: "complete",
      limit: Math.min(100, limit),
      expand: ["data.payment_intent"],
    });
    return page.data
      .map((session) => recordFromSession(session))
      .filter((record): record is ShopOrderRecord => record !== null);
  };

  return {
    async list(limit = 100) {
      return sortNewestFirst(await recent(limit));
    },

    async read(id) {
      if (!isOrderId(id)) return null;
      return (await recent(100)).find((record) => record.id === id) ?? null;
    },

    async save(record) {
      if (!record.payment?.reference) throw new Error(`Order ${record.id} has no Stripe payment to update.`);
      await stripe.paymentIntents.update(record.payment.reference, {
        metadata: {
          production_status: record.status,
          production_status_at: record.statusChangedAt,
        },
      });
    },
  };
}
