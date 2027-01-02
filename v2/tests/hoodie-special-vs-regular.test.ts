/**
 * THE 50 HOODIE SPECIAL BESIDE THE REGULAR PRICE, IN THIS DRAFT.
 *
 * The special is untouched: $21 and $28, and it still steps aside at the counts
 * it always did (HOODIE_SPECIAL.regularIsLowerFrom). The regular price fell on
 * 2027-01-02, when hoodies took the tee print prices, so the regular order is
 * the lower one well before that: for every front and back order, and for most
 * front only ones. Until the owner says what the special should do, the counts
 * are pinned here, and a change to either price shows up as a new count.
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
    listed: "sweatshirt",
  }).total;

describe("the special against the regular price", () => {
  test("the special steps aside where it always did", () => {
    assert.deepEqual(HOODIE_SPECIAL.regularIsLowerFrom, {
      front: { 1: 86, 2: 96, 3: 107 },
      frontAndBack: { 2: 87, 3: 92, 4: 97, 5: 103, 6: 108 },
    });
  });

  /** The count the regular price is lower from, by screens. */
  const LOWER_FROM = {
    front: { 1: 50, 2: 65, 3: 102 } as Record<number, number>,
    frontAndBack: { 2: 50, 3: 50, 4: 50, 5: 50, 6: 50 } as Record<number, number>,
  };

  for (const colorName of ["Black", "White"]) {
    for (const print of PRINTS) {
      test(`${colorName}, ${print.inks.join(" and ")} ink: where the regular price is lower`, () => {
        const base = isLightGarment(colorName) ? 0 : 1;
        const screens = print.inks.reduce((sum, n) => sum + n + base, 0);
        const from = LOWER_FROM[print.inks.length === 1 ? "front" : "frontAndBack"][screens];
        for (let quantity = 50; quantity <= 1200; quantity += 1) {
          const special = hoodieSpecialUnitPrice(print.printLocations) * quantity;
          const regular = regularTotal(quantity, colorName, print);
          assert.equal(
            regular < special,
            quantity >= from,
            `${quantity}: special $${special.toFixed(2)}, regular $${regular.toFixed(2)}`
          );
          // It never sends anyone to a regular price that is higher.
          if (regularBeatsHoodieSpecial({ quantity, colorName, ...print })) {
            assert.ok(regular < special, `${quantity}`);
          }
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
      quantity: 144,
    };
    assert.match(
      hoodieSpecialSubmissionProblem(product, { unitPrice: 28, total: 28 * 144 }) ?? "",
      /regular price is lower/
    );
    assert.equal(
      hoodieSpecialSubmissionProblem({ ...product, quantity: 60 }, { unitPrice: 28, total: 28 * 60 }),
      null
    );
  });
});
