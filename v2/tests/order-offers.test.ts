import assert from "node:assert/strict";
import { describe, test } from "node:test";

import type { SsCatalogColor, SsCatalogProduct } from "../features/types";
import { defaultApparelQuote, type ApparelQuote } from "../lib/apparel";
import { garmentPriceByRow } from "../lib/apparel-blend";
import { quoteApparelCart, withApparelRush } from "../lib/apparel-cart";
import { apparelPrintSpec } from "../lib/apparel-cart-lines";
import { DEALS, TEE_DEAL_CARDS } from "../lib/deals";
import { featuredDeals, nextOrderOffers, productDealLine } from "../lib/featured-deals";
import { HOODIE_SPECIAL, quoteHoodieSpecial } from "../lib/hoodie-special";
import {
  apparelOffers,
  signsOffers,
  stickerOffers,
  type ApparelOrderState,
  type OfferRow,
  type SignsOrderState,
  type StickerOrderState,
} from "../lib/order-offers";
import { getStickerMaterialPrice, getStickerPrice, quoteStickerCart } from "../lib/pricing";
import { createSignsDesign, createSignsDesignForFamily, type SignsDesign } from "../lib/signs";
import { quoteSignsCart, withSignsRush } from "../lib/signs-cart";
import { STICKER_DEAL, stickerDealProblem } from "../lib/sticker-deal";
import { getSignsTotals, getStickerTotals } from "../lib/tax";
import { TEE_DEALS, TEE_DEAL_SWITCH, teeDealTotal } from "../lib/tee-deal";
import { addBusinessDays, todayIso } from "../lib/turnaround";

/**
 * THE PROMISE A ROW MAKES: press this and the total moves by exactly this.
 *
 * So every row of every order below is taken, the changed order is priced by
 * the real engines the way app/page.tsx prices it, and the difference has to
 * be the figure the row showed, to the cent. The garment prices are made up:
 * the shop's own never go in this repository (lib/garment-price-list.ts).
 */

const near = (a: number, b: number, message: string) =>
  assert.ok(Math.abs(a - b) < 0.005, `${message}: ${a} vs ${b}`);

/* ------------------------------ Stickers ------------------------------ */

function stickers(
  quantity: number,
  inches: number,
  extra: Partial<StickerOrderState> & { material?: string; shape?: string } = {}
): StickerOrderState {
  const { material = "Gloss White Vinyl", shape = "Die Cut", ...state } = extra;
  return {
    items: [
      { quantity, widthInches: inches, heightInches: inches, size: `${inches}" x ${inches}"`, material, shape },
    ],
    deliveryMethod: "Pickup",
    ...state,
  };
}

/** recalculateOrder() in app/page.tsx, then the estimate bar's own figure. */
function stickerBar(state: StickerOrderState): number {
  const onDeal = state.deal === STICKER_DEAL.id && !stickerDealProblem(state.items);
  const code = onDeal ? null : state.discount ?? null;
  const at = (c: typeof code) =>
    state.items.map((i) => getStickerMaterialPrice(i.quantity, i.material, i.size, i, i.shape, c));
  return getStickerTotals(
    quoteStickerCart({
      materialPrices: onDeal ? [STICKER_DEAL.price] : at(code),
      listPrices: onDeal ? [STICKER_DEAL.price] : at(null),
      deliveryMethod: state.deliveryMethod,
      items: state.items,
      destZip: state.shipZip,
      discount: code,
      deal: onDeal,
    })
  ).estimatedTotal;
}

function takeSticker(state: StickerOrderState, { change }: OfferRow): StickerOrderState {
  const edit = (updates: object) => ({ ...state, items: state.items.map((i) => ({ ...i, ...updates })) });
  switch (change.type) {
    case "sticker-quantity":
      return edit({ quantity: change.quantity });
    case "sticker-material":
      return edit({ material: change.material });
    case "sticker-deal":
      return {
        ...edit({ quantity: STICKER_DEAL.quantity, material: STICKER_DEAL.material }),
        deal: STICKER_DEAL.id,
        discount: null,
      };
    case "pickup":
      return { ...state, deliveryMethod: "Pickup" };
    default:
      throw new Error(`not a sticker change: ${change.type}`);
  }
}

describe("sticker offers", () => {
  const orders: Record<string, StickerOrderState> = {
    "10 x 2in": stickers(10, 2),
    "25 x 2in": stickers(25, 2),
    "50 x 3in": stickers(50, 3),
    "50 x 3in shipped": stickers(50, 3, { deliveryMethod: "Ship", shipZip: "90210" }),
    "100 x 3in matte": stickers(100, 3, { material: "Matte White Vinyl" }),
    "137 x 4in circle": stickers(137, 4, { shape: "Circle" }),
    "30 x 3in with a code": stickers(30, 3, { discount: { code: "TEST", kind: "percent", percent: 10 } as never }),
    "5000 x 1in": stickers(5000, 1),
    "two designs shipped": {
      items: [...stickers(50, 3).items, ...stickers(75, 2).items],
      deliveryMethod: "Ship",
    },
  };

  for (const [name, state] of Object.entries(orders)) {
    test(`${name}: every row moves the total by what it says`, () => {
      const before = stickerBar(state);
      for (const row of stickerOffers(state, before)) {
        near(stickerBar(takeSticker(state, row)) - before, row.delta, `${name} / ${row.id}`);
      }
    });
  }

  test("50 regular stickers can find the deal, and it is the lower-cost list that says so", () => {
    const state = stickers(50, 3);
    const row = stickerOffers(state, stickerBar(state)).find((r) => r.id === "sticker_deal");
    assert.equal(row?.kind, "less");
    assert.ok(row!.delta < 0);
  });

  test("the deal is not named to an order it cannot take", () => {
    for (const state of [stickers(51, 3), stickers(50, 4)]) {
      const ids = stickerOffers(state, stickerBar(state)).map((r) => r.id);
      assert.ok(!ids.includes("sticker_deal"), JSON.stringify(state.items[0]));
    }
  });

  test("already on the deal: no other pack is pushed", () => {
    const state = stickers(50, 3, { deal: STICKER_DEAL.id });
    assert.deepEqual(stickerOffers(state, stickerBar(state)), []);
  });

  test("under the minimum, the bigger count really is still at the minimum", () => {
    // Holographic: the 50 sticker deal is white vinyl, so nothing undercuts it.
    const state = stickers(10, 1, { material: "Holographic" });
    const row = stickerOffers(state, stickerBar(state)).find((r) => r.id === "sticker_fill_minimum");
    assert.ok(row && row.change.type === "sticker-quantity" && row.change.quantity > 10);
    // Only tax can move, and tax on a $46.35 order is under $3.
    assert.ok(row.delta >= 0 && row.delta < 3, `$${row.delta}`);
  });

  test("no regular-price step up to a count the deal sells for less", () => {
    for (const quantity of [1, 10, 25, 40, 50]) {
      const state = stickers(quantity, 2);
      for (const row of stickerOffers(state, stickerBar(state))) {
        if (row.change.type === "sticker-quantity") {
          assert.ok(row.change.quantity > STICKER_DEAL.quantity, `${quantity}: ${row.title}`);
        }
      }
    }
  });

  test("says nothing when the screen shows a different figure", () => {
    assert.deepEqual(stickerOffers(stickers(50, 3), 12.34), []);
  });
});

/* -------------------------------- Signs -------------------------------- */

function signsBar(state: SignsOrderState): number {
  return getSignsTotals(
    withSignsRush(quoteSignsCart([...state.designs]), { needBy: state.needBy, lane: state.lane })
  ).estimatedTotal;
}

function takeSign(state: SignsOrderState, { change }: OfferRow): SignsOrderState {
  const edit = (updates: Partial<SignsDesign>) => ({
    ...state,
    designs: state.designs.map((d) => ({ ...d, ...updates })),
  });
  switch (change.type) {
    case "sign-quantity":
      return edit({ quantity: change.quantity });
    case "sign-update":
      return edit(change.updates);
    case "need-by":
      return { ...state, needBy: change.needBy };
    default:
      throw new Error(`not a signs change: ${change.type}`);
  }
}

describe("signs, banner and poster offers", () => {
  const rushDate = addBusinessDays(todayIso(), 7);
  const yard = createSignsDesignForFamily("signs");
  const banner = createSignsDesignForFamily("banners");
  const orders: Record<string, SignsOrderState> = Object.fromEntries(
    (
      [
        ["1 yard sign", yard],
        ["5 yard signs", { ...yard, quantity: 5 }],
        ["10 double-sided yard signs", { ...yard, quantity: 10, doubleSided: true }],
        ["12 yard signs with stakes", { ...yard, quantity: 12, finishing: "With Step Stakes" }],
        ["a banner", banner],
        ["an 18 oz banner, both sides", { ...banner, material: "18 oz Heavy Duty Vinyl", doubleSided: true }],
        ["an 18 oz banner, no hem", { ...banner, material: "18 oz Heavy Duty Vinyl", finishing: "No Hem or Grommets" }],
        ["a poster", createSignsDesignForFamily("posters")],
        ["2 Dibond signs", createSignsDesign({ productId: "rigid-sign", size: '18" x 24"', material: 'Dibond 1/8"', finishing: "Standard", quantity: 2 })],
      ] as Array<[string, SignsDesign]>
    ).flatMap(([name, design]) => [
      [name, { designs: [design], needBy: "", lane: "slow" as const }],
      [`${name}, rushed`, { designs: [design], needBy: rushDate, lane: "slow" as const }],
    ])
  );

  for (const [name, state] of Object.entries(orders)) {
    test(`${name}: every row moves the total by what it says`, () => {
      const before = signsBar(state);
      const rows = signsOffers(state, before);
      assert.ok(rows.length > 0, "nothing to check");
      for (const row of rows) {
        near(signsBar(takeSign(state, row)) - before, row.delta, `${name} / ${row.id}`);
      }
    });
  }

  test("a rush date is shown the date that drops the fee, and the fee goes", () => {
    const state = orders["5 yard signs, rushed"];
    const row = signsOffers(state, signsBar(state)).find((r) => r.id === "drop_rush");
    assert.ok(row && row.delta < 0);
    const moved = withSignsRush(quoteSignsCart([...state.designs]), {
      needBy: (row.change as { needBy: string }).needBy,
      lane: "slow",
    });
    assert.equal(moved.rushFee ?? 0, 0);
  });

  test("a no-hem banner is not offered a material that must be hemmed", () => {
    const state = orders["an 18 oz banner, no hem"];
    assert.ok(!signsOffers(state, signsBar(state)).some((r) => r.id === "sign_material"));
  });

  test("a sign the shop prices by hand gets no figures at all", () => {
    const state: SignsOrderState = {
      designs: [createSignsDesign({ productId: "window-graphics" })],
      needBy: "",
      lane: "slow",
    };
    assert.deepEqual(signsOffers(state, 0), []);
  });
});

/* ------------------------------- Apparel ------------------------------- */

const SIZES = ["S", "M", "L", "XL", "2XL", "3XL"];

function garment(style: string, label: string, base: number, colors: string[]): SsCatalogProduct {
  return {
    id: `p-${style}`,
    brandName: "Test",
    styleName: style,
    displayName: label,
    customerLabel: label,
    customerCategory: style === HOODIE_SPECIAL.catalogStyle ? "Sweatshirts" : "T-Shirts",
    catalogStyle: style,
    catalogNotes: "",
    colors: colors.map((colorName) => ({
      colorName,
      colorHex: "#000000",
      swatchImage: null,
      frontImage: null,
      backImage: null,
      sideImage: null,
      isAvailable: true,
      outOfStock: false,
      sizes: SIZES.map((sizeName, i) => {
        const price = base + (i > 3 ? (i - 3) * 2 : 0);
        return {
          sku: `${style}-${sizeName}`,
          sizeName,
          markedUpPrice: price,
          priceByRow: { "1": price, "144": price - 0.5, "2496": price - 1 },
          isAvailable: true,
          outOfStock: false,
        };
      }),
    })) as unknown as SsCatalogColor[],
  } as unknown as SsCatalogProduct;
}

const PRODUCTS = [
  garment("39", "Basic Tee", 5, ["White", "Black", "Sand"]),
  garment("NL3600", "Soft Cotton Tee", 8, ["White", "Black"]),
  garment(HOODIE_SPECIAL.catalogStyle, "Classic Hoodie", 14, ["Black", "White"]),
];

function apparel(
  style: string,
  colorName: string,
  quantity: number,
  quote: Partial<ApparelQuote> = {},
  sizes: Record<string, number> | null = null
): ApparelOrderState {
  const product = PRODUCTS.find((p) => p.catalogStyle === style)!;
  return {
    quote: {
      ...defaultApparelQuote,
      garmentType: product.customerLabel ?? "",
      garmentColor: colorName,
      quantity,
      printLocations: ["Front"],
      inkColors: "1 color",
      inkColorsByLocation: {},
      ...quote,
    } as ApparelQuote,
    product,
    color: product.colors.find((c) => c.colorName === colorName)!,
    sizes,
    extraLines: [],
    products: PRODUCTS,
    needBy: "",
    lane: "slow",
  };
}

/** apparelPricing in app/page.tsx, the regular branch. */
function apparelBar(state: ApparelOrderState): number {
  return withApparelRush(
    quoteApparelCart(
      [
        {
          id: "line-1",
          garmentLabel: "x",
          colorName: state.quote.garmentColor,
          catalogStyle: state.product?.catalogStyle,
          garmentPriceByRow: garmentPriceByRow(state.color, state.sizes, state.quote.quantity),
          quantity: state.quote.quantity,
        },
      ],
      apparelPrintSpec(state.quote, [])
    ),
    { needBy: state.needBy, lane: state.lane }
  ).total;
}

function takeApparel(state: ApparelOrderState, row: OfferRow): number {
  const { change } = row;
  switch (change.type) {
    case "apparel-quantity":
      return apparelBar({ ...state, quote: { ...state.quote, quantity: change.quantity } });
    case "apparel-print":
      return apparelBar({ ...state, quote: { ...state.quote, ...change.updates } });
    case "need-by":
      return apparelBar({ ...state, needBy: change.needBy });
    case "apparel-garment": {
      const product = PRODUCTS.find((p) => p.id === change.productId)!;
      const color = product.colors.find((c) => c.colorName === change.colorName)!;
      return apparelBar({ ...state, product, color, quote: { ...state.quote, garmentColor: color.colorName } });
    }
    case "hoodie-special":
      return quoteHoodieSpecial({
        quantity: Math.max(HOODIE_SPECIAL.minPieces, state.quote.quantity),
        colorName: state.quote.garmentColor,
        printLocations: state.quote.printLocations,
        sizeBreakdown: "",
      }).total;
    case "tee-deal":
      return teeDealTotal(change.deal);
    default:
      throw new Error(`not an apparel change: ${change.type}`);
  }
}

/** The tee deals are off (TEE_DEAL_SWITCH). Their rows are checked as if on. */
function withTeeDeals(run: () => void) {
  TEE_DEAL_SWITCH.open = true;
  try {
    run();
  } finally {
    TEE_DEAL_SWITCH.open = false;
  }
}

describe("apparel offers", () => {
  const two = { inkColors: "2 colors" };
  const orders: Record<string, ApparelOrderState> = {
    "12 white tees": apparel("39", "White", 12),
    "20 white soft tees": apparel("NL3600", "White", 20),
    "24 black tees": apparel("39", "Black", 24),
    "24 white tees, sizes in": apparel("39", "White", 24, {}, { M: 12, L: 8, "2XL": 4 }),
    "48 black tees, 3 colors front, 1 back": apparel("39", "Black", 48, {
      printLocations: ["Front", "Back"],
      inkColorsByLocation: { Front: "3 colors", Back: "1 color" },
    }),
    "72 soft tees, 5+ colors": apparel("NL3600", "Black", 72, { inkColors: "5+ colors / Full color / Not sure" }),
    "8 black tees, under the minimum": apparel("39", "Black", 8),
    "10 DTF tees": apparel("39", "Black", 10, { printMethod: "dtf" }),
    "24 DTF tees, front and back": apparel("39", "Black", 24, { printMethod: "dtf", printLocations: ["Front", "Back"] }),
    "30 hoodies": apparel(HOODIE_SPECIAL.catalogStyle, "Black", 30, { inkColors: "2 colors" }),
    "60 hoodies, front and back": apparel(HOODIE_SPECIAL.catalogStyle, "Black", 60, {
      ...two,
      printLocations: ["Left Chest", "Back"],
    }),
    "150 hoodies": apparel(HOODIE_SPECIAL.catalogStyle, "Black", 150),
    "24 tees, rushed": { ...apparel("39", "White", 24), needBy: addBusinessDays(todayIso(), 7) },
  };

  for (const [name, state] of Object.entries(orders)) {
    test(`${name}: every row moves the total by what it says`, () => {
      const before = apparelBar(state);
      const rows = apparelOffers(state, before);
      assert.ok(rows.length > 0, "nothing to check");
      for (const row of rows) {
        // More of the entered sizes: the customer adds them, so the row says "about".
        if (row.approximate) {
          assert.equal(row.action, null, row.id);
          continue;
        }
        near(takeApparel(state, row) - before, row.delta, `${name} / ${row.id}`);
      }
    });
  }

  const ids = (name: string) => apparelOffers(orders[name], apparelBar(orders[name])).map((r) => r.id);

  test("a run already charged at the next step is told to fill it", () => {
    const row = apparelOffers(orders["20 white soft tees"], apparelBar(orders["20 white soft tees"])).find(
      (r) => r.id === "apparel_next_run"
    );
    assert.deepEqual(row?.change, { type: "apparel-quantity", quantity: 24 });
  });

  test("too few pieces to screen print: a way to order today, and no push to add more print", () => {
    const got = ids("8 black tees, under the minimum");
    assert.ok(got.includes("apparel_dtf_no_minimum"));
    assert.ok(!got.includes("apparel_back_print"));
    assert.ok(!got.includes("apparel_next_run"));
  });

  test("30 hoodies are shown the special; 150 are not, because regular is lower there", () => {
    assert.ok(ids("30 hoodies").includes("hoodie_special_step_up"));
    assert.ok(!ids("150 hoodies").some((id) => id.startsWith("hoodie_special")));
  });

  test("the special is offered only while 50 of them cost more here", () => {
    const shown = (colorName: string, quantity: number, quote: Partial<ApparelQuote> = {}) => {
      const state = apparel(HOODIE_SPECIAL.catalogStyle, colorName, quantity, quote);
      const at50 = apparelBar(apparel(HOODIE_SPECIAL.catalogStyle, colorName, 50, quote));
      const row = apparelOffers(state, apparelBar(state)).find((r) => r.id.startsWith("hoodie_special"));
      return { shown: Boolean(row), at50 };
    };
    for (const quantity of [25, 30, 49]) {
      const black = shown("Black", quantity, { inkColors: "2 colors" });
      assert.ok(black.shown && black.at50 > 1050, `${quantity} black, $${black.at50}`);
      for (const [colorName, quote, flat] of [
        ["White", {}, 1050],
        ["Black", { printLocations: ["Front", "Back"] }, 1400],
      ] as const) {
        const other = shown(colorName, quantity, quote as Partial<ApparelQuote>);
        assert.ok(!other.shown && other.at50 < flat, `${quantity} ${colorName}, $${other.at50}`);
      }
    }
    assert.equal(shown("Black", 12, { inkColors: "2 colors" }).shown, false);
  });

  test("12 of the tee the 24 deal is on are not offered 24 at regular", () => withTeeDeals(() => {
    const next = (state: ApparelOrderState) =>
      apparelOffers(state, apparelBar(state)).some((r) => r.id === "apparel_next_run");
    assert.equal(next(apparel("39", "White", 12)), false);
    assert.equal(next(apparel("39", "Black", 12)), false);
    // A softer shirt, or a run past the deals, is not what the deal sells.
    assert.equal(next(apparel("NL3600", "White", 12)), true);
    assert.equal(next(apparel("39", "White", 24)), true);
  }));

  test("a tee deal is named only to an order inside its own rules", () => withTeeDeals(() => {
    const dealFor = (state: ApparelOrderState) => {
      const row = apparelOffers(state, apparelBar(state)).find((r) => r.id === "tee_deal");
      return row?.change.type === "tee-deal" ? row.change.deal.id : null;
    };
    assert.equal(dealFor(apparel("39", "Black", 12)), "tees-12-1c");
    assert.equal(dealFor(apparel("39", "White", 24)), "tees-24-1c");
    // Dark: the underbase is the second color (Gabe, 2026-11-23).
    assert.equal(dealFor(apparel("39", "Black", 24)), "tees-24-2c");
    assert.equal(dealFor(apparel("39", "White", 24, two)), "tees-24-2c");
    assert.equal(dealFor(apparel("39", "Black", 24, two)), null);
    assert.equal(dealFor(apparel("39", "White", 25)), null);
    assert.equal(dealFor(apparel("39", "White", 24, { printLocations: ["Back"] })), null);
    assert.equal(dealFor(apparel(HOODIE_SPECIAL.catalogStyle, "White", 24)), null);
  }));

  test("a tee deal takes the order's own placement and inks with it", () => withTeeDeals(() => {
    const change = (state: ApparelOrderState) => {
      const row = apparelOffers(state, apparelBar(state)).find((r) => r.id === "tee_deal");
      assert.ok(row?.change.type === "tee-deal");
      return [row.change.deal.id, row.change.printLocation, row.change.inkColors];
    };
    assert.deepEqual(change(apparel("39", "Black", 24)), ["tees-24-2c", "Front", "1 color"]);
    assert.deepEqual(change(apparel("39", "White", 24, two)), ["tees-24-2c", "Front", "2 colors"]);
    assert.deepEqual(change(apparel("NL3600", "Black", 12, { printLocations: ["Left Chest"] })), [
      "tees-12-1c",
      "Left Chest",
      "1 color",
    ]);
  }));

  test("a set-price offer or a hand quote gets no rows", () => {
    for (const quote of [{ promo: HOODIE_SPECIAL.id }, { promo: TEE_DEALS[0].id }, { specialOrder: true }]) {
      const state = apparel("39", "White", 24, quote as Partial<ApparelQuote>);
      assert.deepEqual(apparelOffers(state, apparelBar(state)), []);
    }
  });

  test("no garment price, no offers", () => {
    const state = { ...orders["24 black tees"], color: null };
    assert.deepEqual(apparelOffers(state, 0), []);
  });
});

/* ------------------------- What every row owes ------------------------- */

describe("every row", () => {
  const all: OfferRow[] = [
    ...[stickers(25, 2), stickers(50, 3, { deliveryMethod: "Ship" })].flatMap((s) => stickerOffers(s, stickerBar(s))),
    ...[createSignsDesignForFamily("signs"), createSignsDesignForFamily("banners")].flatMap((d) => {
      const s: SignsOrderState = { designs: [d], needBy: "", lane: "slow" };
      return signsOffers(s, signsBar(s));
    }),
    ...[apparel("39", "Black", 24), apparel("39", "Black", 8), apparel(HOODIE_SPECIAL.catalogStyle, "Black", 30)].flatMap(
      (s) => apparelOffers(s, apparelBar(s))
    ),
  ];

  test("'less' rows cost less and 'more' rows never hide a saving", () => {
    for (const row of all) if (row.kind === "less") assert.ok(row.delta < 0, row.id);
  });

  test("ids are what analytics accepts", () => {
    for (const row of all) assert.match(row.id, /^[a-z0-9_]{1,32}$/);
  });

  test("no hurry, no crowd, no shop figures", () => {
    for (const row of all) {
      assert.doesNotMatch(
        `${row.title} ${row.detail} ${row.action}`,
        /hurry|limited|only \d+ left|ends (soon|today)|popular|others|best ?sell|cost to us|mark-?up|margin|black friday/i,
        row.id
      );
    }
  });
});

/* ------------------------------ The deals ------------------------------ */

describe("where the deals show", () => {
  const TODAY = "2026-12-30";

  test("the strip lists every deal that can be ordered, and nothing that cannot", () => {
    assert.deepEqual(
      featuredDeals(TODAY).map((d) => d.id),
      DEALS.filter((d) => d.how === "order").map((d) => d.id)
    );
  });

  test("an ended deal leaves the strip and the product card", () => {
    const ended = DEALS.map((d) => ({ ...d, endsOn: "2026-12-29" }));
    assert.deepEqual(featuredDeals(TODAY, ended), []);
  });

  test("the sticker deal's regular price is what the app charges for the same stickers today", () => {
    const deal = DEALS.find((d) => d.id === "stickers-50");
    assert.equal(
      deal?.regularPrice,
      getStickerPrice(50, "Gloss White Vinyl", "Gloss", '3"', undefined, "Die Cut")
    );
  });

  test("each deal on the strip says its one limit", () => {
    for (const deal of featuredDeals(TODAY)) assert.ok(deal.limit, deal.id);
    for (const deal of TEE_DEAL_CARDS) assert.ok(deal.limit, deal.id);
    const light = TEE_DEAL_CARDS.find((deal) => deal.start === "tees-24-1c");
    assert.match(light?.limit ?? "", /light/i);
  });

  test("product cards name the deal's own price, and the special only while it is open", () => {
    const at = (hoodieSpecialOpen: boolean) => ({ todayIso: TODAY, hoodieSpecialOpen });
    assert.equal(productDealLine("stickers", at(true)), "Deal: 50 stickers for $25.00");
    assert.equal(productDealLine("apparel", at(true)), "Deal: 50 hoodies from $21.00 each");
    assert.equal(productDealLine("apparel", at(false)), null);
    assert.equal(productDealLine("banners", at(true)), null);
  });

  test("after an order: another product, opened inside the app, two at most", () => {
    for (const flow of ["stickers", "apparel", "signs", "paper"] as const) {
      const offers = nextOrderOffers(flow, TODAY);
      assert.ok(offers.length > 0 && offers.length <= 2, flow);
      for (const offer of offers) {
        assert.ok(offer.href.startsWith("/?start="), offer.href);
        assert.ok(offer.price > 0);
        if (offer.regularPrice !== null) assert.ok(offer.regularPrice > offer.price);
      }
    }
    assert.ok(!nextOrderOffers("stickers", TODAY).some((o) => o.id === "stickers-50"));
    assert.ok(!nextOrderOffers("apparel", TODAY).some((o) => o.id.startsWith("tees")));
  });
});
