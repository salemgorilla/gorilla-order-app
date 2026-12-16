/**
 * THE PAPER SUPPLIER IS NEVER NAMED WHERE A CUSTOMER, OR THE SHOP'S REPLY, CAN READ IT.
 *
 * Gabe, 2026-12-16: "dont name the supplier please." The rule was already in
 * force for the Printavo description and the screens ("naming no supplier and
 * no cost", #252); the shop email's "Why" line and a stored note still said it.
 * Pinned here so a new line cannot bring it back: every surface a paper order
 * reaches, rendered, must be free of the supplier's name.
 *
 * Out of scope on purpose: code comments, generated data files, and the
 * shop-only Printavo PRODUCTION note (cost and margin live there).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { buildQuoteEmail } from "../lib/email";
import { PAPER_QUOTE_NOTE, paperQuoteOrder } from "../lib/paper";
import { buildPrintavoQuotePlan } from "../lib/printavo";
import { paperCostKey, priceForPaper } from "../lib/paper-pricing";

const SUPPLIER = /4\s*over/i;

const paperOrder = () => ({
  customer: { customerName: "Dana", email: "dana@example.com", company: "", phone: "", notes: "" },
  production: { deliveryMethod: "Pickup", needBy: "2027-01-15", deadlineType: "Flexible" },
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
});

describe("no supplier name on any paper surface a customer or the shop's reply can show", () => {
  it("the note stored on the order", () => {
    assert.doesNotMatch(PAPER_QUOTE_NOTE, SUPPLIER);
    const order = paperQuoteOrder(paperOrder() as Record<string, unknown>) as { pricing: { note: string } };
    assert.doesNotMatch(order.pricing.note, SUPPLIER);
  });

  it("the shop email, text and html, including the 'Why' line", () => {
    const email = buildQuoteEmail({
      quoteNumber: "GS-20261216-PAPER1",
      receivedAt: "2026-12-16T12:00:00Z",
      order: paperQuoteOrder(paperOrder() as Record<string, unknown>),
      artworkAnalysis: null,
    } as never);

    assert.match(email.text, /Why: Paper printing is priced by hand\. No payment link was sent\./);
    assert.doesNotMatch(JSON.stringify(email), SUPPLIER);
  });

  it("the Printavo customer note, line descriptions and title", () => {
    const plan = buildPrintavoQuotePlan({
      quoteNumber: "GS-20261216-PAPER1",
      order: paperQuoteOrder(paperOrder() as Record<string, unknown>),
      artworkAnalysis: null,
    } as never);

    assert.doesNotMatch(plan.customerNote, SUPPLIER);
    assert.doesNotMatch(plan.nickname, SUPPLIER);
    for (const row of [...plan.lineItems, ...plan.feeLineItems]) {
      assert.doesNotMatch(String(row.description ?? ""), SUPPLIER);
      assert.doesNotMatch(String(row.itemNumber ?? ""), SUPPLIER);
    }
  });

  it("the reasons the pricing engine gives for not pricing an option", () => {
    const spec = {
      productId: "business-cards",
      size: '3.5" x 2" (US standard)',
      stock: "16pt UV Coated",
      sides: "Double-sided",
      quantity: 500,
      finishing: ["Rounded corners"],
      notes: "",
    } as never;
    const config = {
      pricesConfirmed: true,
      markup: { default: 1, byProduct: {} },
      costs: { [paperCostKey(spec)]: 20 },
      finishingCosts: {},
    } as never;

    const withMissingFinishing = priceForPaper(spec, config);
    assert.equal(withMissingFinishing.ok, false);
    assert.doesNotMatch(JSON.stringify(withMissingFinishing), SUPPLIER);

    const noCost = priceForPaper(spec, { ...(config as object), costs: {} } as never);
    assert.equal(noCost.ok, false);
    assert.doesNotMatch(JSON.stringify(noCost), SUPPLIER);
  });

  it("the words on the paper order screen (comments aside)", () => {
    const stripComments = (source: string) =>
      source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

    for (const file of ["../features/paper/PaperRequestBuilder.tsx"]) {
      const source = stripComments(readFileSync(new URL(file, import.meta.url), "utf8"));
      assert.doesNotMatch(source, SUPPLIER, `${file} names the supplier in code that renders`);
    }
  });
});
