/**
 * THE NUMBERS THE PAPER PROOF IS DRAWN FROM.
 *
 * Gabe, 2026-12-16: guides are drawn from numbers, never from anybody's
 * template image; the safe area is 1/16 inch inside the cut line; a tall card
 * is the same product as a wide one. These tests hold the numbers, hold the
 * catalogue and the guides to each other in BOTH directions, and hold the
 * module itself free of anything that is not a number.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import {
  BUSINESS_CARD_SIZE,
  DOUBLE_SIDED,
  RACK_CARD_SIZE,
  RACK_CARD_SIZE_LARGE,
  SINGLE_SIDED,
  defaultPaperSpec,
  paperProducts,
} from "../lib/paper";
import {
  PROOF_BLEED_IN,
  PROOF_LAYOUTS,
  PROOF_SAFE_IN,
  describeInches,
  describeInchesPlain,
  formatInches,
  inchFraction,
  isProofLayout,
  paperPrintsBack,
  paperProofDefaultLayout,
  paperProofGeometry,
  paperProofNoun,
  paperProofSupported,
} from "../lib/paper-proof-geometry";

/** The maker's name, spelled in pieces so this file stays clean of it too. */
const MAKER = ["4", "o", "v", "e", "r"].join("");

const POSTCARD_SIZE = '4" x 6"';

const spec = (productId: string, size: string) => ({ productId, size }) as never;

describe("which sizes have guides, walked from the catalogue in both directions", () => {
  const supported: string[] = [];
  const unsupported: string[] = [];

  for (const product of paperProducts) {
    for (const size of product.sizes) {
      (paperProofSupported({ productId: product.id, size: size.label }) ? supported : unsupported).push(
        `${product.id} | ${size.label}`
      );
    }
  }

  it("is exactly business cards, both rack cards and postcards", () => {
    assert.deepEqual(supported.sort(), [
      `business-cards | ${BUSINESS_CARD_SIZE}`,
      `postcards | ${POSTCARD_SIZE}`,
      `rack-cards | ${RACK_CARD_SIZE}`,
      `rack-cards | ${RACK_CARD_SIZE_LARGE}`,
    ]);
  });

  it("leaves every folded, die-cut and other product with today's plain preview", () => {
    // Absence IS the fallback: a product that is not measured has no geometry,
    // so no proof can be drawn for it by mistake.
    for (const id of [
      "greeting-cards",
      "flyers",
      "brochures",
      "presentation-folders",
      "announcement-cards",
      "booklets",
      "bookmarks",
      "door-hangers",
      "envelopes",
      "event-tickets",
      "hang-tags",
      "letterhead",
      "magnets",
      "menus",
      "ncr-forms",
      "notepads",
      "social-cards",
      "table-tents",
      "trading-cards",
      "calendars",
    ]) {
      assert.ok(
        unsupported.some((entry) => entry.startsWith(`${id} |`)),
        `${id} must have no guides in stage one`
      );
      assert.equal(paperProofGeometry(defaultPaperSpec(id as never), "wide"), null, id);
    }
  });

  it("an unknown product or a size the catalogue does not sell has none either", () => {
    assert.equal(paperProofSupported(spec("banners", BUSINESS_CARD_SIZE)), false);
    assert.equal(paperProofSupported(spec("business-cards", '9" x 12"')), false);
    assert.equal(paperProofGeometry(spec("business-cards", "nope"), "wide"), null);
    assert.equal(paperProofDefaultLayout(spec("banners", "x")), null);
  });
});

describe("the measured numbers", () => {
  it("bleed and safe are 1/16 inch, as measured", () => {
    assert.equal(PROOF_BLEED_IN, 0.0625);
    assert.equal(PROOF_SAFE_IN, 0.0625);
  });

  const cases: [string, string, "wide" | "tall", [number, number], [number, number]][] = [
    // product, size, layout, trim, sheet (trim plus 1/16 inch on every side)
    ["business-cards", BUSINESS_CARD_SIZE, "wide", [3.5, 2], [3.625, 2.125]],
    ["business-cards", BUSINESS_CARD_SIZE, "tall", [2, 3.5], [2.125, 3.625]],
    ["rack-cards", RACK_CARD_SIZE, "tall", [3.5, 8.5], [3.625, 8.625]],
    ["rack-cards", RACK_CARD_SIZE, "wide", [8.5, 3.5], [8.625, 3.625]],
    ["rack-cards", RACK_CARD_SIZE_LARGE, "tall", [4, 9], [4.125, 9.125]],
    ["rack-cards", RACK_CARD_SIZE_LARGE, "wide", [9, 4], [9.125, 4.125]],
    ["postcards", POSTCARD_SIZE, "tall", [4, 6], [4.125, 6.125]],
    ["postcards", POSTCARD_SIZE, "wide", [6, 4], [6.125, 4.125]],
  ];

  for (const [product, size, layout, trim, sheet] of cases) {
    it(`${product} ${size} ${layout}: cut ${trim.join(" x ")}, sheet ${sheet.join(" x ")}`, () => {
      const geometry = paperProofGeometry(spec(product, size), layout);

      assert.ok(geometry);
      assert.deepEqual([geometry.trim.w, geometry.trim.h], trim);
      assert.deepEqual([geometry.sheet.w, geometry.sheet.h], sheet);
      assert.equal(geometry.bleed, 0.0625);
      assert.equal(geometry.safe, 0.0625);
      assert.equal(geometry.layout, layout);
    });
  }

  it("a card with bleed is 3.625 x 2.125 and not 3.75 x 2.25 (0.125 is the TOTAL)", () => {
    // The pitfall written rules lay for a careful reader: "0.125 bleed" read
    // per side builds a 3.75 x 2.25 card. Pinned so nobody reads it that way.
    const geometry = paperProofGeometry(spec("business-cards", BUSINESS_CARD_SIZE), "wide");
    assert.deepEqual(geometry?.sheet, { w: 3.625, h: 2.125 });
  });

  it("the safe line sits inside the cut line, which sits inside the sheet", () => {
    for (const product of paperProducts) {
      for (const size of product.sizes) {
        for (const layout of PROOF_LAYOUTS) {
          const geometry = paperProofGeometry({ productId: product.id, size: size.label }, layout);
          if (!geometry) continue;

          assert.ok(geometry.trim.w - 2 * geometry.safe > 0);
          assert.ok(geometry.trim.h - 2 * geometry.safe > 0);
          assert.equal(geometry.sheet.w, geometry.trim.w + 2 * geometry.bleed);
          assert.equal(geometry.sheet.h, geometry.trim.h + 2 * geometry.bleed);
        }
      }
    }
  });

  it("wide is the long side across and tall is the short side across, for every size", () => {
    for (const product of paperProducts) {
      for (const size of product.sizes) {
        const wide = paperProofGeometry({ productId: product.id, size: size.label }, "wide");
        const tall = paperProofGeometry({ productId: product.id, size: size.label }, "tall");
        if (!wide || !tall) continue;

        assert.ok(wide.trim.w > wide.trim.h);
        assert.ok(tall.trim.h > tall.trim.w);
        // Same card, turned: the very same two lengths.
        assert.deepEqual([wide.trim.w, wide.trim.h], [tall.trim.h, tall.trim.w]);
      }
    }
  });
});

describe("wide and tall are one product", () => {
  it("business cards and postcards start wide, rack cards tall", () => {
    assert.equal(paperProofDefaultLayout(spec("business-cards", BUSINESS_CARD_SIZE)), "wide");
    assert.equal(paperProofDefaultLayout(spec("postcards", POSTCARD_SIZE)), "wide");
    assert.equal(paperProofDefaultLayout(spec("rack-cards", RACK_CARD_SIZE)), "tall");
    assert.equal(paperProofDefaultLayout(spec("rack-cards", RACK_CARD_SIZE_LARGE)), "tall");
  });

  it("the layout is a drawing choice and never part of the product", () => {
    // Nothing about wide or tall lives in the catalogue or the spec, so it
    // cannot change what is priced: the same spec draws either way.
    const catalogue = JSON.stringify(paperProducts);
    assert.doesNotMatch(catalogue, /"wide"|"tall"|layout/i);
    assert.equal(
      JSON.stringify(defaultPaperSpec("business-cards")).includes("layout"),
      false
    );
  });

  it("only wide and tall are layouts", () => {
    assert.deepEqual([...PROOF_LAYOUTS], ["wide", "tall"]);
    assert.equal(isProofLayout("wide"), true);
    assert.equal(isProofLayout("tall"), true);
    assert.equal(isProofLayout("square"), false);
    assert.equal(isProofLayout(undefined), false);
  });
});

describe("the shop's own template id", () => {
  const ids: string[] = [];

  for (const product of paperProducts) {
    for (const size of product.sizes) {
      for (const layout of PROOF_LAYOUTS) {
        const geometry = paperProofGeometry({ productId: product.id, size: size.label }, layout);
        if (geometry) ids.push(geometry.templateId);
      }
    }
  }

  it("is built from the product, the cut size and the layout, and is unique", () => {
    assert.equal(ids.length, 8);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(ids.includes("business-cards-3.5x2-wide"));
    assert.ok(ids.includes("business-cards-2x3.5-tall"));
    assert.ok(ids.includes("rack-cards-3.5x8.5-tall"));
    assert.ok(ids.includes("rack-cards-9x4-wide"));
    assert.ok(ids.includes("postcards-4x6-tall"));
  });

  it("is never a file name or an address", () => {
    for (const id of ids) {
      assert.match(id, /^[a-z-]+-[\d.]+x[\d.]+-(wide|tall)$/);
    }
  });
});

describe("a back that prints", () => {
  it("is the printed-back choice, where there is a choice", () => {
    for (const id of ["business-cards", "rack-cards", "postcards"] as const) {
      assert.equal(paperPrintsBack({ productId: id, sides: DOUBLE_SIDED }), true, id);
      assert.equal(paperPrintsBack({ productId: id, sides: SINGLE_SIDED }), false, id);
    }
  });

  it("is never asked of a product with one fixed way of printing, or an unknown one", () => {
    assert.equal(paperPrintsBack({ productId: "presentation-folders", sides: DOUBLE_SIDED }), false);
    assert.equal(paperPrintsBack({ productId: "banners" as never, sides: DOUBLE_SIDED }), false);
  });

  it("the default spec prints a back, so a first-time customer is asked about it", () => {
    assert.equal(paperPrintsBack(defaultPaperSpec("business-cards")), true);
  });
});

describe("the small formatters", () => {
  it("writes inches without float dust", () => {
    assert.equal(formatInches(3.5), "3.5");
    assert.equal(formatInches(2), "2");
    assert.equal(formatInches(3.5 + 2 * 0.0625), "3.625");
    assert.equal(formatInches(0.1 + 0.2), "0.3");
    assert.equal(describeInches({ w: 3.5, h: 2 }), '3.5" x 2"');
    assert.equal(describeInchesPlain({ w: 3.5, h: 2 }), "3.5 x 2 in");
  });

  it("says a bleed the way a print shop does", () => {
    assert.equal(inchFraction(0.0625), "1/16");
    assert.equal(inchFraction(0.125), "1/8");
    assert.equal(inchFraction(0.25), "1/4");
    assert.equal(inchFraction(0.5), "1/2");
    assert.equal(inchFraction(1), "1");
    assert.equal(inchFraction(0), "0");
  });

  it("names the product in a sentence", () => {
    assert.equal(paperProofNoun("business-cards"), "business card");
    assert.equal(paperProofNoun("rack-cards"), "rack card");
    assert.equal(paperProofNoun("postcards"), "postcard");
  });
});

describe("nothing here is anybody's template, and nothing here is money", () => {
  const source = readFileSync(
    new URL("../lib/paper-proof-geometry.ts", import.meta.url),
    "utf8"
  );
  const everything = [
    source,
    JSON.stringify(
      paperProducts.flatMap((product) =>
        product.sizes.flatMap((size) =>
          PROOF_LAYOUTS.map((layout) =>
            paperProofGeometry({ productId: product.id, size: size.label }, layout)
          )
        )
      )
    ),
  ].join("\n");

  it("names no maker, no file, no address", () => {
    assert.doesNotMatch(everything, new RegExp(MAKER, "i"));
    assert.doesNotMatch(everything, /\.(eps|jpg|jpeg|png|pdf)\b/i);
    assert.doesNotMatch(everything, /https?:\/\//i);
  });

  it("carries no price, cost or fee", () => {
    assert.doesNotMatch(everything.replace(/\/\*[\s\S]*?\*\//g, ""), /\bprice|\bcost|\$\d|markup|wholesale/i);
  });
});
