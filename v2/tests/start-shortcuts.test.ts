import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { flowForProduct, productForStart } from "../lib/products";

/**
 * Gabe, 2026-12-21: the homepage buttons and the /go and /get-a-quote tiles
 * link to `?start=<product>`, and only apparel opened its own step. Signs,
 * banners and paper landed on step 1 with Stickers selected.
 */
describe("?start= product shortcuts", () => {
  for (const id of ["stickers", "apparel", "banners", "signs", "posters", "paper"]) {
    test(`?start=${id} opens ${id}`, () => {
      assert.equal(productForStart(id)?.id, id);
    });
  }

  test("singular and mixed-case spellings work", () => {
    assert.equal(productForStart("Sign")?.id, "signs");
    assert.equal(productForStart("banner")?.id, "banners");
    assert.equal(productForStart(" poster ")?.id, "posters");
  });

  test("unknown values and empty leave the page alone", () => {
    assert.equal(productForStart(null), null);
    assert.equal(productForStart(""), null);
    assert.equal(productForStart("embroidery"), null);
    assert.equal(productForStart("stickers-deal"), null);
  });

  test("each product counts in its own analytics flow", () => {
    assert.equal(flowForProduct("signs"), "signs");
    assert.equal(flowForProduct("posters"), "signs");
    assert.equal(flowForProduct("banners"), "banners");
    assert.equal(flowForProduct("paper"), "paper");
    assert.equal(flowForProduct("apparel"), "apparel");
    assert.equal(flowForProduct("stickers"), "stickers");
  });

  test("every picker tile links to a shortcut that resolves", () => {
    for (const file of ["public/go/index.html", "public/get-a-quote/index.html"]) {
      const html = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
      const starts = [...html.matchAll(/\?start=([a-z-]+)/g)].map((m) => m[1]);
      assert.ok(starts.length >= 4, `${file} has its tiles`);
      for (const start of starts) {
        assert.ok(productForStart(start), `${file}: ?start=${start}`);
      }
    }
  });
});
