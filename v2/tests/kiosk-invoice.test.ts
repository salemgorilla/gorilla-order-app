import { test, describe, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";

import {
  approveQuoteAsInvoice,
  findStatusIdByName,
  readQuoteForApproval,
} from "../lib/printavo";
import { POST } from "../app/api/kiosk-invoice/route";
import { resetRateLimitForTests } from "../app/api/kiosk-auth/route";

/**
 * The Pro Desk's approval: Printavo's own total, then "make it an invoice".
 *
 * Gabe, 2026-12-07: "I need the end result to be an invoice they can pay, not
 * a quote. I will be approving the cost, so I won't proceed unless its
 * pricing is right." These pin that the figure shown is Printavo's, that the
 * approval moves the order to the configured status and nothing else, and
 * that the route fails closed.
 */

type Call = { query: string; variables?: Record<string, unknown> };

function fakeRequester(answer: unknown, calls: Call[] = []) {
  return async <T,>(query: string, variables?: Record<string, unknown>) => {
    calls.push({ query, variables });
    return answer as T;
  };
}

describe("price check reads Printavo's figures", () => {
  test("returns the invoice total and what is still due", async () => {
    const calls: Call[] = [];
    const result = await readQuoteForApproval(
      "Q1",
      fakeRequester(
        {
          quote: {
            id: "Q1",
            visualId: "102700",
            nickname: "IN STORE GS-1",
            total: "485.90",
            amountOutstanding: "485.90",
            status: { name: "#Unconfirmed" },
          },
        },
        calls
      )
    );

    assert.equal(result.ok, true);
    assert.equal(result.total, 485.9);
    assert.equal(result.amountOutstanding, 485.9);
    assert.equal(result.visualId, "102700");
    assert.equal(calls[0].variables?.id, "Q1");
    assert.doesNotMatch(calls[0].query, /mutation/, "the check must only read");
  });

  test("an unknown quote is an error, not a $0 approval", async () => {
    const result = await readQuoteForApproval("Q9", fakeRequester({ quote: null }));
    assert.equal(result.ok, false);
  });
});

describe("approval moves the order to the invoice status", () => {
  test("sends the quote and the configured status, nothing else", async () => {
    const calls: Call[] = [];
    const result = await approveQuoteAsInvoice(
      { quoteId: "Q1", statusId: "S7" },
      fakeRequester({ statusUpdate: { id: "Q1", status: { name: "Approved" } } }, calls)
    );

    assert.equal(result.ok, true);
    assert.equal(result.status, "Approved");
    assert.deepEqual(calls[0].variables, { parentId: "Q1", statusId: "S7" });
    assert.match(calls[0].query, /statusUpdate/);
    assert.doesNotMatch(calls[0].query, /paymentRequest/, "approval never emails a pay link");
  });

  test("no status configured means no call at all", async () => {
    const calls: Call[] = [];
    const result = await approveQuoteAsInvoice(
      { quoteId: "Q1", statusId: "" },
      fakeRequester({}, calls)
    );
    assert.equal(result.ok, false);
    assert.equal(calls.length, 0);
  });

  test("an unconfirmed change is reported as a failure", async () => {
    const result = await approveQuoteAsInvoice(
      { quoteId: "Q1", statusId: "S7" },
      fakeRequester({ statusUpdate: null })
    );
    assert.equal(result.ok, false);
  });
});

describe("the invoice status is found by name", () => {
  const statuses = {
    statuses: {
      nodes: [
        { id: "S1", name: "Quote" },
        { id: "S7", name: "Invoice" },
        { id: "S9", name: "Invoice Sent" },
      ],
    },
  };

  test("Gabe's 'Invoice' resolves to exactly one status", async () => {
    const found = await findStatusIdByName("Invoice", fakeRequester(statuses));
    assert.deepEqual(found, { ok: true, id: "S7", name: "Invoice" });
  });

  test("no match fails closed and says how to set it by hand", async () => {
    const found = await findStatusIdByName("Approved", fakeRequester(statuses));
    assert.equal(found.ok, false);
    assert.match(found.error || "", /PRINTAVO_INVOICE_STATUS_ID/);
  });

  test("two of the same name fail closed", async () => {
    const found = await findStatusIdByName(
      "invoice",
      fakeRequester({ statuses: { nodes: [{ id: "A", name: "Invoice" }, { id: "B", name: "invoice" }] } })
    );
    assert.equal(found.ok, false);
  });
});

describe("the route fails closed", () => {
  const saved = {
    pin: process.env.KIOSK_APPROVER_PIN,
    status: process.env.PRINTAVO_INVOICE_STATUS_ID,
  };

  beforeEach(() => resetRateLimitForTests());
  afterEach(() => {
    process.env.KIOSK_APPROVER_PIN = saved.pin;
    process.env.PRINTAVO_INVOICE_STATUS_ID = saved.status;
    if (saved.pin === undefined) delete process.env.KIOSK_APPROVER_PIN;
    if (saved.status === undefined) delete process.env.PRINTAVO_INVOICE_STATUS_ID;
  });

  const post = (body: unknown) =>
    POST(
      new Request("http://localhost/api/kiosk-invoice", {
        method: "POST",
        headers: { "content-type": "application/json", "x-real-ip": "1.2.3.4" },
        body: JSON.stringify(body),
      })
    );

  test("no approval PIN set: 503, naming it", async () => {
    delete process.env.KIOSK_APPROVER_PIN;
    delete process.env.PRINTAVO_INVOICE_STATUS_ID;

    const response = await post({ action: "approve", quoteId: "Q1", pin: "1234" });
    const body = await response.json();

    assert.equal(response.status, 503);
    assert.match(body.message, /KIOSK_APPROVER_PIN/);
  });

  test("a wrong approval PIN is refused before Printavo is touched", async () => {
    process.env.KIOSK_APPROVER_PIN = "9876";
    process.env.PRINTAVO_INVOICE_STATUS_ID = "S7";

    const response = await post({ action: "approve", quoteId: "Q1", pin: "1234" });
    assert.equal(response.status, 401);
  });

  test("a malformed quote id is refused", async () => {
    process.env.KIOSK_APPROVER_PIN = "9876";
    process.env.PRINTAVO_INVOICE_STATUS_ID = "S7";

    const response = await post({ action: "read", quoteId: "Q1 } mutation {", pin: "9876" });
    assert.equal(response.status, 400);
  });
});
