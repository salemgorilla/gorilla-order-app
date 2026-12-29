/**
 * The apparel price sheet — the second line, exactly as price-sheet.test.ts
 * is for stickers: committed totals as LITERAL NUMBERS, so any edit that
 * moves an apparel price shows up as a readable diff and a repricing has to
 * be intended and reviewed rather than noticed later.
 *
 * Regenerate DELIBERATELY (scratchpad generator sweeps the engine and the
 * committed catalog fixture) and say why in the commit. Never "fix" a row
 * to make a failing test pass — a failing row IS the finding.
 *
 * REGENERATED 2026-11-11 FOR THE 3% RETAIL UPLIFT (Gabe: "we will increase
 * our retail price by 3% and discount those who pay via ACH"). Every print
 * cell, the screen fee and the blank are 3% up; the regeneration refused any
 * row further from (old x 1.03) than rounding allows (blends round up to the
 * nickel, so a blank can sit 3 to 5 cents off). The committed catalog
 * capture is from before the uplift, so retailCatalog() below lifts it the way
 * the server now does.
 *
 * REGENERATED 2026-12-29 FOR THE BLANK'S MARKUP (Gabe: "Match Printavo, x
 * 1.5"). The blank sells at cost x 1.5 / 1.4 / 1.3 instead of x 2.5 / 2.4 /
 * 2.3, so every figure with a real blank in it fell; the engine grid, at a
 * fixed blank, did not move. tests/helpers/reprice-capture.ts.
 *
 * REGENERATED AGAIN THE SAME DAY FOR THE 2027 PRINTING MATRIX (Gabe agreed to
 * it on 2026-12-29; tests/fixtures/printavo-screen-print-2027.csv). Every row
 * of the engine grid from 12 pieces up moved, some up and some down; the
 * 1-piece rows and the blend sheet did not.
 *
 * Three sections:
 *  1. ANCHORS — figures verified OUTSIDE this suite, in a real browser this
 *     session (31 Aug 2026): Stacey's and Kurt's scenario runs and the
 *     audit driver's worked examples. These tie the sheet to reality.
 *  2. THE BLEND SHEET — the blended per-shirt garment price for every one
 *     of the 191 colours in the committed production catalog capture. A
 *     change to the mix table, the rounding, or the base-size rule moves
 *     this whole section visibly.
 *  3. THE ENGINE GRID — totals across quantity tiers, ink counts,
 *     locations and underbase at a fixed $4.10 garment unit (Basic Tee
 *     White's blended figure), including every tier boundary from both
 *     sides (23/24, 49/50, 99/100, 249/250).
 */
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";

import {
  blendedGarmentUnitPrice,
  garmentPriceByMarkup,
} from "../lib/apparel-blend";
import { calculateApparelPricing } from "../lib/apparel-pricing";
import { retail2 } from "../lib/retail";
import { repriceCapture } from "./helpers/reprice-capture";

/**
 * The committed fixture is the live catalog AS CAPTURED on 25 Aug, before the
 * 3% retail uplift (Gabe, 2026-11-11). The live catalog now serves every
 * blank at retail — lib/ss-activewear.ts multiplies the marked-up price by
 * RETAIL_MULTIPLIER — so this sheet models that: each size's price is lifted
 * the same way the server does it. The fixture file itself is a capture and is
 * left as captured.
 */
function retailCatalog<T>(raw: T): T {
  type Size = { markedUpPrice: number; priceByMarkup?: Record<string, number> };
  const catalog = raw as unknown as {
    products: { colors: { sizes: Size[] }[] }[];
  };

  for (const product of catalog.products) {
    for (const color of product.colors) {
      for (const size of color.sizes) {
        size.markedUpPrice = retail2(size.markedUpPrice);
        if (size.priceByMarkup) {
          for (const key of Object.keys(size.priceByMarkup)) {
            size.priceByMarkup[key] = retail2(size.priceByMarkup[key]);
          }
        }
      }
    }
  }

  return raw;
}

const CATALOG = retailCatalog(
  repriceCapture(
    JSON.parse(
      readFileSync(
        new URL("./e2e/fixtures/ss-catalog-live-2026-08-25.json", import.meta.url),
        "utf8"
      )
    )
  )
);

function colorOf(label: string, colorName: string) {
  const product = CATALOG.products.find(
    (p: { customerLabel: string }) => p.customerLabel === label
  );
  return product.colors.find(
    (c: { colorName: string }) => c.colorName === colorName
  );
}

describe("ANCHORS — figures the browser has shown, re-verified 6 Sep 2026", () => {
  // Stacey Beer's scenario, driven in Chromium against the dev server with
  // the catalog fixture: every figure below appeared ON SCREEN and matched
  // the engine to the cent when first written (31 Aug). Black Basic Tee
  // blended to 4.55 then.
  //
  // REPRICED 6 Sep 2026, deliberately and entirely: Gabe made the shop's
  // Printavo screen-print matrix (corrected 22 Aug) the app's price,
  // garment markup included (lib/apparel-pricing-config.ts). Every anchor
  // moved — the blank went from S&S × 1.4 to × 2.5 at these run sizes,
  // and printing from a formula table to the matrix's cells. Black now
  // blends to 8.15, White to 7.30. The 4 Sep never-pay-more rule is kept:
  // 20 shirts still print at the 24 row. Re-verified on screen the same
  // day (tests/e2e/apparel-configurator-audit.mjs compares the summary to
  // this engine).
  //
  // REPRICED 29 Dec 2026: the blank is cost × 1.5, not × 2.5. Each anchor is
  // its old figure less the pieces times the drop in the blank (black 8.40
  // to 5.05, white 7.55 to 4.55, exact white 6.42 to 3.85).
  test("Stacey: 20 black shirts, 3 colors, front = $406.73", () => {
    const r = calculateApparelPricing({
      quantity: 20,
      garmentPriceByMarkup: garmentPriceByMarkup(colorOf("Basic Tee", "Black"), null, 20),
      printLocations: ["Front"],
      inkColors: "3 colors",
      hasUnderbase: false,
    });
    assert.equal(r.garmentUnitPrice, 5.05);
    assert.equal(r.total.toFixed(2), "406.73");
    assert.equal(r.printTierQuantity, 24, "printed at the 24-piece rate");
  });

  test("Stacey's ink lever: 1 color = $320.91", () => {
    const r = calculateApparelPricing({
      quantity: 20,
      garmentUnitPrice: 5.05,
      printLocations: ["Front"],
      inkColors: "1 color",
      hasUnderbase: false,
    });
    assert.equal(r.total.toFixed(2), "320.91");
  });

  test("Stacey's tier lever: 24 shirts = $426.93 ($17.79 each)", () => {
    const r = calculateApparelPricing({
      quantity: 24,
      garmentUnitPrice: 5.05,
      printLocations: ["Front"],
      inkColors: "3 colors",
      hasUnderbase: false,
    });
    assert.equal(r.total.toFixed(2), "426.93");
    assert.equal(r.unitPrice.toFixed(2), "17.79");
  });

  test("Kurt: 1 white shirt, front and back, 1 color = $99.31", () => {
    // The matrix's qty-1 row is $21 a print per location; two locations
    // and two screens on one $4.55 shirt.
    const r = calculateApparelPricing({
      quantity: 1,
      garmentPriceByMarkup: garmentPriceByMarkup(colorOf("Basic Tee", "White"), null, 1),
      printLocations: ["Front", "Back"],
      inkColors: "1 color",
      hasUnderbase: false,
    });
    assert.equal(r.total.toFixed(2), "99.31");
  });

  test("the audit's worked example: 24 white M/L exact = $312.31", () => {
    // Exact basis: M and L are both a $2.49 blank, $3.85 at cost × 1.5 plus
    // 3%; 24 × $7.85 print + one $25 screen. THE RUNBOOK'S ORDER 0.
    const r = calculateApparelPricing({
      quantity: 24,
      garmentPriceByMarkup: garmentPriceByMarkup(colorOf("Basic Tee", "White"), { M: 12, L: 12 }, 24),
      printLocations: ["Front"],
      inkColors: "1 color",
      hasUnderbase: false,
    });
    assert.equal(r.garmentUnitPrice, 3.85);
    assert.equal(r.total.toFixed(2), "312.31");
  });

  test("the audit's second location: $532.22", () => {
    // A second placement is a second pass through the matrix — another
    // $7.85 a piece at 24 — plus its own screen.
    const r = calculateApparelPricing({
      quantity: 24,
      garmentUnitPrice: 3.85,
      printLocations: ["Front", "Back"],
      inkColors: "1 color",
      hasUnderbase: false,
    });
    assert.equal(r.total.toFixed(2), "532.22");
  });
});

/**
 * Every colour's blended per-shirt price, from the committed 25 Aug capture
 * of the live catalog. [product / colour, blended unit].
 */
const BLEND_SHEET: [string, number][] = [
  ["Premium Soft Tee / Athletic Heather", 7.00],
  ["Premium Soft Tee / Black Heather", 7.00],
  ["Premium Soft Tee / Dark Grey Heather", 7.00],
  ["Premium Soft Tee / Deep Heather", 7.00],
  ["Premium Soft Tee / Heather Aqua", 7.00],
  ["Premium Soft Tee / Heather Autumn", 7.00],
  ["Premium Soft Tee / Heather Baby Blue", 7.00],
  ["Premium Soft Tee / Heather Blue", 7.00],
  ["Premium Soft Tee / Heather Blue Lagoon", 7.00],
  ["Premium Soft Tee / Heather Blue Storm", 7.00],
  ["Premium Soft Tee / Heather Brown", 7.00],
  ["Premium Soft Tee / Heather Bubble Gum", 7.00],
  ["Premium Soft Tee / Heather Canvas Red", 7.00],
  ["Premium Soft Tee / Heather Cardinal", 7.00],
  ["Premium Soft Tee / Heather Carolina Blue", 7.00],
  ["Premium Soft Tee / Heather Cement", 7.00],
  ["Premium Soft Tee / Heather Charity Pink", 7.00],
  ["Premium Soft Tee / Heather Clay", 7.00],
  ["Premium Soft Tee / Heather Columbia Blue", 7.00],
  ["Premium Soft Tee / Heather Cool Grey", 7.00],
  ["Premium Soft Tee / Heather Dark Lavender", 7.00],
  ["Premium Soft Tee / Heather Deep Teal", 7.00],
  ["Premium Soft Tee / Heather Dust", 7.00],
  ["Premium Soft Tee / Heather Dusty Blue", 7.00],
  ["Premium Soft Tee / Heather Emerald", 7.00],
  ["Premium Soft Tee / Heather Forest", 7.00],
  ["Premium Soft Tee / Heather French Vanilla", 7.00],
  ["Premium Soft Tee / Heather Grass Green", 7.00],
  ["Premium Soft Tee / Heather Green", 7.00],
  ["Premium Soft Tee / Heather Ice Blue", 7.00],
  ["Premium Soft Tee / Heather Kelly", 7.00],
  ["Premium Soft Tee / Heather Lapis", 7.00],
  ["Premium Soft Tee / Heather Magenta", 7.00],
  ["Premium Soft Tee / Heather Marmalade", 6.75],
  ["Premium Soft Tee / Heather Maroon", 7.00],
  ["Premium Soft Tee / Heather Mauve", 7.00],
  ["Premium Soft Tee / Heather Midnight Navy", 7.00],
  ["Premium Soft Tee / Heather Military Green", 7.00],
  ["Premium Soft Tee / Heather Mint", 7.00],
  ["Premium Soft Tee / Heather Mustard", 7.00],
  ["Premium Soft Tee / Heather Natural", 7.00],
  ["Premium Soft Tee / Heather Navy", 7.00],
  ["Premium Soft Tee / Heather Oatmeal", 7.00],
  ["Premium Soft Tee / Heather Olive", 7.00],
  ["Premium Soft Tee / Heather Orange", 7.00],
  ["Premium Soft Tee / Heather Orchid", 7.00],
  ["Premium Soft Tee / Heather Peach", 7.00],
  ["Premium Soft Tee / Heather Pink", 7.00],
  ["Premium Soft Tee / Heather Pink Gravel", 7.00],
  ["Premium Soft Tee / Heather Prism Blue", 7.00],
  ["Premium Soft Tee / Heather Prism Dusty Blue", 7.00],
  ["Premium Soft Tee / Heather Prism Ice Blue", 7.00],
  ["Premium Soft Tee / Heather Prism Lilac", 7.00],
  ["Premium Soft Tee / Heather Prism Mint", 7.00],
  ["Premium Soft Tee / Heather Prism Natural", 7.00],
  ["Premium Soft Tee / Heather Prism Peach", 7.00],
  ["Premium Soft Tee / Heather Prism Sunset", 6.50],
  ["Premium Soft Tee / Heather Purple", 7.00],
  ["Premium Soft Tee / Heather Raspberry", 7.00],
  ["Premium Soft Tee / Heather Red", 7.00],
  ["Premium Soft Tee / Heather Sage", 7.00],
  ["Premium Soft Tee / Heather Sand Dune", 7.00],
  ["Premium Soft Tee / Heather Sea Green", 7.00],
  ["Premium Soft Tee / Heather Silver", 7.00],
  ["Premium Soft Tee / Heather Slate", 7.00],
  ["Premium Soft Tee / Heather Soft Cream", 7.00],
  ["Premium Soft Tee / Heather Stone", 7.00],
  ["Premium Soft Tee / Heather Storm", 7.00],
  ["Premium Soft Tee / Heather Sunset", 7.00],
  ["Premium Soft Tee / Heather Tan", 7.00],
  ["Premium Soft Tee / Heather Team Purple", 7.00],
  ["Premium Soft Tee / Heather True Royal", 7.00],
  ["Premium Soft Tee / Heather Yellow", 7.00],
  ["Premium Soft Tee / Heather Yellow Gold", 7.00],
  ["Premium Soft Tee / Neon Blue", 7.00],
  ["Premium Soft Tee / Neon Orange", 7.00],
  ["Premium Soft Tee / Neon Pink", 7.00],
  ["Premium Soft Tee / Neon Yellow", 7.00],
  ["Premium Soft Tee / Solid Asphalt Blend", 7.00],
  ["Premium Soft Tee / Solid Black Blend", 7.00],
  ["Premium Soft Tee / Solid Navy Blend", 7.00],
  ["Premium Soft Tee / Solid Red Blend", 7.00],
  ["Premium Soft Tee / Solid True Royal Blend", 7.00],
  ["Premium Soft Tee / Solid White Blend", 7.00],
  ["Classic Hoodie / Antique Cherry Red", 17.05],
  ["Classic Hoodie / Antique Sapphire", 17.05],
  ["Classic Hoodie / Ash", 17.05],
  ["Classic Hoodie / Azalea", 17.05],
  ["Classic Hoodie / Black", 17.05],
  ["Classic Hoodie / Cardinal Red", 17.05],
  ["Classic Hoodie / Carolina Blue", 17.05],
  ["Classic Hoodie / Charcoal", 17.05],
  ["Classic Hoodie / Cherry Red", 17.05],
  ["Classic Hoodie / Dark Chocolate", 17.05],
  ["Classic Hoodie / Dark Heather", 17.05],
  ["Classic Hoodie / Fan Charcoal Heather", 17.05],
  ["Classic Hoodie / Fan Dark Green", 17.05],
  ["Classic Hoodie / Fan Deep Royal", 17.05],
  ["Classic Hoodie / Forest", 17.05],
  ["Classic Hoodie / Garnet", 17.05],
  ["Classic Hoodie / Gold", 17.05],
  ["Classic Hoodie / Graphite Heather", 17.05],
  ["Classic Hoodie / Heather Dark Green", 17.05],
  ["Classic Hoodie / Heather Dark Maroon", 17.05],
  ["Classic Hoodie / Heather Dark Navy", 17.05],
  ["Classic Hoodie / Heather Deep Royal", 17.05],
  ["Classic Hoodie / Heather Scarlet Red", 16.45],
  ["Classic Hoodie / Heliconia", 17.05],
  ["Classic Hoodie / Indigo Blue", 17.05],
  ["Classic Hoodie / Irish Green", 17.05],
  ["Classic Hoodie / Light Blue", 17.05],
  ["Classic Hoodie / Light Pink", 17.05],
  ["Classic Hoodie / Maroon", 17.05],
  ["Classic Hoodie / Military Green", 17.05],
  ["Classic Hoodie / Mint Green", 17.05],
  ["Classic Hoodie / Navy", 17.05],
  ["Classic Hoodie / Neon Blue", 17.05],
  ["Classic Hoodie / Old Gold", 17.05],
  ["Classic Hoodie / Orange", 17.05],
  ["Classic Hoodie / Orchid", 17.05],
  ["Classic Hoodie / Purple", 17.05],
  ["Classic Hoodie / Red", 17.05],
  ["Classic Hoodie / Royal", 17.05],
  ["Classic Hoodie / Safety Green", 17.05],
  ["Classic Hoodie / Safety Orange", 17.05],
  ["Classic Hoodie / Safety Pink", 17.05],
  ["Classic Hoodie / Sand", 17.05],
  ["Classic Hoodie / Sapphire", 17.05],
  ["Classic Hoodie / Sport Grey", 17.05],
  ["Classic Hoodie / Violet", 17.05],
  ["Classic Hoodie / White", 17.05],
  ["Basic Tee / Antique Cherry Red", 5.05],
  ["Basic Tee / Antique Irish Green", 5.05],
  ["Basic Tee / Antique Royal", 5.05],
  ["Basic Tee / Ash", 5.05],
  ["Basic Tee / Azalea", 5.05],
  ["Basic Tee / Black", 5.05],
  ["Basic Tee / Blue Dusk", 5.05],
  ["Basic Tee / Cardinal Red", 5.05],
  ["Basic Tee / Carolina Blue", 5.05],
  ["Basic Tee / Charcoal", 5.05],
  ["Basic Tee / Cherry Red", 5.05],
  ["Basic Tee / Cornsilk", 5.05],
  ["Basic Tee / Daisy", 5.05],
  ["Basic Tee / Dark Chocolate", 5.05],
  ["Basic Tee / Dark Heather", 5.05],
  ["Basic Tee / Forest", 5.05],
  ["Basic Tee / Galapagos Blue", 5.05],
  ["Basic Tee / Gold", 5.05],
  ["Basic Tee / Heather Cardinal", 5.05],
  ["Basic Tee / Heather Indigo", 5.05],
  ["Basic Tee / Heather Navy", 5.05],
  ["Basic Tee / Heather Sapphire", 5.05],
  ["Basic Tee / Heliconia", 5.05],
  ["Basic Tee / Ice Grey", 5.05],
  ["Basic Tee / Indigo Blue", 5.05],
  ["Basic Tee / Iris", 5.05],
  ["Basic Tee / Irish Green", 5.05],
  ["Basic Tee / Jade Dome", 5.05],
  ["Basic Tee / Kelly", 5.05],
  ["Basic Tee / Light Blue", 5.05],
  ["Basic Tee / Light Pink", 5.05],
  ["Basic Tee / Lime", 5.05],
  ["Basic Tee / Maroon", 5.05],
  ["Basic Tee / Metro Blue", 5.05],
  ["Basic Tee / Military Green", 5.05],
  ["Basic Tee / Mint Green", 5.05],
  ["Basic Tee / Natural", 4.55],
  ["Basic Tee / Navy", 5.05],
  ["Basic Tee / Olive", 5.05],
  ["Basic Tee / Orange", 5.05],
  ["Basic Tee / Orchid", 5.05],
  ["Basic Tee / PFD White", 4.85],
  ["Basic Tee / Pistachio", 5.05],
  ["Basic Tee / Prairie Dust", 5.05],
  ["Basic Tee / Purple", 5.05],
  ["Basic Tee / Red", 5.05],
  ["Basic Tee / Royal", 5.05],
  ["Basic Tee / Safety Green", 5.05],
  ["Basic Tee / Safety Orange", 5.05],
  ["Basic Tee / Safety Pink", 5.05],
  ["Basic Tee / Sand", 5.05],
  ["Basic Tee / Sapphire", 5.05],
  ["Basic Tee / Sky", 5.05],
  ["Basic Tee / Sport Grey", 5.05],
  ["Basic Tee / Stone Blue", 5.05],
  ["Basic Tee / Tan", 5.05],
  ["Basic Tee / Tangerine", 5.05],
  ["Basic Tee / Texas Orange", 5.05],
  ["Basic Tee / Vegas Gold", 5.05],
  ["Basic Tee / White", 4.55],];

describe("THE BLEND SHEET — 191 colours, one committed figure each", () => {
  const byKey = new Map<string, { label: string; color: unknown }>();
  for (const p of CATALOG.products) {
    for (const c of p.colors) {
      byKey.set(`${p.customerLabel} / ${c.colorName}`, {
        label: p.customerLabel,
        color: c,
      });
    }
  }

  test("the sheet covers the whole catalog, no more, no less", () => {
    assert.equal(BLEND_SHEET.length, byKey.size);
  });

  for (const [key, expected] of BLEND_SHEET) {
    test(key, () => {
      const entry = byKey.get(key);
      assert.ok(entry, "colour vanished from the fixture");
      assert.equal(
        blendedGarmentUnitPrice(entry.color as never).toFixed(2),
        expected.toFixed(2)
      );
    });
  }
});

/**
 * Engine totals at a fixed $4.10 garment unit (Basic Tee White's blended
 * figure). Label: quantity @ inks, locations, underbase. Tier boundaries
 * are pinned from both sides.
 */
const ENGINE_GRID: [string, number][] = [
  ["1 @ 1ink 1loc", 51.60],
  ["1 @ 1ink 1loc +ub", 97.95],
  ["1 @ 1ink 2loc", 98.98],
  ["1 @ 1ink 2loc +ub", 191.68],
  ["1 @ 2ink 1loc", 97.95],
  ["1 @ 2ink 2loc", 191.68],
  ["1 @ 3ink 1loc", 144.30],
  ["1 @ 3ink 2loc", 284.38],
  ["1 @ 5+ink 1loc", 215.37],
  ["1 @ 5+ink 2loc", 426.52],
  ["12 @ 1ink 1loc", 198.79],
  ["12 @ 1ink 1loc +ub", 234.74],
  ["12 @ 1ink 2loc", 346.94],
  ["12 @ 1ink 2loc +ub", 418.84],
  ["12 @ 2ink 1loc", 234.74],
  ["12 @ 2ink 2loc", 418.84],
  ["12 @ 3ink 1loc", 270.69],
  ["12 @ 3ink 2loc", 490.74],
  ["12 @ 5+ink 1loc", 342.59],
  ["12 @ 5+ink 2loc", 634.54],
  ["23 @ 1ink 1loc", 316.97],
  ["23 @ 1ink 1loc +ub", 360.72],
  ["23 @ 1ink 2loc", 536.88],
  ["23 @ 1ink 2loc +ub", 624.38],
  ["23 @ 2ink 1loc", 360.72],
  ["23 @ 2ink 2loc", 624.38],
  ["23 @ 3ink 1loc", 402.79],
  ["23 @ 3ink 2loc", 708.52],
  ["23 @ 5+ink 1loc", 486.93],
  ["23 @ 5+ink 2loc", 876.80],
  ["24 @ 1ink 1loc", 321.19],
  ["24 @ 1ink 1loc +ub", 364.94],
  ["24 @ 1ink 2loc", 541.10],
  ["24 @ 1ink 2loc +ub", 628.60],
  ["24 @ 2ink 1loc", 364.94],
  ["24 @ 2ink 2loc", 628.60],
  ["24 @ 3ink 1loc", 407.01],
  ["24 @ 3ink 2loc", 712.74],
  ["24 @ 5+ink 1loc", 491.15],
  ["24 @ 5+ink 2loc", 881.02],
  ["25 @ 1ink 1loc", 333.50],
  ["25 @ 1ink 1loc +ub", 378.00],
  ["25 @ 1ink 2loc", 561.50],
  ["25 @ 1ink 2loc +ub", 650.50],
  ["25 @ 2ink 1loc", 378.00],
  ["25 @ 2ink 2loc", 650.50],
  ["25 @ 3ink 1loc", 420.75],
  ["25 @ 3ink 2loc", 736.00],
  ["25 @ 5+ink 1loc", 506.25],
  ["25 @ 5+ink 2loc", 907.00],
  ["49 @ 1ink 1loc", 574.06],
  ["49 @ 1ink 1loc +ub", 616.47],
  ["49 @ 1ink 2loc", 941.34],
  ["49 @ 1ink 2loc +ub", 1026.16],
  ["49 @ 2ink 1loc", 616.47],
  ["49 @ 2ink 2loc", 1026.16],
  ["49 @ 3ink 1loc", 658.88],
  ["49 @ 3ink 2loc", 1110.98],
  ["49 @ 5+ink 1loc", 752.03],
  ["49 @ 5+ink 2loc", 1297.28],
  ["50 @ 1ink 1loc", 585.25],
  ["50 @ 1ink 1loc +ub", 628.00],
  ["50 @ 1ink 2loc", 959.50],
  ["50 @ 1ink 2loc +ub", 1045.00],
  ["50 @ 2ink 1loc", 628.00],
  ["50 @ 2ink 2loc", 1045.00],
  ["50 @ 3ink 1loc", 670.75],
  ["50 @ 3ink 2loc", 1130.50],
  ["50 @ 5+ink 1loc", 764.75],
  ["50 @ 5+ink 2loc", 1318.50],
  ["99 @ 1ink 1loc", 1031.05],
  ["99 @ 1ink 1loc +ub", 1105.76],
  ["99 @ 1ink 2loc", 1644.32],
  ["99 @ 1ink 2loc +ub", 1793.74],
  ["99 @ 2ink 1loc", 1105.76],
  ["99 @ 2ink 2loc", 1793.74],
  ["99 @ 3ink 1loc", 1180.47],
  ["99 @ 3ink 2loc", 1943.16],
  ["99 @ 5+ink 1loc", 1320.71],
  ["99 @ 5+ink 2loc", 2223.64],
  ["100 @ 1ink 1loc", 1035.27],
  ["100 @ 1ink 1loc +ub", 1109.98],
  ["100 @ 1ink 2loc", 1648.54],
  ["100 @ 1ink 2loc +ub", 1797.96],
  ["100 @ 2ink 1loc", 1109.98],
  ["100 @ 2ink 2loc", 1797.96],
  ["100 @ 3ink 1loc", 1184.69],
  ["100 @ 3ink 2loc", 1947.38],
  ["100 @ 5+ink 1loc", 1332.75],
  ["100 @ 5+ink 2loc", 2243.50],
  ["249 @ 1ink 1loc", 2092.45],
  ["249 @ 1ink 1loc +ub", 2202.86],
  ["249 @ 1ink 2loc", 3134.12],
  ["249 @ 1ink 2loc +ub", 3354.94],
  ["249 @ 2ink 1loc", 2202.86],
  ["249 @ 2ink 2loc", 3354.94],
  ["249 @ 3ink 1loc", 2313.27],
  ["249 @ 3ink 2loc", 3575.76],
  ["249 @ 5+ink 1loc", 2534.09],
  ["249 @ 5+ink 2loc", 4017.40],
  ["250 @ 1ink 1loc", 2100.75],
  ["250 @ 1ink 1loc +ub", 2211.50],
  ["250 @ 1ink 2loc", 3146.50],
  ["250 @ 1ink 2loc +ub", 3368.00],
  ["250 @ 2ink 1loc", 2211.50],
  ["250 @ 2ink 2loc", 3368.00],
  ["250 @ 3ink 1loc", 2322.25],
  ["250 @ 3ink 2loc", 3589.50],
  ["250 @ 5+ink 1loc", 2543.75],
  ["250 @ 5+ink 2loc", 4032.50],
  ["500 @ 1ink 1loc", 3835.75],
  ["500 @ 1ink 1loc +ub", 4031.50],
  ["500 @ 1ink 2loc", 5561.50],
  ["500 @ 1ink 2loc +ub", 5953.00],
  ["500 @ 2ink 1loc", 4031.50],
  ["500 @ 2ink 2loc", 5953.00],
  ["500 @ 3ink 1loc", 4227.25],
  ["500 @ 3ink 2loc", 6344.50],
  ["500 @ 5+ink 1loc", 4618.75],
  ["500 @ 5+ink 2loc", 7127.50],];

describe("THE ENGINE GRID — 120 committed totals", () => {
  for (const [label, expected] of ENGINE_GRID) {
    test(label, () => {
      // Label shape: "<qty> @ <n>ink <n>loc[ +ub]", e.g. "24 @ 3ink 2loc".
      const match = label.match(/^(\d+) @ (\S+)ink (\d)loc( \+ub)?$/);
      assert.ok(match, `unparseable row label: ${label}`);
      const [, qty, inkToken, locCount, underbase] = match;

      const r = calculateApparelPricing({
        quantity: Number(qty),
        // 4.10 in the old price book; retail is 4.22.
        garmentUnitPrice: retail2(4.1),
        printLocations: locCount === "2" ? ["Front", "Back"] : ["Front"],
        inkColors:
          inkToken === "1" ? "1 color"
          : inkToken === "2" ? "2 colors"
          : inkToken === "3" ? "3 colors"
          : "5+ colors / Full color / Not sure",
        hasUnderbase: Boolean(underbase),
      });

      assert.equal(r.total.toFixed(2), expected.toFixed(2), label);
    });
  }
});
