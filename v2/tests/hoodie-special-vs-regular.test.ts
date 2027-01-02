/**
 * THE 50 HOODIE SPECIAL IS NEVER THE DEARER WAY TO BUY THE SAME HOODIES.
 *
 * Found 2026-12-29, when the regular garment prices fell and the special went
 * to $21 and $28 (front and back is $23 since January 2027): at 50 it beats the regular price for every colour and ink
 * count it allows, but the regular price keeps dropping with the run and the
 * special does not. Every count from 50 to 1,200 is priced both ways here, on
 * the real engine and the hoodie's real blank, so a change to either price
 * that breaks the promise fails with the counts to put right.
 */
import { strict as assert } from "node:assert";
import { describe, test } from "node:test";

import { calculateApparelPricing } from "../lib/apparel-pricing";
import { cutterBuckHoodieProduct } from "../lib/cutter-buck-catalog";
import {
  HOODIE_SPECIAL,
  hoodieSpecialFieldErrors,
  hoodieSpecialSubmissionProblem,
  hoodieSpecialUnitPrice,
  regularBeatsHoodieSpecial,
} from "../lib/hoodie-special";
import { isLightGarment } from "../lib/light-garments";

const BLANK = cutterBuckHoodieProduct().colors[0].sizes[0].priceByRow;
const ink = (n: number) => (n === 1 ? "1 color" : "2 colors");

const PRINTS: { printLocations: string[]; inks: number[] }[] = [
  ...[1, 2].map((front) => ({ printLocations: ["Front"], inks: [front] })),
  ...[1, 2].flatMap((front) =>
    [1, 2].map((back) => ({ printLocations: ["Front", "Back"], inks: [front, back] }))
  ),
];

const regularTotal = (
  quantity: number,
  colorName: string,
  { printLocations, inks }: (typeof PRINTS)[number]
) =>
  calculateApparelPricing({
    quantity,
    garmentPriceByRow: BLANK,
    printLocations,
    inkColors: ink(inks[0]),
    inkColorsByLocation: Object.fromEntries(printLocations.map((l, i) => [l, ink(inks[i])])),
    hasUnderbase: !isLightGarment(colorName),
  }).total;

describe("the special against the regular price", () => {
  test("at 50 it is lower for every colour, side and ink count it allows", () => {
    for (const { name } of HOODIE_SPECIAL.colors) {
      for (const print of PRINTS) {
        const special = hoodieSpecialUnitPrice(print.printLocations) * 50;
        assert.ok(special < regularTotal(50, name, print), `${name} ${print.inks}`);
      }
    }
  });

  for (const colorName of ["Black", "White"]) {
    for (const print of PRINTS) {
      test(`${colorName}, ${print.inks.join(" and ")} ink: steps aside exactly when it stops being lower`, () => {
        for (let quantity = 50; quantity <= 1200; quantity += 1) {
          const special = hoodieSpecialUnitPrice(print.printLocations) * quantity;
          const regular = regularTotal(quantity, colorName, print);
          assert.equal(
            regularBeatsHoodieSpecial({ quantity, colorName, ...print }),
            regular < special,
            `${quantity}: special $${special.toFixed(2)}, regular $${regular.toFixed(2)}`
          );
        }
      });
    }
  }
});

describe("what the customer meets", () => {
  const form = {
    quantity: 100,
    sizeQuantityTotal: 100,
    colorName: "Black",
    printLocations: ["Front"],
    inkColors: "1 color",
    today: "2026-12-29",
  };

  test("the form sends a bigger run to a regular quote, with no cost or markup in the words", () => {
    const message = hoodieSpecialFieldErrors(form).quantity ?? "";
    assert.match(message, /At 100 hoodies our regular price is lower/);
    assert.match(message, /regular quote/);
    assert.doesNotMatch(message, /cost|markup|matrix/i);
    assert.deepEqual(hoodieSpecialFieldErrors({ ...form, sizeQuantityTotal: 80 }), {});
  });

  test("and the quote endpoint refuses it too", () => {
    const product = {
      printLocations: ["Front", "Back"],
      inkColors: "Front 2 colors · Back 1 color",
      garmentColor: "Black",
      quantity: 400,
    };
    assert.match(
      hoodieSpecialSubmissionProblem(product, { unitPrice: 23, total: 23 * 400 }) ?? "",
      /regular price is lower/
    );
    assert.equal(
      hoodieSpecialSubmissionProblem({ ...product, quantity: 60 }, { unitPrice: 23, total: 23 * 60 }),
      null
    );
  });
});
