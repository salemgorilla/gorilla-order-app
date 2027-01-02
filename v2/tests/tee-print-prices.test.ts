/**
 * TEES HAVE A PRINT PRICE LIST OF THEIR OWN, 2027-01-02. Hoodies, zips and
 * crewnecks print off it too: tests/sweatshirt-prices.test.ts.
 *
 * T-shirts, long sleeve tees and tanks, youth and toddler included: a front
 * price and a back price from 12 pieces up, and the blank at one price at
 * every count (apparelPricingConfig.teeTiers). These tests hold the cells to
 * the price file, the worked orders to the cent by card and by bank, the rule
 * to the placements the page offers, and every other garment to where it was.
 *
 * The garment prices here are finished ones or made up. The shop's own figures
 * are never in this repo.
 */
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";

import { combinedTierQuantity, quoteApparelCart, type ApparelCartLine } from "../lib/apparel-cart";
import { apparelCatalogItems } from "../lib/apparel-catalog";
import { apparelEachVaries, apparelLineEach } from "../lib/apparel-per-line";
import { calculateApparelPricing, teePrintRates } from "../lib/apparel-pricing";
import { apparelPricingConfig, engineApparelConfig } from "../lib/apparel-pricing-config";
import { apparelBankSaving } from "../lib/bank-saving";
import { payLessSaving } from "../lib/pay-in-person";
import { buildPrintavoQuotePlan } from "../lib/printavo";
import { hasTeePrintPrices } from "../lib/print-placements";
import { cents } from "../lib/retail";

const file = (name: string) =>
  readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8").trim().split(/\r?\n/).slice(1);

const TEE = "39";
const HOODIE = "395";
const POLO = "G8800";
/** White Basic Tee, S to XL, as the catalogue serves it. */
const BASIC_TEE = { "1": 4.82, "144": 4.5, "2496": 4.18 };

const line = (
  catalogStyle: string,
  quantity: number,
  garmentPriceByRow: Record<string, number> = BASIC_TEE
): ApparelCartLine => ({
  id: `${catalogStyle}-${quantity}`,
  garmentLabel: "Garment",
  colorName: "White",
  catalogStyle,
  garmentPriceByRow,
  quantity,
});
const flat = (price: number) => ({ "1": price, "144": price, "2496": price });

const spec = (
  printLocations: string[],
  inkColors = "1 color",
  inkColorsByLocation: Record<string, string> = {},
  hasUnderbase = false
) => ({ printLocations, inkColors, inkColorsByLocation, hasUnderbase });

const ink = (n: number) => `${n} color${n === 1 ? "" : "s"}`;
const bank = (quote: ReturnType<typeof quoteApparelCart>) =>
  cents(quote.total - apparelBankSaving(quote));
const row = (quantity: number) =>
  apparelPricingConfig.teeTiers.find((tier) => tier.minQuantity === quantity)!;

describe("the cells are the price file", () => {
  test("every cell, before the 3% and with it", () => {
    const rows = file("tee-print-plan.csv");
    assert.equal(rows.length, 98);
    for (const text of rows) {
      const [place, from, colors, before, card] = text.split(",");
      const key = place === "front" ? "frontByColors" : "backByColors";
      const at = (config: typeof engineApparelConfig) =>
        config.teeTiers.find((tier) => tier.minQuantity === Number(from))![key][Number(colors) - 1];
      assert.equal(at(engineApparelConfig), Number(before), text);
      assert.equal(at(apparelPricingConfig), Number(card), text);
    }
    assert.deepEqual(engineApparelConfig.teeTiers.map((tier) => tier.minQuantity), [12, 24, 48, 72, 144, 360, 840]);
  });
});

describe("the worked orders, to the cent", () => {
  const rows = file("tee-print-orders.csv");

  test("all 27 are here", () => assert.equal(rows.length, 27));

  for (const text of rows) {
    const [, name, pieces, screens, card, byBank] = text.match(/^"(.*)",(\d+),(\d+),([\d.]+),([\d.]*)$/)!;
    test(name, () => {
      const dark = name.includes("black");
      const two = name.match(/(\d) color front, (\d) color back/);
      const locations = two || name.includes("front and back")
        ? ["Front", "Back"]
        : name.includes("back only")
          ? ["Back"]
          : name.includes("one sleeve")
            ? ["Front", "Left Sleeve"]
            : name.includes("oversize front")
              ? ["Oversize Front"]
              : ["Front"];
      const colors = Number(name.match(/, (\d) /)![1]);
      const print = spec(locations, ink(colors), two ? { Back: ink(Number(two[2])) } : {}, dark);
      // A black Basic Tee, S to XL.
      const blank = dark ? flat(5.33) : BASIC_TEE;
      const quote = quoteApparelCart([line(TEE, Number(pieces), blank)], print);

      assert.equal(quote.total, Number(card));
      assert.equal(quote.colorsByLocation.reduce((sum, n) => sum + n, 0), Number(screens));
      if (byBank) assert.equal(bank(quote), Number(byBank));
    });
  }
});

describe("which print takes which price", () => {
  const cases: Array<[string[], string[]]> = [
    [["Front"], ["teeFront"]],
    [["Left Chest"], ["teeFront"]],
    // Nothing on the front: the back takes the front price.
    [["Back"], ["teeFront"]],
    [["Oversize Back"], ["teeFront"]],
    [["Collar Back"], ["teeFront"]],
    [["Front", "Back"], ["teeFront", "teeBack"]],
    [["Back", "Left Chest"], ["teeBack", "teeFront"]],
    [["Oversize Front", "Oversize Back"], ["teeFront", "teeBack"]],
    [["Front", "Collar Back"], ["teeFront", "teeBack"]],
    // A sleeve is the front price, and its own extra on top.
    [["Left Sleeve"], ["teeFront"]],
    [["Front", "Left Sleeve", "Right Sleeve"], ["teeFront", "teeFront", "teeFront"]],
    [["Front", "Back", "Sleeve"], ["teeFront", "teeBack", "teeFront"]],
    // A second print on the same side stays on the matrix.
    [["Front", "Back", "Collar Back"], ["teeFront", "teeBack", "standard"]],
    [["Back", "Collar Back"], ["teeFront", "standard"]],
  ];
  for (const [locations, rates] of cases) {
    test(locations.join(" + "), () => assert.deepEqual(teePrintRates(locations), rates));
  }
});

describe("which garments take these prices", () => {
  test("the short lists, one by one", () => {
    const off = new Set(["Polos", "Dad Hats", "Snapbacks", "Beanies"]);
    for (const item of apparelCatalogItems) {
      assert.equal(
        hasTeePrintPrices({ catalogStyle: item.style, garmentLabel: item.label }),
        !off.has(item.category),
        item.label
      );
    }
  });

  test("a garment with no style on our lists goes by its name", () => {
    for (const garmentLabel of ["T-Shirts", "Tank Top", "Premium Soft Tee", "Hoodies", "Crewnecks", "Sweatshirt"]) {
      assert.equal(hasTeePrintPrices({ garmentLabel }), true, garmentLabel);
    }
    for (const garmentLabel of ["Hats", "Jersey Polo", "Tote Bag", ""]) {
      assert.equal(hasTeePrintPrices({ garmentLabel }), false, garmentLabel);
    }
  });

  test("a polo prints at the matrix, with its blank at the run's price", () => {
    for (const style of [POLO]) {
      for (const quantity of [12, 24, 50, 72, 144, 400, 840]) {
        for (const locations of [["Front"], ["Front", "Back"], ["Left Chest", "Back", "Left Sleeve"]]) {
          const cart = quoteApparelCart([line(style, quantity)], spec(locations, "2 colors"));
          const matrix = calculateApparelPricing({
            quantity,
            garmentPriceByRow: BASIC_TEE,
            printLocations: locations,
            inkColors: "2 colors",
            hasUnderbase: false,
          });
          assert.equal(cart.total, matrix.total, `${style} x ${quantity}, ${locations}`);
          assert.equal(cart.printSplit, undefined);
          assert.equal(cart.bankPart, undefined);
        }
      }
    }
  });
});

describe("the two ends of the list", () => {
  test("840 and up: its own row, the blank at the same price", () => {
    const front = quoteApparelCart([line(TEE, 1000)], spec(["Front"]));
    assert.equal(front.total, 7095);
    assert.equal(bank(front), 6885);
    assert.equal(front.lines[0].garmentUnitPrice, 4.82);
    const both = quoteApparelCart([line(TEE, 1000)], spec(["Front", "Back"]));
    assert.equal(both.total, 8370);
    assert.equal(bank(both), 8120);
  });

  test("just under 840 pays the 840 row's printing, for the shirts ordered", () => {
    const quote = quoteApparelCart([line(TEE, 800)], spec(["Front"]));
    assert.equal(quote.printTierQuantity, 840);
    assert.equal(quote.total, cents(840 * 2.25 + 800 * 4.82 + 25));
  });

  test("under 12: never more than the matrix", () => {
    for (let quantity = 1; quantity < 12; quantity += 1) {
      for (const locations of [["Front"], ["Front", "Back"], ["Back", "Left Sleeve"]]) {
        const { total } = quoteApparelCart([line(TEE, quantity)], spec(locations));
        const matrix = calculateApparelPricing({
          quantity,
          garmentPriceByRow: BASIC_TEE,
          printLocations: locations,
          inkColors: "1 color",
          hasUnderbase: false,
        });
        assert.ok(total <= matrix.total, `${quantity} ${locations}`);
      }
    }
  });

  test("the screen names the list's own next break", () => {
    const next = (quantity: number) =>
      combinedTierQuantity(quoteApparelCart([line(TEE, quantity)], spec(["Front"])));
    assert.deepEqual([12, 100, 200, 400, 900].map(next), [24, 144, 360, 840, null]);
  });
});

describe("more tees never cost less in total", () => {
  for (const [label, front, back] of [
    ["1 colour front", 1, 0],
    ["4 colour front", 4, 0],
    ["1 colour front and back", 1, 1],
    ["1 front, 3 back", 1, 3],
    ["2 front and back", 2, 2],
    ["5 front, 1 back", 5, 1],
  ] as const) {
    test(`${label}, every count from 1 to 5,100`, () => {
      let last = 0;
      for (let quantity = 1; quantity <= 5100; quantity += 1) {
        const { total } = calculateApparelPricing({
          quantity,
          garmentPriceByRow: BASIC_TEE,
          printLocations: back ? ["Front", "Back"] : ["Front"],
          inkColors: ink(front),
          inkColorsByLocation: back ? { Back: ink(back) } : undefined,
          hasUnderbase: false,
          listed: "tee",
        });
        assert.ok(total >= last, `${quantity} costs ${total}, ${quantity - 1} costs ${last}`);
        last = total;
      }
    });
  }
});

describe("tees and polos on one order", () => {
  const print = spec(["Front", "Back"]);
  const polos = (quantity: number) => line(POLO, quantity, { "1": 20, "144": 18, "2496": 17 });

  test("one run, one set of screens, each garment at its own prices", () => {
    const quote = quoteApparelCart([line(TEE, 72), polos(72)], print);
    const matrix = apparelPricingConfig.tiers.find((tier) => tier.minQuantity === 144)!;
    const tee = cents(row(144).frontByColors[0] + row(144).backByColors[0]);
    const polo = cents(matrix.perPieceByColors[0] * 2);

    assert.deepEqual(quote.printSplit, {
      listed: { quantity: 72, unitPrice: tee },
      others: { quantity: 72, unitPrice: polo },
    });
    // The polo's blank drops at 144. The tee's does not.
    assert.deepEqual(quote.lines.map((item) => item.garmentUnitPrice), [4.82, 18]);
    assert.equal(quote.garmentTotal, cents(72 * 4.82 + 72 * 18));
    assert.equal(quote.printTotal, cents(72 * tee + 72 * polo));
    assert.equal(quote.setupTotal, 50);
    assert.equal(quote.total, cents(quote.garmentTotal + quote.printTotal + quote.setupTotal));
  });

  test("two tees are not a mixed run", () => {
    const quote = quoteApparelCart([line(TEE, 12), line("16", 12)], print);
    assert.equal(quote.printSplit, undefined);
    assert.equal(quote.total, quoteApparelCart([line(TEE, 24)], print).total);
  });

  test("the per-garment prices come back to the total", () => {
    const quote = quoteApparelCart([line(TEE, 42), polos(28)], print);
    assert.ok(quote.printTierQuantity > quote.quantity, "fixture no longer reaches the next row");
    const each = apparelLineEach(quote);
    const summed = each.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    assert.ok(Math.abs(summed - quote.total) <= quote.quantity * 0.01, `${summed} vs ${quote.total}`);
    assert.equal(apparelEachVaries(each), true);
  });

  test("by bank: the tees at their list, the polos with 3% taken out of their part", () => {
    const quote = quoteApparelCart([line(TEE, 72), polos(72)], print);
    const teePart = 72 * (4.82 + row(144).frontByColors[0] + row(144).backByColors[0]);
    assert.equal(quote.bankPart!.card, cents(teePart));
    const poloPart = quote.total - 50 - teePart;
    assert.equal(bank(quote), cents(72 * (4.68 + 3.64 + 2.18) + cents(poloPart / 1.03) + 50));
  });

  test("adding either garment never lowers the total", () => {
    for (let pieces = 12; pieces < 900; pieces += 1) {
      for (const count of [1, 12, 50]) {
        const total = (t: number, h: number) => quoteApparelCart([line(TEE, t), polos(h)], print).total;
        const now = total(pieces, count);
        assert.ok(
          total(pieces + 1, count) >= now && total(pieces, count + 1) >= now,
          `${pieces} tees, ${count} polos`
        );
      }
    }
  });
});

describe("Printavo and the shop read the same figures", () => {
  const orderOf = (lines: ApparelCartLine[], locations: string[]) => {
    const pricing = quoteApparelCart(lines, spec(locations));
    const order = {
      quoteNumber: "GS-TEST",
      customer: { name: "Test", email: "test@example.com" },
      product: {
        type: "T-Shirts & Apparel",
        garmentType: "T-Shirts",
        quantity: pricing.quantity,
        printLocations: locations,
        inkColors: "1 color",
        supplier: { catalogStyle: lines[0].catalogStyle },
      },
      pricing: { ...pricing, quoteRequired: false },
      production: {},
    };
    const plan = buildPrintavoQuotePlan({ order } as unknown as Parameters<typeof buildPrintavoQuotePlan>[0]);
    const printing = plan.feeLineItems.find((item) => /^Printing/.test(item.description))!;
    return { pricing, order, printing };
  };

  test("tees alone: the two sides added into one price", () => {
    const { pricing, order, printing } = orderOf([line(TEE, 72)], ["Front", "Back"]);
    assert.match(printing.description, /72 x \$6\.75$/);
    assert.equal(printing.price, 486);
    assert.equal(printing.price, pricing.printTotal);
    // $883.04 by card, $858.56 by bank, cash or check.
    assert.equal(payLessSaving(order), cents(883.04 - 858.56));
  });

  test("a polo beside them: both prices, and they make the row's own total", () => {
    for (const [lines, name] of [
      [[line(TEE, 36)], "tees"],
      [[line(HOODIE, 36)], "sweatshirts"],
      [[line(TEE, 12), line(HOODIE, 24)], "tees and sweatshirts"],
    ] as const) {
      const { pricing, printing } = orderOf([...lines, line(POLO, 36, flat(20))], ["Front", "Back"]);
      const found = printing.description.match(
        new RegExp(`36 ${name} x \\$([\\d.]+), 36 other garments x \\$([\\d.]+)$`)
      );
      assert.ok(found, printing.description);
      assert.equal(cents(36 * Number(found![1]) + 36 * Number(found![2])), pricing.printTotal);
      assert.equal(printing.price, pricing.printTotal);
    }
  });
});
