/**
 * WHICH FILES THE PROOF DRAWS, AND WHICH IT ONLY RECEIVES.
 *
 * Gabe, 2026-12-16: PNG and JPG draw in the browser; PDF, AI, EPS and SVG show
 * the empty template with a "received" strip, with no new dependency. The
 * reading itself needs a browser (it decodes an image and reads pixels) and is
 * driven by tests/e2e/paper-proof.mjs; the decision about WHAT to decode is a
 * pure function of a name and a type, and that is held here.
 *
 * SVG is the one that looks like it should draw (a browser can) and does not:
 * a customer's SVG is only ever an image source to a browser, and the preview
 * never parses a customer's markup, so SVG is received like the rest.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { PROOF_FORMATS } from "../lib/paper-proof-checks";
import {
  EDGE_READ_SIZE,
  MAX_READ_PIXELS,
  exceedsReadLimit,
  isDrawableImage,
  proofFormatOf,
} from "../lib/paper-proof-read";

const file = (name: string, type = "") => ({ name, type });

describe("what is drawn", () => {
  it("is a PNG or a JPG, by the type the browser reports", () => {
    assert.equal(isDrawableImage(file("a.png", "image/png")), true);
    assert.equal(isDrawableImage(file("a.jpg", "image/jpeg")), true);
    assert.equal(isDrawableImage(file("photo", "image/jpeg")), true);
  });

  it("is a PNG or a JPG, by name, when the browser reports no type (Windows does, for some)", () => {
    for (const name of ["a.png", "A.PNG", "a.jpg", "a.JPEG", "scan.jpeg", "my.logo.v2.png"]) {
      assert.equal(isDrawableImage(file(name, "")), true, name);
    }
  });

  it("is never a PDF, AI, EPS or SVG, whatever the type claims", () => {
    for (const [name, type] of [
      ["a.pdf", "application/pdf"],
      ["a.pdf", ""],
      ["a.ai", ""],
      ["a.ai", "application/illustrator"],
      ["a.eps", ""],
      ["a.eps", "application/postscript"],
      ["a.svg", "image/svg+xml"],
      ["a.svg", ""],
    ]) {
      assert.equal(isDrawableImage(file(name, type)), false, `${name} ${type}`);
    }
  });

  it("is not a format the form never offered, even one a browser could decode", () => {
    for (const [name, type] of [
      ["a.webp", "image/webp"],
      ["a.gif", "image/gif"],
      ["a.heic", "image/heic"],
      ["a.tif", "image/tiff"],
      ["a.psd", ""],
    ]) {
      assert.equal(isDrawableImage(file(name, type)), false, `${name} ${type}`);
    }
  });

  it("trusts a type over a name only when there is a type: an .svg called image/png is a claim", () => {
    // The type wins when it says PNG or JPG (the browser sniffed it). A file
    // that merely wears the extension of one with another type is not drawn.
    assert.equal(isDrawableImage(file("a.png", "application/pdf")), false);
  });
});

describe("what a file we do not draw is called, for the strip", () => {
  it("names the four formats the form offers", () => {
    assert.equal(proofFormatOf(file("flyer.pdf", "application/pdf")), "pdf");
    assert.equal(proofFormatOf(file("flyer.PDF")), "pdf");
    assert.equal(proofFormatOf(file("logo.ai")), "ai");
    assert.equal(proofFormatOf(file("logo.eps")), "eps");
    assert.equal(proofFormatOf(file("logo.svg", "image/svg+xml")), "svg");
    assert.equal(proofFormatOf(file("logo.SVG")), "svg");
  });

  it("is 'other' for anything else, and always a known format", () => {
    assert.equal(proofFormatOf(file("scan.tif")), "other");
    assert.equal(proofFormatOf(file("noextension")), "other");
    assert.equal(proofFormatOf(file("")), "other");

    for (const name of ["a.pdf", "a.ai", "a.eps", "a.svg", "a.xyz", "", "."]) {
      assert.ok((PROOF_FORMATS as readonly string[]).includes(proofFormatOf(file(name))), name);
    }
  });
});

describe("how much it will read", () => {
  it("reads the outer ring from a small copy, never the whole picture", () => {
    assert.equal(EDGE_READ_SIZE, 480);
    assert.ok(EDGE_READ_SIZE * EDGE_READ_SIZE < 1_000_000);
  });

  it("measures a huge picture but never reads its edge (the decode risk the existing reader already has is not repeated)", () => {
    assert.equal(MAX_READ_PIXELS, 64_000_000);
  });

  it("draws the line at 64 million pixels, on both sides of it, for the edge and for the proof picture alike", () => {
    assert.equal(exceedsReadLimit(8000, 8000), false);
    assert.equal(exceedsReadLimit(8000, 8001), true);
    // An ordinary card, and the largest print file a customer is likely to send.
    assert.equal(exceedsReadLimit(1088, 638), false);
    assert.equal(exceedsReadLimit(6000, 9000), false);
    assert.equal(exceedsReadLimit(20000, 20000), true);
  });

  it("never throws: every failure is a file that was received", () => {
    const source = readFileSync(new URL("../lib/paper-proof-read.ts", import.meta.url), "utf8");
    const code = source.replace(/\/\*[\s\S]*?\*\//g, "");

    assert.doesNotMatch(code, /\bthrow\b|reject\(/);
    assert.match(code, /image\.onerror = \(\) => resolve\(null\)/);
    assert.match(code, /catch \{/);
  });

  it("never parses a customer's markup into the page", () => {
    const source = readFileSync(new URL("../lib/paper-proof-read.ts", import.meta.url), "utf8");
    const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

    assert.doesNotMatch(code, /innerHTML|DOMParser|dangerouslySetInnerHTML|\.text\(\)|FileReader/);
  });
});
