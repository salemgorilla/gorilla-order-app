import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { decideKioskRegister, isPayableUrl } from "../lib/kiosk-register";
import type { AutoBillDecision } from "../lib/auto-bill";

const URL_OK = "https://www.printavo.com/invoices/abc123";
const billed: AutoBillDecision = { bill: true, deposit: false, reason: "priced" };
const billedDeposit: AutoBillDecision = { bill: true, deposit: true, reason: "over ceiling" };

const base = {
  kiosk: { mode: "self" as const, staffName: "" },
  printavoCreated: true,
  publicUrl: URL_OK,
  isPaper: false,
  counterBill: billed as AutoBillDecision | null,
};

test("a website order never gets a register", () => {
  assert.equal(decideKioskRegister({ ...base, kiosk: null }), null);
});

test("a priced kiosk order shows the pay code straight away", () => {
  assert.deepEqual(decideKioskRegister(base), {
    payUrl: URL_OK,
    quoteId: "",
    priced: true,
    deposit: false,
  });
});

test("a priced self-serve order carries its Printavo id, to see when it is paid", () => {
  assert.equal(decideKioskRegister({ ...base, quoteId: "Q7" })?.quoteId, "Q7");
});

test("over the ceiling the register says deposit", () => {
  assert.equal(
    decideKioskRegister({ ...base, counterBill: billedDeposit })?.deposit,
    true
  );
});

test("nothing to pay when the quote did not reach Printavo", () => {
  assert.equal(decideKioskRegister({ ...base, printavoCreated: false }), null);
  assert.equal(decideKioskRegister({ ...base, publicUrl: "" }), null);
});

test("paper never gets a register, even in staff mode", () => {
  assert.equal(decideKioskRegister({ ...base, isPaper: true }), null);
  assert.equal(
    decideKioskRegister({
      ...base,
      isPaper: true,
      kiosk: { mode: "staff", staffName: "Gabe" },
    }),
    null
  );
});

test("a self-serve estimate gets no pay code", () => {
  assert.equal(decideKioskRegister({ ...base, counterBill: null }), null);
});

test("staff orders always wait for the approver, even priced ones", () => {
  const staff = { mode: "staff" as const, staffName: "Gabe" };
  assert.deepEqual(
    decideKioskRegister({
      ...base,
      quoteId: "Q123",
      counterBill: { bill: false, deposit: false, reason: "not a sticker order" },
      kiosk: staff,
    }),
    { payUrl: URL_OK, quoteId: "Q123", priced: false, deposit: false }
  );
  assert.equal(decideKioskRegister({ ...base, kiosk: staff })?.priced, false);
  assert.equal(
    decideKioskRegister({ ...base, kiosk: staff, counterBill: billedDeposit })?.deposit,
    true
  );
});

test("only https addresses become a pay code", () => {
  assert.equal(isPayableUrl(URL_OK), true);
  assert.equal(isPayableUrl("http://www.printavo.com/x"), false);
  assert.equal(isPayableUrl("javascript:alert(1)"), false);
  assert.equal(isPayableUrl("not a url"), false);
});

test("the quote route still raises no payment request for a kiosk order", () => {
  // The register SHOWS the invoice page; it never emails it. The existing
  // gates must keep passing the real kiosk flag to every bill decision.
  const route = readFileSync(new URL("../app/api/quote/route.ts", import.meta.url), "utf8");
  const real = route.match(/kioskSession: Boolean\(kioskSession\)/g) ?? [];
  assert.ok(real.length >= 3, "every live bill decision still reads the kiosk flag");
  assert.match(route, /register,\n\s*\}\);/);
});

test("the website flow ignores any register the server sends", () => {
  const page = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
  assert.match(page, /register: kiosk\.enabled \? result\.register \?\? null : null/);
});
