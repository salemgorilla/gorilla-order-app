/**
 * WHAT THE BROWSER MAY SAY ABOUT A FILE, AND WHERE IT DRAWS THE LINES.
 *
 * Pure logic, so every threshold is pinned at both sides of its boundary: a
 * check that is off by one pixel per inch is one customer told their file is
 * fine and another told it is not. Fixtures are the numbers measured on the
 * business card (1050 x 600 at the cut, 1088 x 638 with bleed).
 *
 * Gabe, 2026-12-16: advisory only. Nothing here blocks an order, and nothing
 * here is a validation rule; the last describe() holds that by checking the
 * module has no way to produce an error the form could be stopped by.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { BUSINESS_CARD_SIZE, RACK_CARD_SIZE, RACK_CARD_SIZE_LARGE } from "../lib/paper";
import {
  CHECK_CODES,
  CODE_LEVEL,
  EDGE_INK_MIN,
  PROOF_DELIVERIES,
  FIT_TIE,
  FIT_TOLERANCE,
  SHARP_MIN_PPI,
  SOFT_MIN_PPI,
  classifyPpi,
  edgeInkShare,
  evaluateProof,
  evaluateSide,
  fitArt,
  isProofDelivery,
  layoutFromArt,
  ppiFor,
  proofSummary,
  sideAddressed,
  type ProofCode,
  type ProofSideRead,
} from "../lib/paper-proof-checks";
import { paperProofGeometry } from "../lib/paper-proof-geometry";

const POSTCARD_SIZE = '4" x 6"';

function geometry(productId: string, size: string, layout: "wide" | "tall") {
  const found = paperProofGeometry({ productId, size } as never, layout);
  assert.ok(found, `${productId} ${layout}`);
  return found;
}

const cardWide = geometry("business-cards", BUSINESS_CARD_SIZE, "wide");
const cardTall = geometry("business-cards", BUSINESS_CARD_SIZE, "tall");

const image = (w: number, h: number, edgeInk: number | null = 1): ProofSideRead => ({
  kind: "image",
  w,
  h,
  edgeInk,
});

const codesOf = (read: ProofSideRead, g = cardWide) =>
  evaluateSide("front", read, g).checks.map((check) => check.code);

describe("how the art sits on the sheet", () => {
  it("1050 x 600 on a 3.5 x 2 card is the cut size, at 300 pixels per inch, and stops at the cut", () => {
    const side = evaluateSide("front", image(1050, 600), cardWide);

    assert.equal(side.fit, "trim");
    assert.equal(side.ppi, 300);
    assert.deepEqual(
      side.checks.map((check) => check.code),
      ["sharp", "match-trim", "stops-at-cut"]
    );
  });

  it("1088 x 638 is the cut size plus bleed, and reaches the edge", () => {
    const side = evaluateSide("front", image(1088, 638), cardWide);

    assert.equal(side.fit, "bleed");
    assert.equal(side.ppi, 300);
    assert.deepEqual(
      side.checks.map((check) => check.code),
      ["sharp", "match-bleed", "reaches"]
    );
  });

  it("a square file is neither shape: scaled to fill, shape flagged, no bleed question", () => {
    const side = evaluateSide("front", image(1000, 1000), cardWide);

    assert.equal(side.fit, "cover");
    assert.equal(side.ppi, 276);
    assert.deepEqual(
      side.checks.map((check) => check.code),
      ["soft", "mismatch"]
    );
  });

  it("tall art against the wide card reads 166 pixels per inch and a different shape", () => {
    // Why the layout follows the art: the same file is a perfect fit one way
    // round and a crop the other.
    const side = evaluateSide("front", image(600, 1050), cardWide);
    assert.equal(side.fit, "cover");
    assert.equal(side.ppi, 166);
    assert.ok(side.checks.some((check) => check.code === "mismatch"));

    const turned = evaluateSide("front", image(600, 1050), cardTall);
    assert.equal(turned.fit, "trim");
    assert.equal(turned.ppi, 300);
  });

  it("matches the shape within 1.5%, and not beyond it", () => {
    assert.equal(FIT_TOLERANCE, 0.015);
    const trimShape = cardWide.trim.w / cardWide.trim.h;
    const sheetShape = cardWide.sheet.w / cardWide.sheet.h;

    // Above the cut shape nothing else competes: the edge of the tolerance.
    assert.equal(fitArt({ w: 1000 * trimShape * 1.014, h: 1000 }, cardWide), "trim");
    assert.equal(fitArt({ w: 1000 * trimShape * 1.016, h: 1000 }, cardWide), "cover");

    // Below the sheet shape, likewise, for the other target.
    assert.equal(fitArt({ w: 1000 * sheetShape * 0.986, h: 1000 }, cardWide), "bleed");
    assert.equal(fitArt({ w: 1000 * sheetShape * 0.984, h: 1000 }, cardWide), "cover");
  });

  it("calls a file between the cut and the sheet a tie, graded as the cut size", () => {
    // A 4 x 6 card and its bleed sheet differ by 1% in shape, so there is a
    // band of files that cannot honestly be called either.
    const post = geometry("postcards", POSTCARD_SIZE, "tall");
    const halfway = (post.trim.w / post.trim.h + post.sheet.w / post.sheet.h) / 2;

    assert.equal(FIT_TIE, 0.0025);
    assert.equal(fitArt({ w: halfway * 10000, h: 10000 }, post), "either");
    // Clear of the band on either side, the closer target wins.
    assert.equal(fitArt({ w: post.trim.w * 300, h: post.trim.h * 300 }, post), "trim");
    assert.equal(fitArt({ w: post.sheet.w * 300, h: post.sheet.h * 300 }, post), "bleed");

    const side = evaluateSide("front", image(6701, 10000), post);
    assert.equal(side.fit, "either");
    assert.ok(side.checks.some((check) => check.code === "match-trim"));
    assert.ok(side.checks.some((check) => check.code === "cannot-tell"));
  });

  it("every product's cut size and sheet are told apart when they are exact", () => {
    for (const [product, size] of [
      ["business-cards", BUSINESS_CARD_SIZE],
      ["rack-cards", RACK_CARD_SIZE],
      ["rack-cards", RACK_CARD_SIZE_LARGE],
      ["postcards", POSTCARD_SIZE],
    ] as const) {
      for (const layout of ["wide", "tall"] as const) {
        const g = geometry(product, size, layout);

        assert.equal(fitArt({ w: g.trim.w * 300, h: g.trim.h * 300 }, g), "trim", `${product} ${layout} trim`);
        assert.equal(fitArt({ w: g.sheet.w * 300, h: g.sheet.h * 300 }, g), "bleed", `${product} ${layout} bleed`);
      }
    }
  });

  it("refuses to be fooled by a file with no usable size", () => {
    assert.equal(fitArt({ w: 0, h: 600 }, cardWide), "cover");
    assert.equal(fitArt({ w: 1050, h: Number.NaN }, cardWide), "cover");
    assert.equal(fitArt({ w: -5, h: -5 }, cardWide), "cover");
  });
});

describe("sharpness, at both sides of each boundary", () => {
  it("pass is 295 and up, warn 150 to 294, fail below 150", () => {
    assert.equal(SHARP_MIN_PPI, 295);
    assert.equal(SOFT_MIN_PPI, 150);

    assert.equal(classifyPpi(300), "sharp");
    assert.equal(classifyPpi(295), "sharp");
    assert.equal(classifyPpi(294), "soft");
    assert.equal(classifyPpi(150), "soft");
    assert.equal(classifyPpi(149), "small");
    assert.equal(classifyPpi(0), "small");
  });

  it("is judged on the rounded number, so the figure shown and its verdict agree", () => {
    // 1030 px across 3.5 in is 294.29, which reads "294" and is a soft;
    // 1033 px is 295.14, which reads "295" and is sharp.
    const soft = evaluateSide("front", image(1030, 589), cardWide);
    assert.equal(soft.ppi, 294);
    assert.equal(soft.checks[0].code, "soft");

    const sharp = evaluateSide("front", image(1033, 591), cardWide);
    assert.equal(sharp.ppi, 295);
    assert.equal(sharp.checks[0].code, "sharp");

    // 1031 px is 294.57: it ROUNDS to 295 (sharp). Truncating it to 294 would
    // call a file soft that the screen says is "about 295".
    const rounds = evaluateSide("front", image(1031, 590), cardWide);
    assert.equal(rounds.ppi, 295);
    assert.equal(rounds.checks[0].code, "sharp");
  });

  it("goes by the smaller axis of the fitted box", () => {
    // Wide enough across, thin down: the thin axis is what the press sees.
    assert.equal(ppiFor({ w: 1050, h: 400 }, cardWide, "trim"), 200);
  });

  it("measures a file that includes bleed against the sheet, not the cut size", () => {
    assert.equal(ppiFor({ w: 1088, h: 638 }, cardWide, "bleed"), 300);
    // The same pixels against the cut size would overstate it.
    assert.equal(ppiFor({ w: 1088, h: 638 }, cardWide, "trim"), 311);
  });

  it("a small file is the one loud row", () => {
    const side = evaluateSide("front", image(350, 200), cardWide);
    assert.equal(side.ppi, 100);
    assert.equal(side.checks[0].code, "small");
    assert.equal(CODE_LEVEL.small, "fail");
  });

  it("ignores any resolution tag the file carries: only pixels count", () => {
    // The reader hands over a width and a height and nothing else, so a
    // screenshot that says 72 dpi cannot lower the figure and a 300 dpi tag
    // on a tiny file cannot raise it.
    const read = image(350, 200) as ProofSideRead & { dpi?: number };
    read.dpi = 300;
    assert.equal(evaluateSide("front", read, cardWide).ppi, 100);
  });
});

describe("does the art reach the edge?", () => {
  it("only when the outer ring is coloured; white edges need nothing", () => {
    assert.equal(EDGE_INK_MIN, 0.6);

    assert.deepEqual(codesOf(image(1050, 600, 0)).slice(2), ["white-edges"]);
    assert.deepEqual(codesOf(image(1088, 638, 0.59)).slice(2), ["white-edges"]);
    assert.deepEqual(codesOf(image(1088, 638, 0.6)).slice(2), ["reaches"]);
    assert.deepEqual(codesOf(image(1050, 600, 0.6)).slice(2), ["stops-at-cut"]);
  });

  it("says so when the edge could not be read", () => {
    assert.deepEqual(codesOf(image(1050, 600, null)).slice(2), ["cannot-tell"]);
  });

  it("is not asked of a file that was scaled to fill", () => {
    assert.equal(codesOf(image(1000, 1000, 1)).includes("reaches"), false);
    assert.equal(codesOf(image(1000, 1000, 1)).includes("stops-at-cut"), false);
  });
});

describe("the layout the art points at", () => {
  const spec = { productId: "business-cards", size: BUSINESS_CARD_SIZE } as never;

  it("is the one whose shape is closer", () => {
    assert.equal(layoutFromArt([image(1050, 600)], spec), "wide");
    assert.equal(layoutFromArt([image(600, 1050)], spec), "tall");
    assert.equal(layoutFromArt([image(1088, 638)], spec), "wide");
  });

  it("does not decide for a square file: it falls through to the product's default", () => {
    assert.equal(layoutFromArt([image(1000, 1000)], spec), null);
    assert.equal(
      layoutFromArt([image(1000, 1000)], { productId: "rack-cards", size: RACK_CARD_SIZE } as never),
      null
    );
  });

  it("follows the first picture it can read", () => {
    assert.equal(layoutFromArt([{ kind: "received", format: "pdf" }, image(600, 1050)], spec), "tall");
    assert.equal(layoutFromArt([image(600, 1050), image(1050, 600)], spec), "tall");
  });

  it("has no opinion without a picture", () => {
    assert.equal(layoutFromArt([], spec), null);
    assert.equal(layoutFromArt([{ kind: "none" }, { kind: "reading" }], spec), null);
    assert.equal(layoutFromArt([{ kind: "received", format: "eps" }], spec), null);
    assert.equal(layoutFromArt([image(0, 0)], spec), null);
  });

  it("works for the wide-by-default rack card shape too", () => {
    const rack = { productId: "rack-cards", size: RACK_CARD_SIZE } as never;
    assert.equal(layoutFromArt([image(1050, 2550)], rack), "tall");
    assert.equal(layoutFromArt([image(2550, 1050)], rack), "wide");
  });
});

describe("both sides, and what a file we cannot draw says", () => {
  it("a front alone, when the back does not print, says nothing about a back", () => {
    const sides = evaluateProof({ geometry: cardWide, front: image(1050, 600), back: null });
    assert.deepEqual(sides.map((side) => side.side), ["front"]);
  });

  it("a printed back with no file is a note, once the front has something to be the other half of", () => {
    const sides = evaluateProof({ geometry: cardWide, front: image(1050, 600), back: { kind: "none" } });

    assert.deepEqual(sides.map((side) => side.side), ["front", "back"]);
    assert.deepEqual(sides[1].checks, [{ id: "back", code: "no-back" }]);
    assert.equal(sides[1].kind, "none");
  });

  it("nothing is said about the back before anything is said about the front", () => {
    const sides = evaluateProof({ geometry: cardWide, front: { kind: "none" }, back: { kind: "none" } });
    assert.deepEqual(sides[0].checks, []);
    assert.deepEqual(sides[1].checks, []);
  });

  it("a file in both places is checked in both places", () => {
    const sides = evaluateProof({ geometry: cardWide, front: image(1050, 600), back: image(1088, 638) });
    assert.equal(sides[0].fit, "trim");
    assert.equal(sides[1].fit, "bleed");
    assert.equal(sides[1].checks.some((check) => check.code === "no-back"), false);
  });

  it("a PDF, AI, EPS or SVG is received, not read: one note and nothing about its pixels", () => {
    for (const format of ["pdf", "ai", "eps", "svg", "other"] as const) {
      const side = evaluateSide("front", { kind: "received", format }, cardWide);

      assert.equal(side.kind, "received");
      assert.equal(side.format, format);
      assert.deepEqual(side.checks, [{ id: "file", code: "cannot-draw" }]);
      assert.equal(side.px, undefined);
      assert.equal(side.ppi, undefined);
      assert.equal(side.fit, undefined);
    }
  });

  it("a file still being read has no verdict yet", () => {
    const side = evaluateSide("front", { kind: "reading" }, cardWide);
    assert.equal(side.kind, "reading");
    assert.deepEqual(side.checks, []);
  });
});

describe("sending a side another way", () => {
  // Gabe, 2026-12-16: keep "Back not added", but let people send the art later,
  // as another file type or size, or by email. The choice REPLACES the warning.
  const photo = image(1088, 638);

  it("there are four ways, and upload is the first", () => {
    assert.deepEqual([...PROOF_DELIVERIES], ["upload", "email", "later", "other"]);
    for (const word of PROOF_DELIVERIES) assert.equal(isProofDelivery(word), true, word);
    for (const word of ["", "Upload", "mail", "UPLOAD", "<b>", undefined, null, 4, {}]) {
      assert.equal(isProofDelivery(word), false, String(word));
    }
  });

  it("a side with no file carries the choice, and upload (the default) carries nothing", () => {
    assert.deepEqual(evaluateSide("back", { kind: "none" }, cardWide), { side: "back", kind: "none", checks: [] });
    assert.deepEqual(evaluateSide("back", { kind: "none" }, cardWide, "upload"), { side: "back", kind: "none", checks: [] });

    for (const delivery of ["email", "later", "other"] as const) {
      assert.deepEqual(evaluateSide("back", { kind: "none" }, cardWide, delivery), {
        side: "back",
        kind: "none",
        delivery,
        checks: [],
      });
    }
  });

  it("a file on the side settles it: the choice means nothing, and is not carried", () => {
    for (const read of [image(1050, 600), { kind: "received", format: "pdf" } as const, { kind: "reading" } as const]) {
      const side = evaluateSide("front", read, cardWide, "email");
      assert.equal("delivery" in side, false, read.kind);
    }
  });

  it("the choice replaces the back warning instead of sitting beside it", () => {
    const warned = evaluateProof({ geometry: cardWide, front: photo, back: { kind: "none" } });
    assert.deepEqual(warned[1].checks, [{ id: "back", code: "no-back" }]);

    for (const delivery of ["email", "later", "other"] as const) {
      const said = evaluateProof({ geometry: cardWide, front: photo, back: { kind: "none" }, delivery: { back: delivery } });

      assert.deepEqual(said[1].checks, [], delivery);
      assert.equal(said[1].delivery, delivery);
      // And with nothing worth a look left, the verdict follows.
      assert.deepEqual(proofSummary(said), { drawn: 1, worthALook: 0 });
    }
  });

  it("choosing upload restores the checks", () => {
    const said = evaluateProof({ geometry: cardWide, front: photo, back: { kind: "none" }, delivery: { back: "email" } });
    const back = evaluateProof({ geometry: cardWide, front: photo, back: { kind: "none" }, delivery: { back: "upload" } });

    assert.deepEqual(said[1].checks, []);
    assert.deepEqual(back[1].checks, [{ id: "back", code: "no-back" }]);
    assert.deepEqual(back, warnedFor());

    function warnedFor() {
      return evaluateProof({ geometry: cardWide, front: photo, back: { kind: "none" } });
    }
  });

  it("a front dealt with another way is something for the back to be the other half of", () => {
    const sides = evaluateProof({ geometry: cardWide, front: { kind: "none" }, back: { kind: "none" }, delivery: { front: "later" } });

    assert.equal(sides[0].delivery, "later");
    assert.deepEqual(sides[0].checks, []);
    assert.deepEqual(sides[1].checks, [{ id: "back", code: "no-back" }]);
  });

  it("but a front nobody has said anything about leaves the back unspoken for too", () => {
    const sides = evaluateProof({ geometry: cardWide, front: { kind: "none" }, back: { kind: "none" } });
    assert.deepEqual(sides[1].checks, []);
  });

  it("a front with nothing on it and a back with a file is checked as a back", () => {
    const sides = evaluateProof({ geometry: cardWide, front: { kind: "none" }, back: photo, delivery: { front: "email" } });
    assert.equal(sides[1].kind, "image");
    assert.equal(sides[1].fit, "bleed");
  });

  it("a side is 'dealt with' by a file of any kind, or by a choice", () => {
    assert.equal(sideAddressed({ kind: "none" }), false);
    assert.equal(sideAddressed({ kind: "none", delivery: "email" }), true);
    assert.equal(sideAddressed({ kind: "image" }), true);
    assert.equal(sideAddressed({ kind: "received" }), true);
    assert.equal(sideAddressed({ kind: "reading" }), true);
  });

  it("a one-sided product has nothing to choose about a back", () => {
    const sides = evaluateProof({ geometry: cardWide, front: photo, back: null, delivery: { back: "email" } });
    assert.deepEqual(sides.map((side) => side.side), ["front"]);
  });

  it("is advisory: no choice produces an error, a throw or a check that can block", () => {
    for (const delivery of PROOF_DELIVERIES) {
      const sides = evaluateProof({ geometry: cardWide, front: { kind: "none" }, back: { kind: "none" }, delivery: { front: delivery, back: delivery } });
      for (const side of sides) {
        for (const check of side.checks) assert.notEqual(CODE_LEVEL[check.code], "fail");
      }
    }
  });
});

describe("the one line above the rows", () => {
  const sides = (...reads: ProofSideRead[]) =>
    evaluateProof({ geometry: cardWide, front: reads[0], back: reads[1] ?? null });

  it("counts only what is worth a look: warnings and the loud one, never notes", () => {
    const summary = proofSummary(sides(image(1050, 600), { kind: "none" }));
    // stops-at-cut and no-back
    assert.deepEqual(summary, { drawn: 1, worthALook: 2 });

    assert.deepEqual(proofSummary(sides(image(1088, 638, 0))), { drawn: 1, worthALook: 0 });
    assert.deepEqual(proofSummary(sides(image(350, 200))), { drawn: 1, worthALook: 2 });
  });

  it("never calls a file nobody read 'drawn', so 'looks right' cannot be said about it", () => {
    assert.deepEqual(proofSummary(sides({ kind: "received", format: "pdf" })), {
      drawn: 0,
      worthALook: 0,
    });
    assert.deepEqual(proofSummary(sides({ kind: "none" })), { drawn: 0, worthALook: 0 });
  });
});

describe("the outer ring of a picture", () => {
  const rgba = (w: number, h: number, pixel: (x: number, y: number) => [number, number, number, number]) => {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) data.set(pixel(x, y), (y * w + x) * 4);
    }
    return data;
  };

  it("is fully covered for colour to the edge", () => {
    assert.equal(edgeInkShare(rgba(20, 10, () => [200, 30, 30, 255]), 20, 10), 1);
  });

  it("is empty for paper white, and for see-through", () => {
    assert.equal(edgeInkShare(rgba(20, 10, () => [255, 255, 255, 255]), 20, 10), 0);
    assert.equal(edgeInkShare(rgba(20, 10, () => [241, 245, 250, 255]), 20, 10), 0);
    assert.equal(edgeInkShare(rgba(20, 10, () => [10, 10, 10, 0]), 20, 10), 0);
    assert.equal(edgeInkShare(rgba(20, 10, () => [10, 10, 10, 127]), 20, 10), 0);
  });

  it("counts a pale tint that is not quite white as colour", () => {
    assert.equal(edgeInkShare(rgba(20, 10, () => [238, 240, 240, 255]), 20, 10), 1);
  });

  it("looks only at the ring: a coloured middle with white edges has nothing to bleed", () => {
    const data = rgba(20, 10, (x, y) =>
      x === 0 || y === 0 || x === 19 || y === 9 ? [255, 255, 255, 255] : [20, 20, 20, 255]
    );
    assert.equal(edgeInkShare(data, 20, 10), 0);
  });

  it("is the share of the ring, counted once at the corners", () => {
    // 4 x 3: the ring is 10 pixels. Colour only the top row (4 of them).
    const data = rgba(4, 3, (_x, y) => (y === 0 ? [0, 0, 0, 255] : [255, 255, 255, 255]));
    assert.equal(edgeInkShare(data, 4, 3), 0.4);
  });

  it("copes with a picture one pixel tall or wide, and with nothing", () => {
    assert.equal(edgeInkShare(rgba(5, 1, () => [0, 0, 0, 255]), 5, 1), 1);
    assert.equal(edgeInkShare(rgba(1, 5, () => [0, 0, 0, 255]), 1, 5), 1);
    assert.equal(edgeInkShare(new Uint8ClampedArray(0), 0, 0), 0);
  });
});

describe("the codes are a closed set", () => {
  const all = Object.keys(CODE_LEVEL) as ProofCode[];

  it("every code belongs to exactly one check", () => {
    for (const code of all) {
      const homes = Object.entries(CHECK_CODES).filter(([, codes]) => codes.includes(code));
      assert.equal(homes.length, 1, code);
    }

    const listed = Object.values(CHECK_CODES).flat();
    assert.equal(new Set(listed).size, all.length);
  });

  it("only one code is the loud level, and notes never count as warnings", () => {
    assert.deepEqual(
      all.filter((code) => CODE_LEVEL[code] === "fail"),
      ["small"]
    );
    assert.deepEqual(
      all.filter((code) => CODE_LEVEL[code] === "note").sort(),
      ["cannot-draw", "cannot-tell", "white-edges"]
    );
  });
});

describe("advisory only: no way for this module to stop an order", () => {
  const source = readFileSync(new URL("../lib/paper-proof-checks.ts", import.meta.url), "utf8");

  it("has no field error, no validation key and no step", () => {
    const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");

    assert.doesNotMatch(code, /FieldKey|FIELD_STEP|FieldErrors|validation|getFirstStepWithError/);
    assert.doesNotMatch(code, /throw |reject\(/);
  });
});
