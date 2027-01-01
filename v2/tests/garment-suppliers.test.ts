/**
 * WHO THE SHOP BUYS A BLANK FROM, AND AT WHAT PRICE.
 *
 * Gabe, 2026-12-29: "Let's have sanmar be the first choice and next s&s".
 * Pins: SanMar prices everything it lists; S&S fills in, size by size, only
 * where SanMar has no price; with neither there is no price; the shop is told
 * which one each size was priced from; and no cost, markup or supplier leaves
 * the server.
 */
import { strict as assert } from "node:assert";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { afterEach, beforeEach, describe, test } from "node:test";

import { apparelCatalogStyles } from "../lib/apparel-catalog";
import { getConfigHealth } from "../lib/config-health";
import {
  checkSanmar,
  fetchGarmentCatalog,
  listedProduct,
  sanmarComparison,
} from "../lib/garment-catalog";
import {
  GARMENT_STYLES,
  garmentCost,
  garmentCosts,
  garmentOrderLines,
  listedStyle,
  type GarmentCosts,
  type ListedStyle,
} from "../lib/garment-price-list";
import { isDirectCatalogStyle } from "../lib/hoodie-special";
import { buildPrintavoQuotePlan } from "../lib/printavo";
import {
  fetchSanmarLive,
  forgetSanmar,
  liveCostIsPlausible,
  missingSanmarSettings,
  parseInventory,
  parsePricing,
  sanmarCredentials,
  sanmarMode,
  sanmarStock,
  skuKey,
} from "../lib/sanmar-live";

const root = join(__dirname, "..");
const basic = listedStyle("39")!;

/** Made up. The real ones are a private setting and never go in a test. */
const COSTS: GarmentCosts = {
  readOn: "2026-01-01",
  styles: {
    "39": {
      sanmar: { light: [3, 4, 5], color: [4, 5, 6] },
      ss: { light: [10, 11, 12], color: [10, 11, 12] },
    },
    "7584": {
      sanmar: { color: [5, 6, 7, 8], neon: [6, 7, 8, 9] },
      ss: { color: [10, 11, 12, 13], neon: [10, 11, 12, 13] },
    },
    "16": {
      sanmar: { light: [3, 4, 5], color: [4, 5, 6] },
      ss: { light: [10, 11, 12], color: [10, 11, 12] },
    },
  },
};
const colorOf = (style: ListedStyle, name: string) => style.colors.find((c) => c.name === name)!;

const SETTINGS = [
  "GARMENT_COSTS",
  "SANMAR_CUSTOMER_NUMBER",
  "SANMAR_USERNAME",
  "SANMAR_PASSWORD",
  "SANMAR_LIVE",
  "SS_ACCOUNT_NUMBER",
  "SS_API_KEY",
];
const saved: Record<string, string | undefined> = {};
const realFetch = globalThis.fetch;
const realError = console.error;
const realInfo = console.info;
const realNow = Date.now;

beforeEach(() => {
  for (const name of SETTINGS) {
    saved[name] = process.env[name];
    delete process.env[name];
  }
  process.env.GARMENT_COSTS = JSON.stringify(COSTS);
  forgetSanmar();
  console.info = () => {};
});
afterEach(() => {
  for (const name of SETTINGS) {
    if (saved[name] === undefined) delete process.env[name];
    else process.env[name] = saved[name];
  }
  globalThis.fetch = realFetch;
  console.error = realError;
  console.info = realInfo;
  Date.now = realNow;
});

describe("SanMar first, S&S next, then no price", () => {
  test("SanMar's price wins wherever it has one, even beside S&S's", () => {
    for (const style of GARMENT_STYLES.filter((s) => COSTS.styles[s.catalogStyle])) {
      for (const color of style.colors.filter((c) => c.sanmar)) {
        for (const size of color.sizes) {
          const priced = garmentCost(COSTS, style, color, size);
          assert.equal(priced?.supplier, "sanmar", `${style.styleName} ${color.name} ${size}`);
          assert.ok(priced!.cost < 10);
        }
      }
    }
  });

  test("a color SanMar does not carry is priced from S&S", () => {
    const tee = listedStyle("16")!;
    assert.deepEqual(garmentCost(COSTS, tee, colorOf(tee, "Russet"), "S"), { supplier: "ss", cost: 10 });
    const soft = listedStyle("7584")!;
    assert.deepEqual(garmentCost(COSTS, soft, colorOf(soft, "Heather Marmalade"), "3XL"), {
      supplier: "ss",
      cost: 12,
    });
  });

  test("each size reads its own figure, and the last covers every bigger one", () => {
    const black = colorOf(basic, "Black");
    assert.deepEqual(
      ["S", "XL", "2XL", "3XL", "5XL"].map((size) => garmentCost(COSTS, basic, black, size)?.cost),
      [4, 4, 5, 6, 6]
    );
    // White has its own group, and Tan stops at 3XL.
    assert.equal(garmentCost(COSTS, basic, colorOf(basic, "White"), "M")?.cost, 3);
    assert.equal(garmentCost(COSTS, basic, colorOf(basic, "Tan"), "5XL"), null);
  });

  test("a group SanMar has no price for is priced from S&S", () => {
    const costs: GarmentCosts = {
      ...COSTS,
      styles: { "39": { sanmar: { light: [3] }, ss: { light: [10], color: [10] } } },
    };
    const colors = listedProduct(basic, costs).colors;
    const price = (name: string) => colors.find((c) => c.colorName === name)!.sizes[0].markedUpPrice;
    // 3 x 1.5 x 1.03, and 10 x 1.5 x 1.03.
    assert.equal(price("White"), 4.64);
    assert.equal(price("Black"), 15.45);
  });

  test("a color neither has a price for is not offered, never offered at $0", () => {
    const costs: GarmentCosts = { ...COSTS, styles: { "39": { sanmar: { light: [3] } } } };
    assert.deepEqual(
      listedProduct(basic, costs).colors.map((c) => c.colorName).sort(),
      ["Natural", "PFD White", "White"]
    );
    assert.equal(listedProduct(basic, null).colors.length, 0);
  });
});

describe("the private setting", () => {
  test("empty, broken or half filled is no costs at all, and its error quotes nothing", () => {
    const said: string[] = [];
    console.error = (...parts: unknown[]) => said.push(parts.join(" "));
    assert.equal(garmentCosts(""), null);
    assert.equal(said.length, 0);
    for (const bad of ['{"readOn":"2026-01-01","styles":{"39":{"sanmar":{"color":[7.77,', '{"styles":{}}', '{"readOn":"2026-01-01","styles":{"39":{"sanmar":{"color":["7.77"]}}}}', '{"readOn":"2026-01-01","styles":{"39":{"sanmar":{"color":[0]}}}}']) {
      assert.equal(garmentCosts(bad), null, bad);
    }
    assert.equal(said.length, 4);
    assert.doesNotMatch(said.join(), /7\.77/);
    assert.deepEqual(garmentCosts(JSON.stringify(COSTS)), COSTS);
  });

  test("the code holds the shape and no figure", () => {
    const source = readFileSync(join(root, "lib/garment-price-list.ts"), "utf8");
    assert.doesNotMatch(source, /\b\d+\.\d{2}\b/);
  });
});

describe("the price list", () => {
  test("covers every garment the page offers that is not bought direct", () => {
    for (const key of apparelCatalogStyles.filter((style) => !isDirectCatalogStyle(style))) {
      assert.ok(listedStyle(key), `${key} has no entry`);
    }
  });

  test("every color customers were offered before is still offered, by the same name", () => {
    const before = JSON.parse(
      readFileSync(join(root, "tests/fixtures/ss-color-names-2026-11-21.json"), "utf8")
    ).styles as Record<string, string[]>;
    for (const key of ["39", "7584"]) {
      const now = listedStyle(key)!.colors.map((c) => c.name);
      assert.deepEqual(before[key].filter((name) => !now.includes(name)), [], key);
    }
  });

  test("has no duplicate colors or codes", () => {
    for (const style of GARMENT_STYLES) {
      const names = style.colors.map((c) => c.name);
      const codes = style.colors.flatMap((c) => (c.sanmar ? [c.sanmar.code] : []));
      assert.equal(new Set(names).size, names.length, style.styleName);
      assert.equal(new Set(codes).size, codes.length, style.styleName);
      for (const color of style.colors) assert.match(color.hex, /^#[0-9A-F]{6}$/, color.name);
    }
  });
});

describe("the short lists' new garments", () => {
  test("a style only S&S sells is priced from S&S, and SanMar is never asked for it", async () => {
    process.env.GARMENT_COSTS = JSON.stringify({
      ...COSTS,
      styles: { ...COSTS.styles, PRM4500: { ss: { color: [20, 21] } } },
    });
    process.env.SANMAR_CUSTOMER_NUMBER = "1";
    process.env.SANMAR_USERNAME = "a";
    process.env.SANMAR_PASSWORD = "b";
    process.env.SANMAR_LIVE = "on";
    globalThis.fetch = (() => assert.fail("nothing should be fetched")) as typeof fetch;
    const [hoodie] = (await fetchGarmentCatalog(["PRM4500"])).products;
    const black = hoodie.colors.find((c) => c.colorName === "Pigment Black")!;
    // 20 x 1.5 x 1.03, and 21 for 2XL and up.
    assert.deepEqual(
      black.sizes.map((s) => [s.sizeName, s.markedUpPrice]).filter(([name]) => name === "M" || name === "3XL"),
      [["M", 30.9], ["3XL", 32.45]]
    );
    assert.match(garmentOrderLines("PRM4500", "Pigment Black", "M-24")!.join("\n"), /S&S Activewear/);
  });

  test("youth and toddler sizes are priced, and named in order", () => {
    const costs = { ...COSTS, styles: { G5000B: { sanmar: { color: [2], light: [1] } }, G5100P: { sanmar: { color: [2], light: [1] } } } };
    const sizes = (key: string) => listedProduct(listedStyle(key)!, costs).colors[0].sizes;
    assert.deepEqual(sizes("G5000B").map((s) => s.sizeName), ["YXS", "YS", "YM", "YL", "YXL"]);
    assert.deepEqual(sizes("G5100P").map((s) => s.sizeName), ["2T", "3T", "4T", "5T", "6T"]);
    assert.ok(sizes("G5100P").every((s) => s.markedUpPrice > 0));
  });

  test("one with no cost on file is left out, and nobody is asked for it by a key they don't know", async () => {
    globalThis.fetch = (() => assert.fail("nothing should be fetched")) as typeof fetch;
    const catalog = await fetchGarmentCatalog(["39", "BC3001", "S101"]);
    assert.deepEqual(catalog.products.map((p) => p.catalogStyle), ["39"]);
    assert.equal(catalog.warnings, undefined);
  });

  test("no new key could be read as another garment's S&S number", () => {
    const old = ["39", "7584", "395", "372", "135", "16"];
    for (const key of apparelCatalogStyles) {
      assert.ok(old.includes(key) || /[A-Z]/.test(key), key);
    }
  });
});

describe("the catalogue route's answer", () => {
  test("prices every garment from the costs on file, and asks nobody", async () => {
    globalThis.fetch = (() => assert.fail("nothing should be fetched")) as typeof fetch;
    const catalog = await fetchGarmentCatalog(["39", "7584", "16", "MQK00107"]);
    assert.deepEqual(catalog.products.map((p) => p.catalogStyle).sort(), [
      "16",
      "39",
      "7584",
      "MQK00107",
    ]);
    assert.equal(catalog.warnings, undefined);
    for (const size of catalog.products.flatMap((p) => p.colors.flatMap((c) => c.sizes))) {
      assert.ok(size.markedUpPrice > 0 && size.priceByRow?.["2496"]);
    }
  });

  test("carries no cost and no supplier", async () => {
    const catalog = await fetchGarmentCatalog(["39", "7584", "16"]);
    const words = JSON.stringify(catalog.products).replace(/https:[^"]*/g, "");
    assert.doesNotMatch(words, /sanmar|activewear|S&S|wholesale|"cost|supplier/i);
  });

  test("a style with no cost on file is asked of S&S, and its failure does not lose the rest", async () => {
    process.env.SS_ACCOUNT_NUMBER = "1";
    process.env.SS_API_KEY = "x";
    const asked: string[] = [];
    globalThis.fetch = (async (url: unknown) => {
      asked.push(String(url));
      return new Response("denied", { status: 401 });
    }) as typeof fetch;
    const catalog = await fetchGarmentCatalog(["39", "395"]);
    assert.equal(asked.length, 1);
    assert.match(asked[0], /ssactivewear\.com.*style=395/);
    assert.deepEqual(catalog.products.map((p) => p.catalogStyle), ["39"]);
    assert.equal(catalog.warnings?.length, 1);
    await assert.rejects(fetchGarmentCatalog(["395"]));
  });

  test("no costs on file: S&S's feed alone, as before, and its failure is no price", async () => {
    delete process.env.GARMENT_COSTS;
    process.env.SS_ACCOUNT_NUMBER = "1";
    process.env.SS_API_KEY = "x";
    globalThis.fetch = (async () => new Response("denied", { status: 401 })) as typeof fetch;
    await assert.rejects(fetchGarmentCatalog(["39"]));
  });
});

// The shape SanMar's Web Services Integration Guide 24.8 documents. The real
// service had not been switched on for the account when this was written.
const priceXml = (rows: Array<[string, string, string]>) =>
  `<S:Envelope xmlns:S="http://schemas.xmlsoap.org/soap/envelope/"><S:Body><ns2:getPricingResponse xmlns:ns2="http://impl.webservice.integration.sanmar.com/"><return><errorOccurred>false</errorOccurred>${rows
    .map(
      ([color, size, mine]) =>
        `<listResponse><casePrice>9.99</casePrice><color>${color}</color><myPrice>${mine}</myPrice><piecePrice>19.99</piecePrice><size>${size}</size><style>2000</style></listResponse>`
    )
    .join("")}</return></ns2:getPricingResponse></S:Body></S:Envelope>`;
const stockXml = (rows: Array<[string, string, number[]]>) =>
  `<S:Envelope xmlns:S="x"><S:Body><return><errorOccurred>false</errorOccurred><response><style>2000</style><skus>${rows
    .map(
      ([color, size, whse]) =>
        `<sku><color>${color}</color><size>${size}</size>${whse
          .map((qty, i) => `<whse><whseID>${i}</whseID><qty>${qty}</qty></whse>`)
          .join("")}</sku>`
    )
    .join("")}</skus></response></return></S:Body></S:Envelope>`;

describe("SanMar's live service, when it is switched on", () => {
  test("off until all three settings are filled in", () => {
    assert.equal(sanmarCredentials({ SANMAR_USERNAME: "a", SANMAR_PASSWORD: "b" } as never), null);
    assert.deepEqual(missingSanmarSettings({ SANMAR_USERNAME: "a" } as never), [
      "SANMAR_CUSTOMER_NUMBER",
      "SANMAR_PASSWORD",
    ]);
    assert.deepEqual(
      sanmarCredentials({
        SANMAR_CUSTOMER_NUMBER: "1\n",
        SANMAR_USERNAME: " a ",
        SANMAR_PASSWORD: "b",
      } as never),
      { customerNumber: "1", username: "a", password: "b" }
    );
  });

  test("reads the account's own price, and stock across every warehouse", () => {
    const costs = parsePricing(priceXml([["Black", "M", "3.40"], ["S. Orange", "2XL", ""]]));
    assert.equal(costs.get(skuKey("black", "m")), 3.4);
    // No price of our own: the case price, never the 5-or-fewer one.
    assert.equal(costs.get(skuKey("S. Orange", "2XL")), 9.99);
    assert.equal(parseInventory(stockXml([["Black", "M", [5, 0, 7]]])).get(skuKey("Black", "M")), 12);
  });

  test("a refusal is an error, never an empty price list", () => {
    assert.throws(
      () => parsePricing("<r><errorOccurred>true</errorOccurred><message>User authentication failed</message></r>"),
      /User authentication failed/
    );
  });

  test("a price more than a third away from the cost on file is not believed", () => {
    assert.ok(liveCostIsPlausible(3, 4));
    assert.ok(!liveCostIsPlausible(40, 4));
    assert.ok(!liveCostIsPlausible(0, 4));
  });

  const setUp = () => {
    process.env.SANMAR_CUSTOMER_NUMBER = "1";
    process.env.SANMAR_USERNAME = "a";
    process.env.SANMAR_PASSWORD = "b";
  };
  const switchOn = () => {
    setUp();
    process.env.SANMAR_LIVE = "on";
  };
  /** Answers, and says what was asked. */
  const answer = (prices: string, stock: string) => {
    const asked: Array<{ url: string; body: string }> = [];
    globalThis.fetch = (async (url: unknown, init?: RequestInit) => {
      asked.push({ url: String(url), body: String(init?.body) });
      return new Response(String(url).includes("Pricing") ? prices : stock, { status: 200 });
    }) as typeof fetch;
    return asked;
  };
  const listen = () => {
    const said: string[] = [];
    console.info = (...parts: unknown[]) => said.push(parts.join(" "));
    console.error = (...parts: unknown[]) => said.push(parts.join(" "));
    return said;
  };
  const black = async () =>
    (await fetchGarmentCatalog(["39"])).products[0].colors.find((c) => c.colorName === "Black")!;

  test("a sale never lowers a price: the regular one stands in", () => {
    const item = (fields: Record<string, string>) =>
      parsePricing(
        `<r><listResponse><color>Black</color><size>M</size>${Object.entries(fields)
          .map(([name, value]) => (value ? `<${name}>${value}</${name}>` : `<${name}/>`))
          .join("")}</listResponse></r>`
      ).get(skuKey("Black", "M"));

    // My price is only the sale price: the case price, or the program price.
    assert.equal(item({ casePrice: "4", myPrice: "3", salePrice: "3", incentivePrice: "" }), 4);
    assert.equal(item({ casePrice: "4", myPrice: "3", salePrice: "3", incentivePrice: "3.5" }), 3.5);
    // The account's own price beats the sale, or there is no sale.
    assert.equal(item({ casePrice: "4", myPrice: "2", salePrice: "3", incentivePrice: "2" }), 2);
    assert.equal(item({ casePrice: "4", myPrice: "3.5", salePrice: "", incentivePrice: "3.5" }), 3.5);
    assert.equal(item({ casePrice: "4", myPrice: "", salePrice: "3", incentivePrice: "" }), 4);
    // Only the sale price was sent: no price, so the one on file stands.
    assert.equal(
      item({ casePrice: "", myPrice: "3", salePrice: "3", incentivePrice: "" }),
      undefined
    );
  });

  test("an empty element is nothing, and does not swallow the next one", () => {
    const xml =
      '<sku><color>Black</color><size>M</size><whse><qty/></whse><whse><qty xsi:nil="true" /></whse><whse><qty>5</qty></whse></sku>';
    assert.equal(parseInventory(xml).get(skuKey("Black", "M")), 5);
  });

  test("both requests are the guide's, by style, with every value escaped", async () => {
    const asked = answer(priceXml([["Black", "M", "3"]]), stockXml([["Black", "M", [1]]]));
    await fetchSanmarLive("2000", { customerNumber: "1", username: "a", password: "<&>" });
    const [prices, stock] = ["SanMarPricingServicePort", "SanMarWebServicePort"].map(
      (port) => asked.find(({ url }) => url === `https://ws.sanmar.com:8080/SanMarWebService/${port}`)!.body
    );
    assert.match(prices, /xmlns:s="http:\/\/impl\.webservice\.integration\.sanmar\.com\/"/);
    assert.match(prices, /<s:getPricing><arg0><style>2000<\/style><\/arg0><arg1><sanMarCustomerNumber>1</);
    assert.match(stock, /xmlns:s="http:\/\/webservice\.integration\.sanmar\.com\/"/);
    assert.match(stock, /<arg0>1<\/arg0><arg1>a<\/arg1><arg2>&#60;&#38;&#62;<\/arg2><arg3>2000<\/arg3>/);
    for (const { body } of asked) assert.doesNotMatch(body, /submitPO|getPreSubmitInfo/);
  });

  test("the three settings alone change no price: SanMar is asked for the log, and only there", async () => {
    setUp();
    assert.equal(sanmarMode(), "checking");
    const asked = answer(priceXml([["Black", "M", "3.00"]]), stockXml([["Black", "M", [0]]]));
    const said = listen();
    assert.equal((await black()).sizes.find((s) => s.sizeName === "M")!.markedUpPrice, 6.18);
    assert.equal(await sanmarStock("2000"), null);
    assert.equal(asked.length, 0);

    await checkSanmar(["39", "MQK00107"]);
    assert.equal(asked.length, 2);
    assert.match(said.join("\n"), /SANMAR LIVE 2000: 0 prices the same as on file, 0 higher, 1 lower/);
    assert.equal((await black()).sizes.find((s) => s.sizeName === "M")!.markedUpPrice, 6.18);
  });

  test("the log counts and gives percentages, never a price", () => {
    const line = sanmarComparison(basic, COSTS, {
      costs: parsePricing(priceXml([["Black", "S", "4"], ["Black", "M", "4.40"], ["Black", "L", "44.44"]])),
      stock: parseInventory(stockXml([["Black", "S", [0, 0]], ["Black", "M", [9]]])),
    });
    assert.match(line, /1 prices the same as on file, 1 higher, 0 lower \(widest 10\.0%\), 1 not believed/);
    assert.match(line, /stock known for 2, 1 out/);
    assert.doesNotMatch(line, /4\.40|44/);
  });

  test("prices are kept a day and stock an hour, however often the page is loaded", async () => {
    switchOn();
    const asked = answer(priceXml([["Black", "M", "3.00"]]), stockXml([["Black", "M", [5]]]));
    let now = realNow();
    Date.now = () => now;
    await Promise.all([black(), black(), black()]);
    assert.equal(asked.length, 2);
    now += 2 * 3_600_000;
    await black();
    assert.deepEqual(asked.slice(2).map(({ url }) => url.split("/").pop()), ["SanMarWebServicePort"]);
    now += 24 * 3_600_000;
    await black();
    assert.equal(asked.length, 5);
  });

  test("a failure is not repeated straight away, and a refused sign-in for an hour", async () => {
    switchOn();
    listen();
    let calls = 0;
    let now = realNow();
    Date.now = () => now;
    globalThis.fetch = (async () => {
      calls += 1;
      throw new Error("connect ETIMEDOUT");
    }) as typeof fetch;
    await black();
    await black();
    assert.equal(calls, 2);
    now += 6 * 60_000;
    await black();
    assert.equal(calls, 4);

    now += 6 * 60_000;
    globalThis.fetch = (async () => {
      calls += 1;
      return new Response(
        "<r><errorOccurred>true</errorOccurred><message>User authentication failed</message></r>"
      );
    }) as typeof fetch;
    assert.equal((await black()).sizes[0].markedUpPrice, 6.18);
    assert.equal(calls, 6);
    now += 6 * 60_000;
    // Another style too: it is the sign-in that was refused.
    await fetchGarmentCatalog(["39", "7584"]);
    assert.equal(calls, 6);
    now += 60 * 60_000;
    await black();
    assert.equal(calls, 8);
  });

  test("its price and stock replace the ones on file, and only believable ones", async () => {
    switchOn();
    answer(
      priceXml([["Black", "M", "3.00"], ["Black", "L", "300"]]),
      stockXml([["Black", "M", [0, 0]], ["Black", "L", [40]]])
    );
    const sizes = Object.fromEntries((await black()).sizes.map((s) => [s.sizeName, s]));
    assert.equal(sizes.M.markedUpPrice, 4.64);
    assert.equal(sizes.L.markedUpPrice, 6.18);
    // Out at SanMar, and S&S is next: still orderable, and the shop confirms.
    assert.equal(sizes.M.isAvailable, true);
  });

  test("down: the page still prices, from the costs on file", async () => {
    switchOn();
    console.error = () => {};
    globalThis.fetch = (async () => {
      throw new Error("connect ETIMEDOUT");
    }) as typeof fetch;
    assert.equal((await black()).sizes[0].markedUpPrice, 6.18);
  });

  test("the health check says what is pricing, and never a value", () => {
    const capability = () => getConfigHealth().capabilities.find((c) => c.key === "garment-prices")!;
    assert.equal(capability().state, "degraded");
    assert.deepEqual(capability().fix, [
      "SANMAR_CUSTOMER_NUMBER",
      "SANMAR_USERNAME",
      "SANMAR_PASSWORD",
    ]);
    setUp();
    assert.equal(capability().state, "degraded");
    assert.match(capability().summary, /prices nothing yet/);
    assert.deepEqual(capability().fix, ["SANMAR_LIVE"]);
    switchOn();
    process.env.SANMAR_PASSWORD = "x".repeat(29);
    assert.match(capability().fix.join(), /28 characters at most/);
    process.env.SANMAR_PASSWORD = "do-not-print-me";
    assert.equal(capability().state, "live");
    assert.doesNotMatch(JSON.stringify(getConfigHealth()), /do-not-print-me/);
    delete process.env.GARMENT_COSTS;
    assert.equal(capability().state, "off");
    assert.ok(capability().fix.includes("GARMENT_COSTS"));
  });
});

describe("the shop is told who each garment was priced from", () => {
  test("SanMar's own color name and code, not the app's", () => {
    assert.deepEqual(garmentOrderLines("39", "Forest", "M-12, 2XL-2"), [
      "Blank: Gildan 2000, order from SanMar, style 2000, color Forest Green (ForestGrn): M-12, 2XL-2. If SanMar is out, S&S is next.",
    ]);
    assert.match(garmentOrderLines("7584", "Neon Pink", "M-12")![0], /style BC3001CVC/);
    assert.match(garmentOrderLines("39", "Black", "M-12", null)![0], /NO PRICE ON FILE.*SanMar first, style 2000/);
  });

  test("with SanMar's live stock: what it had, and which sizes to get from S&S", () => {
    const stock = parseInventory(
      stockXml([["ForestGrn", "M", [300, 12]], ["ForestGrn", "L", [5]], ["ForestGrn", "XL", [0]]])
    );
    const note = (sizes: string) => garmentOrderLines("39", "Forest", sizes, undefined, stock)![0];
    assert.match(note("M-12, L-6, XL-1"), /M-12, L-6, XL-1\. SanMar's stock when this came in: M 312, L 5, XL 0\. SHORT ON L, XL: S&S is next\.$/);
    assert.match(note("M-12"), /M 312\. If that has changed, S&S is next\.$/);
    // A size it did not answer for is never called short.
    assert.match(note("S-4"), /S-4\. If SanMar is out, S&S is next\.$/);
    assert.match(note(""), /sizes not entered/);
  });

  const order = (
    lines: Array<Record<string, unknown>>,
    sanmarStock?: Map<string, Map<string, number>>
  ) =>
    buildPrintavoQuotePlan({
      sanmarStock,
      quoteNumber: "GS-20261229-TEST1",
      artworkAnalysis: null,
      order: {
        customer: { customerName: "Test Customer", email: "test@example.com" },
        production: {},
        product: {
          type: "T-Shirts & Apparel",
          garmentType: "Basic Tee",
          quantity: 24,
          garmentColor: "Black",
          printLocations: ["Front"],
          inkColors: "1 color",
          sizeBreakdown: "M-24",
          supplier: { source: "", productName: "Basic Tee", catalogStyle: "39", colorName: "Black" },
        },
        pricing: { lines, garmentTotal: 200, total: 500, quoteRequired: false },
      },
    });

  test("a cart priced from both suppliers says so, and only to the shop", () => {
    const plan = order([
      { quantity: 12, garmentUnitPrice: 5, garmentTotal: 60, garmentLabel: "Basic Tee", catalogStyle: "39", colorName: "Black", sizeBreakdown: "M-12" },
      { quantity: 12, garmentUnitPrice: 5, garmentTotal: 60, garmentLabel: "Heavy Cotton Tee", catalogStyle: "16", colorName: "Russet", sizeBreakdown: "S-12" },
      { quantity: 12, garmentUnitPrice: 14, garmentTotal: 168, garmentLabel: "Classic Hoodie", catalogStyle: "MQK00107", colorName: "Black", sizeBreakdown: "L-12" },
    ]);
    assert.match(plan.productionNote, /order from SanMar, style 2000, color Black \(Black\): M-12/);
    assert.match(plan.productionNote, /order from S&S Activewear, style 5000, color Russet: S-12\. SanMar has no price for it/);
    assert.match(plan.productionNote, /order from Cutter & Buck: Black, L-12/);
    const visible = [plan.customerNote, ...plan.lineItems.map((row) => row.description)].join("\n");
    assert.doesNotMatch(visible, /SanMar|S&S|order from/);

    const line = { quantity: 24, garmentUnitPrice: 5, garmentTotal: 120, garmentLabel: "Basic Tee", catalogStyle: "39", colorName: "Black", sizeBreakdown: "M-24" };
    const stock = new Map([["39", new Map([[skuKey("Black", "M"), 7]])]]);
    const [without, short] = [order([line]), order([line], stock)];
    assert.match(short.productionNote, /M 7\. SHORT ON M/);
    // Only the staff note differs: no price, row or customer note does.
    assert.deepEqual({ ...short, productionNote: "" }, { ...without, productionNote: "" });
  });
});

describe("the shop's cost stays on the server", () => {
  test("nothing the order page loads reaches a file that holds it", () => {
    const SERVER_ONLY = ["garment-price-list", "garment-catalog", "sanmar-live", "cutter-buck-catalog"];
    const seen = new Set<string>();
    const visit = (file: string) => {
      if (seen.has(file)) return;
      seen.add(file);
      // `import type` is erased by the compiler: it ships nothing.
      const source = readFileSync(file, "utf8").replace(/import type [\s\S]*?;/g, "");
      for (const [, target] of source.matchAll(/(?:from|import\()\s*"(\.[^"]+)"/g)) {
        const base = resolve(dirname(file), target);
        const found = [".ts", ".tsx", "/index.ts", "/index.tsx"].map((end) => base + end).find(existsSync);
        if (found) visit(found);
      }
    };
    visit(join(root, "app/page.tsx"));
    assert.ok(seen.size > 40, `only ${seen.size} files were followed`);
    for (const name of SERVER_ONLY) {
      assert.ok(![...seen].some((file) => file.endsWith(`/${name}.ts`)), `the page loads ${name}`);
    }
  });

  test("the public route sends neither the markup nor the supplier", () => {
    const route = readFileSync(join(root, "app/api/ss-catalog/route.ts"), "utf8");
    assert.doesNotMatch(route, /markupRate/);
  });
});
