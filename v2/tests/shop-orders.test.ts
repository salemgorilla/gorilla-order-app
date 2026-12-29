/**
 * The production page's order record, its PDF invoice and its sign-in.
 *
 * Gabe, 2026-12-15: non-garment orders get a staff production page with the
 * print files and a PDF invoice. These pin the figures the page and the PDF
 * print, because an invoice that disagrees with the price the customer saw
 * is worse than no invoice.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { PDFDocument } from "pdf-lib";

import { pdfText, renderInvoicePdf } from "../lib/invoice-pdf";
import type { PrintavoQuotePlan } from "../lib/printavo";
import {
  createProductionSession,
  isProductionSessionValid,
  PRODUCTION_SESSION_MS,
} from "../lib/production-session";
import { paperLinesFor, recordShopOrder, shopFlowFor, supplierSpecFor } from "../lib/shop-order-intake";
import { memoryShopOrderStore } from "../lib/shop-order-store";
import {
  buildShopOrderRecord,
  isOrderId,
  linesFromPlan,
  parseShopOrderRecord,
  totalsFor,
  withStatus,
} from "../lib/shop-orders";

const customer = { customerName: "Dana", email: "dana@example.com", company: "Dana Co", phone: "978-555-0100", notes: "" };

function paperOrder(production: Record<string, unknown> = { deliveryMethod: "Pickup", needBy: "2027-01-15" }) {
  return {
    customer,
    production,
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
    pricing: { total: 0, quoteRequired: true },
  };
}

const plan: PrintavoQuotePlan = {
  nickname: "x",
  customerDueAt: "2027-01-15",
  dueAt: "2027-01-15T17:00:00Z",
  customerNote: "",
  productionNote: "",
  tags: [],
  lineItems: [{ description: "Design 1\n3 in die cut", itemNumber: "DECAL-01", price: 0.4567, quantity: 100, sizes: [] }],
  shippingLineItem: { description: "Shipping", itemNumber: "GORILLA-SHIPPING", price: 8 },
  feeLineItems: [
    { description: "Setup", itemNumber: "SETUP", price: 15, taxed: false },
    { description: "Nothing", itemNumber: "ZERO", price: 0, taxed: true },
  ],
  salesTaxRate: 6.25,
};

describe("invoice lines and totals", () => {
  it("adds goods, fees and shipping, and taxes only the goods", () => {
    const lines = linesFromPlan(plan);
    assert.deepEqual(lines.map((line) => [line.kind, line.amount, line.taxed]), [
      ["goods", 45.67, true],
      ["fee", 15, false],
      ["shipping", 8, false],
    ]);

    const totals = totalsFor(lines, 6.25);
    assert.equal(totals.subtotal, 68.67);
    assert.equal(totals.taxableSubtotal, 45.67);
    assert.equal(totals.tax, 2.85); // 45.67 x 6.25% = 2.854
    assert.equal(totals.total, 71.52);
  });

  it("charges no tax when the plan is untaxed", () => {
    const totals = totalsFor(linesFromPlan({ ...plan, salesTaxRate: null }), null);
    assert.equal(totals.tax, 0);
    assert.equal(totals.total, totals.subtotal);
  });
});

describe("paper is priced from the spec, not the $0 hand-quote line", () => {
  it("500 business cards are $33.82 exactly, not 500 x $0.0676", () => {
    const lines = paperLinesFor(paperOrder(), true);
    assert.ok(lines);
    assert.equal(lines[0].amount, 33.82);
    assert.equal(lines[0].quantity, 500);
    assert.equal(lines[0].taxed, true);
  });

  it("pickup still carries the ship-to-shop cost as its own untaxed line", () => {
    const lines = paperLinesFor(paperOrder(), true);
    assert.ok(lines);
    const shipping = lines.find((line) => line.kind === "shipping");
    assert.ok(shipping && shipping.amount > 0);
    assert.equal(shipping.taxed, false);
  });

  it("names the 4over order to place", () => {
    assert.match(supplierSpecFor(paperOrder()), /Quantity 500/);
  });

  it("a non-paper order gets no paper lines", () => {
    assert.equal(paperLinesFor({ product: { type: "Custom Stickers" } }, true), null);
  });
});

describe("which orders go on the production page", () => {
  it("paper is a shop order and apparel is not", () => {
    assert.equal(shopFlowFor(paperOrder()), "paper");
    assert.equal(
      shopFlowFor({ product: { type: "T-Shirts & Apparel", garmentType: "Tee", supplier: { catalogStyle: "5000" } } }),
      null
    );
  });
});

describe("intake", () => {
  it("saves a paper order with server prices, the Printavo link and the files", async () => {
    const store = memoryShopOrderStore();
    const result = await recordShopOrder(
      {
        quoteNumber: "GS-20261215-ABCD1234",
        receivedAt: "2026-12-15T22:00:00.000Z",
        order: paperOrder({ deliveryMethod: "Ship", shipZip: "90012", needBy: "2027-01-15" }),
        artworkAnalysis: null,
        artworkLinks: [{ design: 1, name: "card.pdf", url: "https://example.public.blob.vercel-storage.com/card.pdf" }],
        source: "labs.gorillasalem.com",
        printavo: { quoteId: "123", publicUrl: "https://www.printavo.com/quote/123" },
      },
      store
    );

    assert.deepEqual(result, { saved: true });
    const record = await store.read("GS-20261215-ABCD1234");
    assert.ok(record);
    assert.equal(record.flow, "paper");
    assert.equal(record.status, "awaiting-payment");
    assert.equal(record.delivery.method, "Ship");
    assert.equal(record.delivery.zip, "90012");
    assert.equal(record.lines[0].amount, 33.82);
    assert.equal(record.files[0].name, "card.pdf");
    assert.equal(record.payment?.provider, "printavo");
    assert.equal(record.payment?.paidAt, null, "a Printavo link's payment is not visible here");
    assert.equal(record.totals.total, Math.round((record.totals.subtotal + record.totals.tax) * 100) / 100);
  });

  it("does nothing without a store, and never throws", async () => {
    const result = await recordShopOrder(
      {
        quoteNumber: "GS-20261215-ABCD1234",
        receivedAt: "2026-12-15T22:00:00.000Z",
        order: paperOrder(),
        artworkAnalysis: null,
        artworkLinks: [],
        source: "",
        printavo: {},
      },
      null
    );
    assert.equal(result.saved, false);
  });

  it("refuses to file a record under anything but a quote number", async () => {
    assert.equal(isOrderId("GS-20261215-ABCD1234"), true);
    assert.equal(isOrderId("../secrets"), false);
    assert.equal(isOrderId("GS-20261215-ABCD1234/../x"), false);
  });
});

describe("records round-trip and move along", () => {
  const record = buildShopOrderRecord({
    quoteNumber: "GS-20261215-ZZZZ9999",
    receivedAt: "2026-12-15T22:00:00.000Z",
    flow: "stickers",
    order: { customer, production: { deliveryMethod: "Pickup" } },
    plan,
    artworkLinks: [],
    source: "test",
  });

  it("parses what it stores and nothing else", () => {
    assert.deepEqual(parseShopOrderRecord(JSON.stringify(record)), record);
    assert.equal(parseShopOrderRecord("{}"), null);
    assert.equal(parseShopOrderRecord("not json"), null);
  });

  it("a status change is stamped and leaves the original alone", () => {
    const moved = withStatus(record, "shipped", "2026-12-16T10:00:00.000Z");
    assert.equal(moved.status, "shipped");
    assert.equal(record.status, "awaiting-payment");
  });
});

describe("the PDF invoice", () => {
  it("renders a real PDF from the record", async () => {
    const record = buildShopOrderRecord({
      quoteNumber: "GS-20261215-ZZZZ9999",
      receivedAt: "2026-12-15T22:00:00.000Z",
      flow: "stickers",
      order: { customer: { ...customer, customerName: "Dana “D” O’Neil \u{1F600}" }, production: {} },
      plan,
      artworkLinks: [],
      source: "test",
    });

    const bytes = await renderInvoicePdf(record, { printedAt: new Date("2026-12-15T22:00:00Z") });
    assert.equal(Buffer.from(bytes.slice(0, 5)).toString(), "%PDF-");

    const parsed = await PDFDocument.load(bytes);
    assert.equal(parsed.getPageCount(), 1);
    assert.equal(parsed.getTitle(), "Invoice GS-20261215-ZZZZ9999");
  });

  it("long carts flow onto a second page instead of off the bottom", async () => {
    const many: PrintavoQuotePlan = {
      ...plan,
      lineItems: Array.from({ length: 40 }, (_, i) => ({
        description: `Design ${i + 1}\n3 in die cut, gloss white vinyl`,
        itemNumber: `D-${i}`,
        price: 0.5,
        quantity: 100,
        sizes: [],
      })),
    };
    const record = buildShopOrderRecord({
      quoteNumber: "GS-20261215-ZZZZ9999",
      receivedAt: "2026-12-15T22:00:00.000Z",
      flow: "stickers",
      order: { customer, production: {} },
      plan: many,
      artworkLinks: [],
      source: "test",
    });
    const parsed = await PDFDocument.load(await renderInvoicePdf(record));
    assert.ok(parsed.getPageCount() >= 2);
  });

  it("folds characters Helvetica cannot draw", () => {
    assert.equal(pdfText("O’Neil “ok” — \u{1F600}"), "O'Neil \"ok\" - ??");
  });
});

describe("the production sign-in", () => {
  const secret = "correct horse battery staple";

  it("accepts its own cookie until it expires", () => {
    const session = createProductionSession(1_000, secret);
    assert.ok(session);
    assert.equal(isProductionSessionValid(session.value, 2_000, secret), true);
    assert.equal(isProductionSessionValid(session.value, 1_000 + PRODUCTION_SESSION_MS + 1, secret), false);
  });

  it("refuses a forged, edited or other-secret cookie", () => {
    const session = createProductionSession(1_000, secret)!;
    const [expires, signature] = session.value.split(".");
    assert.equal(isProductionSessionValid(`${Number(expires) + 1000}.${signature}`, 2_000, secret), false);
    assert.equal(isProductionSessionValid(session.value, 2_000, "another secret"), false);
    assert.equal(isProductionSessionValid("garbage", 2_000, secret), false);
    assert.equal(isProductionSessionValid(undefined, 2_000, secret), false);
  });

  it("is closed, not open, when no secret is set", () => {
    assert.equal(createProductionSession(1_000, ""), null);
    assert.equal(isProductionSessionValid("1.abc", 0, ""), false);
  });
});
