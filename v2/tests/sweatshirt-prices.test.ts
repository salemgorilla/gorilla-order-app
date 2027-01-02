/**
 * HOODIES, ZIPS AND CREWNECKS PRINT AT THE TEE PRICES. Gabe, 2027-01-02:
 * "Use them." Draft only.
 *
 * The prints are the tee list's. The garment keeps its own price, and its drops
 * at 144 and 2,496, which a tee does not have. The garment prices here are
 * finished ones.
 */
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";

import { quoteApparelCart, type ApparelCartLine } from "../lib/apparel-cart";
import { calculateApparelPricing } from "../lib/apparel-pricing";
import { apparelPricingConfig } from "../lib/apparel-pricing-config";
import { apparelBankSaving } from "../lib/bank-saving";
import { hasTeePrintPrices, isSweatshirt, isTee } from "../lib/print-placements";
import { cents } from "../lib/retail";

/** All S to XL, as the catalogue serves them. */
const BLANKS: Record<string, Record<string, number>> = {
  "395": { "1": 19.71, "144": 18.4, "2496": 17.09 },
  MQK00107: { "1": 14.83, "144": 13.84, "2496": 12.85 },
  "372": { "1": 14.4, "144": 13.44, "2496": 12.48 },
  "39": { "1": 4.82, "144": 4.5, "2496": 4.18 },
};
const line = (catalogStyle: string, quantity: number): ApparelCartLine => ({
  id: catalogStyle,
  garmentLabel: "Garment",
  colorName: "White",
  catalogStyle,
  garmentPriceByRow: BLANKS[catalogStyle],
  quantity,
});
const spec = (printLocations: string[], inkColors = "1 color", hasUnderbase = false) => ({
  printLocations,
  inkColors,
  hasUnderbase,
});
const row = (quantity: number) =>
  apparelPricingConfig.teeTiers.find((tier) => tier.minQuantity === quantity)!;

describe("the worked orders, to the cent, by card and by bank", () => {
  const rows = readFileSync(new URL("./fixtures/sweatshirt-orders.csv", import.meta.url), "utf8")
    .trim()
    .split(/\r?\n/)
    .slice(1);

  test("all 34 are here", () => assert.equal(rows.length, 34));

  for (const text of rows) {
    const [, name, pieces, screens, card, bank] = text.match(
      /^"(.*)",(\d+),(\d+),([\d.]+),([\d.]+)$/
    )!;
    test(name, () => {
      const style = /Classic Hoodies/.test(name) ? "MQK00107" : /crewnecks/.test(name) ? "372" : "395";
      const locations = /front and back/.test(name)
        ? ["Front", "Back"]
        : /one sleeve/.test(name)
          ? ["Front", "Left Sleeve"]
          : /oversize back/.test(name)
            ? ["Oversize Back"]
            : /back only/.test(name)
              ? ["Back"]
              : ["Front"];
      const inks = Number(name.match(/, (\d) /)![1]);
      const quote = quoteApparelCart(
        [line(style, Number(pieces))],
        spec(locations, `${inks} color${inks === 1 ? "" : "s"}`, /dark/.test(name))
      );

      assert.equal(quote.total, Number(card));
      assert.equal(cents(quote.total - apparelBankSaving(quote)), Number(bank));
      assert.equal(quote.colorsByLocation.reduce((sum, n) => sum + n, 0), Number(screens));
    });
  }
});

describe("the garment keeps its own price", () => {
  test("it drops at 144 and at 2,496, and the print follows the list", () => {
    const at = (quantity: number) => quoteApparelCart([line("395", quantity)], spec(["Front"]));
    assert.equal(at(143).lines[0].garmentUnitPrice, 18.4, "143 pays the 144 row's");
    assert.equal(at(90).lines[0].garmentUnitPrice, 19.71);
    assert.equal(at(144).lines[0].garmentUnitPrice, 18.4);
    assert.equal(at(2496).lines[0].garmentUnitPrice, 17.09);
    for (const quantity of [840, 2496, 5001]) {
      assert.equal(at(quantity).printUnitPrice, row(840).frontByColors[0]);
    }
  });

  test("more of them never cost less in total", () => {
    for (const [printLocations, inkColors] of [
      [["Front"], "1 color"],
      [["Front", "Back"], "2 colors"],
      [["Front", "Back", "Left Sleeve"], "1 color"],
    ] as const) {
      let last = 0;
      for (let quantity = 1; quantity <= 5100; quantity += 1) {
        const { total } = calculateApparelPricing({
          quantity,
          garmentPriceByRow: BLANKS["395"],
          printLocations: [...printLocations],
          inkColors,
          hasUnderbase: false,
          listed: "sweatshirt",
        });
        assert.ok(total >= last, `${quantity} costs ${total}, ${quantity - 1} costs ${last}`);
        last = total;
      }
    }
  });
});

describe("tees and hoodies on one order", () => {
  test("one row from the whole count, one print price, each garment at its own", () => {
    const quote = quoteApparelCart([line("39", 72), line("395", 72)], spec(["Front", "Back"]));
    const print = cents(row(144).frontByColors[0] + row(144).backByColors[0]);
    assert.equal(quote.printSplit, undefined);
    assert.equal(quote.printUnitPrice, print);
    assert.equal(quote.printTotal, cents(144 * print));
    // The hoodie's blank drops at 144. The tee's does not.
    assert.deepEqual(quote.lines.map((item) => item.garmentUnitPrice), [4.82, 18.4]);
    assert.equal(quote.setupTotal, 50);
    assert.equal(quote.total, cents(72 * 4.82 + 72 * 18.4 + 144 * print + 50));
  });

  test("adding either garment never lowers the total", () => {
    const total = (tees: number, hoodies: number) =>
      quoteApparelCart([line("39", tees), line("395", hoodies)], spec(["Front"])).total;
    for (let tees = 12; tees < 900; tees += 1) {
      for (const hoodies of [1, 12, 50]) {
        const now = total(tees, hoodies);
        assert.ok(total(tees + 1, hoodies) >= now && total(tees, hoodies + 1) >= now, `${tees}, ${hoodies}`);
      }
    }
  });
});

describe("which garments are which", () => {
  test("by style, and by name without one", () => {
    for (const catalogStyle of ["395", "PRM4500", "SS4500", "S101", "MQK00107", "G18600", "SS4500Z", "372", "NL9007"]) {
      assert.ok(isSweatshirt({ catalogStyle }) && !isTee({ catalogStyle }), catalogStyle);
    }
    for (const garmentLabel of ["Hoodies", "Zip Hoodie", "Crewneck", "Sweatshirt"]) {
      assert.ok(isSweatshirt({ garmentLabel }) && !isTee({ garmentLabel }), garmentLabel);
    }
    for (const garmentLabel of ["Jersey Polo", "Tote Bag", "Hats"]) {
      assert.equal(hasTeePrintPrices({ garmentLabel }), false, garmentLabel);
    }
    assert.equal(isSweatshirt({ garmentLabel: "Long Sleeve Tee" }), false);
  });
});
