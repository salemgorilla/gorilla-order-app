/**
 * WHAT THE SHOP PAYS AND WHAT IT ADDS NEVER REACH A CUSTOMER'S BROWSER.
 *
 * Gabe, 2026-12-15: retail to customers, cost and margin for staff only. Words
 * on the page were already held to that (tests/apparel-language.test.ts,
 * tests/paper-no-supplier.test.ts). This holds the page's own script to it: a
 * file is in that script as soon as any page imports it, directly or through
 * ten others, whether or not anything on screen uses it.
 *
 * So this walks the imports from every "use client" file and refuses the files
 * that hold shop figures. It also refuses the figures themselves turning up
 * under a new name in a file the page does load.
 */
import { strict as assert } from "node:assert";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { describe, test } from "node:test";

import { apparelPricingConfig } from "../lib/apparel-pricing-config";
import { PAPER_SIDES, paperProducts } from "../lib/paper";
import { fourOverProducts } from "../lib/paper-4over-catalog";
import { fourOverSpecs } from "../lib/paper-4over-specs";
import {
  PAPER_MARKUP_MULTIPLIER,
  paperCostSheets,
  paperPricingConfig,
  paperRetailPrices,
  paperShopCosts,
} from "../lib/paper-pricing-config";
import { paperRetailSheets } from "../lib/paper-retail-prices";

const root = resolve(__dirname, "..");
const SKIP = new Set(["node_modules", ".next", "tests", "verification", "scripts", "public"]);

/** Files that hold a cost, a markup, a supplier or a supplier's own prices. */
const SERVER_ONLY = [
  "lib/garment-markup.ts",
  "lib/garment-price-list.ts",
  "lib/sanmar-live.ts",
  "lib/garment-catalog.ts",
  "lib/ss-activewear.ts",
  "lib/cutter-buck-catalog.ts",
  "lib/paper-pricing-config.ts",
  "lib/paper-shop-costs.ts",
  "lib/paper-4over-sheets.ts",
  "lib/paper-4over-specs.ts",
  "lib/printavo.ts",
];

/** Names a shop figure has gone by. None may be a name in a page's code. */
const SHOP_NAMES =
  /\b(costEach|costTotal|shopCosts?|garmentMarkup|baseGarmentMarkup|priceByMarkup|markupRate|markupPercent|blankCost|PAPER_MARKUP_MULTIPLIER|GARMENT_MARKUP|spec4over)\b/;

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    if (SKIP.has(name) || name.startsWith(".")) return [];
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(name) && !name.endsWith(".d.ts") ? [path] : [];
  });
}

const withoutComments = (code: string) =>
  code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1");

function resolveImport(from: string, spec: string): string | null {
  const base = spec.startsWith("@/")
    ? join(root, spec.slice(2))
    : spec.startsWith(".")
      ? resolve(dirname(from), spec)
      : null;
  if (!base) return null;
  const found = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]
    .map((end) => base + end)
    .find((path) => existsSync(path) && statSync(path).isFile());
  return found && /\.tsx?$/.test(found) ? found : null;
}

/** Every file a page's script is built from, with the file that pulled it in. */
function clientGraph(): Map<string, string | null> {
  const seen = new Map<string, string | null>();
  const queue: Array<[string, string | null]> = sources(root)
    .filter((path) => /^\s*["']use client["']/.test(withoutComments(readFileSync(path, "utf8"))))
    .map((path) => [path, null]);
  while (queue.length > 0) {
    const [path, parent] = queue.pop()!;
    if (seen.has(path)) continue;
    seen.set(path, parent);
    const code = withoutComments(readFileSync(path, "utf8"));
    // `import type` and `export type` vanish when the page is built.
    const found = code.matchAll(
      /(?:^|[;\n])\s*(?:import|export)\s+(?!type\b)(?:[^;"'()]*?\bfrom\s*)?["']([^"']+)["']|\bimport\(\s*["']([^"']+)["']/g
    );
    for (const match of found) {
      const next = resolveImport(path, match[1] ?? match[2]);
      if (next) queue.push([next, path]);
    }
  }
  return seen;
}

const graph = clientGraph();
const name = (path: string) => relative(root, path);

function chain(path: string): string {
  const steps: string[] = [];
  for (let at: string | null | undefined = path; at; at = graph.get(at)) steps.push(name(at));
  return steps.join(" <- ");
}

describe("the page's script holds no shop figures", () => {
  test("the walk sees the order page and what it is priced from", () => {
    const files = new Set([...graph.keys()].map(name));
    for (const expected of [
      "app/page.tsx",
      "lib/apparel-pricing-config.ts",
      "lib/paper-customer-prices.ts",
      "lib/paper-retail-prices.ts",
    ]) {
      assert.ok(files.has(expected), `${expected} was not reached`);
    }
  });

  test("no page reaches a file that holds costs, markups or suppliers", () => {
    for (const file of SERVER_ONLY) {
      const path = join(root, file);
      assert.ok(existsSync(path), `${file} is gone: update the list`);
      assert.ok(!graph.has(path), `a page loads ${chain(path)}`);
    }
  });

  test("and no page's file uses one of their names", () => {
    for (const path of graph.keys()) {
      const hit = withoutComments(readFileSync(path, "utf8")).match(SHOP_NAMES);
      assert.equal(hit?.[0], undefined, `${name(path)} names ${hit?.[0]}`);
    }
  });

  test("the print matrix says which blank price applies, not how it was made", () => {
    for (const tier of apparelPricingConfig.tiers) {
      // The tee front and back columns are finished prices, like the rest.
      assert.deepEqual(Object.keys(tier).sort(), [
        "garmentRow",
        "minQuantity",
        "perPieceByColors",
        "teeBackByColors",
        "teeFrontByColors",
      ]);
    }
    assert.equal("shopCosts" in paperPricingConfig, false);
  });
});

describe("the paper prices the page holds are the shop's own, to the cent", () => {
  test("every row is the shop's cost sheet times its multiple, and none is missing", () => {
    assert.deepEqual(
      Object.keys(paperRetailSheets).sort(),
      paperCostSheets.map(([prefix]) => prefix).sort()
    );
    let rows = 0;
    for (const [prefix, sheet] of paperCostSheets) {
      assert.deepEqual(
        paperRetailSheets[prefix].map((row) => [...row]),
        sheet.map((row) => [row.quantity, row.retail]),
        prefix
      );
      for (const row of sheet) {
        const twice = Math.round((row.costTotal * PAPER_MARKUP_MULTIPLIER + Number.EPSILON) * 100) / 100;
        assert.equal(row.retail, twice, `${prefix} ${row.quantity}`);
        rows += 1;
      }
    }
    assert.ok(rows > 200, `only ${rows} rows were checked`);
  });

  test("and staff still have a cost for every price", () => {
    assert.deepEqual(Object.keys(paperShopCosts).sort(), Object.keys(paperRetailPrices).sort());
    assert.ok(PAPER_SIDES.length === 2 && paperProducts.length > 20);
    assert.deepEqual(Object.keys(fourOverSpecs).sort(), fourOverProducts.map((p) => p.id).sort());
  });
});
