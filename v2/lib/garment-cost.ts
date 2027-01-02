import { isEmbroideryToQuote } from "./embroidery";
import { HOODIE_SPECIAL } from "./hoodie-special";
import { classifyOrderFlow } from "./order-flow";
import { areTeesByHand, type PriceByHand } from "./price-by-hand";
import { teeDealFor } from "./tee-deal";

/**
 * A GARMENT WITH NO PRICE MEANS A QUOTE WITH NO TOTAL.
 *
 * ── WHY THIS EXISTS ───────────────────────────────────────────────────────
 * The blank's price comes from a supplier catalogue. When that is down the
 * engine has no garment figure, charges the garment at 0 and goes on to add
 * printing and screens. On 2026-12-28, 24 tees read $137.11 with "Garments
 * $0.00" beneath it: the shirts were free. Gabe, 2026-12-29, asked whether to
 * hide those totals and put the fix live: "Do both".
 *
 * ── ONE RULE, EVERY SURFACE ───────────────────────────────────────────────
 * The estimate bar, the summary, the review card, the confirmation, the
 * copied quote, the payload, the shop email and the Printavo quote all ask
 * this file. The server asks again (withholdUnpricedGarments), because
 * /api/quote is public and a tab opened before this shipped still sends the
 * low figure.
 *
 * ── IT ASKS THE GARMENT, NEVER THE CATALOGUE ──────────────────────────────
 * "Is the catalogue down?" is the wrong question. The Cutter & Buck hoodie is
 * served without the supplier, so its total is right while everything else is
 * dark; and one unpriced size on a healthy catalogue is just as short. The
 * only test is whether each garment being ordered has a price.
 *
 * The fixed-price offers (the 50 Hoodie Special, the tee deals) carry the
 * garment inside their own price and never come through here.
 *
 * ── ORDERS THE SHOP PRICES BY HAND, 2027-01-02 ────────────────────────────
 * A design over 5,000 stitches, or 2,000 pieces or more with tees in them
 * (lib/price-by-hand.ts). The same quote with no total, on the same surfaces,
 * with its own words: here nothing failed to load.
 */

type AnyRecord = Record<string, unknown>;

type PricedGarment = {
  quantity?: unknown;
  garmentUnitPrice?: unknown;
  catalogStyle?: unknown;
  garmentLabel?: unknown;
};

/** True when a garment being ordered carries no price. */
export function hasUnpricedGarment(lines: PricedGarment[]): boolean {
  return lines.some(
    (line) => Number(line.quantity) > 0 && !(Number(line.garmentUnitPrice) > 0)
  );
}

/** What the screens say in place of a total. */
export const UNPRICED_GARMENT_COPY = {
  customer: {
    title: "We'll confirm your price",
    detail: "garment price not available online right now",
    body: "The price of this garment isn't available online right now, so we're not showing a total that leaves it out. Send your order in and Gorilla Printing will reply with your full price before anything is agreed. Questions? Call (978) 745-7755.",
    short: "Gorilla Printing will reply with your full price",
  },
  staff: {
    title: "Garment cost missing",
    detail: "no total until the garment is priced",
    body: "The garment price didn't load, so there is no total. Look up the garment cost and price this order in Printavo before you quote it or approve it.",
    short: "Add the garment cost in Printavo before you quote or approve this",
  },
  /** Priced by hand (lib/price-by-hand.ts), for customers and staff alike. */
  stitches: {
    title: "We'll confirm your price",
    detail: "over 5,000 stitches is priced from your artwork",
    body: "Designs over 5,000 stitches are priced from your artwork. Send your order in and Gorilla Printing will reply with your full price before anything is agreed. Questions? Call (978) 745-7755.",
    short: "Gorilla Printing will reply with your full price",
  },
  tees: {
    title: "We'll confirm your price",
    detail: "2,000 or more with tees is priced by the shop",
    body: "Orders of 2,000 pieces or more with tees in them are priced by the shop. Send your order in and Gorilla Printing will reply with your full price before anything is agreed. Questions? Call (978) 745-7755.",
    short: "Gorilla Printing will reply with your full price",
  },
  /** The catalogue has not answered yet, so nothing is missing so far. */
  loading: {
    title: "Getting your price",
    detail: "loading garment prices",
    body: "Loading garment prices. Your total shows here in a moment.",
    short: "Loading garment prices",
  },
} as const;

export type UnpricedGarmentCopy =
  (typeof UNPRICED_GARMENT_COPY)[keyof typeof UNPRICED_GARMENT_COPY];

/** Shop-facing: the shop email and the payload carry it. */
export const UNPRICED_GARMENT_NOTE =
  "The garment price did not load, so the customer was shown no total. Look up the garment cost and add it before you quote or approve a price.";

/** The same, for an order the shop prices by hand. */
export const PRICE_BY_HAND_NOTE: Record<PriceByHand, string> = {
  stitches:
    "The design is over 5,000 stitches, so the customer was shown no total. Count the stitches and price the embroidery by hand.",
  tees: "This is 2,000 pieces or more with tees in it, so the customer was shown no total. Price the order by hand.",
};

const pricedLines = (pricing: AnyRecord): PricedGarment[] =>
  Array.isArray(pricing.lines) ? (pricing.lines as PricedGarment[]) : [];

/** Why the shop prices this order by hand, read off a payload. Null otherwise. */
export function handPriced(pricing: unknown): PriceByHand | null {
  const reason = (pricing as AnyRecord | null | undefined)?.priceByHand;
  return reason === "stitches" || reason === "tees" ? reason : null;
}

const amount = (value: unknown) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/**
 * The `pricing` block of a quote whose garment has no price.
 *
 * Total 0 and quoteRequired, the shape a special order has always used, so
 * the subject line, the #NeedsPricing tag and the withheld 3% refund follow
 * without being told. Printing and screens go under `workedOut`, never under
 * the names the invoice rows are built from: a Printavo quote with a printing
 * row and a $0 garment row IS the low total this exists to stop.
 *
 * No rush fee. Rush is a share of the whole price, so with the garment out
 * the fee is short too; `rush` says it is owed.
 */
export function unpricedGarmentPricing(pricing: AnyRecord) {
  const byHand = handPriced(pricing);
  if (byHand && !hasUnpricedGarment(pricedLines(pricing))) {
    return {
      total: 0,
      quoteRequired: true,
      priceByHand: byHand,
      note: PRICE_BY_HAND_NOTE[byHand],
      workedOut: {
        garments: amount(pricing.garmentTotal),
        printing: amount(pricing.printTotal),
        setup: amount(pricing.setupTotal) + amount(pricing.inkChangeTotal),
        rush: amount(pricing.rushFee) > 0,
      },
    };
  }

  return {
    total: 0,
    quoteRequired: true,
    garmentCostMissing: true,
    note: UNPRICED_GARMENT_NOTE,
    workedOut: {
      printing: amount(pricing.printTotal),
      setup: amount(pricing.setupTotal) + amount(pricing.inkChangeTotal),
      rush: amount(pricing.rushFee) > 0,
    },
  };
}

export function isGarmentCostMissing(pricing: unknown): boolean {
  return Boolean((pricing as AnyRecord | null | undefined)?.garmentCostMissing);
}

/** What the shop is told was worked out, read back off the payload. */
export function workedOutWithoutGarment(pricing: AnyRecord) {
  const workedOut = (pricing.workedOut || {}) as AnyRecord;

  return {
    /** Only on an order priced by hand: otherwise the garment is what is missing. */
    garments: amount(workedOut.garments),
    printing: amount(workedOut.printing),
    setup: amount(workedOut.setup),
    rush: workedOut.rush === true,
  };
}

/**
 * The server's own check, on the payload it was sent.
 *
 * Returns the order untouched unless it is an ordinary garment quote carrying
 * a figure with a garment missing from it.
 */
export function withholdUnpricedGarments<T extends AnyRecord>(order: T): T {
  if (classifyOrderFlow(order) !== "apparel") return order;

  const product = (order.product || {}) as AnyRecord;
  const pricing = (order.pricing || {}) as AnyRecord;

  // Fixed-price offers: checked against their own rules in the route.
  if (product.promo === HOODIE_SPECIAL.id || teeDealFor(product.promo)) return order;

  const withheld = handPriced(pricing);
  if (withheld && pricing.quoteRequired) {
    // Withheld by the browser, and rebuilt for the same reason as below.
    const { garments, printing, setup, rush } = workedOutWithoutGarment(pricing);
    return {
      ...order,
      pricing: unpricedGarmentPricing({
        priceByHand: withheld,
        garmentTotal: garments,
        printTotal: printing,
        setupTotal: setup,
        rushFee: rush ? 1 : 0,
      }),
    };
  }

  if (isGarmentCostMissing(pricing)) {
    // Already withheld by the browser. Rebuilt all the same, so a payload
    // cannot claim "missing" and carry a total.
    const { printing, setup, rush } = workedOutWithoutGarment(pricing);
    return {
      ...order,
      pricing: unpricedGarmentPricing({
        printTotal: printing,
        setupTotal: setup,
        rushFee: rush ? 1 : 0,
      }),
    };
  }

  // A special order, or anything else already sent for a hand quote.
  if (product.specialOrder || pricing.quoteRequired) return order;

  const lines = pricedLines(pricing);
  const byHand = handPricedOrder(product, lines);
  if (byHand && !hasUnpricedGarment(lines)) {
    return { ...order, pricing: unpricedGarmentPricing({ ...pricing, priceByHand: byHand }) };
  }
  const missing =
    hasUnpricedGarment(lines) ||
    // Something is charged and none of it is garment.
    (amount(pricing.total) > 0 && !(amount(pricing.garmentTotal) > 0));

  return missing ? { ...order, pricing: unpricedGarmentPricing(pricing) } : order;
}

/** The rules again on the server, for a tab opened before they existed. */
function handPricedOrder(product: AnyRecord, lines: PricedGarment[]): PriceByHand | null {
  if (product.printMethod === "EMBROIDERY") {
    return isEmbroideryToQuote(Number(product.embroideryStitches) || undefined) ? "stitches" : null;
  }
  const supplier = (product.supplier || {}) as AnyRecord;
  const ordered = lines.length
    ? lines
    : [
        {
          quantity: product.quantity,
          catalogStyle: supplier.catalogStyle,
          garmentLabel: product.garmentType,
        },
      ];
  return areTeesByHand(
    ordered.map((line) => ({
      quantity: Number(line.quantity) || 0,
      catalogStyle: String(line.catalogStyle ?? ""),
      garmentLabel: String(line.garmentLabel ?? ""),
    }))
  )
    ? "tees"
    : null;
}
