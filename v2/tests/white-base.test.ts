/**
 * THE WHITE BASE IS A CHOICE FOR ONE INK COLOUR ON A DARK TEE (lib/white-base.ts).
 *
 * Gabe, 2027-01-02: "not all 1 color images on a dark tee need an underbase.
 * That should be optional". On by default, turned off print by print, and off
 * it is one colour everywhere: the price, the screens, the minimum, and what
 * the shop is told to make.
 */
import { strict as assert } from "node:assert";
import { describe, test } from "node:test";

import type { SsCatalogColor, SsCatalogProduct } from "../features/types";
import { defaultApparelQuote, type ApparelQuote } from "../lib/apparel";
import { quoteApparelCart, type ApparelCartLine } from "../lib/apparel-cart";
import { apparelPrintSpec } from "../lib/apparel-cart-lines";
import { describeInkColors, whiteBaseAt } from "../lib/apparel-pricing";
import { describePrint } from "../lib/dtf";
import { buildQuoteEmail } from "../lib/email";
import { apparelOffers, type ApparelOrderState } from "../lib/order-offers";
import { designMinimumMessage } from "../lib/print-minimums";
import { buildPrintavoQuotePlan } from "../lib/printavo";
import { getApparelFieldErrors } from "../lib/validation";
import { describeWhiteBase, whiteBaseChoices, withWhiteBaseChoices } from "../lib/white-base";

const order = (overrides: Partial<ApparelQuote> = {}): ApparelQuote => ({
  ...defaultApparelQuote,
  garmentColor: "Black",
  ...overrides,
});
const tee = (quantity: number, colorName = "Black"): ApparelCartLine => ({
  id: "tee",
  garmentLabel: "Basic Tee",
  colorName,
  catalogStyle: "39",
  garmentPriceByRow: { "1": 5, "144": 5, "2496": 5 },
  quantity,
});
const price = (quote: ApparelQuote, quantity: number) =>
  quoteApparelCart([tee(quantity, quote.garmentColor)], apparelPrintSpec(quote, []));

const BLACK_TEE = { colorName: "Black", catalogStyle: "39" };
const sides = { printLocations: ["Front", "Back"] };

describe("where the choice shows", () => {
  test("each print with one colour, on a dark tee of any kind", () => {
    assert.deepEqual(whiteBaseChoices(order(), [BLACK_TEE]), ["Front"]);
    assert.deepEqual(
      whiteBaseChoices(
        order({
          printLocations: ["Front", "Back", "Left Sleeve"],
          inkColorsByLocation: { Front: "2 colors" },
        }),
        [BLACK_TEE]
      ),
      ["Back", "Left Sleeve"]
    );
    for (const garmentLabel of ["Youth Basic Tee", "Toddler Tee", "Long Sleeve Tee"]) {
      assert.deepEqual(whiteBaseChoices(order(), [{ colorName: "Navy", garmentLabel }]), ["Front"]);
    }
  });

  test("not on a light shirt, with more colours, or on a garment that is not a tee", () => {
    const none = (quote: ApparelQuote, garments: Parameters<typeof whiteBaseChoices>[1]) =>
      assert.deepEqual(whiteBaseChoices(quote, garments), []);
    none(order({ garmentColor: "White" }), [{ ...BLACK_TEE, colorName: "White" }]);
    none(order({ inkColors: "2 colors" }), [BLACK_TEE]);
    none(order(), [{ colorName: "Black", garmentLabel: "Independent Hoodie" }]);
    none(order(), [BLACK_TEE, { colorName: "Black", garmentLabel: "Independent Hoodie" }]);
    none(order({ printMethod: "dtf" }), [BLACK_TEE]);
    none(order({ printMethod: "embroidery" }), [BLACK_TEE]);
    none(order({ promo: "hoodie-special-50" }), [BLACK_TEE]);
    none(order({ specialOrder: true }), [BLACK_TEE]);
  });

  test("a white hoodie beside a black tee takes nothing away", () => {
    assert.deepEqual(
      whiteBaseChoices(order(), [BLACK_TEE, { colorName: "White", garmentLabel: "Hoodie" }]),
      ["Front"]
    );
  });

  test("a pick that no longer applies is dropped, and nothing else is touched", () => {
    const quote = order({ ...sides, whiteBaseOff: ["Front", "Back"] });
    assert.equal(withWhiteBaseChoices(quote, ["Front", "Back"]), quote);
    assert.deepEqual(withWhiteBaseChoices(quote, ["Back"]).whiteBaseOff, ["Back"]);
    assert.deepEqual(withWhiteBaseChoices(quote, []).whiteBaseOff, []);
  });
});

describe("the price", () => {
  test("starts on", () => {
    assert.deepEqual(defaultApparelQuote.whiteBaseOff, []);
    assert.deepEqual(price(order(), 24).colorsByLocation, [2]);
  });

  test("off, a dark tee prices like a white one: one screen and the 1-colour price", () => {
    for (const quantity of [12, 24, 47, 72, 144, 839, 1999]) {
      const off = price(order({ ...sides, whiteBaseOff: ["Front", "Back"] }), quantity);
      const white = price(order({ ...sides, garmentColor: "White" }), quantity);
      assert.deepEqual(off.colorsByLocation, [1, 1]);
      assert.equal(off.setupTotal, 50);
      assert.equal(off.total, white.total);
      assert.ok(off.total < price(order(sides), quantity).total);
    }
  });

  test("one side at a time, and sleeves too", () => {
    const quote = (whiteBaseOff: string[]) =>
      price(order({ printLocations: ["Front", "Back", "Left Sleeve"], whiteBaseOff }), 48);
    assert.deepEqual(quote([]).colorsByLocation, [2, 2, 2]);
    assert.deepEqual(quote(["Back"]).colorsByLocation, [2, 1, 2]);
    assert.deepEqual(quote(["Left Sleeve"]).colorsByLocation, [2, 2, 1]);
  });

  test("two colours or more keep it, whatever the list says", () => {
    const quote = order({ inkColors: "2 colors" });
    assert.deepEqual(
      price({ ...quote, whiteBaseOff: ["Front"] }, 48),
      price(quote, 48)
    );
  });
});

describe("the minimum", () => {
  const spec = (quote: ApparelQuote) => apparelPrintSpec(quote, []);

  test("on, 12 dark tees are told about the base and the 12 without it", () => {
    assert.equal(
      designMinimumMessage(12, spec(order()), ["Front"]),
      "With the white base, this design prints 2 colors and starts at 24 pieces. You have 12, so add 12 more, or turn off the white base (12 minimum)."
    );
    assert.match(
      designMinimumMessage(8, spec(order()), ["Front"]) ?? "",
      /add 16 more, or turn off the white base and add 4 more \(12 minimum\)\.$/
    );
    assert.equal(designMinimumMessage(24, spec(order()), ["Front"]), null);
  });

  test("off, 12 is enough and 11 is not", () => {
    const off = spec(order({ whiteBaseOff: ["Front"] }));
    assert.equal(designMinimumMessage(12, off, ["Front"]), null);
    assert.equal(
      designMinimumMessage(11, off, ["Front"]),
      "Screen printing starts at 12 pieces. You have 11, so add 1 more."
    );
  });

  test("one side still on keeps the 24", () => {
    const front = spec(order({ ...sides, whiteBaseOff: ["Front"] }));
    assert.match(designMinimumMessage(12, front, ["Front", "Back"]) ?? "", /starts at 24 pieces/);
  });

  test("where it is no choice, the words are the ones there were", () => {
    assert.match(
      designMinimumMessage(12, spec(order())) ?? "",
      /^On a dark garment the white underbase counts as a color, so this design prints 2 colors/
    );
    const busy = spec(order({ ...sides, inkColorsByLocation: { Front: "2 colors" } }));
    assert.doesNotMatch(designMinimumMessage(24, busy, ["Back"]) ?? "", /turn off/);
  });

  test("the form refuses and accepts on the same reading", () => {
    const errors = (whiteBaseOff: string[]) =>
      getApparelFieldErrors(
        {
          ...order({ quantity: 12, whiteBaseOff }),
          hasUnderbase: true,
          whiteBaseChoices: ["Front"],
        },
        {
          customer: { customerName: "Dana Test", email: "dana@example.com" },
          artwork: { file: { name: "art.png" } },
          production: { needBy: "2099-02-02" },
        } as never,
        0
      ).quantity;
    assert.match(errors([]) ?? "", /turn off the white base \(12 minimum\)/);
    assert.equal(errors(["Front"]), undefined);
  });
});

describe("what it says", () => {
  test("nothing new while every base is on", () => {
    assert.equal(describePrint(order()), "1 color");
    assert.equal(describePrint(order(sides)), "1 color");
  });

  test("off, the ink line says so, side by side when they differ", () => {
    assert.equal(describePrint(order({ whiteBaseOff: ["Front"] })), "1 color, no white base");
    const quote = order({ ...sides, whiteBaseOff: ["Front"] });
    assert.equal(
      describeInkColors(quote),
      "Front 1 color, no white base · Back 1 color + white base"
    );
    assert.equal(
      describePrint({ ...quote, inkColorsByLocation: { Back: "3 colors" } }),
      "Front 1 color, no white base · Back 3 colors + white base"
    );
    assert.equal(describeWhiteBase(quote), "Front: NO · Back: yes");
    assert.deepEqual(whiteBaseAt({ ...quote, hasUnderbase: true }), [false, true]);
  });

  test("the shop's email and the Printavo production note name each side", () => {
    const quote = order({ ...sides, whiteBaseOff: ["Front"] });
    const payload = {
      customer: { customerName: "Dana", email: "dana@example.com" },
      production: { deliveryMethod: "Pickup", needBy: "2099-09-17" },
      product: {
        type: "T-Shirts & Apparel",
        garmentType: "Basic Tee",
        quantity: 24,
        garmentColor: "Black",
        printLocations: quote.printLocations,
        inkColors: describePrint(quote),
        whiteBase: describeWhiteBase(quote),
        sizeBreakdown: "M-24",
        supplier: { productName: "Basic Tee", catalogStyle: "39" },
      },
      pricing: price(quote, 24),
    };
    const plan = buildPrintavoQuotePlan({
      quoteNumber: "GS-BASE",
      order: payload,
      artworkAnalysis: null,
    });
    const text = JSON.stringify(plan);
    assert.match(text, /WHITE BASE UNDER THE INK: Front: NO · Back: yes/);
    assert.match(text, /Ink: Front 1 color, no white base · Back 1 color \+ white base/);

    const email = JSON.stringify(
      buildQuoteEmail({
        quoteNumber: "GS-BASE",
        receivedAt: "2027-01-02T12:00:00Z",
        artworkAnalysis: null,
        order: payload,
      } as never)
    );
    assert.match(email, /White base: Front: NO · Back: yes/);
  });
});

describe("the offers under the total", () => {
  const color = (colorName: string): SsCatalogColor =>
    ({
      colorName,
      colorHex: "#000000",
      isAvailable: true,
      outOfStock: false,
      sizes: [
        {
          sku: "x",
          sizeName: "M",
          markedUpPrice: 5,
          priceByRow: { "1": 5, "144": 5, "2496": 5 },
          isAvailable: true,
          outOfStock: false,
        },
      ],
    }) as unknown as SsCatalogColor;
  const product = {
    id: "tee",
    displayName: "Basic Tee",
    customerLabel: "Basic Tee",
    catalogStyle: "39",
    colors: [color("Black")],
  } as unknown as SsCatalogProduct;

  test("a back print added at 12 follows the front, so the order still goes in", () => {
    const quote = order({ quantity: 12, whiteBaseOff: ["Front"] });
    const state = {
      quote,
      product,
      color: product.colors[0],
      sizes: null,
      extraLines: [],
      products: [product],
      needBy: "",
      lane: undefined,
    } as unknown as ApparelOrderState;
    const back = apparelOffers(state, price(quote, 12).total).find(
      (row) => row.id === "apparel_back_print"
    );
    if (!back || back.change.type !== "apparel-print") throw new Error("no back offer");
    assert.match(back.detail, /No white base, like the front/);
    const then = { ...quote, ...back.change.updates };
    assert.deepEqual(then.whiteBaseOff, ["Front", "Back"]);
    assert.equal(designMinimumMessage(12, apparelPrintSpec(then, [])), null);
    assert.ok(Math.abs(price(then, 12).total - price(quote, 12).total - back.delta) < 0.005);
  });
});
