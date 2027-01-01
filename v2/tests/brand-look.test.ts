/**
 * THE GORILLA LOOK, HELD IN PLACE (brand sheet v1, 2027-01-01).
 *
 * The app had grown three names, two greens and a second logo one sensible
 * change at a time. Each rule below is one a later change would break without
 * anybody noticing, because nothing would look broken on the screen it was
 * made for. DESIGN-SYSTEM.md has the whole list and the reasons.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { SHOP, SHOP_TEL } from "../lib/shop";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

function screens(dir: string): string[] {
  return readdirSync(join(ROOT, dir)).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(join(ROOT, path)).isDirectory()) return screens(path);
    return path.endsWith(".tsx") ? [path] : [];
  });
}

const read = (path: string) => readFileSync(join(ROOT, path), "utf8");
/** Code only: a comment may name what it replaced. */
const code = (path: string) =>
  read(path)
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

// The staff-only monitor calibration sheet is not part of the order app.
const SCREENS = [...screens("app"), ...screens("components"), ...screens("features")];
const START_PAGES = ["public/go/index.html", "public/get-a-quote/index.html"];

describe("one name", () => {
  it("no screen says GorillaLabs or Gorilla Salem", () => {
    for (const path of [...SCREENS, ...START_PAGES]) {
      assert.doesNotMatch(code(path), /gorilla\s?labs(?!\.gorillasalem)|gorilla\s+salem/i, path);
    }
    assert.equal(SHOP.name, "Gorilla Printing");
  });

  it("the header, the kiosk bar and both start pages use the same lockup words", () => {
    assert.match(read("components/Header.tsx"), /<BrandLockup/);
    assert.match(read("components/kiosk/KioskChrome.tsx"), /<BrandLockup/);
    for (const path of START_PAGES) {
      assert.match(read(path), /Gorilla Printing<\/i> <b>Order<\/b>/, path);
    }
  });
});

describe("the shop's phone, and only the shop's", () => {
  it("is on the header, tracking and the start pages", () => {
    assert.equal(SHOP.phone, "(978) 745-7755");
    assert.equal(SHOP_TEL, "tel:+19787457755");
    assert.match(read("components/Header.tsx"), /SHOP_TEL/);
    assert.match(read("app/track/page.tsx"), /SHOP_TEL/);
    for (const path of START_PAGES) assert.match(read(path), /tel:\+19787457755/, path);
  });

  it("no other number is ever a link on a customer screen", () => {
    for (const path of [...SCREENS, ...START_PAGES]) {
      for (const [, tel] of code(path).matchAll(/tel:(\+?[\d-]{7,})/g)) {
        assert.equal(tel, "+19787457755", path);
      }
    }
  });
});

describe("brand colours only", () => {
  const OLD =
    /--(gorilla-green(-dark)?|green-bright|rule(-faint)?|ink-warn|surface-(ok|warn|rush)|badge-(fill|ink))\b/;

  it("no screen uses a retired colour name", () => {
    for (const path of SCREENS) assert.doesNotMatch(code(path), OLD, path);
  });

  it("the start pages use the brand inks and no others", () => {
    const INKS = new Set(["#080306", "#c027dd", "#f759a7", "#f4ee04", "#fff", "#5a535e"]);
    for (const path of START_PAGES) {
      const html = read(path);
      for (const [hex] of html.matchAll(/#[0-9a-f]{3,8}\b(?=[;,"})])/gi)) {
        assert.ok(INKS.has(hex.toLowerCase()), `${path}: ${hex}`);
      }
      assert.doesNotMatch(html, /gradient\(|text-transform:\s*uppercase|drop-shadow|box-shadow/, path);
    }
  });
});

describe("the shapes and the words", () => {
  it("nothing is set in spaced capitals", () => {
    for (const path of SCREENS) {
      assert.doesNotMatch(code(path), /["'` ]uppercase["'` ]|tracking-(wide|wider|widest|eyebrow)/, path);
    }
  });

  it("no panel casts a soft shadow or wears a gradient", () => {
    for (const path of SCREENS) {
      // The sticker preview draws holographic and brushed vinyl: that is the
      // material being sold, not decoration.
      if (path.endsWith("StickerShape.tsx")) continue;
      assert.doesNotMatch(code(path), /\bshadow-(sm|md|lg|xl|2xl)\b|\bbg-gradient-/, path);
    }
  });
});
