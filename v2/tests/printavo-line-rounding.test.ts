/**
 * THE PAGE AND THE BILL, TO THE CENT, TAX INCLUDED.
 *
 * On 2026-12-18 a scheduled test order for two sticker designs showed $190.49
 * on the review screen while the payment request asked for $190.48. The app
 * summed the exact rows and rounded once; Printavo rounds every row and then
 * sums. Nothing caught it because the tests' own model of Printavo rounded
 * once too, so both sides were wrong together.
 *
 * tests/helpers/printavo-bill.ts is anchored here to two bills Printavo
 * really raised, and then every flow that raises a payment link by itself is
 * swept against it. The sweeps compare the TAXED figure, because that is the
 * one on the screen and the one on the card.
 */
import { strict as assert } from "node:assert";
import { describe, test } from "node:test";

import type { Discount } from "../lib/discount";
import { buildPrintavoQuotePlan } from "../lib/printavo";
import { reconcileQuote } from "../lib/reconcile";
import { createSignsDesign, type SignsDesign } from "../lib/signs";
import { quoteSignsCart, withSignsRush } from "../lib/signs-cart";
import { buildSignsPayloadParts } from "../lib/signs-payload";
import { repriceStickers } from "../lib/sticker-repricing";
import { chargeableTotal, estimateSalesTax } from "../lib/tax";
import { printavoBill } from "./helpers/printavo-bill";

type Plan = ReturnType<typeof buildPrintavoQuotePlan>;

const CUSTOMER = { customerName: "Sweep", email: "sweep@example.com" };

const planFor = (order: Record<string, unknown>) =>
  buildPrintavoQuotePlan({
    quoteNumber: "GS-ROUNDING",
    order: { customer: CUSTOMER, ...order },
    artworkAnalysis: null,
  });

/** Every mismatch in a sweep, not just the first: the pattern is the clue. */
function mismatches(orders: Array<{ what: string; order: Record<string, unknown> }>) {
  return orders.flatMap(({ what, order }) => {
    const shown = chargeableTotal(order);
    const billed = printavoBill(planFor(order)).total;
    return shown === billed ? [] : [`${what}: page ${shown}, Printavo ${billed}`];
  });
}

function assertNone(found: string[], checked: number) {
  assert.ok(checked > 0, "the sweep checked nothing");
  assert.equal(
    found.length,
    0,
    `${found.length} of ${checked} differ:\n${found.slice(0, 5).join("\n")}`
  );
}

// ─── THE TWO REAL BILLS ────────────────────────────────────────────────────

describe("the model reproduces bills Printavo really raised", () => {
  const bill = (rows: Array<[price: number, quantity: number]>, setup: number) =>
    printavoBill({
      salesTaxRate: 6.25,
      lineItems: rows.map(([price, quantity]) => ({ price, quantity })),
      feeLineItems: [{ price: setup, taxed: false }],
      shippingLineItem: null,
    } as unknown as Plan);

  test("GS-20261218-FG35KRX1: Printavo asked for $190.48", () => {
    assert.equal(bill([[1.2113, 65], [1.2113, 65]], 23.18).total, 190.48);
  });

  test("GS-20260928-2IESH8SB: the customer paid $166.79", () => {
    // Prices from before the 3% retail change, which is why they are typed
    // in here rather than taken from the engine. Two rows of $20.125: this
    // only reaches $166.79 if half a cent rounds UP on each.
    assert.equal(
      bill([[0.66, 12], [0.4025, 50], [0.4025, 50], [0.735, 100]], 37.5).total,
      166.79
    );
  });
});

// ─── STICKERS ──────────────────────────────────────────────────────────────

const sticker = (
  quantity: number,
  widthInches: number,
  heightInches: number,
  shape: string,
  material: string
) => ({
  type: "Custom Stickers",
  quantity,
  widthInches,
  heightInches,
  size: `${widthInches}" x ${heightInches}"`,
  shape,
  material,
});

const CODES: Discount[] = [
  { code: "TEN", kind: "percent", percent: 10 },
  { code: "FORTY", kind: "percent", percent: 40 },
];

function stickerOrder(
  items: ReturnType<typeof sticker>[],
  { code, shipped }: { code?: Discount; shipped?: boolean } = {}
) {
  return repriceStickers(
    {
      product: { ...items[0] },
      items,
      production: shipped
        ? { deliveryMethod: "Shipping", shipZip: "02139" }
        : { deliveryMethod: "Pickup", shipZip: "" },
      pricing: {},
      discount: code ?? null,
    },
    { discountCodes: CODES }
  ).order as Record<string, unknown>;
}

describe("stickers: the page shows what Printavo bills", () => {
  test("the order that found this: 2 designs of 65, 4 x 4 die cut", () => {
    const one = sticker(65, 4, 4, "Die Cut", "Gloss White Vinyl");
    const order = stickerOrder([one, { ...one }]);
    const pricing = order.pricing as Record<string, number>;

    assert.equal(pricing.stickerPrice, 157.46);
    assert.equal(pricing.total, 180.64);
    assert.equal(chargeableTotal(order), 190.48);
    assert.equal(printavoBill(planFor(order)).total, 190.48);
  });

  test("the designs in the shop email add up to the sticker line", () => {
    const one = sticker(65, 4, 4, "Die Cut", "Gloss White Vinyl");
    const order = stickerOrder([one, { ...one }, sticker(50, 3, 2, "Oval", "Chrome")]);
    const lines = order.items as Array<{ linePrice: number }>;

    assert.equal(
      Math.round(lines.reduce((sum, item) => sum + item.linePrice * 100, 0)),
      Math.round((order.pricing as Record<string, number>).stickerPrice * 100)
    );
  });

  // A fixed walk rather than random orders, so a failure names the same
  // order every time it is run.
  const quantities = [10, 25, 50, 65, 75, 100, 125, 150, 212, 250, 333, 500, 1000];
  const sizes = [1, 1.25, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6];
  const shapes = ["Die Cut", "Circle", "Oval", "Square Corners"];
  const materials = ["Gloss White Vinyl", "Matte White Vinyl", "Chrome", "Holographic"];
  const nth = (n: number) =>
    sticker(
      quantities[n % quantities.length],
      sizes[(n * 3) % sizes.length],
      sizes[(n * 7 + 1) % sizes.length],
      shapes[(n >> 1) % shapes.length],
      materials[(n * 5 + (n >> 3)) % materials.length]
    );

  for (const designs of [1, 2, 3, 4]) {
    test(`${designs} design${designs > 1 ? "s" : ""}, with and without a code and shipping`, () => {
      const orders = Array.from({ length: 600 }, (_, n) => {
        const items = Array.from({ length: designs }, (_, d) => nth(n * 11 + d * 37));
        const code = n % 3 === 0 ? CODES[n % 2] : undefined;
        const shipped = n % 4 === 0;

        return {
          what: items
            .map((i) => `${i.quantity} @ ${i.size} ${i.shape} ${i.material}`)
            .join(" + ")
            .concat(code ? ` ${code.code}` : "", shipped ? " shipped" : ""),
          order: stickerOrder(items, { code, shipped }),
        };
      });

      assertNone(mismatches(orders), orders.length);
    });
  }
});

// ─── SIGNS, BANNERS, POSTERS ───────────────────────────────────────────────

describe("signs, banners and posters: the page shows what Printavo bills", () => {
  const FLOWS: Array<{ name: string; designs: Array<Partial<SignsDesign>> }> = [
    {
      name: "yard signs",
      designs: [
        { productId: "yard-sign", material: "Coroplast", finishing: "Signs Only" },
        { productId: "yard-sign", material: "Coroplast", finishing: "With Step Stakes", doubleSided: true },
      ],
    },
    {
      name: "banners",
      designs: [
        { productId: "vinyl-banner", material: "13 oz Scrim Vinyl", finishing: "Hemmed + Grommets" },
        // Sewn back to back: a construction row beside the product row.
        { productId: "vinyl-banner", material: "13 oz Scrim Vinyl", finishing: "Hemmed + Grommets", doubleSided: true },
        // Rows with their own cents: a per-foot add-on and velcro.
        { productId: "vinyl-banner", material: "13 oz Scrim Vinyl", finishing: "Hemmed + Grommets", bannerAddOns: ["polePockets"], velcro: "top" },
      ],
    },
    {
      name: "posters",
      designs: [{ productId: "poster", material: "Indoor Poster Paper", finishing: "Standard" }],
    },
    {
      name: "rigid signs",
      designs: [
        { productId: "rigid-sign", material: 'PVC 1/8"', finishing: "Drilled Holes" },
        { productId: "rigid-sign", material: 'PVC 1/8"', finishing: "Drilled Holes", doubleSided: true },
      ],
    },
  ];
  const SIZES: Array<[number, number]> = [[24, 18], [20, 30], [37, 25], [11, 17], [36, 72]];

  const orderFor = (designs: SignsDesign[]) => ({
    ...buildSignsPayloadParts(designs, quoteSignsCart(designs)),
    production: { deliveryMethod: "Pickup" },
  });
  const design = (spec: Partial<SignsDesign>, quantity: number, [w, h]: [number, number], id = "design-1") =>
    createSignsDesign({ ...spec, id, quantity, customWidthInches: w, customHeightInches: h });
  const name = (d: SignsDesign) =>
    `${d.quantity} x ${d.productId} ${d.customWidthInches}x${d.customHeightInches}${d.doubleSided ? " 2-sided" : ""}`;

  for (const flow of FLOWS) {
    test(`${flow.name}: one design, every quantity to 250`, () => {
      const designs = flow.designs.flatMap((spec) =>
        SIZES.flatMap((size) =>
          Array.from({ length: 250 }, (_, i) => design(spec, i + 1, size))
        )
      );
      assert.ok(designs.every((d) => quoteSignsCart([d]).priceable));
      assertNone(
        mismatches(designs.map((d) => ({ what: name(d), order: orderFor([d]) }))),
        designs.length
      );
    });

    test(`${flow.name}: two designs in a cart`, () => {
      const carts = Array.from({ length: 400 }, (_, n) => [
        design(flow.designs[n % flow.designs.length], 1 + ((n * 7) % 180), SIZES[n % 5]),
        design(flow.designs[(n >> 1) % flow.designs.length], 1 + ((n * 13) % 230), SIZES[(n >> 2) % 5], "design-2"),
      ]);
      assertNone(
        mismatches(carts.map((c) => ({ what: c.map(name).join(" + "), order: orderFor(c) }))),
        carts.length
      );
    });
  }

  test("a rushed cart too", () => {
    const carts = Array.from({ length: 60 }, (_, n) => [
      design(FLOWS[1].designs[0], 3 + n, SIZES[n % 5]),
      design(FLOWS[1].designs[1], 5 + n * 3, SIZES[(n + 2) % 5], "design-2"),
    ]);
    const orders = carts.map((c) => {
      const pricing = withSignsRush(quoteSignsCart(c), {
        needBy: "2026-09-17",
        lane: "slow",
        today: "2026-09-04",
      });
      assert.ok((pricing.rushFee ?? 0) > 0, "the date is not a rush date");
      return {
        what: c.map(name).join(" + "),
        order: { ...buildSignsPayloadParts(c, pricing), production: { needBy: "2026-09-17" } },
      };
    });
    assertNone(mismatches(orders), orders.length);
  });
});

// ─── TAX, AND THE RECONCILER ───────────────────────────────────────────────

describe("half a cent of tax goes up", () => {
  test("$2.32 at 6.25% is 14.5 cents, shown as $0.15", () => {
    assert.equal(estimateSalesTax(2.32), 0.15);
  });

  test("every amount to $2,000 matches whole-cent arithmetic", () => {
    for (let c = 0; c <= 200_000; c += 1) {
      const exact = Math.floor((c * 625 + 5_000) / 10_000) / 100;
      if (estimateSalesTax(c / 100) !== exact) {
        assert.fail(`$${c / 100}: ${estimateSalesTax(c / 100)}, exact ${exact}`);
      }
    }
  });
});

test("the reconciler adds rows the way Printavo does", () => {
  // Untaxed, so the rows should equal the total. Summed exact they come to
  // $20.145 and round to $20.15, a cent above a correct $20.14.
  const { checks } = reconcileQuote({
    note: "",
    printavoTotal: 20.14,
    lineItems: [
      { price: 0.4029, quantity: 25 },
      { price: 0.4029, quantity: 25 },
    ],
  } as unknown as Parameters<typeof reconcileQuote>[0]);

  assert.equal(checks.find((c) => c.name === "Line items add up")?.status, "ok");
});
