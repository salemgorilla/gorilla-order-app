import { test, describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";

import { GET } from "../app/api/garment-search/route";
import GarmentRequest from "../features/apparel/GarmentRequest";
import { defaultApparelQuote } from "../lib/apparel";
import {
  APPAREL_CATEGORIES,
  apparelCatalogItems,
  byShortListOrder,
  quoteFirstCards,
} from "../lib/apparel-catalog";
import { isFixedPriceDealOrder, isSpecialOrder } from "../lib/auto-bill";
import { classifyOrderFlow } from "../lib/order-flow";
import {
  garmentRequestLabel,
  garmentRequestNotes,
  readRequestedGarments,
} from "../lib/garment-request";
import {
  GARMENT_SEARCH_LIMIT,
  garmentRequestShopLines,
  searchGarments,
} from "../lib/garment-search";
import {
  garmentFamily,
  keepOfferedPlacements,
  placementsFor,
} from "../lib/print-placements";
import { buildPrintavoQuotePlan } from "../lib/printavo";
import { resetRateLimits } from "../lib/rate-limit";
import { getApparelFieldErrors } from "../lib/validation";

/**
 * Gabe's short lists and the path for everything else (2026-12-30).
 *
 * What must hold: the lists are the ones he said yes to, a garment without a
 * price is offered as an estimate and never shown at none, the search is one
 * search that prefers SanMar and never names a supplier, and nothing on the
 * quote-first path can reach a payment link.
 */

const styles = (query: string) =>
  searchGarments(query).results.map((item) => `${item.brand} ${item.style}`);

describe("the short lists", () => {
  test("are the ones Gabe approved, most-ordered first", () => {
    const byKind = Object.fromEntries(
      APPAREL_CATEGORIES.map((kind) => [
        kind,
        apparelCatalogItems
          .filter((item) => item.category === kind)
          .map((item) => item.styleName),
      ])
    );
    assert.deepEqual(byKind, {
      "T-Shirts": ["2000", "5000", "3001", "3001CVC", "1717"],
      "Pullover Hoodies": ["18500", "PRM4500", "SS4500", "S101", "Clique Stockholm"],
      "Zip Hoodies": ["18600", "SS4500Z"],
      Crewnecks: ["18000", "9007"],
      "Long Sleeves": ["2400"],
      Polos: ["8800"],
      Youth: ["5000B", "2000B", "5100P"],
      "Dad Hats": ["VC300A", "LP101"],
      Snapbacks: ["6089M"],
      Beanies: ["SP12"],
    });
  });

  test("open on the Basic Tee, whatever order the catalogue answers in", () => {
    const answered = [{ catalogStyle: "7584" }, { catalogStyle: "S101" }, { catalogStyle: "39" }, { catalogStyle: "x" }];
    assert.deepEqual(
      answered.sort(byShortListOrder).map((product) => product.catalogStyle),
      ["39", "7584", "S101", "x"]
    );
  });

  test("a listed garment with no price becomes an estimate-first card, hats included", () => {
    const everything = new Set(apparelCatalogItems.map((item) => item.style));
    assert.deepEqual(quoteFirstCards(everything), []);
    everything.delete("S101");
    everything.delete("SP12");
    assert.deepEqual(quoteFirstCards(everything).map((card) => card.style), ["S101", "SP12"]);
  });
});

describe("where the new garments print", () => {
  const offered = (style: string) =>
    placementsFor(garmentFamily({ catalogStyle: style })).map((placement) => placement.id);

  test("no full front across a zip or a placket", () => {
    for (const style of ["G18600", "SS4500Z", "G8800"]) {
      assert.deepEqual(offered(style), ["Left Chest", "Upper Back", "Back", "Sleeve"], style);
      assert.deepEqual(
        keepOfferedPlacements(["Front", "Back"], garmentFamily({ catalogStyle: style })),
        ["Left Chest", "Back"]
      );
    }
  });

  test("a youth shirt is never offered an adult print size", () => {
    for (const style of ["G5000B", "G2000B", "G5100P"]) {
      const family = garmentFamily({ catalogStyle: style });
      assert.ok(!offered(style).includes("Oversize Front"));
      for (const placement of placementsFor(family)) {
        assert.doesNotMatch(placement.sizes[family]!, /\d/, `${style} ${placement.id}`);
      }
    }
  });

  test("every listed garment has a family of its own, not the tee by default", () => {
    const kinds = Object.fromEntries(
      apparelCatalogItems.map((item) => [item.category, garmentFamily({ catalogStyle: item.style })])
    );
    assert.deepEqual(kinds, {
      "T-Shirts": "tee",
      "Pullover Hoodies": "hoodie",
      "Zip Hoodies": "zipHoodie",
      Crewnecks: "crewneck",
      "Long Sleeves": "longSleeve",
      Polos: "polo",
      Youth: "youthTee",
      "Dad Hats": "headwear",
      Snapbacks: "headwear",
      Beanies: "headwear",
    });
  });
});

describe("one search across both suppliers", () => {
  afterEach(() => resetRateLimits());

  test("finds a brand however it is typed", () => {
    for (const typed of ["bella canvas", "Bella+Canvas", "bellacanvas", "BELLA"]) {
      assert.ok(styles(typed).includes("BELLA + CANVAS 3001"), typed);
    }
    assert.ok(styles("northface").every((title) => title.startsWith("The North Face")));
    assert.ok(styles("carhartt").length > 0);
    assert.ok(styles("dickies").length > 0);
  });

  test("a brand both sell is one list, SanMar's styles ahead, each style once", () => {
    // Clothing only: a brand's bags follow its clothing, whoever sells them.
    const champion = searchGarments("champion", 500).results.filter(
      (item) => !/\b(bags?|tote|backpack|duffel|sling|pack|cooler|cinch|blanket)\b/i.test(item.name)
    );
    assert.equal(champion.filter((item) => item.style === "S101").length, 1);
    const from = garmentRequestShopLines(champion).map((line) => /from SanMar/.test(line));
    assert.ok(from.includes(true) && from.includes(false));
    assert.ok(!from.slice(from.indexOf(false)).includes(true), "an S&S style came before a SanMar one");
  });

  test("a style number comes first, and everyday words work", () => {
    assert.equal(styles("richardson 112")[0], "Richardson 112");
    assert.equal(styles("5000")[0], "Gildan 5000");
    assert.ok(searchGarments("zip hoodie").results.every((item) => /zip/i.test(item.name)));
    assert.ok(searchGarments("dad hat").results.length > 0);
    // A brand's clothing before its bags, unless a bag is what was asked for.
    assert.ok(
      searchGarments("carhartt").results.slice(0, 8).every((item) => !/tote|cooler|duffel|backpack/i.test(item.name))
    );
    assert.ok(searchGarments("carhartt backpack").results.slice(0, 8).every((item) => /tote|cooler|duffel|backpack|bag/i.test(item.name)));
  });

  test("nothing for one letter or nonsense, and never more than a screenful", () => {
    assert.deepEqual(searchGarments("a"), { results: [], more: false });
    assert.deepEqual(searchGarments("   "), { results: [], more: false });
    assert.deepEqual(searchGarments("qqqzzz"), { results: [], more: false });
    const tees = searchGarments("tee");
    assert.equal(tees.results.length, GARMENT_SEARCH_LIMIT);
    assert.equal(tees.more, true);
  });

  test("the public answer names the garment and nothing else", async () => {
    const response = await GET(new Request("https://x.test/api/garment-search?q=hoodie"));
    const body = await response.json();
    for (const item of body.results) {
      assert.deepEqual(Object.keys(item).sort(), ["brand", "name", "style"]);
    }
    assert.doesNotMatch(JSON.stringify(body), /sanmar|activewear|S&S|cost|price|\$/i);
  });

  test("is throttled", async () => {
    const ask = () => GET(new Request("https://x.test/api/garment-search?q=nike"));
    for (let i = 0; i < 120; i += 1) assert.equal((await ask()).status, 200);
    assert.equal((await ask()).status, 429);
  });

  test("the browser never loads the lists that say who sells what", () => {
    for (const file of ["app/page.tsx", "features/apparel/GarmentRequest.tsx", "lib/garment-request.ts", "lib/apparel-catalog.ts"]) {
      const source = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
      assert.doesNotMatch(source, /from "[^"]*garment-search(-data)?"/, file);
    }
  });
});

const picks = [
  { brand: "Dickies", style: "WS50-D", name: "Men's Traditional Heavyweight T-Shirt" },
  { brand: "Gildan", style: "2400", name: "Long Sleeve Tee" },
];
const order = {
  customer: { customerName: "Dana", email: "dana@example.com" },
  production: { deliveryMethod: "Pickup", needBy: "2027-03-15" },
  product: {
    type: "T-Shirts & Apparel",
    garmentType: garmentRequestLabel(picks),
    quantity: 40,
    garmentColor: "",
    printLocations: [],
    inkColors: "",
    sizeBreakdown: "",
    specialOrder: true,
    specialOrderNotes: garmentRequestNotes(picks, "Black, embroidered"),
    quoteFirst: true,
    requestedGarments: picks,
    supplier: { catalogStyle: "Not selected" },
  },
  artwork: { fileName: null },
  pricing: { total: 0, quoteRequired: true, note: "Special order" },
};

describe("the quote-first path", () => {
  test("the shop reads every garment and who has it; the customer reads no supplier", () => {
    const plan = buildPrintavoQuotePlan({
      quoteNumber: "GS-20270101-ABCD1234",
      order,
      artworkAnalysis: null,
    });
    const all = JSON.stringify(plan);
    assert.match(all, /Blank to quote: Dickies WS50-D, from S&S Activewear/);
    assert.match(all, /Blank to quote: Gildan 2400, from SanMar, style G2400/);
    assert.match(all, /ESTIMATE FIRST/);
    assert.doesNotMatch(all, /sample N\/A @/);
    const { productionNote, ...customerSide } = plan as unknown as Record<string, unknown>;
    assert.ok(productionNote);
    assert.doesNotMatch(JSON.stringify(customerSide), /sanmar|activewear/i);
    assert.match(JSON.stringify(customerSide), /Dickies WS50-D/);
  });

  test("never raises a payment link", () => {
    // The three doors to one: a sticker order, a deal, a sign that is not a
    // special order. This is none of them.
    assert.equal(classifyOrderFlow(order), "apparel");
    assert.equal(isFixedPriceDealOrder(order), false);
    assert.equal(isSpecialOrder(order), true);
  });

  test("a garment picked is enough; an empty request is not", () => {
    const check = (updates: Partial<typeof defaultApparelQuote>) =>
      getApparelFieldErrors(
        { ...defaultApparelQuote, specialOrder: true, quoteFirst: true, ...updates },
        {
          customer: { customerName: "Dana", email: "dana@example.com" },
          artwork: { file: null },
          production: { needBy: "2027-03-15" },
        },
        0,
        "2026-12-30"
      );
    assert.equal(check({ specialOrderNotes: "" }).specialOrderNotes, "Tell us what you need.");
    assert.deepEqual(check({ specialOrderNotes: garmentRequestNotes(picks, "") }), {});
    assert.ok(check({ specialOrderNotes: "hats", quantity: 0 }).quantity);
  });

  test("what arrives on the public route is tidied, capped and never trusted", () => {
    assert.deepEqual(readRequestedGarments("nope"), []);
    assert.deepEqual(readRequestedGarments([null, 3, { brand: "Nike" }]), []);
    assert.equal(readRequestedGarments(Array(50).fill(picks[0])).length, 12);
    assert.equal(readRequestedGarments([{ brand: "N\nike", style: "1", name: "x".repeat(500) }])[0].name.length, 120);
  });

  test("the screen says estimate first, and shows no price", () => {
    const html = renderToStaticMarkup(
      <GarmentRequest
        garments={picks}
        notes=""
        quantity={24}
        pricedProducts={[]}
        onChange={() => {}}
        onPriceNow={() => {}}
        onClose={() => {}}
      />
    );
    assert.match(html, /Estimate first/);
    assert.match(html, /Nothing is\s+printed or paid until you approve it/);
    assert.match(html, /Dickies/);
    assert.doesNotMatch(html, /\$\d|sanmar|activewear/i);
  });
});
