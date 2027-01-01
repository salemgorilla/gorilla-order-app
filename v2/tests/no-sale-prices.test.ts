/**
 * A SUPPLIER'S SALE NEVER REACHES A PRICE.
 *
 * Gabe, 2027-01-01: "For sanmar, always use the default price, never the sale
 * price", and "S&S same rule, use the base price and not the sale price".
 * Pins: from every mix of fields either supplier can send, the figure used is
 * never its sale price; the regular one stands in; and with no regular price
 * to stand in there is no price, so the one on file is used or the page says
 * the shop will confirm it.
 *
 * Every figure here is made up. The real ones never go in a test.
 */
import { strict as assert } from "node:assert";
import { afterEach, beforeEach, describe, test } from "node:test";

import { catalogSizePrices, fetchSsActivewearCatalog } from "../lib/ss-activewear";
import { parsePricing, skuKey } from "../lib/sanmar-live";
import { isSalePrice } from "../lib/supplier-sale";

describe("what counts as a sale price", () => {
  test("equal to the sale price, when that is below the case price", () => {
    assert.ok(isSalePrice(3, { salePrice: 3, casePrice: 4 }));
    assert.ok(!isSalePrice(4, { salePrice: 3, casePrice: 4 }));
    assert.ok(!isSalePrice(2, { salePrice: 3, casePrice: 4 }), "the account's own lower price");
  });

  test("no sale running: no sale price, or one no lower than the case price", () => {
    assert.ok(!isSalePrice(4, { salePrice: 0, casePrice: 4 }));
    assert.ok(!isSalePrice(4, { salePrice: 4, casePrice: 4 }));
  });

  test("no case price to compare with: it is not trusted", () => {
    assert.ok(isSalePrice(3, { salePrice: 3, casePrice: 0 }));
  });
});

describe("SanMar's live prices", () => {
  const cost = (fields: Record<string, number | "">) =>
    parsePricing(
      `<r><listResponse><color>Black</color><size>M</size>${Object.entries(fields)
        .map(([name, value]) => (value === "" ? `<${name}/>` : `<${name}>${value}</${name}>`))
        .join("")}</listResponse></r>`
    ).get(skuKey("Black", "M"));

  test("whatever is sent, the sale price is never the cost", () => {
    const sale = 3;
    for (const casePrice of ["", 4, 5] as const) {
      for (const incentivePrice of ["", sale, 3.5] as const) {
        for (const myPrice of ["", sale, 3.5, 4] as const) {
          const sent = { piecePrice: 9, casePrice, salePrice: sale, incentivePrice, myPrice };
          const used = cost(sent);
          assert.notEqual(used, sale, JSON.stringify(sent));
          assert.notEqual(used, 9, "never the 5-or-fewer price");
          if (casePrice !== "") assert.ok(used, `no price from ${JSON.stringify(sent)}`);
        }
      }
    }
  });

  test("the sale price and nothing else is no price, so the one on file stands", () => {
    assert.equal(cost({ casePrice: "", salePrice: 3, incentivePrice: "", myPrice: 3 }), undefined);
  });

  test("a program price that is the sale price gives way to the case price", () => {
    assert.equal(cost({ casePrice: 4, salePrice: 3, incentivePrice: 3, myPrice: 3 }), 4);
  });
});

describe("S&S's price lookup", () => {
  const SETTINGS = ["SS_ACCOUNT_NUMBER", "SS_API_KEY", "SS_EXPOSE_WHOLESALE"];
  const saved: Record<string, string | undefined> = {};
  const realFetch = globalThis.fetch;

  beforeEach(() => {
    for (const name of SETTINGS) saved[name] = process.env[name];
    process.env.SS_ACCOUNT_NUMBER = "a";
    process.env.SS_API_KEY = "b";
    delete process.env.SS_EXPOSE_WHOLESALE;
  });
  afterEach(() => {
    globalThis.fetch = realFetch;
    for (const name of SETTINGS) {
      if (saved[name] === undefined) delete process.env[name];
      else process.env[name] = saved[name];
    }
  });

  /** What the page is served for one row of S&S's answer. */
  const served = async (prices: Record<string, number>) => {
    let asked = "";
    globalThis.fetch = (async (url: unknown) => {
      asked = String(url);
      const row = { sku: "1", styleID: 1, brandName: "B", styleName: "S", colorName: "Black" };
      return Response.json([{ ...row, sizeName: "M", qty: 5, ...prices }]);
    }) as typeof fetch;
    const size = (await fetchSsActivewearCatalog(["test"])).products[0].colors[0].sizes[0];
    return { asked, prices: { markedUpPrice: size.markedUpPrice, priceByRow: size.priceByRow } };
  };

  test("it asks for the case and sale prices, to know a sale when it sees one", async () => {
    const fields = new URL((await served({ customerPrice: 4 })).asked).searchParams.get("fields");
    for (const name of ["CustomerPrice", "CasePrice", "SalePrice"]) {
      assert.ok(fields?.split(",").includes(name), name);
    }
  });

  test("on sale, the customer is priced from the case price", async () => {
    const onSale = await served({ customerPrice: 3, salePrice: 3, casePrice: 4 });
    assert.deepEqual(onSale.prices, catalogSizePrices(4));
  });

  test("no sale, or the account's own price: that price, as before", async () => {
    const rows: Array<Record<string, number>> = [
      { customerPrice: 4, salePrice: 4, casePrice: 4 },
      { customerPrice: 4, salePrice: 0, casePrice: 4 },
      { customerPrice: 3.5, salePrice: 3, casePrice: 4 },
      { customerPrice: 4 },
    ];
    for (const row of rows) {
      assert.deepEqual((await served(row)).prices, catalogSizePrices(row.customerPrice));
    }
  });

  test("the sale price and nothing else is no price, never a low one", async () => {
    const only = await served({ customerPrice: 3, salePrice: 3 });
    assert.equal(only.prices.markedUpPrice, 0);
  });
});
