/**
 * A tee deal keeps the shirt color it was pressed from.
 *
 * Found on the live site 2026-12-30: "Use the deal" on 24 black tees opened
 * the 24-tee deal in White with "2 colors" pressed. The price was right and
 * the shirts would have been wrong.
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readFileSync } from "node:fs";
import { garmentColorNote, matchGarmentColor } from "../lib/garment-color-match";
import { GARMENT_STYLES, listedStyle } from "../lib/garment-price-list";
import { isLightGarment } from "../lib/light-garments";
import { getApparelFieldErrors, getApparelValidationSummary } from "../lib/validation";
import { TEE_DEALS, TEE_DEAL_SWITCH, teeDealProblem } from "../lib/tee-deal";
import { defaultApparelQuote } from "../lib/apparel";

// The deals are off (tests/tee-deals-ended.test.ts). Their rules are kept, and checked here as if on.
TEE_DEAL_SWITCH.open = true;

const colorsOf = (style: string) =>
  listedStyle(style)!.colors.map((c) => ({ colorName: c.name, isAvailable: true }));

const BASIC = "39";
const SOFT = "7584";
const DEAL = TEE_DEALS[0].style;
const TEES = GARMENT_STYLES.filter((s) => [BASIC, SOFT].includes(s.catalogStyle));

const onDeal = (wanted: string) => {
  const match = matchGarmentColor(wanted, colorsOf(DEAL))!;
  return [match.color.colorName, match.how];
};

describe("the shirt color carried onto a deal's tee", () => {
  test("the colors people order most", () => {
    assert.deepEqual(onDeal("Black"), ["Black", "same"]);
    assert.deepEqual(onDeal("Navy"), ["Navy", "same"]);
    assert.deepEqual(onDeal("White"), ["White", "same"]);
    assert.deepEqual(onDeal("Sport Grey"), ["Sport Grey", "same"]);
    // The soft tee names them its own way.
    assert.deepEqual(onDeal("Solid Black Blend"), ["Black", "close"]);
    assert.deepEqual(onDeal("Heather Maroon"), ["Maroon", "close"]);
    assert.deepEqual(onDeal("Solid White Blend"), ["White", "close"]);
    assert.deepEqual(onDeal("Forest"), ["Forest Green", "close"]);
  });

  test("no color of either tee ever crosses from light to dark or back", () => {
    let checked = 0;
    for (const { catalogStyle } of TEES) {
      for (const { colorName } of colorsOf(catalogStyle)) {
        const { color } = matchGarmentColor(colorName, colorsOf(DEAL))!;
        assert.equal(isLightGarment(color.colorName), isLightGarment(colorName), colorName);
        checked += 1;
      }
    }
    assert.ok(checked > 140, String(checked));
  });

  test("any change of color is said, and one with no match has to be picked", () => {
    for (const { catalogStyle } of TEES) {
      for (const { colorName } of colorsOf(catalogStyle)) {
        const match = matchGarmentColor(colorName, colorsOf(DEAL))!;
        const note = garmentColorNote(colorName, match, "Heavy Cotton Tee");
        if (match.color.colorName === colorName) {
          assert.equal(note, null, colorName);
          continue;
        }
        assert.ok(note, colorName);
        assert.ok(note.text.includes(colorName) && note.text.includes(match.color.colorName));
        assert.equal(note.mustPick, match.how === "none", colorName);
      }
    }
  });

  test("a color that is out of stock is not carried", () => {
    const colors = colorsOf(DEAL).map((c) =>
      c.colorName === "Navy" ? { ...c, isAvailable: false } : c
    );
    const match = matchGarmentColor("Navy", colors)!;
    assert.deepEqual([match.color.colorName, match.how], ["Heather Navy", "close"]);
    assert.equal(matchGarmentColor("Navy", []), null);
  });

  test("the way back to a regular quote keeps it too", () => {
    const back = matchGarmentColor("Navy", colorsOf(BASIC))!;
    assert.deepEqual([back.color.colorName, back.how], ["Navy", "same"]);
  });
});

describe("a quote with a shirt color still to pick", () => {
  const order = {
    customer: { customerName: "Pat", email: "pat@example.com" },
    artwork: { file: {} },
    production: { needBy: "2027-03-01" },
  };
  const quote = {
    ...defaultApparelQuote,
    promo: "tees-24-2c",
    catalogStyle: DEAL,
    garmentColor: "Black",
    quantity: 24,
    sizeBreakdown: "M-24",
    printLocations: ["Front"],
    inkColors: "1 color",
  };

  test("cannot be sent until they pick, and can after", () => {
    const text = "Pick your shirt color.";
    const errors = getApparelFieldErrors({ ...quote, colorToPick: text }, order, 24, "2026-12-30");
    assert.deepEqual(errors, { garmentColor: text });
    const list = getApparelValidationSummary({ ...quote, colorToPick: text }, order, 24, "2026-12-30");
    assert.deepEqual(list, [text]);
    assert.deepEqual(getApparelFieldErrors(quote, order, 24, "2026-12-30"), {});
  });
});

describe("the page", () => {
  const page = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");

  test("hands the order's color, placement and inks to the deal", () => {
    assert.match(
      page,
      /startTeeDeal\(change\.deal, \{\s*colorName: apparelQuote\.garmentColor,\s*printLocation: change\.printLocation,\s*inkColors: change\.inkColors,/
    );
  });

  test("the deal takes black shirts with one-color art", () => {
    for (const deal of TEE_DEALS.filter((d) => d.maxScreens === 2)) {
      assert.equal(
        teeDealProblem(deal, {
          catalogStyle: deal.style,
          garmentColor: "Black",
          printLocations: ["Left Chest"],
          inkColors: "1 color",
          sizeBreakdown: `M-${deal.quantity}`,
        }),
        null
      );
    }
  });
});
