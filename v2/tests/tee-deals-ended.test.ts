/**
 * THE THREE TEE DEALS ARE OFF. Gabe, 2027-01-02: "End them in the test."
 *
 * Nowhere shows one or takes an order at one, the same order pays the tees'
 * list, and an old link or an open tab lands on the ordinary tee order.
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { ADD_ON_CATALOG } from "../lib/addons";
import { quoteApparelCart } from "../lib/apparel-cart";
import { decideDealAutoBill, isFixedPriceDealOrder } from "../lib/auto-bill";
import { DEALS } from "../lib/deals";
import { nextOrderOffers } from "../lib/featured-deals";
import { productForStart } from "../lib/products";
import { STICKER_DEAL } from "../lib/sticker-deal";
import {
  TEE_DEALS,
  TEE_DEAL_SWITCH,
  openTeeDeals,
  teeDealFor,
  teeDealSubmissionProblem,
  teeDealTotal,
} from "../lib/tee-deal";

test("the switch is off", () => {
  assert.equal(TEE_DEAL_SWITCH.open, false);
  assert.deepEqual(openTeeDeals(), []);
  for (const deal of TEE_DEALS) assert.equal(teeDealFor(deal.id), null);
});

test("no card, add-on or next offer is a tee deal, and the others are still there", () => {
  assert.deepEqual(DEALS.map((d) => d.id), ["stickers-50", "beanies-12", "hats-12"]);
  assert.equal(DEALS[0].price, STICKER_DEAL.price);
  assert.ok(ADD_ON_CATALOG.some((offer) => offer.id === "stickers-deal-50"));
  assert.ok(!ADD_ON_CATALOG.some((offer) => /tees/.test(offer.id)));
  for (const flow of ["stickers", "apparel", "signs", "paper"] as const) {
    assert.ok(!nextOrderOffers(flow, "2027-01-02").some((offer) => /tees/.test(offer.id)), flow);
  }
});

test("an old link opens the ordinary tee order", () => {
  for (const deal of TEE_DEALS) assert.equal(productForStart(deal.id)?.id, "apparel", deal.id);
});

describe("the same orders on the tees' list, white, 1 color, 1 color and 2 colors", () => {
  const totals = (catalogStyle: string, each: number) =>
    (
      [
        [12, "1 color"],
        [24, "1 color"],
        [24, "2 colors"],
      ] as const
    ).map(
      ([quantity, inkColors]) =>
        quoteApparelCart(
          [
            {
              id: "a",
              garmentLabel: "Tee",
              colorName: "White",
              catalogStyle,
              garmentPriceByRow: { "1": each, "144": each, "2496": each },
              quantity,
            },
          ],
          { printLocations: ["Front"], inkColors, hasUnderbase: false }
        ).total
    );

  test("the deals' own shirt, before sizes are entered and then all S to XL", () => {
    assert.deepEqual(totals("16", 4.75), [205, 277, 316.16]);
    assert.deepEqual(totals("16", 4.24), [198.88, 264.76, 303.92]);
  });

  test("the Basic Tee, before sizes are entered and then all S to XL", () => {
    assert.deepEqual(totals("39", 5.4), [212.8, 292.6, 331.76]);
    assert.deepEqual(totals("39", 4.82), [205.84, 278.68, 317.84]);
  });
});

describe("a tab that was open before they ended", () => {
  for (const deal of TEE_DEALS) {
    test(`${deal.id} is refused at the deal price, and never billed`, () => {
      const product = {
        type: "T-Shirts & Apparel",
        promo: deal.id,
        quantity: deal.quantity,
        garmentColor: "White",
        printLocations: ["Front"],
        inkColors: "1 color",
        sizeBreakdown: `M-${deal.quantity}`,
        supplier: { catalogStyle: deal.style },
      };
      const pricing = { promo: deal.id, unitPrice: deal.unitPrice, total: teeDealTotal(deal) };
      assert.match(teeDealSubmissionProblem(product, pricing) ?? "", /has ended\. Please refresh/);
      assert.match(teeDealSubmissionProblem({ ...product, promo: "" }, pricing) ?? "", /has ended/);
      const order = { product, pricing };
      assert.equal(isFixedPriceDealOrder(order), false);
      assert.equal(
        decideDealAutoBill({ order, kioskSession: false, printavoCreated: true }).bill,
        false
      );
    });
  }

  test("an ordinary tee order and the hoodie special are not touched", () => {
    assert.equal(teeDealSubmissionProblem({ promo: "" }, { total: 205 }), null);
    assert.equal(teeDealSubmissionProblem({ promo: "hoodie-50" }, { promo: "hoodie-50" }), null);
    assert.equal(teeDealSubmissionProblem({}, undefined), null);
  });
});
