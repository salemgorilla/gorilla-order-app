/**
 * Gabe, 2026-12-07: "don't put a deadline on the 50 special. its infinite
 * for now." With no end date the card printed "order by ." — the sentence
 * with the date taken out. These pin that no deadline is said while
 * HOODIE_SPECIAL.lastDay is null.
 */
import assert from "node:assert/strict";
import test, { describe } from "node:test";

import { renderToStaticMarkup } from "react-dom/server";

import { HoodieSpecialEntry } from "../features/apparel/HoodieSpecial";
import { HOODIE_SPECIAL, isHoodieSpecialOpen } from "../lib/hoodie-special";

describe("the 50 Hoodie Special has no deadline", () => {
  test("it has no last day and stays open", () => {
    assert.equal(HOODIE_SPECIAL.lastDay, null);
    assert.equal(isHoodieSpecialOpen("2030-01-01"), true);
  });

  for (const active of [false, true]) {
    test(`the ${active ? "active strip" : "entry card"} says no deadline`, () => {
      const html = renderToStaticMarkup(
        <HoodieSpecialEntry active={active} onStart={() => {}} onLeave={() => {}} />
      );
      assert.doesNotMatch(html, /order by/i);
      assert.doesNotMatch(html, /Limited time/);
      assert.doesNotMatch(html, / \./);
    });
  }
});
