import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { describe } from "node:test";

import { renderToStaticMarkup } from "react-dom/server";

import EstimateBar from "../components/summary/EstimateBar";
import QuoteConfirmationScreen from "../features/QuoteConfirmation";
import QuoteReviewCard from "../features/QuoteReviewCard";
import ApparelSummaryCard from "../features/apparel/ApparelSummaryCard";
import type { SsCatalogColor } from "../features/types";
import { defaultApparelQuote } from "../lib/apparel";
import { garmentPriceByRow } from "../lib/apparel-blend";
import { quoteApparelCart } from "../lib/apparel-cart";
import {
  hasLeftOutGarmentLine,
  newExtraGarmentLine,
} from "../lib/apparel-cart-lines";
import { decideKioskRegister } from "../lib/kiosk-register";
import { cutterBuckHoodieProduct } from "../lib/cutter-buck-catalog";
import { buildQuoteEmail } from "../lib/email";
import {
  UNPRICED_GARMENT_COPY,
  hasUnpricedGarment,
  unpricedGarmentPricing,
  withholdUnpricedGarments,
} from "../lib/garment-cost";
import { HOODIE_SPECIAL } from "../lib/hoodie-special";
import { defaultOrder } from "../lib/order";
import { buildPrintavoQuotePlan } from "../lib/printavo";
import { rushChosenUnpricedNote } from "../lib/rush";
import { TEE_DEALS, TEE_DEAL_SWITCH } from "../lib/tee-deal";

// The deals are off (tests/tee-deals-ended.test.ts). Their rules are kept, and checked here as if on.
TEE_DEAL_SWITCH.open = true;

/**
 * No garment price, no total. lib/garment-cost.ts says why; the case is the
 * live one from 2026-12-28, 24 tees at $137.11 with the shirts at $0.00.
 */

const PRINT = {
  printLocations: ["Front"],
  inkColors: "1 color",
  hasUnderbase: false,
};

function color(prices: Record<string, number>): SsCatalogColor {
  return {
    colorName: "White",
    colorHex: "#FFFFFF",
    swatchImage: null,
    frontImage: null,
    backImage: null,
    sideImage: null,
    isAvailable: true,
    outOfStock: false,
    sizes: Object.entries(prices).map(([sizeName, price]) => ({
      sku: `SKU-${sizeName}`,
      sizeName,
      markedUpPrice: price,
      priceByRow: { "1": price, "144": price, "2496": price },
      isAvailable: true,
      outOfStock: false,
    })),
  } as SsCatalogColor;
}

function quote24(garment: SsCatalogColor | null, sizes: Record<string, number> | null = null) {
  return quoteApparelCart(
    [
      {
        id: "line-1",
        garmentLabel: "Basic Tee",
        colorName: "White",
        catalogStyle: "39",
        garmentPriceByRow: garmentPriceByRow(garment, sizes, 24),
        quantity: 24,
      },
    ],
    PRINT
  );
}

const DOWN = quote24(null);
const UP = quote24(color({ S: 5, M: 5, L: 5, XL: 5, "2XL": 7 }));

function payload(pricing: Record<string, unknown>, product: Record<string, unknown> = {}) {
  return {
    customer: { customerName: "Dana", email: "dana@example.com" },
    production: { deliveryMethod: "Pickup", needBy: "2099-09-10" },
    product: {
      type: "T-Shirts & Apparel",
      garmentType: "Basic Tee",
      quantity: 24,
      garmentColor: "White",
      printLocations: ["Front"],
      inkColors: "1 color",
      sizeBreakdown: "",
      specialOrder: false,
      supplier: { productName: "Basic Tee", catalogStyle: "Not selected" },
      ...product,
    },
    pricing,
  };
}

/** What a tab opened before this shipped still sends. */
const OLD_TAB = payload({ ...DOWN, quoteRequired: false, note: "Estimate" });

const email = (order: Record<string, unknown>) =>
  buildQuoteEmail({
    quoteNumber: "GS-1",
    receivedAt: "2026-12-29T12:00:00Z",
    order: order as never,
    artworkAnalysis: null,
  });

const plan = (order: Record<string, unknown>) =>
  buildPrintavoQuotePlan({ quoteNumber: "GS-1", order, artworkAnalysis: null });

const money = (text: string) => [...text.matchAll(/\$[\d,]+\.\d{2}/g)].map((m) => m[0]);

describe("the rule: every garment being ordered has a price", () => {
  test("the live case: catalogue down, printing still adds up, garment at 0", () => {
    assert.equal(DOWN.garmentTotal, 0);
    assert.ok(DOWN.total > 0, "the low total this exists to hide");
    assert.equal(hasUnpricedGarment(DOWN.lines), true);
  });

  test("a priced garment is not touched", () => {
    assert.ok(UP.garmentTotal > 0);
    assert.equal(hasUnpricedGarment(UP.lines), false);
  });

  test("the Cutter & Buck hoodie is priced while the supplier is down", () => {
    const hoodie = cutterBuckHoodieProduct().colors[0];
    assert.equal(hasUnpricedGarment(quote24(hoodie as SsCatalogColor).lines), false);
  });

  test("one unpriced garment in a cart is enough", () => {
    const cart = quoteApparelCart(
      [
        { id: "a", garmentLabel: "Tee", colorName: "White", garmentUnitPrice: 5, quantity: 24 },
        { id: "b", garmentLabel: "Hoodie", colorName: "White", garmentUnitPrice: 0, quantity: 12 },
      ],
      PRINT
    );
    assert.equal(hasUnpricedGarment(cart.lines), true);
  });

  test("one unpriced SIZE is enough: the average would leave those shirts out", () => {
    const mixed = color({ M: 5, L: 5, "3XL": 0 });
    assert.equal(hasUnpricedGarment(quote24(mixed, { M: 20, "3XL": 4 }).lines), true);
    assert.equal(hasUnpricedGarment(quote24(mixed, { M: 20, L: 4 }).lines), false);
  });

  test("an added garment the catalogue no longer has is a garment left out", () => {
    const line = { ...newExtraGarmentLine(), productId: "gone", colorName: "Navy", quantity: 12 };
    assert.equal(hasLeftOutGarmentLine([line], []), true);
    // Still choosing is not missing: the row itself says what to do next.
    assert.equal(hasLeftOutGarmentLine([{ ...line, colorName: "" }], []), false);
    assert.equal(hasLeftOutGarmentLine([{ ...line, quantity: 0 }], []), false);
  });
});

describe("the server asks again", () => {
  test("an old tab's low total is withheld", () => {
    const pricing = withholdUnpricedGarments(OLD_TAB).pricing as Record<string, unknown>;
    assert.equal(pricing.total, 0);
    assert.equal(pricing.quoteRequired, true);
    assert.equal(pricing.garmentCostMissing, true);
    for (const row of ["printTotal", "setupTotal", "rushFee", "lines", "unitPrice"]) {
      assert.equal(row in pricing, false, `${row} would become an invoice row`);
    }
  });

  test("a payload cannot say missing and carry a total", () => {
    const order = payload({ total: 137.11, garmentCostMissing: true });
    assert.equal((withholdUnpricedGarments(order).pricing as { total: number }).total, 0);
  });

  test("running twice changes nothing", () => {
    const once = withholdUnpricedGarments(OLD_TAB);
    assert.deepEqual(withholdUnpricedGarments(once), once);
  });

  test("priced quotes, special orders, fixed-price offers and other products pass through", () => {
    const untouched = [
      payload({ ...UP, quoteRequired: false }),
      payload({ total: 0, quoteRequired: true, note: "Special order" }, { specialOrder: true }),
      payload({ total: 1050 }, { promo: HOODIE_SPECIAL.id }),
      ...TEE_DEALS.map((deal) => payload({ total: 130.32 }, { promo: deal.id })),
      { product: { type: "Custom Stickers" }, pricing: { total: 87.55 } },
      { product: { type: "Vinyl Banners", signType: "Banner" }, pricing: { total: 90 } },
      { product: { type: "Paper Printing" }, pricing: { total: 0, quoteRequired: true } },
    ];
    for (const order of untouched) {
      assert.equal(withholdUnpricedGarments(order as Record<string, unknown>), order);
    }
  });

  test("the route files what this returns, before the email and Printavo", () => {
    const route = readFileSync(new URL("../app/api/quote/route.ts", import.meta.url), "utf8");
    const at = route.indexOf("withholdUnpricedGarments(signsPriced.order)");
    assert.ok(at > 0);
    assert.ok(at < route.indexOf("await sendQuoteEmail({"));
    assert.ok(at < route.indexOf("await createPrintavoQuote({"));
  });
});

describe("the shop is told, and handed no sum", () => {
  const filed = withholdUnpricedGarments(OLD_TAB);
  const lowTotal = `$${DOWN.total.toFixed(2)}`;

  test("the email", () => {
    const { subject, text, html } = email(filed);
    assert.match(subject, /NEED TO QUOTE/);
    assert.match(text, /Estimated Total: NEEDS A HAND QUOTE/);
    assert.match(text, /\*\*\* GARMENT COST \*\*\*: MISSING/);
    assert.ok(text.includes(`Printing (worked out): $${DOWN.printTotal.toFixed(2)}`));
    assert.ok(text.includes(`Setup / Screens (worked out): $${DOWN.setupTotal.toFixed(2)}`));
    assert.ok(!text.includes(lowTotal) && !html.includes(lowTotal), "the low total");
    assert.doesNotMatch(text, /Garments: |bank transfer/);
  });

  test("Printavo: nothing billed, and the note says why", () => {
    const p = plan(filed);
    assert.match(p.nickname, /GARMENT COST MISSING - NEEDS PRICING/);
    assert.ok(p.nickname.includes("GS-1"), "order tracking matches on the number");
    assert.ok(p.tags.includes("#NeedsPricing"));
    assert.deepEqual(p.lineItems.map((row) => row.price), [0]);
    assert.deepEqual(p.feeLineItems, []);
    assert.match(p.productionNote, /GARMENT COST MISSING - DO NOT APPROVE THIS TOTAL/);
    assert.ok(p.productionNote.includes(`Printing: $${DOWN.printTotal.toFixed(2)}`));
    assert.ok(!p.productionNote.includes(lowTotal));
  });

  test("Printavo: the customer's page carries no figure and no shop wording", () => {
    const p = plan(filed);
    const seen = [p.customerNote, ...p.lineItems.map((row) => row.description)].join("\n");
    assert.match(seen, /PRICE TO BE CONFIRMED/);
    assert.deepEqual(money(p.customerNote.split("WEBSITE ESTIMATE")[1]), []);
    assert.doesNotMatch(seen, /GARMENT COST|markup|supplier|S&S/i);
  });

  test("a rush date is named, never priced on half the job", () => {
    const rushed = withholdUnpricedGarments(
      payload({ ...DOWN, rushFee: 34.28, quoteRequired: false })
    );
    assert.match(email(rushed).text, /Rush scheduling: This date needs it/);
    assert.match(plan(rushed).productionNote, /Rush: this date needs it/);
    assert.ok(!email(rushed).text.includes("34.28"));
    assert.deepEqual(money(rushChosenUnpricedNote()), []);
  });

  test("a priced quote reads exactly as it did", () => {
    const order = payload({ ...UP, quoteRequired: false, note: "Estimate" });
    assert.ok(email(order).text.includes(`Estimated Total: $${UP.total.toFixed(2)}`));
    assert.ok(email(order).text.includes(`Garments: $${UP.garmentTotal.toFixed(2)}`));
    assert.doesNotMatch(plan(order).productionNote + plan(order).nickname, /MISSING/);
  });

  test("the counter: the approver is warned, and only on this order", () => {
    const base = {
      kiosk: { mode: "staff" as const, staffName: "Chris" },
      printavoCreated: true,
      publicUrl: "https://www.printavo.com/invoice/abc",
      quoteId: "Q1",
      isPaper: false,
      counterBill: null,
    };
    assert.equal(decideKioskRegister({ ...base, garmentCostMissing: true })?.garmentCostMissing, true);
    assert.equal("garmentCostMissing" in (decideKioskRegister(base) ?? {}), false);
  });
});

describe("what the customer sees in place of the total", () => {
  const text = (html: string) =>
    html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");
  const apparelQuote = { ...defaultApparelQuote, quantity: 24 };

  const screens = (pricing: typeof DOWN, copy: (typeof UNPRICED_GARMENT_COPY)["customer"] | null) => ({
    summary: text(
      renderToStaticMarkup(
        <ApparelSummaryCard
          apparelQuote={apparelQuote}
          apparelPricing={pricing}
          unpricedGarment={copy}
          apparelEstimateBasis="assumed"
          artworkAnalysis={null}
          garmentLines={pricing.lines}
        />
      )
    ),
    review: text(
      renderToStaticMarkup(
        <QuoteReviewCard
          isApparelSelected
          isApparelRequest={false}
          isSignsSelected={false}
          order={defaultOrder}
          apparelQuote={apparelQuote}
          apparelPricing={pricing}
          unpricedGarment={copy}
          garmentLines={pricing.lines}
          signsQuote={{ designs: [] } as never}
          signsTotal={null}
          signsFeeTotal={0}
          signsSaving={0}
          selectedGarmentLabel="Basic Tee"
          selectedSsColor={null}
          isReady
        />
      )
    ),
    confirmation: text(
      renderToStaticMarkup(
        <QuoteConfirmationScreen
          quoteConfirmation={null}
          order={defaultOrder}
          isApparelSubmitted
          isApparelRequest={false}
          apparelEstimateBasis="assumed"
          isSignsSubmitted={false}
          signsQuote={{ designs: [] } as never}
          signsTotal={null}
          signsFeeTotal={0}
          signsSaving={0}
          apparelQuote={apparelQuote}
          selectedGarmentLabel="Basic Tee"
          selectedSsColor={null}
          garmentLines={pricing.lines}
          apparelPricing={pricing}
          unpricedGarment={copy}
          unitPrice={0}
          copyStatus="idle"
          emailHref="mailto:shop@example.com"
          onCopy={() => {}}
          onStartNew={() => {}}
          onBackToBuilder={() => {}}
        />
      )
    ),
  });

  test("no dollar figure on any of the three screens, and the reason on each", () => {
    for (const copy of [UNPRICED_GARMENT_COPY.customer, UNPRICED_GARMENT_COPY.staff]) {
      for (const [name, seen] of Object.entries(screens(DOWN, copy as never))) {
        assert.deepEqual(money(seen), [], `${name}: ${seen}`);
        assert.ok(seen.includes(copy.title), `${name} says why`);
      }
    }
  });

  test("the estimate bar", () => {
    const { title, detail } = UNPRICED_GARMENT_COPY.customer;
    const seen = text(
      renderToStaticMarkup(
        <EstimateBar label="24 × Basic Tee" total={0} priceable={false} unpricedTitle={title} detail={detail} />
      )
    );
    assert.ok(seen.includes(title));
    assert.deepEqual(money(seen), []);
    // Signs and paper keep the words they had.
    assert.match(
      renderToStaticMarkup(<EstimateBar label="Sign" total={0} priceable={false} />),
      /Priced by hand/
    );
  });

  test("with a price, all three show the total again", () => {
    for (const [name, seen] of Object.entries(screens(UP, null))) {
      assert.ok(money(seen).includes(`$${UP.total.toFixed(2)}`), name);
    }
  });

  test("customer wording names no supplier, cost or markup; the shop line is the shop's", () => {
    const words = Object.values(UNPRICED_GARMENT_COPY.customer).join(" ");
    assert.doesNotMatch(words, /S&S|supplier|cost|markup|wholesale|\bdown\b/i);
    assert.match(words, /\(978\) 745-7755/);
  });

  test("the page sends the withheld block, not the engine's", () => {
    const page = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
    assert.match(page, /: apparelGarmentUnpriced\s+\?[\s\S]{0,200}unpricedGarmentPricing\(apparelPricing\)/);
    assert.equal(unpricedGarmentPricing(DOWN).total, 0);
  });
});
