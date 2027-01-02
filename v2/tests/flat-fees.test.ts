/**
 * FEES ARE FLAT, AND THE 3% COMES OFF EXACTLY WHERE IT WENT ON.
 *
 * Gabe, 2027-01-01: "for the entire order, add 3% to everything but the fees.
 * And then if the person pays with bank or cash or check ... they get the 3%
 * that was added removed." And: "No discount for fees."
 *
 * So for every kind of order the bank price has to be the price before the 3%,
 * worked out here from plain figures and not from lib/bank-saving.ts.
 */
import { strict as assert } from "node:assert";
import { describe, test } from "node:test";

import { defaultApparelQuote, type ApparelQuote } from "../lib/apparel";
import { quoteApparelCart, withApparelRush } from "../lib/apparel-cart";
import { apparelPrintSpec } from "../lib/apparel-cart-lines";
import { apparelPricingConfig } from "../lib/apparel-pricing-config";
import {
  apparelBankSaving,
  bankSaving,
  signsBankSaving,
  stickerBankSaving,
} from "../lib/bank-saving";
import { describePrint } from "../lib/dtf";
import { dtfPricingConfig } from "../lib/dtf-pricing-config";
import { buildQuoteEmail } from "../lib/email";
import { MAX_INK_CHANGES, inkChangeCount } from "../lib/ink-changes";
import { payLessSaving } from "../lib/pay-in-person";
import {
  STICKER_SETUP_FEE,
  STICKER_SETUP_FEE_ADDITIONAL,
  quoteStickerCart,
} from "../lib/pricing";
import { buildPrintavoQuotePlan } from "../lib/printavo";
import { rushFeeFor } from "../lib/rush";
import { defaultSignsDesign, type SignsDesign } from "../lib/signs";
import { quoteSignsCart, withSignsRush } from "../lib/signs-cart";
import { signsPricingConfig } from "../lib/signs-pricing-config";
import { printavoBill } from "./helpers/printavo-bill";

const cents = (n: number) => Math.round(n * 100 + 1e-7) / 100;
const toPrintSpec = (quote: ApparelQuote) =>
  apparelPrintSpec({ ...quote, garmentColor: "White" }, []);
const MONDAY = "2026-08-31";
const NINE_DAYS = "2026-09-11";
const TEN_DAYS = "2026-09-14";

const shirts = (quantity: number, blank = 8) => [
  { id: "a", garmentLabel: "Tee", colorName: "White", garmentUnitPrice: blank, quantity },
];

/** Not a tee, so each print reads the matrix (lib/apparel-pricing-config.ts). */
const crewnecks = (quantity: number) => [
  { id: "a", garmentLabel: "Crewneck", colorName: "White", garmentUnitPrice: 8, quantity },
];

describe("the fees as Gabe states them", () => {
  test("25 a screen, 20 DTF, 15 signs and stickers, 50 oversize, 30 ink change", () => {
    assert.equal(apparelPricingConfig.setupFeePerColorPerLocation, 25);
    assert.equal(dtfPricingConfig.setupFeePerImage, 20);
    assert.equal(signsPricingConfig.setupFee, 15);
    assert.equal(STICKER_SETUP_FEE, 15);
    assert.equal(STICKER_SETUP_FEE_ADDITIONAL, 7.5);
    assert.equal(apparelPricingConfig.setupFeePerOversizeColor, 50);
    assert.equal(apparelPricingConfig.inkChangeFee, 30);
  });
});

describe("oversize prints", () => {
  const print = (printLocations: string[], inkColors = "1 color", hasUnderbase = false) =>
    quoteApparelCart(shirts(24), { printLocations, inkColors, hasUnderbase });

  test("its screens are 50 in place of 25, and nothing else moves", () => {
    const front = print(["Front"]);
    const oversize = print(["Oversize Front"]);

    assert.equal(front.setupTotal, 25);
    assert.equal(oversize.setupTotal, 50);
    assert.equal(cents(oversize.total - front.total), 25);
    assert.equal(oversize.printTotal, front.printTotal);
  });

  test("a screen per color, the underbase counted", () => {
    assert.equal(print(["Oversize Front"], "2 colors", true).setupTotal, 150);
  });

  test("an oversize back is the same $50 a screen, at the regular print price", () => {
    const back = print(["Back"]);
    const oversize = print(["Oversize Back"]);

    assert.equal(oversize.setupTotal, 50);
    assert.equal(oversize.printTotal, back.printTotal);
    assert.equal(print(["Oversize Back"], "1 color", true).setupTotal, 100);
    assert.equal(print(["Front", "Oversize Back"]).setupTotal, 75);
    assert.equal(print(["Oversize Front", "Oversize Back"]).setupTotal, 100);
  });

  test("the other placements on the order stay at 25", () => {
    assert.equal(print(["Oversize Front", "Back"]).setupTotal, 75);
    assert.equal(print(["Front", "Back"]).setupTotal, 50);
  });

  test("DTF has no screens, so an oversize transfer pays the image fee only", () => {
    const quote: ApparelQuote = {
      ...defaultApparelQuote,
      printMethod: "dtf",
      printLocations: ["Oversize Front"],
      dtfSizes: { "Oversize Front": { width: 15, height: 18 } },
    };
    assert.equal(quoteApparelCart(shirts(24), toPrintSpec(quote)).setupTotal, 20);
  });
});

describe("ink changes", () => {
  const at = (inkChanges: number, extra: Partial<ApparelQuote> = {}) => ({
    ...defaultApparelQuote,
    inkChanges,
    ...extra,
  });

  test("30 each, on top, and none unless it is chosen", () => {
    const none = quoteApparelCart(shirts(24), toPrintSpec(at(0)));
    const two = quoteApparelCart(shirts(24), toPrintSpec(at(2)));

    assert.equal(none.inkChangeTotal, undefined);
    assert.equal(two.inkChangeTotal, 60);
    assert.equal(cents(two.total - none.total), 60);
    assert.equal(two.setupTotal, none.setupTotal, "an ink change is not a screen");
  });

  test("never on transfers or a flat-price offer, and capped", () => {
    assert.equal(inkChangeCount(at(2, { printMethod: "dtf" })), 0);
    assert.equal(inkChangeCount({ inkChanges: 2, promo: "hoodie-special" }), 0);
    assert.equal(inkChangeCount(at(99)), MAX_INK_CHANGES);
    for (const bad of [-1, Number.NaN, "x", null]) {
      assert.equal(inkChangeCount(at(bad as never)), 0);
    }
  });

  test("the words every surface reads say so", () => {
    assert.match(describePrint(at(1)), /, 1 ink change$/);
    assert.match(describePrint(at(2)), /, 2 ink changes$/);
    assert.doesNotMatch(describePrint(at(0)), /ink change/);
  });
});

// Gabe, 2027-01-01: "$1 more a shirt".
describe("a screen printed sleeve is $1 a shirt over the same print on the front", () => {
  const spec = (printLocations: string[], inkColors: string, hasUnderbase: boolean) => ({
    printLocations,
    inkColors,
    hasUnderbase,
  });

  test("at every count, color and shirt, with the 3% on it", () => {
    for (let quantity = 1; quantity <= 400; quantity++) {
      for (const ink of ["1 color", "3 colors"]) {
        for (const dark of [false, true]) {
          const front = quoteApparelCart(shirts(quantity), spec(["Front"], ink, dark));
          const sleeve = quoteApparelCart(shirts(quantity), spec(["Left Sleeve"], ink, dark));
          assert.equal(cents(sleeve.total - front.total), cents(1.03 * quantity), `${quantity} ${ink}`);
          assert.equal(sleeve.setupTotal, front.setupTotal);
        }
      }
    }
  });

  test("72 crewnecks, 1 color: 7.44 against 6.44 before the 3%", () => {
    const sleeve = quoteApparelCart(crewnecks(72), spec(["Right Sleeve"], "1 color", false));
    assert.equal(cents(sleeve.printTotal / 72), cents(7.44 * 1.03));
    assert.equal(sleeve.sleeveExtraUnit, 1.03);
    assert.equal(
      cents(sleeve.total - apparelBankSaving(sleeve)),
      cents((sleeve.total - 25) / 1.03 + 25),
      "a bank customer gets its 3% back too"
    );
  });

  // Gabe, 2027-01-01: "Add both sleeves". Each is its own print and screens.
  test("both sleeves are two prints, two sets of screens and the $1 twice", () => {
    for (const quantity of [12, 24, 47, 72, 73, 144, 300]) {
      for (const ink of ["1 color", "3 colors"]) {
        for (const dark of [false, true]) {
          const frontBack = quoteApparelCart(crewnecks(quantity), spec(["Front", "Back"], ink, dark));
          const both = quoteApparelCart(
            crewnecks(quantity),
            spec(["Left Sleeve", "Right Sleeve"], ink, dark)
          );
          assert.equal(both.sleeveExtraUnit, 2.06);
          assert.equal(cents(both.total - frontBack.total), cents(2.06 * quantity));
          assert.equal(both.setupTotal, frontBack.setupTotal);
          assert.equal(both.setupTotal % 50, 0);
        }
      }
    }
  });

  test("a quote from before the two sleeves still prices its one", () => {
    const at = (id: string) => quoteApparelCart(shirts(72), spec(["Front", id], "1 color", false));
    assert.equal(at("Sleeve").total, at("Left Sleeve").total);
  });

  test("transfers take both sleeves at the price of two small prints", () => {
    const at = (printLocations: string[]) =>
      quoteApparelCart(
        shirts(24),
        toPrintSpec({ ...defaultApparelQuote, printMethod: "dtf" as const, printLocations })
      );
    const [one, both] = [at(["Left Sleeve"]), at(["Left Sleeve", "Right Sleeve"])];
    assert.equal(both.sleeveExtraUnit, undefined);
    assert.equal(at(["Sleeve"]).total, one.total);
    assert.equal(at(["Right Sleeve"]).total, one.total);
    assert.ok(both.printTotal > one.printTotal);
  });

  test("DTF sleeves and orders with no sleeve do not move", () => {
    const dtf = { ...defaultApparelQuote, printMethod: "dtf" as const, printLocations: ["Left Sleeve", "Right Sleeve"] };
    assert.equal(quoteApparelCart(shirts(24), toPrintSpec(dtf)).sleeveExtraUnit, undefined);
    assert.equal(
      quoteApparelCart(shirts(24), spec(["Front", "Back"], "1 color", false)).sleeveExtraUnit,
      undefined
    );
  });
});

describe("the shop's copies agree with the screen", () => {
  for (const printLocations of [["Front", "Left Sleeve"], ["Front", "Left Sleeve", "Right Sleeve"], ["Right Sleeve"], ["Front"], ["Oversize Front"], ["Oversize Front", "Back"], ["Front", "Oversize Back"], ["Oversize Front", "Oversize Back"]]) {
    for (const inkChanges of [0, 1, 3]) {
      for (const needBy of [NINE_DAYS, TEN_DAYS]) {
        test(`${printLocations.join(" + ")}, ${inkChanges} ink changes, ${needBy}`, () => {
          const quote = { ...defaultApparelQuote, printLocations, inkChanges, quantity: 31 };
          const pricing = withApparelRush(
            quoteApparelCart(shirts(31, 6.37), toPrintSpec(quote)),
            { needBy, lane: "slow", today: MONDAY }
          );
          assert.equal((pricing.rushFee ?? 0) > 0, needBy === NINE_DAYS);

          const order = {
            customer: { customerName: "Sweep", email: "sweep@example.com" },
            production: { needBy, deliveryMethod: "Pickup" },
            product: {
              type: "T-Shirts & Apparel",
              garmentType: "T-Shirts",
              quantity: 31,
              printLocations,
              inkColors: describePrint(quote),
            },
            pricing,
          };
          const input = { quoteNumber: "GS-T", order, artworkAnalysis: null };
          const plan = buildPrintavoQuotePlan(input as never);
          assert.equal(printavoBill(plan).preTax, pricing.total);
          const sleeves = printLocations.filter((location) => location.endsWith("Sleeve"));
          assert.equal(
            plan.feeLineItems.some((row) => row.description.includes(", plus sleeve 31 x $1.03")),
            sleeves.length === 1
          );
          assert.equal(
            plan.feeLineItems.some((row) =>
              row.description.includes(", plus both sleeves 31 x $2.06")
            ),
            sleeves.length === 2
          );

          const change = plan.feeLineItems.find(
            (row) => row.itemNumber === "GORILLA-APPAREL-INK-CHANGE"
          );
          assert.equal(change?.price, inkChanges ? inkChanges * 30 : undefined);

          const setup = plan.feeLineItems.find((row) => /Screens \/ setup/.test(row.description));
          const sides = printLocations
            .filter((location) => location.startsWith("Oversize"))
            .map((location) => location.slice(9).toLowerCase());
          assert.equal(
            setup?.description,
            sides.length
              ? `Screens / setup (oversize screens: ${sides.join(" and ")})`
              : "Screens / setup"
          );

          const saving = payLessSaving(order);
          assert.equal(saving, apparelBankSaving(pricing));

          const { text } = buildQuoteEmail({
            ...input,
            receivedAt: "2026-08-31T12:00:00Z",
          } as never);
          assert.ok(text.includes(saving.toFixed(2)), "the email names another refund");
          for (const sleeve of sleeves) {
            assert.ok(text.includes(sleeve), `the email does not say ${sleeve}`);
            assert.ok(JSON.stringify(plan).includes(sleeve), `Printavo does not say ${sleeve}`);
          }
          assert.ok(
            plan.customerNote.includes(saving.toFixed(2)),
            "Printavo names another refund"
          );
          assert.equal(text.includes("Ink changes: "), inkChanges > 0);
        });
      }
    }
  }
});

describe("bank, cash or check lands on the price before the 3%", () => {
  test("goods give their 3% back and fees give nothing", () => {
    // 1,000 of goods and 75 of screens is 1,030 + 75 by card.
    assert.equal(bankSaving({ total: 1105, flatFees: 75 }), 30);
  });

  test("a fee-only order saves nothing", () => {
    assert.equal(bankSaving({ total: 75, flatFees: 75 }), 0);
    assert.equal(bankSaving({ total: 0, flatFees: 0 }), 0);
  });

  test("a rushed shirt order: one rush figure, by card and by bank", () => {
    const quote = quoteApparelCart(shirts(24), toPrintSpec(defaultApparelQuote));
    const rushed = withApparelRush(quote, { needBy: NINE_DAYS, lane: "slow", today: MONDAY });
    const beforeThe3 = cents((quote.total - quote.setupTotal) / 1.03) + quote.setupTotal;

    assert.equal(rushed.rushFee, cents(beforeThe3 * 0.25));
    assert.equal(rushed.total, cents(quote.total + cents(beforeThe3 * 0.25)));
    assert.equal(apparelBankSaving(rushed), apparelBankSaving(quote));
  });

  // Gabe, 2027-01-01: "Keep rush flat".
  test("rush is a flat fee: nothing comes off it", () => {
    // $1,000 of work is $1,030 by card, and its rush is $250 either way.
    assert.equal(bankSaving({ total: 1280, flatFees: 0, rushFee: 250 }), 30);
    // With $75 of screens: 25% of $1,075 either way.
    assert.equal(bankSaving({ total: 1373.75, flatFees: 75, rushFee: 268.75 }), 30);
    assert.equal(1373.75 - 30, 1075 * 1.25);
  });

  const YARD: SignsDesign = {
    ...defaultSignsDesign,
    productId: "yard-sign",
    quantity: 1,
    size: '18" x 24"',
  };

  test("a minimum is all goods: 61.80 is 60 and 46.35 is 45", () => {
    const banner: SignsDesign = {
      ...defaultSignsDesign,
      productId: "vinyl-banner",
      quantity: 1,
      size: "Custom",
      customSize: "custom",
      customWidthInches: 12,
      customHeightInches: 24,
    };
    for (const [design, card, bank] of [
      [YARD, 61.8, 60],
      [banner, 46.35, 45],
    ] as const) {
      const quote = quoteSignsCart([design]);
      assert.equal(quote.total, card);
      assert.equal(cents(quote.total - signsBankSaving(quote)), bank);
    }
  });

  test("signs, rushed and not: the setup holds no 3%", () => {
    const quote = quoteSignsCart([{ ...YARD, quantity: 10 }]);
    const goods = cents(quote.total - 15);
    assert.equal(signsBankSaving(quote), cents(goods - goods / 1.03));

    const rushed = withSignsRush(quote, { needBy: NINE_DAYS, lane: "slow", today: MONDAY });
    assert.ok(rushed.total > quote.total);
    assert.equal(signsBankSaving(rushed), signsBankSaving(quote), "nothing comes off rush");
    assert.equal(rushed.rushFee, rushFeeFor(cents(quote.total - signsBankSaving(quote))));
    const before = (goods / 1.03 + 15) * 1.25;
    assert.ok(Math.abs(rushed.total - signsBankSaving(rushed) - before) < 0.011);
  });

  test("stickers: the setup holds no 3%, and the minimum is all goods", () => {
    const pickup = quoteStickerCart({ materialPrices: [72.1], deliveryMethod: "Pickup" });
    assert.equal(pickup.total, 87.1);
    assert.equal(cents(pickup.total - stickerBankSaving(pickup)), 85);

    const small = quoteStickerCart({ materialPrices: [15.45], deliveryMethod: "Pickup" });
    assert.equal(small.total, 46.35);
    assert.equal(cents(small.total - stickerBankSaving(small)), 45);
  });
});
