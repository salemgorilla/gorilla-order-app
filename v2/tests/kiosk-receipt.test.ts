import { test, describe, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { readOrderPayment, type OrderPayment } from "../lib/printavo";
import {
  buildReceiptEmail,
  handleReceiptRequest,
  maskEmail,
  resetReceiptStateForTests,
  type ReceiptDeps,
} from "../lib/kiosk-receipt";

/**
 * Gabe, 2026-12-07: "once the person pays, they can send a receipt to their
 * email, or I can print one out in the office? or they can get no receipt",
 * on the counter kiosk and the Pro Desk. These pin that Printavo decides
 * "paid", that the email goes only to the order's own address, once, and
 * that the browser never sees that address in full.
 */

const fake =
  (answers: Record<string, unknown>) =>
  async <T,>(query: string) => {
    const kind = query.includes("invoice(") ? "invoice" : "quote";
    if (answers[kind] instanceof Error) throw answers[kind];
    return { [kind]: answers[kind] ?? null } as T;
  };

const ORDER = {
  id: "Q1",
  visualId: "102700",
  nickname: "Hoodies for the team",
  total: "250.00",
  contact: { fullName: "Jo Smith", email: "jo.smith@example.com" },
};

describe("Printavo decides whether it is paid", () => {
  test("nothing owed means paid in full", async () => {
    const order = await readOrderPayment("Q1", fake({ quote: { ...ORDER, amountOutstanding: "0" } }));
    assert.equal(order.paidInFull, true);
    assert.equal(order.amountPaid, 250);
  });

  test("everything still owed is unpaid", async () => {
    const order = await readOrderPayment("Q1", fake({ quote: { ...ORDER, amountOutstanding: "250" } }));
    assert.equal(order.paidInFull, false);
    assert.equal(order.paidSome, false);
  });

  test("half owed is a deposit", async () => {
    const order = await readOrderPayment("Q1", fake({ quote: { ...ORDER, amountOutstanding: "125" } }));
    assert.equal(order.paidSome, true);
    assert.equal(order.paidInFull, false);
  });

  test("an order already moved to an invoice is read as one", async () => {
    const order = await readOrderPayment(
      "Q1",
      fake({ quote: null, invoice: { ...ORDER, amountOutstanding: "0" } })
    );
    assert.equal(order.ok, true);
    assert.equal(order.paidInFull, true);
  });

  test("a $0 order is never 'paid'", async () => {
    const order = await readOrderPayment(
      "Q1",
      fake({ quote: { ...ORDER, total: "0", amountOutstanding: "0" } })
    );
    assert.equal(order.paidInFull, false);
  });
});

describe("the receipt", () => {
  const paid: OrderPayment = {
    ok: true,
    quoteId: "Q1",
    visualId: "102700",
    total: 250,
    amountPaid: 250,
    amountOutstanding: 0,
    paidInFull: true,
    paidSome: false,
    contactEmail: "jo.smith@example.com",
    contactName: "Jo Smith",
  };

  let sent: { to: string; subject: string }[] = [];
  const deps = (order: OrderPayment, sends = true): ReceiptDeps => ({
    readOrder: async () => order,
    send: async (mail) => {
      sent.push(mail);
      return sends ? { sent: true, provider: "resend" } : { sent: false, skipped: true };
    },
    now: () => new Date("2026-12-07T23:00:00Z"),
  });

  beforeEach(() => {
    sent = [];
    resetReceiptStateForTests();
  });

  test("the email address is masked for the screen", () => {
    assert.equal(maskEmail("jo.smith@example.com"), "j******@example.com");
    assert.equal(maskEmail("not an address"), "");
  });

  test("status never hands the browser the full address", async () => {
    const result = await handleReceiptRequest({ action: "status", quoteId: "Q1" }, "a", deps(paid));
    assert.equal(result.status, 200);
    assert.doesNotMatch(JSON.stringify(result.body), /jo\.smith@/);
    assert.equal(result.body.emailHint, "j******@example.com");
  });

  test("emails the order's own address, once", async () => {
    const first = await handleReceiptRequest(
      { action: "email", quoteId: "Q1", quoteNumber: "GS-1", to: "someone@else.com" },
      "a",
      deps(paid)
    );
    const second = await handleReceiptRequest({ action: "email", quoteId: "Q1" }, "a", deps(paid));

    assert.equal(first.status, 200);
    assert.equal(second.status, 200);
    assert.equal(sent.length, 1, "a second press does not mail again");
    assert.equal(sent[0].to, "jo.smith@example.com", "a typed address is ignored");
    assert.match(sent[0].subject, /GS-1/);
  });

  test("no receipt email before Printavo shows a payment", async () => {
    const result = await handleReceiptRequest(
      { action: "email", quoteId: "Q1" },
      "a",
      deps({ ...paid, paidInFull: false, amountPaid: 0, amountOutstanding: 250 })
    );
    assert.equal(result.status, 409);
    assert.equal(sent.length, 0);
  });

  test("no email set up: says so, offers print", async () => {
    const result = await handleReceiptRequest({ action: "email", quoteId: "Q1" }, "a", deps(paid, false));
    assert.equal(result.status, 502);
    assert.match(result.body.message || "", /Print one instead/);
  });

  test("a malformed order id is refused", async () => {
    const result = await handleReceiptRequest({ action: "status", quoteId: "Q1 } x {" }, "a", deps(paid));
    assert.equal(result.status, 400);
  });

  test("the email shows total, paid and any balance", () => {
    const mail = buildReceiptEmail(
      { ...paid, amountPaid: 125, amountOutstanding: 125, paidInFull: false, paidSome: true },
      "GS-1",
      new Date("2026-12-07T23:00:00Z")
    );
    assert.match(mail.text, /Total: \$250\.00/);
    assert.match(mail.text, /Paid: \$125\.00/);
    assert.match(mail.text, /Balance due: \$125\.00/);
    assert.match(mail.text, /^Hi Jo,/);
  });
});

test("both kiosks show the receipt step and only the receipt prints", () => {
  const register = readFileSync("components/kiosk/KioskRegister.tsx", "utf8");
  const css = readFileSync("app/globals.css", "utf8");
  assert.match(register, /<KioskReceipt /);
  assert.match(css, /html\.printing-receipt body \*/);
});
