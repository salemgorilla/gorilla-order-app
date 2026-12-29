/**
 * The Cutter & Buck hoodie in the regular builder — Gabe, 2026-12-15: "I want
 * to use the cutter and buck hoodies price and images for kiosk, order app
 * and pro desk", and, asked how orders under 50 are priced, "Regular
 * pricing".
 *
 * The order page, the counter kiosk and Pro Desk are one page, so the hoodie
 * they offer is the catalogue's hoodie line. Pins: that line is the Cutter &
 * Buck Stockholm (MQK00107), it is never asked of S&S, its cost is $9.60 at
 * every size through the matrix's own markup, it shows the special's eight
 * colours and photographs, and the shop is told to order it from Cutter &
 * Buck. The 50 Hoodie Special's flat price is its own file and untouched.
 */
import { strict as assert } from "node:assert";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";

import { apparelCatalogItems, apparelCatalogStyles } from "../lib/apparel-catalog";
import { calculateApparelPricing } from "../lib/apparel-pricing";
import {
  CUTTER_BUCK_HOODIE,
  cutterBuckHoodieProduct,
  isDirectCatalogStyle,
} from "../lib/cutter-buck-catalog";
import { HOODIE_SPECIAL, quoteHoodieSpecial } from "../lib/hoodie-special";
import { isLightGarment } from "../lib/light-garments";
import { buildPrintavoQuotePlan } from "../lib/printavo";
import { fetchSsActivewearCatalog } from "../lib/ss-activewear";

describe("the builder's hoodie is the Cutter & Buck Stockholm", () => {
  test("the catalogue's one hoodie line is MQK00107, and the Gildan 18500 is gone", () => {
    const hoodies = apparelCatalogItems.filter((item) => item.category === "Sweatshirts");
    assert.deepEqual(hoodies.map((item) => item.style), ["MQK00107"]);
    assert.ok(!apparelCatalogStyles.includes("395"));
    assert.ok(isDirectCatalogStyle("MQK00107"));
    assert.ok(!isDirectCatalogStyle("39"));
  });

  test("the catalogue serves it without asking S&S (no S&S credentials needed)", async () => {
    const saved = { account: process.env.SS_ACCOUNT_NUMBER, key: process.env.SS_API_KEY };
    delete process.env.SS_ACCOUNT_NUMBER;
    delete process.env.SS_API_KEY;
    try {
      const catalog = await fetchSsActivewearCatalog(["MQK00107"]);
      assert.equal(catalog.products.length, 1);
      assert.equal(catalog.products[0].catalogStyle, "MQK00107");
      assert.equal(catalog.products[0].brandName, "Cutter & Buck");
      assert.equal(catalog.warnings, undefined);
    } finally {
      if (saved.account !== undefined) process.env.SS_ACCOUNT_NUMBER = saved.account;
      if (saved.key !== undefined) process.env.SS_API_KEY = saved.key;
    }
  });

  test("the special's eight colours, XS to 5XL, all in stock", () => {
    const product = cutterBuckHoodieProduct();
    assert.deepEqual(
      product.colors.map((color) => color.colorName),
      HOODIE_SPECIAL.colors.map((color) => color.name)
    );
    for (const color of product.colors) {
      assert.deepEqual(color.sizes.map((size) => size.sizeName), HOODIE_SPECIAL.sizes);
      assert.ok(color.isAvailable && !color.outOfStock);
    }
  });

  test("every colour has its own front and back photo, on our own origin", () => {
    for (const color of cutterBuckHoodieProduct().colors) {
      for (const photo of [color.frontImage, color.backImage]) {
        assert.ok(photo && photo.startsWith("/hoodie-special/"), `${color.colorName}: ${photo}`);
        assert.ok(existsSync(join("public", photo)), `${photo} is missing`);
      }
    }
  });

  test("only White and Ash print without an underbase", () => {
    const light = cutterBuckHoodieProduct()
      .colors.map((color) => color.colorName)
      .filter(isLightGarment);
    assert.deepEqual(light, ["Ash", "White"]);
  });
});

describe("regular pricing on a $9.60 blank", () => {
  test("$9.60 at every size, through the matrix markup and the 3% retail", () => {
    assert.equal(CUTTER_BUCK_HOODIE.blankCost, 9.6);
    const sizes = cutterBuckHoodieProduct().colors.flatMap((color) => color.sizes);
    for (const size of sizes) {
      // 9.60 × 2.5 × 1.03, 9.60 × 2.4 × 1.03, 9.60 × 2.3 × 1.03.
      // "40" is the DTF table's blank, 9.60 × 1.4 × 1.03 (lib/dtf-pricing-config.ts).
      assert.deepEqual(size.priceByMarkup, { "150": 24.72, "140": 23.73, "130": 22.74, "40": 13.84 });
      assert.equal(size.markedUpPrice, 24.72);
      // The cost itself never reaches the browser.
      assert.equal("wholesalePrice" in size, false);
    }
  });

  test("12 black hoodies, 1-colour front: $508.82 (regular, not the flat rate)", () => {
    const size = cutterBuckHoodieProduct().colors[0].sizes[0];
    const quote = calculateApparelPricing({
      quantity: 12,
      garmentPriceByMarkup: size.priceByMarkup,
      printLocations: ["Front"],
      inkColors: "1 color",
      hasUnderbase: !isLightGarment("Black"),
    });
    assert.equal(quote.total, 508.82);
  });

  test("the 50 Hoodie Special is still its own flat price", () => {
    const special = quoteHoodieSpecial({
      quantity: 50,
      colorName: "Black",
      printLocations: ["Front", "Back"],
      sizeBreakdown: "M-50",
    });
    assert.equal(special.total, 1650);
  });
});

describe("the shop orders it from Cutter & Buck", () => {
  test("the production note says where to buy the blank, not an S&S style", () => {
    const pricing = calculateApparelPricing({
      quantity: 12,
      garmentPriceByMarkup: cutterBuckHoodieProduct().colors[0].sizes[0].priceByMarkup,
      printLocations: ["Front"],
      inkColors: "1 color",
      hasUnderbase: true,
    });
    const plan = buildPrintavoQuotePlan({
      quoteNumber: "GS-20261215-TEST1",
      artworkAnalysis: null,
      order: {
        customer: { customerName: "Test Customer", email: "test@example.com" },
        production: { needBy: "2027-01-08" },
        product: {
          type: "T-Shirts & Apparel",
          garmentType: "Classic Hoodie",
          quantity: 12,
          garmentColor: "Black",
          printLocations: ["Front"],
          inkColors: "1 color",
          sizeBreakdown: "M-6, L-6",
          specialOrder: false,
          specialOrderNotes: "",
          supplier: {
            source: "Cutter & Buck",
            productName: "Classic Hoodie",
            supplierProductName: "Cutter & Buck Clique Stockholm Pullover Hoodie",
            catalogStyle: "MQK00107",
            colorName: "Black",
            sampleSize: "M",
            sku: "MQK00107-Black-M",
            markedUpGarmentPrice: 24.72,
          },
        },
        artwork: { fileName: "logo.png" },
        pricing: { ...pricing, quoteRequired: false, note: "Estimate." },
      },
    });

    assert.match(
      plan.productionNote,
      /Blank: Cutter & Buck Clique Stockholm Pullover Hoodie \(style MQK00107\), order from Cutter & Buck/
    );
    assert.doesNotMatch(plan.productionNote, /S&S style/);
    assert.doesNotMatch(plan.customerNote, /Cutter & Buck|Blank: /);
  });
});
