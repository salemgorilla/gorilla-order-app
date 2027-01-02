import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { afterEach, beforeEach, describe, test } from "node:test";

import { POST } from "../app/api/quote/route";
import { deriveQuoteNumber } from "../lib/idempotency";
import { inPersonPlan, payLessSaving, settleWithPrintavo } from "../lib/pay-in-person";
import { reconcileQuote } from "../lib/reconcile";
import { resetRateLimits } from "../lib/rate-limit";
import { createSignsDesign, type SignsDesign } from "../lib/signs";
import { quoteSignsCart } from "../lib/signs-cart";
import { buildSignsPayloadParts } from "../lib/signs-payload";
import { TEE_DEAL_SWITCH } from "../lib/tee-deal";

// The deals are off (tests/tee-deals-ended.test.ts). Their rules are kept, and checked here as if on.
TEE_DEAL_SWITCH.open = true;

/**
 * PAY LESS BY ACH, CHECK OR CASH, AND PAY AT THE SHOP (Gabe, 2026-12-29).
 *
 * The real submit endpoint, driven against a stand-in Printavo that keeps the
 * order it is given and adds it up itself, and a stand-in mail service that
 * keeps the emails. So these read what the shop and the customer would hold,
 * not what the code meant to send. No real order is made.
 */

const realFetch = globalThis.fetch;
const realEnv = { ...process.env };
const realLog = console.log;
const realWarn = console.warn;
const realError = console.error;

type Mail = { to: string; subject: string; text: string; html: string };

type FakeOrder = {
  nickname: string;
  customerNote: string;
  productionNote: string;
  tags: string[];
  salesTax: number;
  lines: { price: number; taxed: boolean; count: number }[];
  discount: number;
};

let orders: FakeOrder[] = [];
let operations: string[] = [];
let paymentRequests: { amount: number; email: { subject: string; body: string } }[] = [];
let mails: Mail[] = [];
/** How this Printavo behaves about the one field nobody has run live. */
let discountMode: "works" | "refused" | "ignored" | "taxed-after" = "works";
let existing: { nickname: string } | null = null;

const round = (n: number) => Math.round(n * 100 + 1e-7) / 100;

function balance(order: FakeOrder) {
  const rows = order.lines.map((line) => ({ ...line, amount: round(line.price * line.count) }));
  const goods = round(rows.reduce((sum, row) => sum + row.amount, 0));
  const taxable = rows.filter((row) => row.taxed).reduce((sum, row) => sum + row.amount, 0);
  const base = discountMode === "taxed-after" ? taxable - order.discount : taxable;
  return round(goods + round((base * (order.salesTax || 0)) / 100) - order.discount);
}

type Vars = Record<string, unknown> & { input?: Record<string, unknown> };

function printavo(query: string, vars: Vars): Record<string, unknown> {
  const order = orders[orders.length - 1];

  if (query.includes("GorillaIdempotencySearch")) {
    return {
      orders: { nodes: existing ? [{ id: "7", visualId: "1", nickname: existing.nickname }] : [] },
    };
  }
  if (query.includes("GorillaIdempotencyPayLink")) {
    return { quote: { id: "7", publicUrl: "https://pay.example/old" } };
  }
  if (query.includes("GorillaFindContact")) {
    return { contacts: { nodes: [{ id: "9", email: "dana@example.com" }] } };
  }
  if (query.includes("GorillaOrderQuoteCreate")) {
    const input = vars.input as Record<string, unknown>;
    orders.push({
      nickname: String(input.nickname),
      customerNote: String(input.customerNote),
      productionNote: String(input.productionNote),
      tags: input.tags as string[],
      salesTax: Number(input.salesTax ?? 0),
      lines: [],
      discount: 0,
    });
    return { quoteCreate: { id: "1", nickname: input.nickname, publicUrl: "https://pay.example/1" } };
  }
  if (query.includes("GorillaOrderLineItemGroupCreate")) {
    const input = vars.input as { lineItems: { price: number; taxed: boolean; sizes: { count: number }[] }[] };
    order.lines.push(
      ...input.lineItems.map((line) => ({
        price: line.price,
        taxed: line.taxed,
        count: line.sizes.reduce((sum, size) => sum + size.count, 0),
      }))
    );
    return { lineItemGroupCreate: { id: "2" } };
  }
  if (query.includes("GorillaInPersonDiscount")) {
    assert.deepEqual(Object.keys(vars.input ?? {}).sort(), ["discount", "discountAsPercentage"]);
    assert.equal(vars.input?.discountAsPercentage, false, "dollars, not a percent");
    if (discountMode === "refused") throw new Error("Field 'discount' is not accepted");
    if (discountMode !== "ignored") order.discount = Number(vars.input?.discount);
    return { quoteUpdate: { id: "1" } };
  }
  if (query.includes("GorillaPaymentRequest")) {
    const input = vars.input as (typeof paymentRequests)[number];
    paymentRequests.push(input);
    return { paymentRequestCreate: { id: "3", visualId: "3", amount: input.amount, status: "SENT" } };
  }
  if (query.includes("quote(id:")) {
    const due = existing ? 104.41 : balance(order);
    return {
      quote: { id: "1", visualId: "1", nickname: order?.nickname, total: due, amountOutstanding: due },
    };
  }
  return {};
}

beforeEach(() => {
  resetRateLimits();
  orders = [];
  operations = [];
  paymentRequests = [];
  mails = [];
  discountMode = "works";
  existing = null;
  process.env.PRINTAVO_EMAIL = "shop@example.com";
  process.env.PRINTAVO_TOKEN = "test-token";
  process.env.RESEND_API_KEY = "test-key";
  delete process.env.GMAIL_USER;
  delete process.env.GMAIL_APP_PASSWORD;
  console.log = () => {};
  console.warn = () => {};
  console.error = () => {};

  globalThis.fetch = (async (url: string, init: { body: string }) => {
    const reply = (json: unknown) => ({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => json,
      text: async () => JSON.stringify(json),
    });

    if (String(url).includes("resend")) {
      const mail = JSON.parse(init.body);
      mails.push({ ...mail, to: String(mail.to) });
      return reply({ id: "mail" });
    }

    const { query, variables } = JSON.parse(init.body);
    operations.push((query.match(/(?:query|mutation)\s+(\w+)/) || [, "?"])[1]);
    try {
      return reply({ data: printavo(query, variables ?? {}) });
    } catch (error) {
      if ((error as Error).name === "AssertionError") throw error;
      return reply({ errors: [{ message: (error as Error).message }] });
    }
  }) as unknown as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = realFetch;
  process.env = { ...realEnv };
  console.log = realLog;
  console.warn = realWarn;
  console.error = realError;
});

const base = {
  customer: { customerName: "Dana", email: "dana@example.com", company: "", phone: "" },
  production: { deliveryMethod: "Pickup", needBy: "2027-03-01", deadlineType: "Flexible" },
  addOns: [],
  addOnsNote: "",
};

const inPerson = { payment: { method: "in-person" } };

function stickers(quantity = 100) {
  const spec = {
    type: "Custom Stickers",
    quantity,
    size: '3"',
    widthInches: 3,
    heightInches: 3,
    shape: "Die Cut",
    material: "Gloss White Vinyl",
    finish: "Gloss",
  };
  return {
    ...base,
    product: { ...spec, designCount: 1 },
    items: [{ id: "design-1", ...spec }],
    pricing: { stickerPrice: 0, setupPrice: 0, total: 0 },
  };
}

function signs(overrides: Partial<SignsDesign> = {}, special = false) {
  const designs = [
    createSignsDesign({
      productId: "vinyl-banner",
      quantity: 1,
      customWidthInches: 72,
      customHeightInches: 36,
      material: "13 oz Scrim Vinyl",
      finishing: "Hemmed + Grommets",
      ...overrides,
    }),
  ];
  return {
    ...base,
    ...buildSignsPayloadParts(designs, quoteSignsCart(designs), "banners", {
      specialOrder: special,
      specialOrderNotes: special ? "clear acrylic please" : "",
    }),
  };
}

function hoodies(locations = ["Front"]) {
  const each = locations.length > 1 ? 28 : 21;
  return {
    ...base,
    product: {
      type: "T-Shirts & Apparel",
      promo: "hoodie-50",
      promoName: "50 Hoodie Special",
      quantity: 50,
      garmentColor: "Black",
      printLocations: locations,
      inkColors: "1 color",
      sizeBreakdown: "M-25, L-25",
    },
    pricing: { unitPrice: each, garmentUnitPrice: each, garmentTotal: each * 50, total: each * 50 },
  };
}

const tees = {
  ...base,
  product: {
    type: "T-Shirts & Apparel",
    promo: "tees-24-2c",
    promoName: "24 tees",
    quantity: 24,
    garmentColor: "Navy",
    printLocations: ["Front"],
    inkColors: "1 color",
    sizeBreakdown: "M-12, L-12",
    supplier: { catalogStyle: "16" },
  },
  pricing: { promo: "tees-24-2c", unitPrice: 11.01, garmentUnitPrice: 11.01, garmentTotal: 264.24, total: 264.24, setupTotal: 0 },
};

type Answer = {
  success: boolean;
  duplicate?: boolean;
  checkout: { ready: boolean; amount?: number; deposit?: boolean } | null;
  payInPerson: { total: number; due: number; saving: number; deposit: boolean } | null;
  payLess: { total: number; due: number; saving: number; deposit: boolean } | null;
  printavo?: { publicUrl?: string };
};

async function submit(order: unknown): Promise<Answer> {
  const body = new FormData();
  body.append("order", JSON.stringify(order));
  const response = await POST(
    new Request("https://labs.gorillasalem.com/api/quote", {
      method: "POST",
      body,
      headers: { "x-forwarded-for": "203.0.113.9" },
    })
  );
  const answer = (await response.json()) as Answer;
  assert.equal(response.status, 200, JSON.stringify(answer).slice(0, 300));
  return answer;
}

const shopMail = () => mails.find((mail) => !mail.to.includes("dana@"))!;
const customerMail = () => mails.find((mail) => mail.to.includes("dana@"));

describe("50 hoodies with a front print", () => {
  test("online: $1,050.00 by card, and every surface says ACH, check or cash is $31.50 less", async () => {
    const answer = await submit(hoodies());

    assert.equal(answer.checkout?.ready, true);
    assert.equal(answer.checkout?.amount, 1050);
    assert.deepEqual(answer.payLess, { total: 1018.5, due: 1018.5, saving: 31.5, deposit: false });
    assert.equal(answer.payInPerson, null);

    const [request] = paymentRequests;
    assert.equal(request.amount, 1050, "the link still asks for the card price");
    assert.match(request.email.body, /Want to pay \$31\.50 less\?/);
    assert.match(request.email.body, /we refund \$31\.50 once it clears/);
    assert.match(request.email.body, /47 Canal Street, Salem, and your total is \$1,018\.50/);

    assert.match(orders[0].customerNote, /Pay by bank transfer \(ACH\) and save \$31\.50/);
    assert.match(orders[0].customerNote, /Check or cash at the shop saves the same \$31\.50/);
    assert.match(orders[0].productionNote, /If they bring cash or a check: enter \$31\.50 as the Discount/);
    assert.match(shopMail().text, /If paid by bank transfer: Refund \$31\.50/);
    assert.doesNotMatch(orders[0].nickname, /PAY AT SHOP/);
    assert.equal(orders[0].discount, 0);
  });

  test("in person: $1,018.50, no payment link anywhere, and the order says it is unpaid", async () => {
    const answer = await submit({ ...hoodies(), ...inPerson });

    assert.equal(answer.checkout, null);
    assert.equal(answer.payLess, null);
    assert.deepEqual(answer.payInPerson, { total: 1018.5, due: 1018.5, saving: 31.5, deposit: false });
    assert.equal(paymentRequests.length, 0, "Printavo emails nobody a link");
    assert.equal(answer.printavo?.publicUrl, undefined, "nor does the browser get the address");

    const [order] = orders;
    assert.equal(balance(order), 1018.5, "Printavo asks for exactly the cash");
    assert.match(order.nickname, /PAY AT SHOP/);
    assert.ok(order.tags.includes("#PayInPerson"));
    assert.ok(order.tags.includes("#Unconfirmed"));
    assert.match(order.productionNote, /^PAY AT SHOP - HOLD UNTIL A PAYMENT SHOWS ON THIS ORDER/);
    assert.match(order.productionNote, /1\. Take \$1,018\.50 in cash or a check\./);
    assert.match(order.customerNote, /WE START ONCE IT IS PAID/);

    assert.match(shopMail().text, /PAYING IN PERSON, cash or check\. NOT paid yet/);
    assert.match(shopMail().html, /PAYING IN PERSON/);

    const mail = customerMail();
    assert.ok(mail, "the customer gets our email, since Printavo sends none");
    assert.match(mail.subject, /^Your order is in, pay at the shop/);
    for (const body of [mail.text, mail.html]) {
      assert.match(body, /Bring \$1,018\.50 in cash or a check/);
      assert.match(body, /\$31\.50 less than paying by card/);
      assert.match(body, /47 Canal Street, Salem/);
      assert.match(body, /\(978\) 745-7755/);
      assert.doesNotMatch(body, /pay\.example|in touch shortly with your price/);
    }
  });

  test("nothing in the app moves an unpaid order along", async () => {
    await submit({ ...hoodies(), ...inPerson });
    assert.deepEqual(
      operations.filter((name) => /status|approve|payment/i.test(name)),
      []
    );
  });

  test("front and back: $1,150.00 becomes $1,115.50", async () => {
    const answer = await submit({ ...hoodies(["Front", "Back"]), ...inPerson });
    assert.equal(answer.payInPerson?.due, 1115.5);
    assert.equal(balance(orders[0]), 1115.5);
  });
});

describe("the other orders that pay online", () => {
  test("stickers: $106.93 by card, $104.41 in person: the 3% comes off the goods, not the setup or the tax", async () => {
    const online = await submit(stickers());
    assert.equal(online.checkout?.amount, 106.93);
    assert.deepEqual(online.payLess, { total: 104.41, due: 104.41, saving: 2.52, deposit: false });

    const cash = await submit({ ...stickers(), ...inPerson });
    assert.deepEqual(cash.payInPerson, { total: 104.41, due: 104.41, saving: 2.52, deposit: false });
    assert.equal(balance(orders[1]), 104.41);
  });

  test("a banner saves the 3% in its price", async () => {
    const online = await submit(signs());
    const cash = await submit({ ...signs(), ...inPerson });
    assert.ok(cash.payInPerson!.saving > 0);
    assert.equal(cash.payInPerson!.saving, online.payLess!.saving);
    assert.equal(
      cash.payInPerson!.due,
      round(online.checkout!.amount! - cash.payInPerson!.saving)
    );
    assert.equal(balance(orders[1]), cash.payInPerson!.due);
  });

  test("over $4,999.99: half to start, and half of the cash price", async () => {
    const answer = await submit({ ...stickers(20000), ...inPerson });
    const plan = answer.payInPerson!;
    assert.equal(plan.deposit, true);
    assert.ok(plan.total > 4000);
    assert.equal(plan.due, round(plan.total / 2));
    assert.match(orders[0].productionNote, /1\. Take at least /);
    assert.match(orders[0].productionNote, /Collect the balance before it leaves the shop/);
    assert.match(customerMail()!.text, /Bring at least half/);
  });

  test("the tee deal can be paid in person, at its own price", async () => {
    const online = await submit(tees);
    assert.equal(online.payLess?.saving, 0);
    assert.doesNotMatch(paymentRequests[0].email.body, /less\?|bank transfer/i);
    assert.doesNotMatch(orders[0].customerNote, /bank transfer|cash/i);

    const cash = await submit({ ...tees, ...inPerson });
    assert.deepEqual(cash.payInPerson, { total: 264.24, due: 264.24, saving: 0, deposit: false });
    assert.ok(!operations.includes("GorillaInPersonDiscount"), "no discount to put on it");
    assert.doesNotMatch(customerMail()!.text, /less than paying by card/);
  });
});

describe("orders with no agreed price are not payable in person either", () => {
  test("a banner the shop has to price stays a quote request", async () => {
    const answer = await submit({ ...signs({}, true), ...inPerson });
    assert.equal(answer.payInPerson, null);
    assert.equal(answer.checkout, null);
    assert.doesNotMatch(orders[0].nickname, /PAY AT SHOP/);
    assert.doesNotMatch(shopMail().text, /PAYING IN PERSON/);
    assert.match(customerMail()!.text, /in touch shortly with your price/);
  });

  test("regular garments stay an estimate the shop invoices", async () => {
    const order = hoodies();
    const answer = await submit({
      ...order,
      product: { ...order.product, promo: "", promoName: "" },
      ...inPerson,
    });
    assert.equal(answer.payInPerson, null);
    assert.equal(answer.checkout, null);
  });

  test("a counter order is untouched: staff are already taking the payment", async () => {
    const answer = await submit({
      ...stickers(),
      ...inPerson,
      kiosk: { mode: "self", staffName: "" },
    });
    assert.equal(answer.payInPerson, null);
    assert.equal(paymentRequests.length, 0);
    assert.match(orders[0].productionNote, /If they bring cash or a check: enter \$2\.52/);
  });

  test("anything but the exact choice is an online order", async () => {
    for (const payment of [undefined, null, {}, { method: "cash" }, "in-person", { method: true }]) {
      const answer = await submit({ ...stickers(), payment });
      assert.equal(answer.payInPerson, null);
      assert.equal(answer.checkout?.ready, true);
      resetRateLimits();
    }
  });
});

describe("the discount on the Printavo order", () => {
  for (const mode of ["refused", "ignored"] as const) {
    test(`${mode}: the order still lands, the price holds, and the note covers it`, async () => {
      discountMode = mode;
      const answer = await submit({ ...hoodies(), ...inPerson });
      assert.equal(answer.payInPerson?.due, 1018.5, "never the card price");
      assert.equal(balance(orders[0]), 1050);
      assert.match(
        orders[0].productionNote,
        /If the total is not about \$1,018\.50, enter \$31\.50 as the Discount first/
      );
      assert.equal(paymentRequests.length, 0);
    });
  }

  test("if Printavo works tax out after it, the customer is told Printavo's figure", async () => {
    discountMode = "taxed-after";
    const answer = await submit({ ...stickers(), ...inPerson });
    assert.equal(answer.payInPerson?.due, balance(orders[0]));
    assert.ok(answer.payInPerson!.due < 104.41 && answer.payInPerson!.due > 104);
  });

  test("a balance that is not the discounted one is never shown", () => {
    const plan = { total: 1018.5, due: 1018.5, saving: 31.5, deposit: false };
    for (const wrong of [undefined, 0, 1050, 500, 1000]) {
      assert.deepEqual(settleWithPrintavo(plan, wrong), plan);
    }
  });

  test("the reconciler compares the cash total, not the card one", async () => {
    await submit({ ...stickers(), ...inPerson });
    const { ok, checks } = reconcileQuote({
      quoteNumber: "GS-T",
      printavoTotal: balance(orders[0]),
      amountOutstanding: balance(orders[0]),
      customerNote: orders[0].customerNote,
    });
    assert.equal(ok, true, JSON.stringify(checks));
    assert.equal(checks[0].status, "ok");
  });
});

describe("pressing submit twice", () => {
  const KEY = "the-same-intent-twice-abcdef1234";

  test("a pay-at-the-shop order never comes back with a pay link", async () => {
    existing = { nickname: `WEB QUOTE ${deriveQuoteNumber(KEY)} - 100 Stickers - PAY AT SHOP` };
    // Even when the second press asks to pay online: that order already
    // carries the cash price.
    for (const choice of [inPerson, {}]) {
      const answer = await submit({ ...stickers(), submissionKey: KEY, ...choice });
      assert.equal(answer.duplicate, true);
      assert.equal(answer.checkout, null);
      assert.equal(answer.payInPerson?.due, 104.41);
      assert.doesNotMatch(JSON.stringify(answer), /pay\.example/);
    }
    assert.equal(orders.length, 0);
  });

  test("an online order still does", async () => {
    existing = { nickname: `WEB QUOTE ${deriveQuoteNumber(KEY)} - 100 Stickers` };
    const answer = await submit({ ...stickers(), submissionKey: KEY, ...inPerson });
    assert.equal(answer.checkout?.ready, true);
    assert.ok(!answer.payInPerson);
  });
});

describe("what is saved, by order", () => {
  test("3/103 of a retail price, 3% of the special, nothing off a deal or paper", () => {
    assert.equal(payLessSaving({ product: { type: "Custom Stickers" }, pricing: { total: 1030 } }), 30);
    assert.equal(payLessSaving(hoodies()), 31.5);
    assert.equal(payLessSaving(tees), 0);
    assert.equal(payLessSaving({ deal: "stickers-50-25", product: { type: "Custom Stickers" }, pricing: { total: 25 } }), 0);
    assert.equal(
      payLessSaving({ product: { type: "Paper Printing", paperProductId: "business-cards" }, pricing: { total: 33.82 } }),
      0
    );
  });

  test("an order with nothing priced has no plan", () => {
    assert.equal(inPersonPlan({ product: { type: "Custom Stickers" }, pricing: { total: 0 } }, false), null);
    assert.equal(inPersonPlan({}, false), null);
  });
});

describe("the wording is a discount, never a fee on a card", () => {
  const files = [
    "lib/pay-in-person.ts",
    "lib/pay-less.ts",
    "lib/order-confirmation.ts",
    "features/PayChoice.tsx",
    "features/PayInPersonCards.tsx",
    "features/BankTransferNote.tsx",
  ];

  test("no fee, surcharge or extra for card on anything a customer reads", () => {
    for (const file of files) {
      const code = readFileSync(new URL(`../${file}`, import.meta.url), "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");
      assert.doesNotMatch(code, /surcharge|card fee|processing fee|extra for card|more by card/i, file);
    }
  });
});

describe("the discount codes stay on the server", () => {
  test("nothing the review and confirmation screens import reaches them", () => {
    const root = resolve(new URL("..", import.meta.url).pathname);
    const seen = new Set<string>();
    const queue = ["features/PayChoice.tsx", "features/PayInPersonCards.tsx", "lib/pay-less.ts", "lib/payment-ceiling.ts"].map(
      (file) => resolve(root, file)
    );
    while (queue.length) {
      const file = queue.pop()!;
      if (seen.has(file)) continue;
      seen.add(file);
      const source = readFileSync(file, "utf8");
      for (const [, spec] of source.matchAll(/^(?:import|export)(?! type)[^;]*?from "(\.[^"]+)"/gm)) {
        const target = resolve(dirname(file), spec);
        const found = [`${target}.ts`, `${target}.tsx`].find(existsSync);
        if (found) queue.push(found);
      }
    }
    assert.ok(seen.size > 4, "the walk found the imports");
    assert.deepEqual([...seen].filter((file) => /discount-codes|auto-bill/.test(file)), []);
  });
});
