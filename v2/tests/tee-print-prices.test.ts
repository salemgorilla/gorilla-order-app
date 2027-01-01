/**
 * TEES PRICE THE FRONT AND THE BACK APART, 2027-01-01.
 *
 * T-shirts, long sleeve tees and tanks have two print columns of their own in
 * lib/apparel-pricing-config.ts. The front price goes to the side with the
 * most colours, the back price to the other side at its own count. A sleeve, a
 * third print and every other garment stay on the matrix. These tests hold the
 * cells to the two price files, the rule to the placements the page offers,
 * and everything that was not asked for to where it was.
 *
 * The garment prices here are made up. The shop's own are never in this repo.
 */
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";

import { quoteApparelCart, type ApparelCartLine } from "../lib/apparel-cart";
import { apparelCatalogItems } from "../lib/apparel-catalog";
import { apparelEachVaries, apparelLineEach } from "../lib/apparel-per-line";
import { calculateApparelPricing, teePrintRates } from "../lib/apparel-pricing";
import { apparelPricingConfig, engineApparelConfig } from "../lib/apparel-pricing-config";
import { buildPrintavoQuotePlan } from "../lib/printavo";
import { hasTeePrintPrices } from "../lib/print-placements";

const round2 = (n: number) => Math.round(n * 100) / 100;

function priceFile(name: string): Map<number, number[]> {
  const lines = readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8")
    .trim()
    .split(/\r?\n/);
  assert.equal(lines[0], "Quantity,1 color,2 color,3 color,4 color,5 color,6 color,7 color");
  return new Map(
    lines.slice(1).map((line) => {
      const [quantity, ...cells] = line.split(",").map(Number);
      assert.equal(cells.length, 7, line);
      return [quantity, cells];
    })
  );
}

const FRONT = priceFile("tee-front-2027-01.csv");
const BACK = priceFile("tee-back-2027-01.csv");

const line = (catalogStyle: string, quantity: number, garmentUnitPrice = 5): ApparelCartLine => ({
  id: `${catalogStyle}-${quantity}`,
  garmentLabel: "Garment",
  colorName: "White",
  catalogStyle,
  garmentUnitPrice,
  quantity,
});

const TEE = "39";
const HOODIE = "395";

const spec = (
  printLocations: string[],
  inkColors = "1 color",
  inkColorsByLocation: Record<string, string> = {},
  hasUnderbase = false
) => ({ printLocations, inkColors, inkColorsByLocation, hasUnderbase });

describe("the cells are the two price files", () => {
  test("every row and colour, front and back", () => {
    const rows = engineApparelConfig.tiers.filter((tier) => tier.minQuantity >= 12);
    assert.deepEqual(rows.map((tier) => tier.minQuantity), [...FRONT.keys()]);
    assert.deepEqual([...BACK.keys()], [...FRONT.keys()]);
    for (const tier of rows) {
      assert.deepEqual(tier.teeFrontByColors, FRONT.get(tier.minQuantity), `front ${tier.minQuantity}`);
      assert.deepEqual(tier.teeBackByColors, BACK.get(tier.minQuantity), `back ${tier.minQuantity}`);
    }
  });

  test("1 to 11 pieces, which the files leave out, keep the matrix row", () => {
    const [first] = engineApparelConfig.tiers;
    assert.equal(first.minQuantity, 1);
    assert.deepEqual(first.teeFrontByColors, first.perPieceByColors);
    assert.deepEqual(first.teeBackByColors, first.perPieceByColors);
  });

  test("a back never costs more than a front, or a front more than the matrix", () => {
    for (const tier of apparelPricingConfig.tiers) {
      tier.perPieceByColors.forEach((matrix, index) => {
        const at = `${tier.minQuantity} pieces, ${index + 1} colours`;
        assert.ok(tier.teeBackByColors[index] <= tier.teeFrontByColors[index], at);
        assert.ok(tier.teeFrontByColors[index] <= matrix, at);
      });
    }
  });
});

describe("which print takes which price", () => {
  const cases: Array<[string[], number[], string[]]> = [
    [["Front"], [1], ["teeFront"]],
    [["Left Chest"], [1], ["teeFront"]],
    // One side printed is the front price, whichever side it is.
    [["Back"], [1], ["teeFront"]],
    [["Collar Back"], [1], ["teeFront"]],
    [["Front", "Back"], [1, 1], ["teeFront", "teeBack"]],
    [["Back", "Left Chest"], [1, 1], ["teeBack", "teeFront"]],
    // The most colours leads, wherever it is printed.
    [["Front", "Back"], [1, 3], ["teeBack", "teeFront"]],
    [["Left Chest", "Upper Back"], [2, 1], ["teeFront", "teeBack"]],
    [["Front", "Collar Back"], [1, 1], ["teeFront", "teeBack"]],
    // Sleeves and third prints stay on the matrix.
    [["Sleeve"], [1], ["standard"]],
    [["Front", "Sleeve"], [1, 1], ["teeFront", "standard"]],
    [["Front", "Back", "Sleeve"], [1, 2, 1], ["teeBack", "teeFront", "standard"]],
    [["Front", "Back", "Collar Back"], [1, 1, 1], ["teeFront", "teeBack", "standard"]],
    [["Back", "Collar Back"], [1, 1], ["teeFront", "standard"]],
  ];
  for (const [locations, colors, rates] of cases) {
    test(`${locations.join(" + ")} (${colors.join(", ")})`, () => {
      assert.deepEqual(teePrintRates(locations, colors), rates);
    });
  }

  test("a 1-colour front and a 3-colour back: the back at the front price", () => {
    const quote = quoteApparelCart(
      [line(TEE, 48)],
      spec(["Front", "Back"], "1 color", { Back: "3 colors" })
    );
    const row = apparelPricingConfig.tiers.find((tier) => tier.minQuantity === 48)!;
    assert.equal(quote.printUnitPrice, round2(row.teeFrontByColors[2] + row.teeBackByColors[0]));
    // Four screens, as before.
    assert.equal(quote.setupTotal, 103);
  });

  test("the underbase is still a colour and a screen, on each side", () => {
    const quote = quoteApparelCart([line(TEE, 72)], spec(["Front", "Back"], "1 color", {}, true));
    const row = apparelPricingConfig.tiers.find((tier) => tier.minQuantity === 72)!;
    assert.deepEqual(quote.colorsByLocation, [2, 2]);
    assert.equal(quote.printUnitPrice, round2(row.teeFrontByColors[1] + row.teeBackByColors[1]));
    assert.equal(quote.setupTotal, 103);
  });

  test("72 tees, 1 colour front and back, in figures a human can check", () => {
    const quote = quoteApparelCart([line(TEE, 72)], spec(["Front", "Back"]));
    // $3.00 + 3% = $3.09, $1.65 + 3% = $1.70: $4.79 x 72, and two screens.
    assert.equal(quote.printTotal, 344.88);
    assert.equal(quote.total, round2(72 * 5 + 344.88 + 51.5));
  });
});

describe("which garments are tees", () => {
  test("the short lists, one by one", () => {
    const tees = new Set(["T-Shirts", "Long Sleeves", "Youth"]);
    for (const item of apparelCatalogItems) {
      assert.equal(
        hasTeePrintPrices({ catalogStyle: item.style, garmentLabel: item.label }),
        tees.has(item.category),
        item.label
      );
    }
  });

  test("a garment with no style on our lists goes by its name", () => {
    for (const garmentLabel of ["T-Shirts", "Long Sleeves", "Tank Top", "Premium Soft Tee"]) {
      assert.equal(hasTeePrintPrices({ garmentLabel }), true, garmentLabel);
    }
    for (const garmentLabel of ["Hoodies", "Crewnecks", "Sweatshirt", "Hats", "Jersey Polo", "Tote Bag", ""]) {
      assert.equal(hasTeePrintPrices({ garmentLabel }), false, garmentLabel);
    }
  });

  test("everything else prints at the matrix, as it did", () => {
    for (const style of ["395", "MQK00107", "G18600", "372", "NL9007", "G8800"]) {
      for (const quantity of [12, 24, 50, 72, 144, 400]) {
        for (const locations of [["Front"], ["Front", "Back"], ["Left Chest", "Back", "Sleeve"]]) {
          const cart = quoteApparelCart([line(style, quantity)], spec(locations, "2 colors"));
          const matrix = calculateApparelPricing({
            quantity,
            garmentUnitPrice: 5,
            printLocations: locations,
            inkColors: "2 colors",
            hasUnderbase: false,
          });
          assert.equal(cart.total, matrix.total, `${style} x ${quantity}, ${locations}`);
          assert.equal(cart.printSplit, undefined);
        }
      }
    }
  });
});

describe("more tees never cost less in total", () => {
  // The blank gets cheaper per piece at 144 and 2,496, so it is in the check.
  const blank = { "1": 5, "144": 4.65, "2496": 4.35 };
  for (const [label, front, back] of [
    ["1 colour front", 1, 0],
    ["1 colour front and back", 1, 1],
    ["1 front, 3 back", 1, 3],
    ["2 front and back", 2, 2],
    ["5 front, 1 back", 5, 1],
  ] as const) {
    test(`${label}, every count from 1 to 5,100`, () => {
      const ink = (n: number) => `${n} color${n === 1 ? "" : "s"}`;
      let last = 0;
      for (let quantity = 1; quantity <= 5100; quantity += 1) {
        const { total } = calculateApparelPricing({
          quantity,
          garmentPriceByRow: blank,
          printLocations: back ? ["Front", "Back"] : ["Front"],
          inkColors: ink(front),
          inkColorsByLocation: back ? { Back: ink(back) } : undefined,
          hasUnderbase: false,
          tee: true,
        });
        assert.ok(total >= last, `${quantity} costs ${total}, ${quantity - 1} costs ${last}`);
        last = total;
      }
    });
  }
});

describe("tees and hoodies on one order", () => {
  const print = spec(["Front", "Back"]);

  test("one run, one set of screens, each garment at its own print price", () => {
    const quote = quoteApparelCart([line(TEE, 36), line(HOODIE, 36, 20)], print);
    const row = apparelPricingConfig.tiers.find((tier) => tier.minQuantity === 72)!;
    const tee = round2(row.teeFrontByColors[0] + row.teeBackByColors[0]);
    const hoodie = round2(row.perPieceByColors[0] * 2);

    assert.deepEqual(quote.printSplit, {
      tees: { quantity: 36, unitPrice: tee },
      others: { quantity: 36, unitPrice: hoodie },
    });
    assert.equal(quote.printTotal, round2(36 * tee + 36 * hoodie));
    assert.equal(quote.setupTotal, 51.5);
    assert.equal(quote.total, round2(quote.garmentTotal + quote.printTotal + quote.setupTotal));
  });

  test("two tees are not a mixed run", () => {
    const quote = quoteApparelCart([line(TEE, 12), line("7584", 12)], print);
    assert.equal(quote.printSplit, undefined);
    assert.equal(quote.total, quoteApparelCart([line(TEE, 24)], print).total);
  });

  test("the per-garment prices come back to the total", () => {
    const quote = quoteApparelCart([line(TEE, 40), line(HOODIE, 28, 20)], print);
    assert.ok(quote.printTierQuantity > quote.quantity, "fixture no longer reaches the next row");
    const each = apparelLineEach(quote);
    const summed = each.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    assert.ok(Math.abs(summed - quote.total) <= quote.quantity * 0.01, `${summed} vs ${quote.total}`);
    assert.equal(apparelEachVaries(each), true);
  });

  test("adding either garment never lowers the total", () => {
    for (let pieces = 12; pieces < 400; pieces += 1) {
      for (const hoodies of [1, 12, 50]) {
        const now = quoteApparelCart([line(TEE, pieces), line(HOODIE, hoodies)], print).total;
        const teeMore = quoteApparelCart([line(TEE, pieces + 1), line(HOODIE, hoodies)], print).total;
        const hoodieMore = quoteApparelCart([line(TEE, pieces), line(HOODIE, hoodies + 1)], print).total;
        assert.ok(teeMore >= now && hoodieMore >= now, `${pieces} tees, ${hoodies} hoodies`);
      }
    }
  });
});

describe("the Printavo printing row says how it was priced", () => {
  const printRow = (lines: ApparelCartLine[], locations: string[]) => {
    const pricing = quoteApparelCart(lines, spec(locations));
    const plan = buildPrintavoQuotePlan({
      order: {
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
      },
    } as unknown as Parameters<typeof buildPrintavoQuotePlan>[0]);
    const row = plan.feeLineItems.find((item) => /^Printing/.test(item.description))!;
    return { pricing, row };
  };

  test("tees alone: the two sides added into one price", () => {
    const { pricing, row } = printRow([line(TEE, 72)], ["Front", "Back"]);
    assert.match(row.description, /72 x \$4\.79$/);
    assert.equal(row.price, pricing.printTotal);
    assert.equal(row.price, 344.88);
  });

  test("tees and hoodies: both prices, and they make the row's own total", () => {
    const { pricing, row } = printRow([line(TEE, 36), line(HOODIE, 36, 20)], ["Front", "Back"]);
    const found = row.description.match(/36 tees x \$([\d.]+), 36 other garments x \$([\d.]+)$/);
    assert.ok(found, row.description);
    assert.equal(round2(36 * Number(found[1]) + 36 * Number(found[2])), pricing.printTotal);
    assert.equal(row.price, pricing.printTotal);
  });
});
