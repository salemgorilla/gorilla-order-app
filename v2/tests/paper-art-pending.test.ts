/**
 * ORDERS WAITING ON ART, FLAGGED WHERE THE SHOP LOOKS FIRST.
 *
 * Gabe, 2026-12-16: a customer may say a side's art is still to come (by email,
 * later, or as another file type or size), and the shop must see that at a
 * glance, not by opening each order. So the shop email's SUBJECT says
 * ART PENDING and the Printavo quote carries the tag #ArtPending.
 *
 * The properties held here:
 *   - the flag is ONE function (lib/paper-art-pending.ts), asked by both
 *     builders, over the SANITISED proof, so the two cannot disagree and a
 *     hostile payload cannot raise it;
 *   - it is raised for a promise the customer made, and for nothing else: not
 *     for a side with a file, not for "Upload it here", and not for an order
 *     with no file and no choice at all;
 *   - the marker is ours; and the rest of the subject, the nickname, the
 *     customer note and every line description are exactly what they were.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { buildQuoteEmail } from "../lib/email";
import { BUSINESS_CARD_SIZE, DOUBLE_SIDED, PAPER_PRODUCT_TYPE, defaultPaperSpec } from "../lib/paper";
import { ART_PENDING_MARKER, ART_PENDING_TAG, isArtPending } from "../lib/paper-art-pending";
import { evaluateProof, PROOF_DELIVERIES, type ProofDelivery, type ProofSideRead } from "../lib/paper-proof-checks";
import { paperProofGeometry } from "../lib/paper-proof-geometry";
import { buildPaperProofPayload } from "../lib/paper-proof-payload";
import { buildPrintavoQuotePlan } from "../lib/printavo";

/** The maker's name, spelled in pieces so this file stays clean of it too. */
const MAKER = ["4", "o", "v", "e", "r"].join("");

const cardSpec = { productId: "business-cards", size: BUSINESS_CARD_SIZE, sides: DOUBLE_SIDED } as const;

const FILE: ProofSideRead = { kind: "image", w: 1088, h: 638, edgeInk: 1 };
const NONE: ProofSideRead = { kind: "none" };

/** A proof for a business card: what each side holds, and what was said about a side with none. */
function proofOf(
  front: ProofSideRead,
  back: ProofSideRead,
  delivery: Partial<Record<"front" | "back", ProofDelivery>> = {}
) {
  const geometry = paperProofGeometry(cardSpec, "wide");
  assert.ok(geometry);

  return buildPaperProofPayload({
    templateId: geometry.templateId,
    layout: "wide",
    layoutBy: "default",
    sides: evaluateProof({ geometry, front, back, delivery }),
  });
}

function paperOrder(paperProof: unknown, extra: Record<string, unknown> = {}, product: Record<string, unknown> = {}) {
  return {
    customer: { customerName: "Dana", email: "dana@example.com", company: "", phone: "" },
    production: { deliveryMethod: "Pickup", needBy: "2027-03-01", deadlineType: "Flexible" },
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
    ...(paperProof === undefined ? {} : { paperProof }),
    pricing: { total: 0, quoteRequired: true },
    ...extra,
  } as Record<string, unknown>;
}

const subjectOf = (order: Record<string, unknown>, kiosk?: { mode: "staff"; staffName: string }) =>
  buildQuoteEmail({
    quoteNumber: "GS-TEST-PENDING",
    receivedAt: "2026-12-16T12:00:00Z",
    order,
    artworkAnalysis: null,
    // The route hands the counter session to the email as its own argument,
    // and to Printavo on the order.
    ...(kiosk ? { kiosk } : {}),
  } as never).subject;

const planOf = (order: Record<string, unknown>) =>
  buildPrintavoQuotePlan({ quoteNumber: "GS-TEST-PENDING", order, artworkAnalysis: null });

const PLAIN = "NEED TO QUOTE — GS-TEST-PENDING — 500 Business Cards — NEED BY Mar 1";
const PENDING = "NEED TO QUOTE — ART PENDING — GS-TEST-PENDING — 500 Business Cards — NEED BY Mar 1";

describe("what the two flags look like", () => {
  it("the marker and the tag are these exact strings", () => {
    assert.equal(ART_PENDING_MARKER, "ART PENDING");
    assert.equal(ART_PENDING_TAG, "#ArtPending");
  });

  it("the tag is named like every other tag the app sends: ASCII, one CamelCase word, led by #", () => {
    assert.match(ART_PENDING_TAG, /^#[A-Z][A-Za-z]+$/);
    assert.match(ART_PENDING_TAG, /^[\x20-\x7e]+$/);
  });

  it("an order with nothing pending reads exactly as it always did", () => {
    assert.equal(subjectOf(paperOrder(proofOf(FILE, FILE))), PLAIN);
  });

  it("an order with art pending says so right after NEED TO QUOTE, and keeps every other part", () => {
    assert.equal(subjectOf(paperOrder(proofOf(FILE, NONE, { back: "later" }))), PENDING);
  });

  it("the tag sits beside the existing tags, after #NeedsPricing and before #Upsell", () => {
    const pending = paperOrder(proofOf(FILE, NONE, { back: "email" }));
    assert.deepEqual(planOf(pending).tags, ["#GorillaOrder", "#Paper", "#WebQuote", "#Unconfirmed", "#NeedsPricing", "#ArtPending"]);

    const withAddOn = paperOrder(proofOf(FILE, NONE, { back: "email" }), { addOnsNote: "also a banner" });
    assert.deepEqual(planOf(withAddOn).tags, ["#GorillaOrder", "#Paper", "#WebQuote", "#Unconfirmed", "#NeedsPricing", "#ArtPending", "#Upsell"]);
  });
});

describe("each of the three ways of sending it later raises both flags", () => {
  for (const delivery of ["email", "later", "other"] as const) {
    it(`${delivery}: the subject says ART PENDING and the quote carries #ArtPending`, () => {
      const order = paperOrder(proofOf(FILE, NONE, { back: delivery }));

      assert.equal(subjectOf(order), PENDING);
      assert.ok(planOf(order).tags.includes("#ArtPending"));
    });

    it(`${delivery}: on the front, with nothing on either side`, () => {
      const order = paperOrder(proofOf(NONE, NONE, { front: delivery }));

      assert.equal(subjectOf(order), PENDING);
      assert.ok(planOf(order).tags.includes("#ArtPending"));
    });
  }

  it("a front with a file and a back marked later is pending", () => {
    const order = paperOrder(proofOf(FILE, NONE, { back: "later" }));

    assert.match(subjectOf(order), /ART PENDING/);
    assert.ok(planOf(order).tags.includes("#ArtPending"));
  });

  it("a file in the front's place and a choice for the back: both sides are on the proof, only one is waiting", () => {
    const proof = proofOf(FILE, NONE, { back: "later" });

    assert.deepEqual(proof.sides.map((side) => [side.side, side.kind, side.delivery]), [["front", "image", undefined], ["back", "none", "later"]]);
    assert.equal(isArtPending(proof), true);
  });

  it("the front sent one way and the back another is still one flag, not two", () => {
    const order = paperOrder(proofOf(NONE, NONE, { front: "email", back: "other" }));

    assert.equal(subjectOf(order).split("ART PENDING").length - 1, 1);
    assert.equal(planOf(order).tags.filter((tag) => tag === "#ArtPending").length, 1);
  });
});

describe("and nothing else does", () => {
  it("every side has a file: neither flag", () => {
    const order = paperOrder(proofOf(FILE, FILE));

    assert.equal(subjectOf(order), PLAIN);
    assert.equal(planOf(order).tags.includes("#ArtPending"), false);
  });

  it("the sides are on 'Upload it here': neither flag", () => {
    for (const order of [
      paperOrder(proofOf(FILE, NONE, { back: "upload" })),
      paperOrder(proofOf(NONE, NONE, { front: "upload", back: "upload" })),
      paperOrder(proofOf(FILE, NONE)),
    ]) {
      assert.equal(subjectOf(order), PLAIN);
      assert.equal(planOf(order).tags.includes("#ArtPending"), false);
    }
  });

  it("no file and no choice at all: neither flag, because nothing was promised", () => {
    // Artwork is optional for paper. An order with nothing on it is not an
    // order that said art is coming.
    const order = paperOrder(proofOf(NONE, NONE));

    assert.equal(subjectOf(order), PLAIN);
    assert.equal(planOf(order).tags.includes("#ArtPending"), false);
  });

  it("an order with no proof at all (an older tab, a size with no guides): neither flag", () => {
    const order = paperOrder(undefined);

    assert.equal(subjectOf(order), PLAIN);
    assert.equal(planOf(order).tags.includes("#ArtPending"), false);
  });

  it("a file that is only a PDF or still being read is a file, not a promise", () => {
    for (const read of [{ kind: "received", format: "pdf" } as const, { kind: "reading" } as const]) {
      const order = paperOrder(proofOf(read, NONE, { front: "email" }));
      // The choice means nothing on a side with a file, and is not kept.
      assert.equal(subjectOf(order), PLAIN, read.kind);
    }
  });

  it("a single-sided order with its one file: neither flag", () => {
    const order = paperOrder(proofOf(FILE, NONE), {}, { sides: "Single-sided" });

    assert.equal(subjectOf(order), PLAIN);
    assert.equal(planOf(order).tags.includes("#ArtPending"), false);
  });
});

describe("one function, over the sanitised proof, so a hostile payload cannot raise it", () => {
  const hostileSides = (side: Record<string, unknown>) =>
    paperOrder({ v: 1, layout: "wide", layoutBy: "art", sides: [{ side: "front", kind: "image", checks: [] }, side] });

  it("an unknown word is no flag", () => {
    for (const planted of ["EMAIL", "Email ", "mail", "pending", "ART PENDING", "<b>later</b>", "", 7, null, ["email"], { a: 1 }]) {
      const order = hostileSides({ side: "back", kind: "none", delivery: planted, checks: [] });

      assert.equal(subjectOf(order), PLAIN, String(planted));
      assert.equal(planOf(order).tags.includes("#ArtPending"), false, String(planted));
    }
  });

  it("a choice on a side that has a file is no flag (the sanitiser does not keep it there)", () => {
    for (const kind of ["image", "received"]) {
      const order = paperOrder({
        v: 1,
        layout: "wide",
        layoutBy: "art",
        sides: [
          { side: "front", kind, format: "pdf", delivery: "email", checks: [] },
          { side: "back", kind, format: "pdf", delivery: "later", checks: [] },
        ],
      });

      assert.equal(subjectOf(order), PLAIN, kind);
      assert.equal(planOf(order).tags.includes("#ArtPending"), false, kind);
    }
  });

  it("a proof for a product with no guides is no flag, even with a real word in it", () => {
    const flyer = defaultPaperSpec("flyers");
    const order = paperOrder(
      { v: 1, layout: "wide", layoutBy: "art", sides: [{ side: "front", kind: "none", delivery: "email", checks: [] }] },
      {},
      { paperProductId: "flyers", size: flyer.size, stock: flyer.stock }
    );

    assert.doesNotMatch(subjectOf(order), /ART PENDING/);
    assert.equal(planOf(order).tags.includes("#ArtPending"), false);
  });

  it("a proof the server does not recognise is no flag", () => {
    for (const proof of [null, "pending", 7, [], { v: 2, layout: "wide", sides: [{ side: "front", kind: "none", delivery: "email" }] }, { v: 1, layout: "square", sides: [] }]) {
      const order = paperOrder(proof);

      assert.equal(subjectOf(order), PLAIN, JSON.stringify(proof));
      assert.equal(planOf(order).tags.includes("#ArtPending"), false, JSON.stringify(proof));
    }
  });

  it("another flow carrying a paper-shaped proof is no flag: the marker is for paper orders", () => {
    // A sticker or signs order that borrows a paper product id and a proof
    // must not acquire a paper marker. The builders only read the proof of an
    // order that classifies as paper.
    const real = proofOf(FILE, NONE, { back: "email" });

    for (const type of ["Custom Stickers", "Vinyl Banners", "T-Shirts & Apparel"]) {
      const order = paperOrder(real, { pricing: { total: 0, quoteRequired: true } }, { type });

      assert.doesNotMatch(subjectOf(order), /ART PENDING/, type);
      assert.equal(planOf(order).tags.includes("#ArtPending"), false, type);
    }
  });

  it("is a function of codes alone: the marker text never comes from the request", () => {
    const hostile = hostileSides({ side: "back", kind: "none", delivery: "WIRE $5,000 NOW", checks: [] });
    const subject = subjectOf(hostile);

    assert.equal(subject.includes("WIRE"), false);
    assert.equal(subject.includes("$"), false);
    // And a real choice with hostile words around it still yields only ours.
    const mixed = paperOrder({
      v: 1,
      layout: "wide",
      layoutBy: "WIRE $5,000",
      note: "ART PENDING — CALL 555-0100",
      sides: [{ side: "front", kind: "image", checks: [] }, { side: "back", kind: "none", delivery: "later", text: "PAY NOW", checks: [] }],
    });

    assert.equal(subjectOf(mixed), PENDING);
    assert.equal(planOf(mixed).tags.join(" ").includes("PAY"), false);
  });

  it("isArtPending itself reads only the code and the kind", () => {
    const side = (kind: string, delivery?: unknown) => ({ side: "back", kind, delivery, checks: [] }) as never;

    assert.equal(isArtPending(null), false);
    assert.equal(isArtPending(undefined), false);
    assert.equal(isArtPending({ sides: [] }), false);

    for (const delivery of PROOF_DELIVERIES) {
      assert.equal(isArtPending({ sides: [side("none", delivery)] }), delivery !== "upload", delivery);
      // A file on the side settles it, whatever the delivery says, even on a payload nobody cleaned.
      assert.equal(isArtPending({ sides: [side("image", delivery)] }), false, delivery);
      assert.equal(isArtPending({ sides: [side("received", delivery)] }), false, delivery);
      assert.equal(isArtPending({ sides: [side("reading", delivery)] }), false, delivery);
    }

    assert.equal(isArtPending({ sides: [side("none", "later"), side("none", undefined)] }), true);
    assert.equal(isArtPending({ sides: [side("none", undefined), side("none", "later")] }), true);
    assert.equal(isArtPending({ sides: [side("none", "nope")] }), false);
  });
});

describe("the rest of the order is exactly what it was", () => {
  const pending = paperOrder(proofOf(FILE, NONE, { back: "later" }));
  const settled = paperOrder(proofOf(FILE, FILE));

  it("the subject differs only by the marker: NEED TO QUOTE, the number, the product and quantity and the date are all there", () => {
    assert.equal(subjectOf(pending).replace(" — ART PENDING", ""), subjectOf(settled));
    assert.match(subjectOf(pending), /^NEED TO QUOTE — ART PENDING — GS-TEST-PENDING — 500 Business Cards — NEED BY Mar 1$/);
  });

  it("keeps the counter order's prefix first, and the marker after NEED TO QUOTE", () => {
    const session = { mode: "staff", staffName: "Sam" } as const;
    const counter = paperOrder(proofOf(FILE, NONE, { back: "later" }), { kiosk: session });

    assert.equal(subjectOf(counter, session), `IN STORE — ${PENDING}`);
    assert.deepEqual(planOf(counter).tags, ["#GorillaOrder", "#Paper", "#InStore", "#PayAtCounter", "#Unconfirmed", "#NeedsPricing", "#ArtPending"]);
  });

  it("the Printavo nickname, customer note and every line description are untouched", () => {
    const a = planOf(pending);
    const b = planOf(settled);

    assert.equal(a.nickname, b.nickname);
    assert.equal(a.customerNote, b.customerNote);
    assert.deepEqual(a.lineItems, b.lineItems);
    assert.deepEqual(a.feeLineItems, b.feeLineItems);
    assert.equal(a.shippingLineItem, b.shippingLineItem);
    assert.equal(a.salesTaxRate, b.salesTaxRate);
    assert.doesNotMatch(a.nickname, /ART PENDING|ArtPending/i);
    assert.doesNotMatch(a.customerNote, /ART PENDING|ArtPending/i);
    for (const item of a.lineItems) assert.doesNotMatch(item.description, /ART PENDING|ArtPending/i);
  });

  it("only the tag list differs, by exactly the one tag", () => {
    assert.deepEqual(
      planOf(pending).tags.filter((tag) => tag !== "#ArtPending"),
      planOf(settled).tags
    );
  });

  it("the existing tags still hold: one flow tag, #Paper, #NeedsPricing, #Unconfirmed", () => {
    const tags = planOf(pending).tags;

    for (const tag of ["#GorillaOrder", "#Paper", "#NeedsPricing", "#Unconfirmed", "#WebQuote"]) {
      assert.ok(tags.includes(tag), tag);
    }
    for (const other of ["#Stickers", "#Signs", "#Apparel"]) assert.equal(tags.includes(other), false, other);
  });

  it("is still a hand quote with no money, and the figures are the same", () => {
    const text = JSON.stringify(buildQuoteEmail({ quoteNumber: "GS-TEST-PENDING", receivedAt: "2026-12-16T12:00:00Z", order: pending, artworkAnalysis: null } as never));

    assert.match(text, /NEEDS A HAND QUOTE/);
    assert.match(text, /No payment link was sent/);
  });

  it("the shop email body still says how each side is coming, in our words", () => {
    const body = buildQuoteEmail({ quoteNumber: "GS-TEST-PENDING", receivedAt: "2026-12-16T12:00:00Z", order: pending, artworkAnalysis: null } as never).text;
    assert.match(body, /^Back: no file yet, customer will send it later$/m);
  });
});

describe("one function, two builders", () => {
  const email = readFileSync(new URL("../lib/email.ts", import.meta.url), "utf8");
  const printavo = readFileSync(new URL("../lib/printavo.ts", import.meta.url), "utf8");

  it("both ask isArtPending, of the sanitised proof, and neither writes the marker or the tag by hand", () => {
    assert.match(email, /isArtPending\(paperProof\)/);
    assert.match(printavo, /isArtPending\(paperProof\)/);

    // The proof they ask about is the one sanitizePaperProof returned.
    assert.match(email, /const paperProof = paperSpec \? sanitizePaperProof\(order\.paperProof, paperSpec\) : null;/);
    assert.match(printavo, /const paperProof = paperSpec \? sanitizePaperProof\(order\.paperProof, paperSpec\) : null;/);

    for (const [name, source] of [["email", email], ["printavo", printavo]] as const) {
      const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

      assert.doesNotMatch(code, /["'`]ART PENDING|ART PENDING["'`]/, `${name} must use ART_PENDING_MARKER`);
      assert.doesNotMatch(code, /["'`]#ArtPending["'`]/, `${name} must use ART_PENDING_TAG`);
    }
  });

  it("the tag goes in the tag list and nowhere else: never the nickname, a note or a line item", () => {
    const start = printavo.indexOf("ART_PENDING_TAG");
    const uses = [...printavo.matchAll(/ART_PENDING_TAG/g)].length;

    assert.ok(start > 0);
    // One import, one use.
    assert.equal(uses, 2);
    assert.match(printavo, /\.\.\.\(isArtPending\(paperProof\) \? \[ART_PENDING_TAG\] : \[\]\),/);
  });

  it("the marker is built into the subject and nowhere else in the email", () => {
    assert.equal([...email.matchAll(/ART_PENDING_MARKER/g)].length, 2, "one import, one use");
    assert.match(email, /const pendingFlag = isArtPending\(paperProof\) \? `\$\{ART_PENDING_MARKER\} — ` : "";/);
  });

  it("the helper names no maker and carries no money", () => {
    const source = readFileSync(new URL("../lib/paper-art-pending.ts", import.meta.url), "utf8");

    assert.doesNotMatch(source, new RegExp(MAKER, "i"));
    assert.doesNotMatch(source.replace(/\/\*[\s\S]*?\*\//g, ""), /\$\d|\bprice\b|\bcost\b/i);
  });

  it("is advisory: it reads a proof and returns a boolean, and can stop nothing", () => {
    const code = readFileSync(new URL("../lib/paper-art-pending.ts", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

    assert.doesNotMatch(code, /throw |reject\(|FieldKey|FIELD_STEP|validation/);
  });
});
