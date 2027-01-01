import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

/**
 * The tokens that draw the app's structure, measured rather than eyeballed.
 *
 * ── WHAT THIS CAUGHT ──────────────────────────────────────────────────────
 * The structural line was once `#d8d2c4`, 1.51:1 against the panels it drew.
 * WCAG 2.1 SC 1.4.11 asks 3:1 of a non-text UI boundary, and that one token
 * drew every card edge in the app. Structure is a 2px `--ink-black` line now
 * (brand sheet, 2027-01-01), so the line that is left to get wrong is a
 * colour: a brand ink used on a ground it cannot be read on.
 *
 * `--hair` is NOT held to 3:1: it separates rows INSIDE an already-bordered
 * panel, where the edge is carried by the panel. It is excluded on purpose.
 */

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

function token(name: string) {
  const match = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{3,8})`).exec(css);
  assert.ok(match, `--${name} not found in globals.css`);
  return match[1];
}

function channel(value: number) {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string) {
  let h = hex.replace("#", "");
  if (h.length === 3) h = [...h].map((c) => c + c).join("");

  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("the arithmetic itself", () => {
  // If the helpers are wrong, every assertion below is decorative.
  it("agrees with the two anchors everyone knows", () => {
    assert.equal(Math.round(contrast("#000000", "#ffffff") * 100) / 100, 21);
    assert.equal(contrast("#ffffff", "#ffffff"), 1);
  });
});

describe("structural borders clear the 3:1 non-text floor", () => {
  for (const ground of ["paper", "shirt-blank", "ash", "loud"]) {
    it(`--ink-black on --${ground}`, () => {
      const ratio = contrast(token("ink-black"), token(ground));
      assert.ok(ratio >= 3, `--ink-black on --${ground}: ${ratio.toFixed(2)}:1`);
    });
  }
});

describe("the paper proof's guide lines clear the 3:1 non-text floor", () => {
  /**
   * `--proof-bleed` (dashed) and `--proof-safe` (dotted) are drawn as thin lines
   * on the proof card, which is `--paper`, and the same hairlines are read
   * against `--shirt-blank` wherever the card sits on the page ground. A line a
   * customer cannot see is a rule they cannot follow, so both are held to the
   * 3:1 a graphical object needs (WCAG 2.1 SC 1.4.11). The cut line is
   * `--ink-black`, already held above. The drawing also gives every line a paper
   * halo, which is what makes them read over dark artwork; this is the floor
   * underneath that.
   */
  for (const ink of ["proof-bleed", "proof-safe"]) {
    for (const ground of ["paper", "shirt-blank"]) {
      it(`--${ink} on --${ground}`, () => {
        const ratio = contrast(token(ink), token(ground));

        assert.ok(
          ratio >= 3,
          `--${ink} ${token(ink)} on --${ground} ${token(ground)}: ${ratio.toFixed(2)}:1, below the 3:1 floor for a line`
        );
      });
    }
  }

  it("are two different inks, so the two lines are told apart by more than their dashes", () => {
    assert.notEqual(token("proof-bleed").toLowerCase(), token("proof-safe").toLowerCase());
  });

  it("and neither is the sticker cut-line magenta, which never appears on paper", () => {
    assert.notEqual(token("proof-bleed").toLowerCase(), token("cut-line").toLowerCase());
    assert.notEqual(token("proof-safe").toLowerCase(), token("cut-line").toLowerCase());
  });
});

describe("text tokens clear the 4.5:1 floor", () => {
  // Not the whole table — the pairs this app actually renders, on both of the
  // two surfaces it renders them on.
  const PAIRS: Array<[string, string]> = [
    ["ink-black", "paper"],
    ["ink-black", "shirt-blank"],
    ["ink-muted", "paper"],
    ["ink-muted", "shirt-blank"],
    ["rush-red", "paper"],
    ["rush-red", "shirt-blank"],
    // The brand inks, each on the only grounds it may sit on. Yellow is for
    // black, black is for pink, white is for purple; purple words need white.
    ["ink-black", "ash"],
    ["ink-muted", "ash"],
    ["loud-ink", "loud"],
    ["ink-black", "face-pink"],
    ["eye-yellow", "ink-black"],
    ["paper", "ink-black"],
    ["fur-purple", "paper"],
    ["paper", "fur-purple"],
    ["go-green", "paper"],
    ["paper", "go-green"],
    ["paper", "rush-red"],
  ];

  for (const [ink, ground] of PAIRS) {
    it(`--${ink} on --${ground}`, () => {
      const ratio = contrast(token(ink), token(ground));

      assert.ok(
        ratio >= 4.5,
        `--${ink} on --${ground}: ${ratio.toFixed(2)}:1, below the 4.5:1 text floor`
      );
    });
  }
});

describe("the row hairline is a separator, not an edge", () => {
  it("is the brand sheet's value, and is not held to the boundary floor", () => {
    // Asserted so the exemption is a decision on the record rather than an
    // omission somebody later reads as an oversight.
    assert.equal(token("hair").toLowerCase(), "#cfcad3");
    assert.ok(contrast(token("hair"), token("paper")) < 3);
  });
});
