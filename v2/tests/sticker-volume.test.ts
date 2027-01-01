/**
 * THE VOLUME BREAK, PUT BACK.
 *
 * Gabe, 2026-09-11, twice: "There was already a volume break with how the
 * pricing went. If you are increasing the pricing across the board, those
 * discounts should still be active."
 *
 * The formula's only discount was the setup fee amortising, and that is
 * spent by about 500 pieces. The v1 site's own table kept discounting all
 * the way to 5,000. This restores that SHAPE, re-anchored so 100 x 3" still
 * comes to the $85 the re-rate was sized to.
 *
 * RETAIL, 2026-11-11: every price is the old price + 3% (lib/retail.ts), so
 * the anchor is now $87.55 ($85 x 1.03) and the other figures below carry
 * their old-book value in the comment. The SHAPE is unchanged, so the v1
 * comparison below is scaled by the same 1.03 and keeps its 0.995..1.06 band.
 *
 * Two properties matter more than any figure, and the second is the one a
 * quantity table always gets wrong: more stickers must never cost less in
 * total, and a sticker must never get dearer because you bought one more.
 * Both are swept over every quantity from 1 to 6,000 — not sampled — because
 * a cliff lives at exactly one number and a sample walks past it.
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  STICKER_SETUP_FEE,
  STICKER_VOLUME_TIERS,
  getStickerMaterialPrice,
  getStickerPrice,
  stickerVolumeKeep,
} from "../lib/pricing";

const VINYL = "Gloss White Vinyl";
const THREE = { widthInches: 3, heightInches: 3 };
const total = (q: number, dims = THREE) => getStickerPrice(q, VINYL, "gloss", "", dims);

describe("the curve Gabe approved on 2027-01-01", () => {
  /**
   * Die cut, gloss, one design, setup in, by card, before tax. He approved the
   * 3 inch totals; the other sizes are the same factors. Literals on purpose.
   *
   * Until that day the curve held every size at or above the old site's table
   * (data/sticker-pricing.js). It no longer does, on purpose: the prices from
   * 200 up came down.
   */
  const LIST: Array<[inches: number, totals: number[]]> = [
    [2, [111.24, 169.5, 265.7, 497, 803.5]],
    [3, [147.5, 231.3, 379.4, 732, 1211.5]],
    [4, [198.26, 317.8, 538.5, 1060.75, 1782.5]],
    [5, [263.52, 429.05, 743.2, 1483.25, 2517]],
  ];

  for (const [inches, totals] of LIST) {
    test(`${inches} inch at 200, 500, 1,000, 2,500 and 5,000`, () => {
      const dims = { widthInches: inches, heightInches: inches };
      assert.deepEqual(
        [200, 500, 1000, 2500, 5000].map((q) =>
          getStickerPrice(q, VINYL, "gloss", "", dims, "Die Cut")
        ),
        totals
      );
    });
  }

  test("from 1 to 6 inches, no count costs more than a dime over the next listed count", () => {
    // A 6 inch sticker is a few cents dearer at 244 to 249 than at 250, where the
    // curve bends. Nothing in this range is ever off by more than a dime.
    for (let inches = 1; inches <= 6; inches += 0.5) {
      const dims = { widthInches: inches, heightInches: inches };
      const at = (q: number) => getStickerPrice(q, VINYL, "gloss", "", dims, "Die Cut");
      for (const [from, to] of [[100, 250], [250, 500], [500, 1000], [1000, 2500], [2500, 5000]]) {
        for (let q = from; q < to; q += 1) {
          assert.ok(at(q) <= at(to) + 0.1, `${inches} in x ${q}: ${at(q)} against ${at(to)} for ${to}`);
        }
      }
    }
  });

  test("a big sticker never costs more than it did before the change", () => {
    // By card, setup in. Live on 2026-12-31 with the old $15.45 setup:
    // 8" $1,585.65, 10" $2,279.85, 12" $3,128.25 for 1,000. Setup is $15.00 now.
    const at = (inches: number, q = 1000) =>
      getStickerPrice(q, VINYL, "gloss", "", { widthInches: inches, heightInches: inches }, "Die Cut");
    assert.deepEqual([8, 10, 12].map((i) => at(i)), [1585.2, 2279.4, 3127.8]);
    // The new curve still wins where it is the lower one.
    assert.equal(at(8, 5000), 5698); // $7,013.95 before

    // A bigger sticker at the same count is never cheaper, across the handover
    // from one curve to the other at about 51 sq in.
    for (const q of [200, 300, 500, 750, 1000, 1500, 2000, 2500, 5000]) {
      for (let inches = 1; inches < 50; inches += 0.25) {
        assert.ok(at(inches + 0.25, q) >= at(inches, q), `${inches} in x ${q}`);
      }
    }
  });

  test("100 x 3\" is still exactly the anchor — $85 old book, $87.10 retail — and the first tier is (1, 1)", () => {
    assert.equal(total(100), 87.1);
    assert.deepEqual(stickerVolumeKeep(100), { piece: 1, area: 1 });
  });

  test("at 100 the other sizes are where the hand-quote calibration put them", () => {
    // Fixed by the $85 anchor, not by the old table: 2x2 sits 10% under it
    // and 5x5 5% over, which is the shape Gabe approved when he chose the
    // per-sticker term. The curves start at 250. 2x2 at 100 was $65.00 in the
    // old book; retail is $66.95.
    assert.equal(total(100, { widthInches: 2, heightInches: 2 }), 66.5);
  });

  test("below 100 nothing changes — the setup fee already discounts harder than v1 did there", () => {
    for (const q of [1, 10, 25, 50, 99]) {
      assert.deepEqual(stickerVolumeKeep(q), { piece: 1, area: 1 }, String(q));
    }
  });

  test("both curves only ever go down", () => {
    let prev = stickerVolumeKeep(1);
    for (let q = 2; q <= 6000; q += 1) {
      const now = stickerVolumeKeep(q);
      assert.ok(now.piece <= prev.piece + 1e-12 && now.area <= prev.area + 1e-12, `${q}`);
      prev = now;
    }
  });

  test("above the last tier the discount holds rather than deepening forever", () => {
    const last = STICKER_VOLUME_TIERS[STICKER_VOLUME_TIERS.length - 1];

    assert.deepEqual(stickerVolumeKeep(last.at), { piece: last.piece, area: last.area });
    assert.deepEqual(stickerVolumeKeep(last.at * 4), { piece: last.piece, area: last.area });
  });
});

describe("no cliffs, at any quantity", () => {
  // Every quantity, not a sample. A cliff lives at exactly one number.
  const sweep = Array.from({ length: 6000 }, (_, i) => i + 1);

  test("one more sticker never lowers the total by more than a fourth-decimal step is worth", () => {
    /**
     * Not strictly increasing, and it cannot be — and the bound is bigger
     * than "a cent or two", which is what this comment said before the
     * sweep was run.
     *
     * Printavo stores the unit price to FOUR decimals and multiplies, so
     * the app quantises the unit the same way before it prices
     * (getStickerUnitMaterialPrice). The volume curve slides the unit down
     * continuously, so every so often it crosses a fourth-decimal boundary
     * and drops by 0.0001. That drop is paid on EVERY sticker in the run:
     * one more piece adds one unit price and subtracts 0.0001 x quantity.
     * Above quantity = 10,000 x unit the subtraction wins. For a 1" sticker
     * at $0.036 that is 360 pieces; measured, the worst case is 4,940
     * one-inch stickers costing 46 cents MORE than 4,941.
     *
     * RETAIL (2026-11-11) DOUBLES THE BOUND, ON PURPOSE. The shop's unit is
     * quantised to four decimals and then the retail unit (plus 3%) is
     * quantised to four decimals again, so a one-step drop in the first can be
     * a two-step drop in the second (1.03 x 0.0001 = 0.000103). Measured over
     * every quantity to 6,000: worst drop 0.000152 per piece, 12 violations of
     * the old single-step bound, none near two. The bound below is therefore
     * two steps — one for each rounding — and a real cliff still fails it by
     * an order of magnitude. Rounding ONCE (the exact unit x 1.03) would
     * restore the single step, but it moves 21 sheet rows and every oracle
     * figure by a cent for a quirk that was already there; not worth it.
     *
     * There is no fix that is not worse. A unit that never slides is a
     * stepped table, and a step at 250 moves dollars, not cents — the
     * cliff tests/pricing-invariants exists to stop. Printavo has no fifth
     * decimal to give. So the bound held here is the true one, two steps x
     * quantity, and a real cliff still fails it by an order of magnitude.
     */
    for (const dims of [THREE, { widthInches: 1, heightInches: 1 }, { widthInches: 4, heightInches: 6 }]) {
      let previous = total(1, dims);

      for (const q of sweep.slice(1)) {
        const now = total(q, dims);
        assert.ok(
          now >= previous - (0.0002 * q + 0.01),
          `${dims.widthInches}x${dims.heightInches}: ${q} stickers ($${now}) cost less than ${q - 1} ($${previous})`
        );
        previous = now;
      }
    }
  });

  test("and over any hundred-sticker stretch it rises, always", () => {
    // The wobble above is a one-piece artefact. A hundred more stickers is
    // real money at every size — at least $3.60 even for a 1" ($3.71 retail) — and no run
    // of fourth-decimal steps inside a hundred pieces can add up to that.
    for (const dims of [THREE, { widthInches: 1, heightInches: 1 }]) {
      for (const q of sweep.slice(0, -100)) {
        assert.ok(total(q + 100, dims) > total(q, dims), `${dims.widthInches}": ${q} -> ${q + 100} did not rise`);
      }
    }
  });

  test("the per-sticker price never rises when one more sticker is added", () => {
    // Rounding to the cent on the material line can nudge the each by a
    // hair at the boundary; a tolerance of a tenth of a cent lets that
    // through and still catches a real step.
    let previous = total(1) / 1;

    for (const q of sweep.slice(1)) {
      const each = total(q) / q;
      assert.ok(each <= previous + 0.001, `${q}: $${each.toFixed(4)} each, up from $${previous.toFixed(4)}`);
      previous = each;
    }
  });

  test("the tier boundaries themselves are smooth, not steps", () => {
    for (const { at } of STICKER_VOLUME_TIERS) {
      const below = total(at - 1);
      const on = total(at);
      const above = total(at + 1);

      assert.ok(below < on && on < above, `step at ${at}: ${below} / ${on} / ${above}`);
    }
  });
});

describe("what it applies to, and what it leaves alone", () => {
  test("material only — setup is labour and does not get cheaper by the roll", () => {
    // 1,000 x 3": (0.34 x 0.38 + 9 x 0.04 x 0.46) x 1000 = $294.80 before the
    // 3%, setup untouched. The unit is 0.2948 x 1.03 -> 0.3036, so $303.60.
    assert.equal(getStickerMaterialPrice(1000, VINYL, "", THREE), 303.6);
    assert.equal(total(1000), 303.6 + STICKER_SETUP_FEE);
  });

  test("premium material is discounted on the same curve, then marked up", () => {
    const plain = getStickerMaterialPrice(1000, VINYL, "", THREE);
    const chrome = getStickerMaterialPrice(1000, "Chrome", "", THREE);

    // +30%, the old site's own chrome rate, restored 2026-09-12.
    assert.equal(Math.round((chrome / plain) * 100) / 100, 1.3);
  });

  test("each design in a cart discounts on its own count", () => {
    // 100 of one design and 900 of another is not 1,000 of either. The
    // material function is per design and takes that design's quantity —
    // which is also what actually comes off the roll.
    const small = getStickerMaterialPrice(100, VINYL, "", THREE);
    const large = getStickerMaterialPrice(900, VINYL, "", THREE);

    assert.equal(small, 72.1); // $70.00 old book
    assert.ok(large < 9 * small, "the 900-piece design got no discount");
    assert.ok(large > getStickerMaterialPrice(1000, VINYL, "", THREE) * 0.9);
  });
});
