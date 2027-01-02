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
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";

import { apparelCatalogItems, apparelCatalogStyles } from "../lib/apparel-catalog";
import { calculateApparelPricing } from "../lib/apparel-pricing";
import {
  CUTTER_BUCK_HOODIE,
  cutterBuckHoodieProduct,
} from "../lib/cutter-buck-catalog";
import { HOODIE_SPECIAL, isDirectCatalogStyle, quoteHoodieSpecial } from "../lib/hoodie-special";
import { isLightGarment } from "../lib/light-garments";
import { buildPrintavoQuotePlan } from "../lib/printavo";
import { fetchSsActivewearCatalog } from "../lib/ss-activewear";

describe("the Cutter & Buck Stockholm among the builder's hoodies", () => {
  test("it is on the pullover short list, beside the four most ordered", () => {
    // Alone from 2026-12-15 until Gabe's short lists of 2026-12-30.
    const hoodies = apparelCatalogItems.filter((item) => item.category === "Pullover Hoodies");
    assert.deepEqual(hoodies.map((item) => item.style), [
      "395",
      "PRM4500",
      "SS4500",
      "S101",
      "MQK00107",
    ]);
    assert.ok(apparelCatalogStyles.includes("MQK00107"));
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
      // 9.60 × 1.5 × 1.03, 9.60 × 1.4 × 1.03, 9.60 × 1.3 × 1.03.
      assert.deepEqual(size.priceByRow, { "1": 14.83, "144": 13.84, "2496": 12.85 });
      assert.equal(size.markedUpPrice, 14.83);
      // The cost itself never reaches the browser.
      assert.equal("wholesalePrice" in size, false);
    }
  });

  test("12 black hoodies, 1-colour front: $360.56 (regular, not the flat rate)", () => {
    const size = cutterBuckHoodieProduct().colors[0].sizes[0];
    const quote = calculateApparelPricing({
      quantity: 12,
      garmentPriceByRow: size.priceByRow,
      printLocations: ["Front"],
      inkColors: "1 color",
      hasUnderbase: !isLightGarment("Black"),
    });
    assert.equal(quote.total, 360.56);
  });

  test("the 50 Hoodie Special is still its own flat price", () => {
    const special = quoteHoodieSpecial({
      quantity: 50,
      colorName: "Black",
      printLocations: ["Front", "Back"],
      sizeBreakdown: "M-50",
    });
    assert.equal(special.total, 1150);
  });
});

describe("the shop orders it from Cutter & Buck", () => {
  test("the production note says where to buy the blank, not an S&S style", () => {
    const pricing = calculateApparelPricing({
      quantity: 12,
      garmentPriceByRow: cutterBuckHoodieProduct().colors[0].sizes[0].priceByRow,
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
      /Blank: Clique Stockholm Pullover Hoodie \(Cutter & Buck MQK00107\) \(style MQK00107\), order from Cutter & Buck: Black, M-6, L-6/
    );
    assert.doesNotMatch(plan.productionNote, /S&S|SanMar/);
    assert.doesNotMatch(plan.customerNote, /Cutter & Buck|Blank: /);
  });
});

describe("the shop's cost stays on the server", () => {
  test("the order page does not import the file that holds it", () => {
    const page = readFileSync(join(__dirname, "../app/page.tsx"), "utf8");
    assert.doesNotMatch(page, /from "[^"]*cutter-buck-catalog"/);
    const special = readFileSync(join(__dirname, "../lib/hoodie-special.ts"), "utf8");
    assert.doesNotMatch(special, /from "\.\/cutter-buck-catalog"/);
  });
});
