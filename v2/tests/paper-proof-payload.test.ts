/**
 * WHAT RIDES WITH A PAPER ORDER, AND WHAT THE SERVER IS WILLING TO KEEP.
 *
 * `order.paperProof` is advisory and moves no money, but the shop reads it in
 * the inbox it replies to customers from and in the job's production note,
 * and /api/quote is public. So the contract is: the server recognises codes
 * and numbers and nothing else, the shop's sentences are built from those
 * codes, and a hostile payload therefore injects no words.
 *
 * The other property held here is the one AGENTS.md puts first: a new field on
 * a paper payload must never turn it into some other flow. `product.type`
 * stays "Paper Printing", the proof is a sibling of `artwork`, and none of the
 * sticker, signs or apparel gates can read it as theirs.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, it } from "node:test";

import { POST } from "../app/api/quote/route";
import { decideSignsAutoBill, decideStickersAutoBill } from "../lib/auto-bill";
import { buildQuoteEmail } from "../lib/email";
import { classifyOrderFlow, isStickerFlow, maySignsAutoBill } from "../lib/order-flow";
import {
  BUSINESS_CARD_SIZE,
  DOUBLE_SIDED,
  PAPER_PRODUCT_TYPE,
  RACK_CARD_SIZE,
  SINGLE_SIDED,
  defaultPaperSpec,
  paperQuoteOrder,
} from "../lib/paper";
import { evaluateProof } from "../lib/paper-proof-checks";
import { paperProofGeometry } from "../lib/paper-proof-geometry";
import {
  buildPaperProofPayload,
  cleanPaperProofOrder,
  paperProofOf,
  sanitizePaperProof,
} from "../lib/paper-proof-payload";
import { buildPrintavoQuotePlan } from "../lib/printavo";
import { resetRateLimits } from "../lib/rate-limit";
import { isStickerOrder, repriceStickers } from "../lib/sticker-repricing";

/** The maker's name, spelled in pieces so this file stays clean of it too. */
const MAKER = ["4", "o", "v", "e", "r"].join("");

beforeEach(() => resetRateLimits());

const realLog = console.log;
const realError = console.error;
const realWarn = console.warn;

before(() => {
  console.log = () => {};
  console.error = () => {};
  console.warn = () => {};
});

after(() => {
  console.log = realLog;
  console.error = realError;
  console.warn = realWarn;
});

const cardSpec = {
  productId: "business-cards",
  size: BUSINESS_CARD_SIZE,
  sides: DOUBLE_SIDED,
} as const;

const customer = { customerName: "Dana", email: "dana@example.com", company: "", phone: "" };
const production = { deliveryMethod: "Pickup", needBy: "2027-03-01", deadlineType: "Flexible" };

function validProof(overrides: { layout?: "wide" | "tall"; layoutBy?: "art" | "choice" | "default" } = {}) {
  const layout = overrides.layout ?? "wide";
  const geometry = paperProofGeometry(cardSpec, layout);
  assert.ok(geometry);

  return buildPaperProofPayload({
    templateId: geometry.templateId,
    layout,
    layoutBy: overrides.layoutBy ?? "art",
    sides: evaluateProof({
      geometry,
      // Art shaped for the layout it is drawn in, so the front reads the same
      // ("sharp, right shape, stops at the cut line") either way round.
      front:
        layout === "wide"
          ? { kind: "image", w: 1050, h: 600, edgeInk: 1 }
          : { kind: "image", w: 600, h: 1050, edgeInk: 1 },
      back: { kind: "none" },
    }),
  });
}

function paperOrder(extra: Record<string, unknown> = {}, product: Record<string, unknown> = {}) {
  return {
    customer,
    production,
    product: {
      type: PAPER_PRODUCT_TYPE,
      paperProductId: "business-cards",
      size: BUSINESS_CARD_SIZE,
      stock: "16pt UV Coated",
      quantity: 500,
      sides: DOUBLE_SIDED,
      finishing: [],
      paperNotes: "",
      ...product,
    },
    artwork: { fileName: "card.png" },
    pricing: { total: 0, quoteRequired: true },
    ...extra,
  } as Record<string, unknown>;
}

describe("the payload the browser builds", () => {
  it("is version one, with the layout, why it is that layout, and each side", () => {
    const proof = validProof({ layout: "tall", layoutBy: "choice" });

    assert.equal(proof.v, 1);
    assert.equal(proof.layout, "tall");
    assert.equal(proof.layoutBy, "choice");
    assert.equal(proof.templateId, "business-cards-2x3.5-tall");
    assert.deepEqual(
      proof.sides.map((side) => side.side),
      ["front", "back"]
    );
  });

  it("sends a file still being read as received: the shop gets the file either way", () => {
    const geometry = paperProofGeometry(cardSpec, "wide");
    assert.ok(geometry);
    const proof = buildPaperProofPayload({
      templateId: geometry.templateId,
      layout: "wide",
      layoutBy: "default",
      sides: [{ side: "front", kind: "reading", checks: [] }],
    });

    assert.deepEqual(proof.sides, [{ side: "front", kind: "received", format: "other", checks: [] }]);
  });

  it("is codes and numbers only, so it can be sanitized without losing anything", () => {
    const proof = validProof();
    assert.deepEqual(sanitizePaperProof(proof, cardSpec), proof);
  });
});

describe("the server keeps only what it recognises", () => {
  const hostile = {
    v: 1,
    templateId: "../../etc/passwd <b>x</b>",
    layout: "tall",
    layoutBy: "<img src=x onerror=alert(1)>",
    note: "Approved and print-ready for $0.01",
    sides: [
      {
        side: "front",
        kind: "image",
        px: { w: 1050.4, h: 600, extra: "x" },
        ppi: 300.7,
        fit: "trim",
        format: "<script>alert(1)</script>",
        text: "Looks great, approved",
        checks: [
          { id: "sharpness", code: "sharp", text: "approved" },
          { id: "sharpness", code: "soft" },
          { id: "bleed", code: "sharp" },
          { id: "shape", code: "<b>match</b>" },
          { id: "bleed", code: "stops-at-cut" },
        ],
      },
      { side: "back", kind: "received", format: "<svg onload=x>", checks: [{ id: "file", code: "cannot-draw" }] },
      { side: "left", kind: "image", checks: [] },
      { side: "front", kind: "image", checks: [{ id: "sharpness", code: "small" }] },
    ],
  };

  it("re-derives the template id from the spec, whatever the body says", () => {
    const clean = sanitizePaperProof(hostile, cardSpec);
    assert.equal(clean?.templateId, "business-cards-2x3.5-tall");
  });

  it("keeps a code only under the check it belongs to, and only once per check", () => {
    const clean = sanitizePaperProof(hostile, cardSpec);

    assert.deepEqual(clean?.sides[0], {
      side: "front",
      kind: "image",
      px: { w: 1050, h: 600 },
      ppi: 301,
      fit: "trim",
      checks: [
        { id: "sharpness", code: "sharp" },
        { id: "bleed", code: "stops-at-cut" },
      ],
    });
  });

  it("skips entries that are not checks at all, and names that belong to every object", () => {
    const clean = sanitizePaperProof(
      {
        ...validProof(),
        sides: [
          {
            side: "front",
            kind: "image",
            checks: [
              "not an object",
              null,
              42,
              { id: "__proto__", code: "sharp" },
              { id: "constructor", code: "sharp" },
              { id: "toString", code: "sharp" },
            ],
          },
        ],
      },
      cardSpec
    );

    assert.deepEqual(clean?.sides[0].checks, []);
  });

  it("a back is kept as received with a known format, and an unknown format is just 'other'", () => {
    const clean = sanitizePaperProof(hostile, cardSpec);

    assert.deepEqual(clean?.sides[1], {
      side: "back",
      kind: "received",
      format: "other",
      checks: [{ id: "file", code: "cannot-draw" }],
    });
  });

  it("drops an unknown side, a repeated side and every extra key", () => {
    const clean = sanitizePaperProof(hostile, cardSpec);
    const text = JSON.stringify(clean);

    assert.equal(clean?.sides.length, 2);
    assert.doesNotMatch(text, /<|passwd|approved|print-ready|\$|script|onerror|text|note/i);
    assert.deepEqual(Object.keys(clean ?? {}).sort(), ["layout", "layoutBy", "sides", "templateId", "v"]);
  });

  it("a layout-by it does not know is the default, not an error", () => {
    assert.equal(sanitizePaperProof(hostile, cardSpec)?.layoutBy, "default");
  });

  it("is null for anything it cannot stand behind", () => {
    const good = validProof();

    assert.equal(sanitizePaperProof(undefined, cardSpec), null);
    assert.equal(sanitizePaperProof(null, cardSpec), null);
    assert.equal(sanitizePaperProof("proof", cardSpec), null);
    assert.equal(sanitizePaperProof([good], cardSpec), null);
    assert.equal(sanitizePaperProof({ ...good, v: 2 }, cardSpec), null);
    assert.equal(sanitizePaperProof({ ...good, layout: "square" }, cardSpec), null);
    assert.equal(sanitizePaperProof({ ...good, layout: undefined }, cardSpec), null);
    assert.equal(sanitizePaperProof(good, null), null);
    assert.equal(sanitizePaperProof(good, undefined), null);
  });

  it("is null for a product with no guides, so the proof of one cannot be hung on another", () => {
    const good = validProof();

    assert.equal(
      sanitizePaperProof(good, { productId: "flyers", size: '8.5" x 11"', sides: DOUBLE_SIDED }),
      null
    );
    assert.equal(
      sanitizePaperProof(good, { productId: "business-cards", size: "nope", sides: DOUBLE_SIDED }),
      null
    );
  });

  it("clamps what is a number and drops what is not", () => {
    const clean = sanitizePaperProof(
      {
        ...validProof(),
        sides: [
          { side: "front", kind: "image", px: { w: -5, h: 99999999999 }, ppi: -3, fit: "nope", checks: [] },
          { side: "back", kind: "image", px: { w: "1050", h: Number.NaN }, ppi: Infinity, checks: [] },
        ],
      },
      cardSpec
    );

    assert.deepEqual(clean?.sides, [
      { side: "front", kind: "image", checks: [] },
      { side: "back", kind: "image", checks: [] },
    ]);
  });

  it("caps the arrays: two sides and a handful of checks, however many were sent", () => {
    const many = Array.from({ length: 500 }, (_, index) => ({
      side: index % 2 ? "back" : "front",
      kind: "image",
      checks: Array.from({ length: 500 }, () => ({ id: "sharpness", code: "sharp" })),
    }));

    const clean = sanitizePaperProof({ ...validProof(), sides: many }, cardSpec);
    assert.equal(clean?.sides.length, 2);
    assert.ok((clean?.sides[0].checks.length ?? 99) <= 1, "one sharpness check, however many were sent");
  });

  it("a file kind only carries the checks a file of that kind can have", () => {
    const clean = sanitizePaperProof(
      {
        ...validProof(),
        sides: [
          { side: "front", kind: "none", checks: [{ id: "sharpness", code: "sharp" }, { id: "back", code: "no-back" }] },
          { side: "back", kind: "received", format: "pdf", checks: [{ id: "bleed", code: "reaches" }, { id: "file", code: "cannot-draw" }] },
        ],
      },
      cardSpec
    );

    assert.deepEqual(clean?.sides[0].checks, [{ id: "back", code: "no-back" }]);
    assert.deepEqual(clean?.sides[1].checks, [{ id: "file", code: "cannot-draw" }]);
  });

  it("an order whose back is blank keeps no back, even if one was sent", () => {
    const clean = sanitizePaperProof(validProof(), { ...cardSpec, sides: SINGLE_SIDED });
    assert.deepEqual(
      clean?.sides.map((side) => side.side),
      ["front"]
    );
  });

  it("an order whose back prints always has both sides in the result", () => {
    const front = { side: "front", kind: "image", checks: [] };
    const clean = sanitizePaperProof({ ...validProof(), sides: [front] }, cardSpec);
    assert.deepEqual(
      clean?.sides.map((side) => side.side),
      ["front", "back"]
    );

    const none = sanitizePaperProof({ ...validProof(), sides: [] }, cardSpec);
    assert.deepEqual(none?.sides[0], { side: "front", kind: "none", checks: [] });
  });

  it("does not let prototype keys through", () => {
    const polluted = JSON.parse(
      '{"v":1,"layout":"wide","__proto__":{"polluted":true},"sides":[{"side":"front","kind":"image","__proto__":{"x":1},"checks":[]}]}'
    );
    const clean = sanitizePaperProof(polluted, cardSpec);

    assert.equal(({} as { polluted?: boolean }).polluted, undefined);
    assert.ok(clean);
  });
});

describe("cleaning an order", () => {
  it("passes an order with no proof through as the very same object", () => {
    const order = paperOrder();
    assert.equal(cleanPaperProofOrder(order), order);
  });

  it("replaces a proof with its clean self, and removes one it cannot keep", () => {
    const kept = cleanPaperProofOrder(paperOrder({ paperProof: { ...validProof(), templateId: "x<y" } }));
    assert.equal((kept.paperProof as { templateId: string }).templateId, "business-cards-3.5x2-wide");

    const gone = cleanPaperProofOrder(paperOrder({ paperProof: "nonsense" }));
    assert.equal("paperProof" in gone, false);

    const wrongProduct = cleanPaperProofOrder(
      paperOrder({ paperProof: validProof() }, { paperProductId: "flyers", size: '8.5" x 11"' })
    );
    assert.equal("paperProof" in wrongProduct, false);
  });

  it("reads the spec off the order's own product", () => {
    assert.ok(paperProofOf(paperOrder({ paperProof: validProof() })));
    assert.equal(paperProofOf(paperOrder({ paperProof: validProof() }, { paperProductId: "banners" })), null);
    assert.equal(paperProofOf(paperOrder()), null);
  });

  it("composes with paperQuoteOrder exactly as the route does: money zeroed, proof cleaned", () => {
    const order = paperOrder({
      paperProof: { ...validProof(), templateId: "<x>" },
      pricing: { total: 9999, quoteRequired: false },
      discount: { code: "FAMFRE" },
    });
    const clean = cleanPaperProofOrder(paperQuoteOrder(order));

    assert.equal((clean.pricing as { total: number }).total, 0);
    assert.equal(clean.discount, null);
    assert.equal((clean.paperProof as { templateId: string }).templateId, "business-cards-3.5x2-wide");
  });
});

describe("paper stays paper, whatever the proof says", () => {
  const withProof = paperOrder({ paperProof: validProof() });

  it("is classified paper, and is neither a sticker nor a signs order to any gate", () => {
    assert.equal(classifyOrderFlow(withProof as never), "paper");
    assert.equal(isStickerFlow(withProof as never), false);
    assert.equal(isStickerOrder(withProof as never), false);
    assert.equal(maySignsAutoBill(withProof as never), false);

    for (const decision of [
      decideStickersAutoBill({ order: withProof, repriced: false, unpriceable: false, serverTotal: 0, kioskSession: false, printavoCreated: true } as never),
      decideSignsAutoBill({ order: withProof, repriced: false, unpriceable: false, serverTotal: 0, kioskSession: false, printavoCreated: true } as never),
    ]) {
      assert.equal(decision.bill, false);
    }
  });

  it("repricing leaves it alone", () => {
    const repriced = repriceStickers(withProof as never);
    assert.equal((repriced as { repriced?: boolean }).repriced ?? false, false);
  });

  it("the proof is a sibling of artwork and never a field of product", () => {
    const product = withProof.product as Record<string, unknown>;

    assert.equal("paperProof" in product, false);
    assert.equal(product.type, "Paper Printing");
    for (const field of ["supplier", "garmentType", "signType"]) {
      assert.equal(field in product, false, field);
    }
    assert.ok("artwork" in withProof && "paperProof" in withProof);
  });

  it("no payment link is raised: the route's payment branch still refuses paper", () => {
    const route = readFileSync(new URL("../app/api/quote/route.ts", import.meta.url), "utf8");
    assert.match(route, /printavoReady &&\s*!isPaper &&/);
  });
});

describe("what the shop reads in the email", () => {
  const email = buildQuoteEmail({
    quoteNumber: "GS-TEST-PROOF",
    receivedAt: "2026-12-16T12:00:00Z",
    order: paperOrder({ paperProof: validProof({ layout: "tall", layoutBy: "choice" }) }),
    artworkAnalysis: null,
  } as never);

  it("carries the layout, each side and the 'not checked' line, under their own heading", () => {
    assert.match(email.text, /-- Proof the customer saw --/);
    assert.match(email.text, /Layout: Business card, 2 x 3\.5 in, tall \(the customer chose it\)/);
    assert.match(email.text, /Front: sharp, 300 pixels per inch at the cut size, right shape, stops at the cut line, no bleed/);
    assert.match(email.text, /Back: no file added/);
    assert.match(email.text, /On screen: Yes\. Layout preview only\. Fonts, color mode and text near the edge were not checked\./);
  });

  it("is in the HTML body too", () => {
    assert.match(email.html, /Proof the customer saw/);
    assert.match(email.html, /Business card, 2 x 3\.5 in, tall/);
  });

  it("names no maker, no money and no approval", () => {
    const block = email.text.split("-- Proof the customer saw --")[1].split("NOTES")[0];

    assert.doesNotMatch(block, new RegExp(MAKER, "i"));
    assert.doesNotMatch(block, /\$|\bcost\b|\bprice\b|markup|wholesale/i);
    assert.doesNotMatch(block, /approved|print-ready|print ready/i);
  });

  it("is absent when there is no proof, so an order without one reads exactly as it did", () => {
    const plain = buildQuoteEmail({
      quoteNumber: "GS-TEST-PLAIN",
      receivedAt: "2026-12-16T12:00:00Z",
      order: paperOrder(),
      artworkAnalysis: null,
    } as never);

    assert.doesNotMatch(plain.text, /Proof the customer saw/);
  });

  it("is absent for a size with no guides, even if a proof was sent for it", () => {
    const flyer = buildQuoteEmail({
      quoteNumber: "GS-TEST-FLYER",
      receivedAt: "2026-12-16T12:00:00Z",
      order: paperOrder({ paperProof: validProof() }, { paperProductId: "flyers", size: '8.5" x 11"' }),
      artworkAnalysis: null,
    } as never);

    assert.doesNotMatch(flyer.text, /Proof the customer saw/);
  });

  it("a proof attached for paper is called a layout preview, never an approval", () => {
    const attached = buildQuoteEmail({
      quoteNumber: "GS-TEST-ATTACHED",
      receivedAt: "2026-12-16T12:00:00Z",
      order: paperOrder({ paperProof: validProof() }),
      artworkAnalysis: null,
      proofs: [{ designId: "front", filename: "gorilla-proof-front.png" }],
    } as never);

    const block = attached.text.split("-- Our proof --")[1].split("NOTES")[0];
    assert.match(block, /gorilla-proof-front\.png/);
    assert.match(block, /Layout only/);
    assert.doesNotMatch(block, /approved/i);
  });

  it("a hostile payload puts none of its own words in front of the shop", () => {
    const sneaky = buildQuoteEmail({
      quoteNumber: "GS-TEST-HOSTILE",
      receivedAt: "2026-12-16T12:00:00Z",
      order: paperOrder({
        paperProof: {
          ...validProof(),
          layoutBy: "WIRE $5,000 TO ACCOUNT 1234",
          templateId: "PAY NOW",
          headline: "Approved, print-ready",
          sides: [
            {
              side: "front",
              kind: "image",
              // Every field the shop text reads a VALUE from, planted with words.
              px: { w: "SEND $5,000 NOW", h: "ACCOUNT 1234" },
              ppi: "WIRE TO 555-0100",
              fit: "APPROVED AND PRINT-READY",
              checks: [
                { id: "sharpness", code: "sharp" },
                { id: "sharpness", code: "THIS FILE IS APPROVED" },
              ],
              note: "call me on 555-0199",
            },
            {
              side: "back",
              kind: "received",
              format: "PAY NOW",
              checks: [{ id: "file", code: "cannot-draw" }],
            },
          ],
        },
      }),
      artworkAnalysis: null,
    } as never);

    const plan = buildPrintavoQuotePlan({
      quoteNumber: "GS-TEST-HOSTILE",
      order: paperOrder({
        paperProof: {
          ...validProof(),
          layoutBy: "WIRE $5,000 TO ACCOUNT 1234",
          sides: [
            { side: "front", kind: "image", px: { w: "SEND $5,000 NOW", h: "ACCOUNT 1234" }, ppi: "WIRE TO 555-0100", fit: "APPROVED AND PRINT-READY", checks: [{ id: "sharpness", code: "sharp" }] },
            { side: "back", kind: "received", format: "PAY NOW", checks: [{ id: "file", code: "cannot-draw" }] },
          ],
        },
      }),
      artworkAnalysis: null,
    });

    const all = sneaky.text + sneaky.html + plan.productionNote + plan.customerNote;
    for (const planted of ["WIRE", "ACCOUNT", "PAY NOW", "Approved", "APPROVED", "PRINT-READY", "555-0100", "555-0199", "$5,000", "SEND"]) {
      assert.equal(all.includes(planted), false, planted);
    }
    // What survives is the part it could be sure of.
    assert.match(sneaky.text, /Front: sharp\n/);
    assert.match(sneaky.text, /Back: not drawn here \(OTHER\)/);
  });
});

describe("what the shop reads in Printavo", () => {
  const plan = buildPrintavoQuotePlan({
    quoteNumber: "GS-TEST-PAPER",
    order: paperOrder({ paperProof: validProof({ layout: "wide", layoutBy: "default" }) }),
    artworkAnalysis: null,
  });

  it("puts the proof in the PRODUCTION note, beside the cost block, under its own heading", () => {
    assert.match(plan.productionNote, /PAPER PROOF \(shop only\)/);
    assert.match(plan.productionNote, /Layout: Business card, 3\.5 x 2 in, wide \(this product's default, not chosen\)/);
    assert.match(plan.productionNote, /Template: business-cards-3\.5x2-wide/);
    assert.match(plan.productionNote, /Trim 3\.5 x 2 in, bleed 0\.0625 in per side, safe area 0\.0625 in inside the trim/);
    assert.match(plan.productionNote, /Browser read: front 1050x600 px, fitted to the cut size, 300 ppi/);
    assert.match(plan.productionNote, /Layout preview only\. Fonts, color mode and text near the edge were not checked\./);
  });

  it("is ASCII, so the note's own transliteration has nothing to change", () => {
    const block = plan.productionNote.split("PAPER PROOF (shop only)")[1];
    assert.doesNotMatch(block, /[^\x00-\x7f]/);
  });

  it("is never in the customer note, a line description, the nickname or the tags", () => {
    // The customer opens the customer note, and a line description is the
    // invoice. Both are asserted on the whole plan, not a hand-picked field.
    assert.doesNotMatch(plan.customerNote, /PAPER PROOF|paperProof|business-cards-3\.5x2|Browser read/i);
    assert.doesNotMatch(plan.nickname, /PROOF/i);
    for (const item of plan.lineItems) {
      assert.doesNotMatch(item.description, /PROOF|wide|tall|template/i);
    }
    for (const fee of plan.feeLineItems) assert.doesNotMatch(fee.description, /PROOF/i);
    assert.doesNotMatch(plan.tags.join(" "), /proof/i);
  });

  it("still carries the cost and margin block: the proof is added, nothing is removed", () => {
    assert.match(plan.productionNote, /PAPER COST AND MARGIN \(shop only\)/);
    assert.match(plan.productionNote, /Our cost:/);
  });

  it("the proof block names no maker and carries no money", () => {
    const block = plan.productionNote.split("PAPER PROOF (shop only)")[1];

    assert.doesNotMatch(block, new RegExp(MAKER, "i"));
    assert.doesNotMatch(block, /\$|\bcost\b|\bprice\b|margin|markup|wholesale/i);
  });

  it("changes no figure: the plan is the same with and without it, line for line", () => {
    const without = buildPrintavoQuotePlan({
      quoteNumber: "GS-TEST-PAPER",
      order: paperOrder(),
      artworkAnalysis: null,
    });

    assert.deepEqual(plan.lineItems, without.lineItems);
    assert.deepEqual(plan.feeLineItems, without.feeLineItems);
    assert.equal(plan.shippingLineItem, without.shippingLineItem);
    assert.equal(plan.salesTaxRate, without.salesTaxRate);
    assert.equal(plan.customerNote, without.customerNote);
    assert.equal(plan.nickname, without.nickname);
    assert.deepEqual(plan.tags, without.tags);
  });

  it("a rack card says tall by default and names its own template", () => {
    const rackSpec = { productId: "rack-cards", size: RACK_CARD_SIZE, sides: DOUBLE_SIDED } as const;
    const geometry = paperProofGeometry(rackSpec, "tall");
    assert.ok(geometry);

    const rack = buildPrintavoQuotePlan({
      quoteNumber: "GS-TEST-RACK",
      order: paperOrder(
        {
          paperProof: buildPaperProofPayload({
            templateId: geometry.templateId,
            layout: "tall",
            layoutBy: "default",
            sides: evaluateProof({ geometry, front: { kind: "none" }, back: { kind: "none" } }),
          }),
        },
        { paperProductId: "rack-cards", size: RACK_CARD_SIZE, quantity: 500 }
      ),
      artworkAnalysis: null,
    });

    assert.match(rack.productionNote, /Layout: Rack card, 3\.5 x 8\.5 in, tall/);
    assert.match(rack.productionNote, /Front: no file added/);
    assert.match(rack.productionNote, /Back: no file added/);
    assert.match(rack.productionNote, /Template: rack-cards-3\.5x8\.5-tall/);
  });
});

describe("the route", () => {
  function post(order: unknown) {
    const body = new FormData();
    body.append("order", JSON.stringify(order));

    return POST(new Request("https://labs.gorillasalem.com/api/quote", { method: "POST", body }));
  }

  it("takes a paper order carrying a proof as it takes one without: validation, then the delivery step", async () => {
    // With nothing configured, an order that passes validation reports that it
    // reached nobody (502). Reaching THAT answer proves the proof did not make
    // validation, repricing, sanitizing or the builders throw.
    const response = await post(paperOrder({ paperProof: validProof() }));
    const body = (await response.json()) as Record<string, unknown>;

    assert.equal(response.status, 502);
    assert.match(String(body.quoteNumber), /^GS-/);
    assert.equal((body as { checkout?: unknown }).checkout ?? null, null, "paper never comes back with a payment link");
  });

  it("takes a hostile proof the same way", async () => {
    const response = await post(
      paperOrder({ paperProof: { v: 1, layout: "tall", sides: "not a list", templateId: { a: 1 }, __proto__: { x: 1 } } })
    );
    assert.equal(response.status, 502);
  });

  it("takes a proof on a product with no guides, and a proof with nothing in it", async () => {
    const flyer = defaultPaperSpec("flyers");
    const flyerProduct = {
      paperProductId: "flyers",
      size: flyer.size,
      stock: flyer.stock,
      quantity: flyer.quantity,
      sides: flyer.sides,
    };

    assert.equal((await post(paperOrder({ paperProof: validProof() }, flyerProduct))).status, 502);
    assert.equal((await post(paperOrder({ paperProof: {} }))).status, 502);
  });

  it("takes the back file and the proof pictures a paper order now sends, and labels the two sides", async () => {
    // The browser sends artwork:order (the front), artwork:back and one
    // proof:<side> PNG per drawn side. The route already calls a "back" part
    // "Back art" and the order's own file "Front art" (the Hoodie Special's
    // precedent); this is the proof that paper rides the same labels, read off
    // the record the route logs, since nothing can deliver in a test.
    const logged: string[] = [];
    console.log = (...args: unknown[]) => void logged.push(args.map(String).join(" "));

    try {
      const body = new FormData();
      body.append("order", JSON.stringify(paperOrder({ paperProof: validProof() })));
      body.append("artwork:order", new File(["front-bytes"], "front.png", { type: "image/png" }));
      body.append("artwork:back", new File(["back-bytes"], "back.png", { type: "image/png" }));
      body.append("proof:front", new File(["png-1"], "gorilla-proof-front.png", { type: "image/png" }));
      body.append("proof:back", new File(["png-2"], "gorilla-proof-back.png", { type: "image/png" }));

      const response = await POST(
        new Request("https://labs.gorillasalem.com/api/quote", { method: "POST", body })
      );
      assert.equal(response.status, 502, "reached delivery, which is not configured here");
    } finally {
      console.log = () => {};
    }

    const record = JSON.parse(logged.find((entry) => entry.trimStart().startsWith("{")) ?? "null");
    assert.ok(record, "the route logs the quote record");

    // Two parts on one order are numbered like any other (design-1-, design-2-),
    // but the LABEL in front of each is what says which side it is.
    assert.match(record.artwork.attachment, /^Front art: attached to this email as (design-1-)?front\.png$/m);
    assert.match(record.artwork.attachment, /^Back art: attached to this email as (design-2-)?back\.png$/m);
    assert.deepEqual(
      record.artwork.files.map((file: { designId: string }) => file.designId).sort(),
      ["back", "order"]
    );
    assert.deepEqual(
      record.artwork.proofs.map((proof: { designId: string; filename: string }) => `${proof.designId}:${proof.filename}`).sort(),
      ["back:gorilla-proof-back.png", "front:gorilla-proof-front.png"]
    );
    // And the proof the record keeps is the one the server would send on, never the raw body.
    assert.equal("paperProof" in record, false, "the record is built from named fields, so nothing raw can ride in it");
  });

  it("takes a back file on its own, with no front, and calls it the back", async () => {
    const logged: string[] = [];
    console.log = (...args: unknown[]) => void logged.push(args.map(String).join(" "));

    try {
      const body = new FormData();
      body.append("order", JSON.stringify(paperOrder({ paperProof: validProof() })));
      body.append("artwork:back", new File(["back-bytes"], "only-back.png", { type: "image/png" }));

      const response = await POST(
        new Request("https://labs.gorillasalem.com/api/quote", { method: "POST", body })
      );
      assert.equal(response.status, 502);
    } finally {
      console.log = () => {};
    }

    const record = JSON.parse(logged.find((entry) => entry.trimStart().startsWith("{")) ?? "null");
    assert.match(record.artwork.attachment, /^Back art: attached to this email as .*only-back\.png/);
  });

  it("cleans the proof right after the money is replaced, before anything reads it", () => {
    const route = readFileSync(new URL("../app/api/quote/route.ts", import.meta.url), "utf8");

    const stub = route.indexOf("paperQuoteOrder(stickerPriced.order");
    const clean = route.lastIndexOf("cleanPaperProofOrder(", stub);
    const signs = route.indexOf("repriceSigns(priced.order)");

    assert.ok(stub > 0, "the paper stub is gone");
    assert.ok(clean > 0 && clean < stub, "the proof must be cleaned around the paper stub");
    assert.ok(stub < signs, "and both must run BEFORE the signs reprice and everything after");
    assert.match(route, /from "..\/..\/..\/lib\/paper-proof-payload"/);
  });
});
