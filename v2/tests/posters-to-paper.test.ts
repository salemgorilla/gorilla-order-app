/**
 * Posters: off the Signs card, into the Paper Printing part of the menu, with
 * the instant price kept and no lamination.
 *
 * Gabe, 2026-12-08: "I need to have laminated as an option for posters,
 * removed. We do not laminate here" … "Move posters from sign category all
 * together" … "Move it to paper printing" … "Keep instant price".
 *
 * So posters are their own pipeline (family "posters") on the signs
 * machinery: same $/sqft, same minimum, same online payment. What changed is
 * where they are offered and that "Laminated" is gone.
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { decideSignsAutoBill } from "../lib/auto-bill";
import { classifyOrderFlow, isStickerFlow } from "../lib/order-flow";
import { paperProducts } from "../lib/paper";
import { productCategories } from "../lib/products";
import {
  createSignsDesign,
  createSignsQuote,
  getSignFamilyProducts,
  getSignProduct,
  isSignProductId,
  signProducts,
  type SignsDesign,
} from "../lib/signs";
import { priceSignsDesign, quoteSignsCart } from "../lib/signs-cart";
import { buildSignsPayloadParts } from "../lib/signs-payload";
import { signsPricingConfig } from "../lib/signs-pricing-config";
import { repriceSigns } from "../lib/signs-repricing";

function poster(overrides: Partial<SignsDesign> = {}): SignsDesign {
  return createSignsDesign({
    productId: "poster",
    quantity: 1,
    customWidthInches: 24,
    customHeightInches: 18,
    material: "Indoor Poster Paper",
    finishing: "Standard",
    ...overrides,
  });
}

function payloadFor(designs: SignsDesign[]) {
  return {
    customer: { customerName: "Test", email: "test@example.com" },
    production: { deliveryMethod: "Pickup" },
    ...buildSignsPayloadParts(designs, quoteSignsCart(designs)),
  } as Record<string, unknown>;
}

function decideFor(order: Record<string, unknown>) {
  const repriced = repriceSigns(order);
  return {
    repriced,
    decision: decideSignsAutoBill({
      order: repriced.order,
      repriced: repriced.repriced,
      unpriceable: repriced.unpriceable,
      serverTotal: repriced.serverTotal,
      kioskSession: false,
      printavoCreated: true,
    }),
  };
}

describe("where posters are offered", () => {
  test("not on the Signs card", () => {
    assert.ok(!getSignFamilyProducts("signs").some((p) => p.id === "poster"));
  });

  test("their own pipeline, which offers posters only", () => {
    assert.deepEqual(
      getSignFamilyProducts("posters").map((p) => p.id),
      ["poster"]
    );
    assert.equal(createSignsQuote("posters").designs[0].productId, "poster");
  });

  test("a Posters card in the Paper Printing part of the menu", () => {
    const card = productCategories.find((p) => p.id === "posters");
    assert.ok(card);
    assert.equal(card!.segment, "paper");
    assert.equal(card!.status, "active");
    assert.equal(card!.fulfilment, "Instant price · pay online");
    const signs = productCategories.find((p) => p.id === "signs");
    assert.doesNotMatch(signs!.description, /poster/i);
  });

  test("not a hand-quoted paper product", () => {
    assert.ok(!paperProducts.some((p) => /poster/i.test(p.label)));
  });
});

describe("no lamination", () => {
  test("posters offer Standard only", () => {
    assert.deepEqual(getSignProduct("poster").finishing, ["Standard"]);
  });
});

describe("the instant price is the price they had", () => {
  test("the same figures the price sheet pinned under Signs", () => {
    // tests/signs-price-sheet.test.ts, rows recorded before the move.
    assert.equal(priceSignsDesign(poster({ quantity: 1 })).total, 32.01);
    assert.equal(priceSignsDesign(poster({ quantity: 5 })).total, 100.05);
    assert.equal(
      priceSignsDesign(poster({ quantity: 1, customWidthInches: 48, customHeightInches: 36 })).total,
      83.04
    );
  });

  test("the same order minimum as signs", () => {
    assert.equal(signsPricingConfig.minimumOrder.posters, signsPricingConfig.minimumOrder.signs);
  });
});

describe("a poster order still bills online, as a signs-machinery order", () => {
  test("classified as signs, never stickers or paper", () => {
    const order = payloadFor([poster()]);
    assert.equal(classifyOrderFlow(order as never), "signs");
    assert.equal(isStickerFlow(order as never), false);
    assert.equal((order.product as Record<string, unknown>).family, "posters");
    // The auto-bill gate needs the type to name the pipeline. "Posters"
    // alone silently stopped posters taking payment in the first draft.
    assert.match(String((order.product as Record<string, unknown>).type), /sign/i);
  });

  test("raises a payment link for the server's own total", () => {
    const { repriced, decision } = decideFor(payloadFor([poster({ quantity: 3 })]));
    assert.equal(repriced.repriced, true);
    assert.equal(decision.bill, true, decision.reason);
    assert.ok(repriced.serverTotal > 0);
  });

  test("an old tab's Laminated poster is repriced, not trusted", () => {
    // A tab opened before this change can still send "Laminated". Lamination
    // never priced (posters are a flat $/sqft), so the server's figure is the
    // Standard one either way.
    const order = payloadFor([poster({ finishing: "Laminated" })]);
    const { repriced } = decideFor(order);
    assert.equal(repriced.serverTotal, quoteSignsCart([poster()]).total);
  });
});

describe("an id the catalogue does not sell is never billed as a banner", () => {
  test("unpriceable, and no payment link even for a claimed price", () => {
    assert.equal(isSignProductId("acrylic-sign"), false);
    const stray = poster({ productId: "acrylic-sign" });
    assert.equal(priceSignsDesign(stray).priceable, false);

    const order = payloadFor([stray]);
    order.pricing = { ...(order.pricing as object), total: 99, quoteRequired: false };
    const { decision } = decideFor(order);
    assert.equal(decision.bill, false, decision.reason);
  });

  test("every catalogue product is known", () => {
    for (const product of signProducts) assert.equal(isSignProductId(product.id), true);
  });
});

describe("the poster page says poster", () => {
  test("the estimate note names posters, not signs", () => {
    const cart = quoteSignsCart([poster()]);
    assert.match(cart.note, /on the posters/);
    assert.doesNotMatch(cart.note, /sign/i);
  });

  test("other families keep their note", () => {
    const yard = createSignsDesign({
      productId: "yard-sign",
      quantity: 1,
      customWidthInches: 24,
      customHeightInches: 18,
      material: "Coroplast",
      finishing: "Signs Only",
    });
    assert.match(quoteSignsCart([yard]).note, /on the signs/);
  });
});
