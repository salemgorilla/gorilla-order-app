/**
 * Stripe checkout for non-garment orders (Gabe, 2026-12-15).
 *
 * The amount Stripe charges must be the server's total to the cent, the
 * deposit rule must match the Printavo links', and the order record must
 * survive the trip through Stripe metadata intact, because the production
 * page reads paid orders back out of it.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { FULL_PAYMENT_CEILING } from "../lib/auto-bill";
import { paperLinesFor } from "../lib/shop-order-intake";
import { buildShopOrderRecord, totalsFor, type ShopOrderRecord } from "../lib/shop-orders";
import {
  amountDueNow,
  checkoutLineItems,
  createStripeCheckout,
  isStripeConfigured,
  lineItemsTotal,
  recordFromMetadata,
  recordFromSession,
  recordToMetadata,
  stripeShopOrderStore,
  type StripeLike,
} from "../lib/stripe-checkout";

const customer = { customerName: "Dana", email: "dana@example.com", company: "", phone: "", notes: "" };

function paperRecord(): ShopOrderRecord {
  const order = {
    customer,
    production: { deliveryMethod: "Ship", shipZip: "90012", needBy: "" },
    product: {
      type: "Paper Printing",
      paperProductId: "business-cards",
      size: '3.5" x 2" (US standard)',
      stock: "16pt UV Coated",
      quantity: 500,
      sides: "Double-sided",
      finishing: [],
      paperNotes: "",
    },
  };
  const lines = paperLinesFor(order, true)!;
  const base = buildShopOrderRecord({
    quoteNumber: "GS-20261215-PAPER001",
    receivedAt: "2026-12-15T23:30:00.000Z",
    flow: "paper",
    order,
    plan: {
      nickname: "",
      customerDueAt: "",
      dueAt: "",
      customerNote: "",
      productionNote: "",
      tags: [],
      lineItems: [],
      shippingLineItem: null,
      feeLineItems: [],
      salesTaxRate: 6.25,
    },
    artworkLinks: [{ design: 1, name: "card.pdf", url: "https://x.public.blob.vercel-storage.com/card.pdf" }],
    source: "labs.gorillasalem.com",
    supplierSpec: "4over business cards",
  });
  return { ...base, lines, totals: totalsFor(lines, 6.25) };
}

describe("keys", () => {
  it("needs both keys, from the same mode", () => {
    assert.equal(isStripeConfigured({}), false);
    assert.equal(isStripeConfigured({ STRIPE_SECRET_KEY: "sk_test_a" }), false);
    assert.equal(
      isStripeConfigured({ STRIPE_SECRET_KEY: "sk_test_a", NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_test_b" }),
      true
    );
    assert.equal(
      isStripeConfigured({ STRIPE_SECRET_KEY: "sk_live_a", NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_test_b" }),
      false,
      "a live secret with a test publishable key can never complete"
    );
  });
});

describe("what Stripe charges", () => {
  it("is the record's total to the cent, tax on its own line", () => {
    const record = paperRecord();
    const items = checkoutLineItems(record);
    assert.equal(lineItemsTotal(items), record.totals.total);
    assert.equal(items[0].price_data?.unit_amount, 3382, "500 cards are $33.82, not 500 x 6.76 cents");
    assert.equal(items[0].quantity, 1);
    assert.match(String(items[0].price_data?.product_data?.name), /^500 x Business Cards/);
    assert.match(String(items.at(-1)?.price_data?.product_data?.name), /MA sales tax/);
  });

  it("asks for half over the ceiling, as the Printavo links do", () => {
    assert.deepEqual(amountDueNow(FULL_PAYMENT_CEILING), { amount: FULL_PAYMENT_CEILING, deposit: false });
    assert.deepEqual(amountDueNow(6000), { amount: 3000, deposit: true });

    const record = { ...paperRecord(), totals: { ...paperRecord().totals, total: 6000 } };
    const items = checkoutLineItems(record);
    assert.equal(items.length, 1);
    assert.equal(lineItemsTotal(items), 3000);
    assert.match(String(items[0].price_data?.product_data?.name), /50% deposit/);
  });

  it("follows the billing gate's deposit decision when it gives one", () => {
    assert.equal(lineItemsTotal(checkoutLineItems(paperRecord(), true)), Math.round(paperRecord().totals.total * 50) / 100);
  });
});

describe("the record rides in metadata", () => {
  it("round-trips within Stripe's limits", () => {
    const record = paperRecord();
    const metadata = recordToMetadata(record);
    assert.ok(Object.keys(metadata).length <= 50);
    for (const value of Object.values(metadata)) assert.ok(value.length <= 500);
    assert.deepEqual(recordFromMetadata(metadata), record);
  });

  it("trims long notes rather than failing a big order", () => {
    const record = { ...paperRecord(), customerNotes: "x".repeat(30_000) };
    const back = recordFromMetadata(recordToMetadata(record));
    assert.ok(back);
    assert.equal(back.id, record.id);
    assert.ok(back.customerNotes.length <= 500);
  });

  it("ignores sessions that are not shop orders", () => {
    assert.equal(recordFromMetadata({}), null);
    assert.equal(recordFromMetadata({ order_id: "GS-20261215-PAPER001" }), null);
  });
});

function fakeStripe() {
  const created: unknown[] = [];
  const updated: unknown[] = [];
  const sessions: Record<string, unknown>[] = [];

  const stripe = {
    checkout: {
      sessions: {
        create: async (params: Record<string, unknown>, options: unknown) => {
          created.push({ params, options });
          return { id: "cs_test_1", client_secret: "cs_test_1_secret_abc" };
        },
        list: async () => ({ data: sessions }),
        retrieve: async () => sessions[0],
      },
    },
    paymentIntents: {
      update: async (id: string, params: unknown) => {
        updated.push({ id, params });
        return {};
      },
    },
  } as unknown as StripeLike;

  return { stripe, created, updated, sessions };
}

describe("creating the checkout", () => {
  it("embeds on our page, charges the server figure and carries the order", async () => {
    const fake = fakeStripe();
    const record = paperRecord();
    const result = await createStripeCheckout({ record, origin: "https://labs.gorillasalem.com", stripe: fake.stripe });

    assert.equal(result.ready, true);
    if (!result.ready) return;
    assert.equal(result.clientSecret, "cs_test_1_secret_abc");
    assert.equal(result.amount, record.totals.total);

    const { params, options } = fake.created[0] as {
      params: Record<string, unknown>;
      options: Record<string, unknown>;
    };
    assert.equal(params.ui_mode, "embedded_page");
    assert.equal(params.mode, "payment");
    assert.equal(params.client_reference_id, record.id);
    assert.equal(params.return_url, "https://labs.gorillasalem.com/paid?session_id={CHECKOUT_SESSION_ID}");
    assert.equal(options.idempotencyKey, `checkout-${record.id}`);
    assert.deepEqual(recordFromMetadata(params.metadata as Record<string, string>), record);
  });

  it("never throws: a Stripe error comes back as not ready", async () => {
    const stripe = {
      checkout: { sessions: { create: async () => { throw new Error("card network down"); } } },
    } as unknown as StripeLike;
    const result = await createStripeCheckout({ record: paperRecord(), origin: "https://x", stripe });
    assert.deepEqual(result, { ready: false, provider: "stripe", error: "card network down" });
  });
});

describe("the production page reads paid orders from Stripe", () => {
  const record = paperRecord();
  const session = {
    id: "cs_test_1",
    livemode: false,
    created: 1797392000,
    payment_status: "paid",
    status: "complete",
    amount_total: Math.round(record.totals.total * 100),
    customer_details: { email: "dana@example.com", phone: null },
    metadata: recordToMetadata(record),
    payment_intent: { id: "pi_test_1", metadata: { production_status: "ordered-from-supplier" } },
  };

  it("shows a paid order with its payment and its place in production", () => {
    const back = recordFromSession(session as never);
    assert.ok(back);
    assert.equal(back.status, "ordered-from-supplier");
    assert.equal(back.payment?.provider, "stripe");
    assert.equal(back.payment?.reference, "pi_test_1");
    assert.equal(back.payment?.amount, record.totals.total);
    assert.match(String(back.payment?.url), /dashboard\.stripe\.com\/test\/payments\/pi_test_1/);
  });

  it("lists, reads and moves an order along on its payment", async () => {
    const fake = fakeStripe();
    fake.sessions.push(session as never);
    const store = stripeShopOrderStore(fake.stripe);

    const listed = await store.list();
    assert.equal(listed.length, 1);

    const found = await store.read(record.id);
    assert.ok(found);
    await store.save({ ...found, status: "shipped", statusChangedAt: "2026-12-16T10:00:00.000Z" });
    assert.deepEqual(fake.updated[0], {
      id: "pi_test_1",
      params: { metadata: { production_status: "shipped", production_status_at: "2026-12-16T10:00:00.000Z" } },
    });
  });
});
