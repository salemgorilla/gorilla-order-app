/**
 * CHOOSING A GARMENT COLOUR HAS TO LOOK LIKE SOMETHING HAPPENED.
 *
 * ── THE DEFECT ────────────────────────────────────────────────────────────
 * Reported by Gabe, 2026-09-07: "when I press a color there is no indication,
 * or not one very visible, for me to know that the color has been chosen."
 *
 * The whole selected state was a 1px border changing colour and the fill
 * going from `bg-white/70` to `bg-white`. Two signals, both colour, one of
 * them a 30% opacity change on an off-white page — in a grid of up to 84
 * cells. There was no `aria-pressed`, so assistive tech was told nothing at
 * all, and the design system's own rule is that colour is NEVER the only
 * signal (DESIGN-SYSTEM §2, and the product cards a step earlier carry a
 * SELECTED badge for exactly this reason).
 *
 * ── WHY A SWATCH IS THE HARD CASE ─────────────────────────────────────────
 * The cell IS a colour, so a coloured edge competes with the thing being
 * chosen. The selected state is the house one (brand sheet, 2027-01-01): a
 * 4px black line, a purple "Selected" tag with the word in it, and an
 * ink-black ring on the swatch itself.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";

const builder = readFileSync(
  new URL("../features/apparel/ApparelBuilder.tsx", import.meta.url),
  "utf8"
);

/** Each control sliced out, so no assertion can be satisfied by a sibling. */
function panel(from: string, to: string) {
  const start = builder.indexOf(from);
  const end = builder.indexOf(to, start);
  const slice = builder.slice(start, end);

  if (start < 0 || end < 0 || !slice) {
    throw new Error(`could not slice ${from} -> ${to}`);
  }

  return slice;
}

const swatch = panel("Garment color", "</button>");
const garmentCard = panel("filteredSsProducts.map", "</button>");
const sizeCard = panel("Garment prices by size", "</button>");

describe("the selected colour says so to assistive tech", () => {
  test("the swatch is a toggle button", () => {
    assert.match(swatch, /aria-pressed=\{isSelected\}/);
  });
});

describe("and says so without relying on colour", () => {
  test("a word, not just a hue", () => {
    // The signal that survives greyscale, colour-blindness and a photograph
    // of the screen. Same badge the product cards use.
    assert.match(swatch, /tag-on[\s\S]{0,60}Selected/);
  });

  test("the swatch itself is ringed in ink, never in the brand green", () => {
    // A green ring on a green swatch is no ring. Ink is the one colour no
    // garment blank in the catalogue can hide.
    assert.match(swatch, /outline-\[var\(--ink-black\)\]/);
  });

  test("the ring is an outline, so selecting cannot reflow the grid", () => {
    // A border would add width to a 28px chip and nudge its row. The product
    // cards' own note explains the same trap for a 1px→2px step.
    assert.match(swatch, /outline outline-2/);
    assert.doesNotMatch(swatch, /border-2 border-\[var\(--ink-black\)\]/);
  });
});

describe("the edge actually changes", () => {
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

  test("selected is the heavy black line, on every picker", () => {
    // bg-white/70 → bg-white was the old "signal": a 30% opacity step against
    // an off-white page, which is what made this invisible in the first place.
    assert.match(swatch, /isSelected\s*\?\s*"pick-on"/);
    const rule = css.slice(css.indexOf(".pick-on"), css.indexOf("}", css.indexOf(".pick-on")));
    assert.match(rule, /var\(--ink-black\)/);
  });
});

describe("the states cannot collide", () => {
  test("an out-of-stock colour is unpickable, so it can never be selected", () => {
    assert.match(swatch, /disabled=\{color\.outOfStock\}/);
  });

  test("and a pickable one says it is pickable", () => {
    // cursor-pointer was missing entirely: every swatch, chosen or not, read
    // as a control that does nothing.
    assert.match(swatch, /cursor-pointer/);
  });
});


describe("the garment and size choices got the same treatment", () => {
  /**
   * Gabe, 2026-09-07, after the colour fix: "do the same highlight method for
   * the garment choices too."
   *
   * All three lived in one file with the identical defect — white-on-white/70
   * and a 1px border changing colour — so all three were fixed together. A
   * panel that says "chosen" three different ways, or two ways and one
   * silence, is the inconsistency the report was about.
   */
  for (const [name, markup] of [
    ["the garment card", garmentCard],
    ["the size card", sizeCard],
  ] as const) {
    test(`${name} announces its state`, () => {
      assert.match(markup, /aria-pressed=\{isSelected\}/);
    });

    test(`${name} says it without relying on colour`, () => {
      assert.match(markup, /\bSelected\b/);
    });

    test(`${name} edge actually changes`, () => {
      assert.match(markup, /isSelected\s*\?\s*"pick-on"/);
    });

    test(`${name} looks pressable`, () => {
      assert.match(markup, /cursor-pointer/);
    });
  }

  test("the size grid reserves its badge slot, so choosing cannot reflow it", () => {
    /**
     * The sizes sit in a grid. A word appearing inside one cell grows every
     * cell in its row and shuffles the others under the pointer — so the slot
     * is always rendered and merely empty, the same trick StepNav uses for
     * its status glyph. Verified in a browser: the grid's height moved 0px.
     */
    assert.match(sizeCard, /aria-hidden/);
    assert.match(sizeCard, /block h-5/);
    assert.match(sizeCard, /isSelected \? "Selected" : ""/);
  });

  test("the category filter is a toggle too", () => {
    const chips = panel("apparelCategories.map", "</button>");
    assert.match(chips, /aria-pressed=\{isSelected\}/);
  });

  test("no weak selected state is left anywhere in the builder", () => {
    // The sweep that found the other two. If this pattern comes back, it is
    // a control nobody can tell they have pressed.
    assert.doesNotMatch(
      builder,
      /"border-\[var\(--gorilla-green\)\] bg-white"/,
      "a control went back to signalling selection with white on white"
    );
  });
});
