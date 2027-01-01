/**
 * Single sided banners, priced by the size of one banner (Gabe, 2027-01-01).
 *
 * The totals are literals on purpose: they are the list he approved, by card,
 * with setup, before tax. They are not worked out here from the config.
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { bankSaving } from "../lib/bank-saving";
import { calculateSignsPricing } from "../lib/signs-pricing";
import { quoteSignsCart } from "../lib/signs-cart";
import { buildSignsPayloadParts } from "../lib/signs-payload";
import { repriceSigns } from "../lib/signs-repricing";
import { defaultSignsDesign } from "../lib/signs";

const STANDARD = "13 oz Scrim Vinyl";
const HEAVY = "18 oz Heavy Duty Vinyl";
const MESH = "Mesh Vinyl (windy areas)";

const banner = (
  material: string,
  widthFt: number,
  heightFt: number,
  over: Partial<Parameters<typeof calculateSignsPricing>[0]> = {}
) =>
  calculateSignsPricing({
    method: "banner",
    quantity: 1,
    widthInches: widthFt * 12,
    heightInches: heightFt * 12,
    material,
    doubleSided: false,
    finishing: "Hemmed + Grommets",
    ...over,
  });

const LIST: Array<[width: number, height: number, standard: number, heavy: number]> = [
  [2, 4, 89.16, 113.88],
  [3, 4, 126.24, 163.32],
  [3, 5, 126.24, 163.32],
  [4, 4, 130.36, 171.56],
  [3, 6, 144.78, 191.13],
  [3, 7, 163.32, 212.76],
  [3, 8, 163.32, 212.76],
  [3, 10, 200.4, 262.2],
  [4, 8, 212.76, 278.68],
];

describe("single sided banners go by the size of one banner", () => {
  for (const [width, height, standard, heavy] of LIST) {
    test(`${width} x ${height} ft: $${standard} standard, $${heavy} in 18 oz`, () => {
      assert.equal(banner(STANDARD, width, height).total, standard);
      assert.equal(banner(HEAVY, width, height).total, heavy);
      // Turned on its side it is the same banner.
      assert.equal(banner(STANDARD, height, width).total, standard);
    });
  }

  test("a bigger banner never costs less, and 18 oz always costs more", () => {
    let last = { [STANDARD]: 0, [HEAVY]: 0 } as Record<string, number>;
    for (let inches = 6; inches <= 240; inches += 1) {
      const now = {
        [STANDARD]: banner(STANDARD, 3, inches / 12).total,
        [HEAVY]: banner(HEAVY, 3, inches / 12).total,
      };
      assert.ok(now[STANDARD] >= last[STANDARD], `standard 36 x ${inches}`);
      assert.ok(now[HEAVY] >= last[HEAVY], `18 oz 36 x ${inches}`);
      assert.ok(now[HEAVY] > now[STANDARD], `36 x ${inches}`);
      last = now;
    }
  });

  test("the tier is one banner's size, not the whole order's", () => {
    // Five 2 x 4 banners are 40 sqft together and still $9 a foot.
    assert.equal(banner(STANDARD, 2, 4, { quantity: 5 }).subtotal, 370.8);
    assert.equal(banner(STANDARD, 3, 5, { quantity: 3 }).subtotal, 333.72);
  });

  test("the product line says what was charged", () => {
    const line = (material: string, w: number, h: number) =>
      banner(material, w, h).lines[0].label;
    assert.equal(line(STANDARD, 2, 4), "1 × 8.00 sqft @ $9.27/sqft");
    assert.equal(line(STANDARD, 3, 5), "1 × 15.00 sqft, 12 sqft price");
    assert.equal(line(STANDARD, 3, 7), "1 × 21.00 sqft, 24 sqft price");
    assert.equal(line(HEAVY, 3, 6), "1 × 18.00 sqft @ $9.785/sqft");
  });

  test("bank, cash or check lands on the price before the 3%", () => {
    const { total } = banner(HEAVY, 3, 6);
    assert.equal(Math.round((total - bankSaving({ total, flatFees: 15 })) * 100) / 100, 186);
  });

  test("the server works out the same price the customer saw", () => {
    for (const [width, height] of LIST) {
      for (const material of [STANDARD, HEAVY]) {
        const designs = [
          {
            ...defaultSignsDesign,
            productId: "vinyl-banner",
            material,
            customWidthInches: width * 12,
            customHeightInches: height * 12,
          },
        ];
        const quote = quoteSignsCart(designs);
        const order = {
          customer: {},
          production: { deliveryMethod: "Pickup", needBy: "2099-01-01" },
          ...buildSignsPayloadParts(designs, quote),
        };
        const { order: repriced } = repriceSigns(order as never);
        assert.equal(
          (repriced as { pricing: { total: number } }).pricing.total,
          quote.total,
          `${width} x ${height} ${material}`
        );
      }
    }
  });
});

describe("what did not move", () => {
  test("mesh is $9 a foot at any size", () => {
    assert.equal(banner(MESH, 2, 4).total, 89.16);
    assert.equal(banner(MESH, 3, 6).total, 181.86);
    assert.equal(banner(MESH, 4, 8).total, 311.64);
  });

  test("double sided still builds on the old single sided rates", () => {
    assert.equal(banner(STANDARD, 3, 6, { doubleSided: true }).total, 552.66);
    assert.equal(banner(STANDARD, 4, 8, { doubleSided: true }).total, 880.2);
    assert.equal(banner(HEAVY, 3, 6, { doubleSided: true }).total, 395.16);
    assert.equal(banner(HEAVY, 4, 8, { doubleSided: true }).total, 690.84);
  });

  test("pole pockets, wind slits and the no-hem credit are the same amounts", () => {
    const plain = banner(STANDARD, 3, 6).total;
    const at = (bannerAddOns: string[]) => banner(STANDARD, 3, 6, { bannerAddOns }).total;
    assert.equal(Math.round((at(["polePockets"]) - plain) * 100), 1545);
    assert.equal(Math.round((at(["windSlits"]) - plain) * 100), 618);
    const bare = banner(HEAVY, 3, 6, { finishing: "No Hem or Grommets" }).total;
    assert.equal(Math.round((banner(HEAVY, 3, 6).total - bare) * 100), 4644);
  });
});
