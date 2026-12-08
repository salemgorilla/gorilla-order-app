/**
 * Posters moved out of Signs and into Paper Printing, without lamination.
 *
 * Gabe, 2026-12-08: "I need to have laminated as an option for posters,
 * removed. We do not laminate here" … "Move posters from sign category all
 * together" … "Move it to paper printing".
 *
 * The money-side hazard this file holds shut: getSignProduct() falls back to
 * the FIRST product (vinyl banner) for an id it does not know. A poster design
 * still sitting in an open tab, built before this change, would otherwise be
 * repriced as a banner and raise a live payment link for it.
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { decideSignsAutoBill } from "../lib/auto-bill";
import {
  DOUBLE_SIDED,
  SINGLE_SIDED,
  defaultPaperSpec,
  paperProductById,
  paperProducts,
  paperSpecForProduct,
  validatePaperSpec,
} from "../lib/paper";
import {
  createSignsDesign,
  getSignFamilyProducts,
  isSignProductId,
  signProducts,
  type SignsDesign,
} from "../lib/signs";
import { priceSignsDesign, quoteSignsCart } from "../lib/signs-cart";
import { buildSignsPayloadParts } from "../lib/signs-payload";
import { repriceSigns } from "../lib/signs-repricing";

describe("posters are no longer a sign", () => {
  test("the signs catalogue does not list them", () => {
    assert.ok(!signProducts.some((p) => p.id === "poster"));
    assert.ok(!getSignFamilyProducts("signs").some((p) => /poster/i.test(p.label)));
    assert.equal(isSignProductId("poster"), false);
    assert.equal(isSignProductId("yard-sign"), true);
  });

  test("no signs product offers lamination on posters", () => {
    for (const product of signProducts) {
      if (/poster/i.test(product.label)) {
        assert.fail(`${product.id} is still a poster in Signs`);
      }
    }
  });
});

describe("a stale poster design is never billed as something else", () => {
  function staleDesign(): SignsDesign {
    return createSignsDesign({
      productId: "poster",
      quantity: 1,
      customWidthInches: 24,
      customHeightInches: 18,
      material: "Indoor Poster Paper",
      finishing: "Laminated",
    });
  }

  test("it does not price", () => {
    const priced = priceSignsDesign(staleDesign());
    assert.equal(priced.priceable, false);
    assert.equal(priced.total, 0);
    assert.equal(quoteSignsCart([staleDesign()]).priceable, false);
  });

  test("an old client's claimed price raises no payment link", () => {
    // What a tab opened before the deploy would send: the old $/sqft price.
    const order = {
      customer: { customerName: "Test", email: "test@example.com" },
      production: { deliveryMethod: "Pickup" },
      ...buildSignsPayloadParts([staleDesign()], quoteSignsCart([staleDesign()])),
    } as Record<string, unknown>;
    order.pricing = { ...(order.pricing as object), total: 32.46, quoteRequired: false };

    const repriced = repriceSigns(order);
    const decision = decideSignsAutoBill({
      order: repriced.order,
      repriced: repriced.repriced,
      unpriceable: repriced.unpriceable,
      serverTotal: repriced.serverTotal,
      kioskSession: false,
      printavoCreated: true,
    });

    assert.equal(decision.bill, false, decision.reason);
  });
});

describe("posters are a paper product", () => {
  const posters = paperProductById("posters");

  test("listed under paper printing, with the sizes and stock they had", () => {
    assert.ok(posters);
    assert.ok(paperProducts.includes(posters!));
    assert.deepEqual(
      posters!.sizes.map((s) => s.label),
      ['18" x 24"', '24" x 36"', "3' x 4'"]
    );
    assert.deepEqual(posters!.stocks, ["Indoor Poster Paper"]);
  });

  test("no lamination anywhere in paper printing", () => {
    assert.doesNotMatch(JSON.stringify(paperProducts), /laminat/i);
    assert.deepEqual(posters!.finishing, []);
  });

  test("single-sided only, and the default spec is valid", () => {
    const spec = defaultPaperSpec("posters");
    assert.equal(spec.sides, SINGLE_SIDED);
    assert.deepEqual(validatePaperSpec(spec), {});
    assert.ok(validatePaperSpec({ ...spec, sides: DOUBLE_SIDED }).sides);
  });

  test("switching from double-sided business cards lands on a valid poster", () => {
    const cards = { ...defaultPaperSpec("business-cards"), sides: DOUBLE_SIDED } as const;
    const next = paperSpecForProduct(cards, "posters");
    assert.equal(next.sides, SINGLE_SIDED);
    assert.deepEqual(validatePaperSpec(next), {});
  });

  test("other paper products still default to double-sided", () => {
    assert.equal(defaultPaperSpec("business-cards").sides, DOUBLE_SIDED);
  });
});
