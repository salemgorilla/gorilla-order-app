/**
 * PAPER PRINTING — what can be ordered. No prices live here.
 *
 * Gabe, 2026-10-23: paper is printed through the shop's 4over trade-partner
 * account; he asked for business cards, rack cards, postcards, trifold
 * brochures, letterhead and menus, with "instant price, pay online" and prices
 * built from 4over cost plus his markup.
 *
 * Same split as signs: this file says WHAT can be ordered, and
 * lib/paper-pricing-config.ts says what it COSTS. A price changes weekly; a
 * product list does not, and editing one must never be able to break the other.
 *
 * ── THE OPTIONS ARE THE SHOP'S CATALOGUE, NOT 4OVER'S ─────────────────────
 * Stocks, sizes and quantity breaks below are the customer-facing menu. They
 * are NOT yet mapped to 4over product codes: that mapping needs 4over's own
 * product data (API credentials or an export), which this repo does not have.
 * Until it does, nothing here is priced and every paper order is a quote
 * request (see isPaperPriced in lib/paper-pricing.ts).
 *
 * ── THE PRODUCT TYPE STRING ───────────────────────────────────────────────
 * Every paper payload carries `product.type === PAPER_PRODUCT_TYPE`. That string
 * is load-bearing: lib/order-flow.ts classifies by substrings of it, and a
 * product type containing "sign", "banner", "sticker" or "apparel" is read as
 * that flow ("Paper Printing - Business Card Designs" would be read as SIGNS,
 * because "designs" contains "signs"). Do not add words to it.
 */

import { fourOverProducts, type FourOverProductId } from "./paper-4over-catalog";

export const PAPER_PRODUCT_TYPE = "Paper Printing";

export type PaperProductId = "business-cards" | "rack-cards" | FourOverProductId;

export type PaperSize = {
  /** What the customer sees, e.g. `3.5" x 2"`. */
  label: string;
  widthInches: number;
  heightInches: number;
};

export type PaperProduct = {
  id: PaperProductId;
  label: string;
  /** Singular, for sentences and line-item titles. */
  singular: string;
  blurb: string;
  sizes: PaperSize[];
  stocks: string[];
  /** Fixed run sizes. Print is sold in breaks, not by the piece. */
  quantities: number[];
  /** Optional extras the customer can tick. Priced separately later. */
  finishing: string[];
  /**
   * Shipping weight of the stock against 4over's 14pt card (1 = 14pt C2S).
   * With the size it gives how many reference cards a piece ships as
   * (lib/paper-shipping.ts). Missing = no shipping estimate (hand quote).
   */
  shipStockFactor?: number;
  /** The exact 4over setup the cost was read for (shop-facing). */
  spec4over?: string;
  /** Chip wording for printed / blank second side, when both cost the same. */
  sideLabels?: [string, string];
  /**
   * The one way this product is printed (e.g. "Printed on the front"), when
   * there is no printed-or-blank choice. The form shows it instead of chips.
   */
  sidesFixed?: string;
};

export const SINGLE_SIDED = "Single-sided";
export const DOUBLE_SIDED = "Double-sided";
export const PAPER_SIDES = [SINGLE_SIDED, DOUBLE_SIDED] as const;

/**
 * How the sides choice reads to the customer, in the order it is offered.
 *
 * Business cards (Gabe, 2026-12-15: "offer blank on back, but no price
 * difference") and rack cards (same day, same pattern) read as printed back
 * or blank back, printed first. The stored
 * value is still Single-sided / Double-sided, so the shop email, Printavo and
 * the price table are unchanged; only the wording on the chip differs.
 */
export function paperSidesChoices(
  productId: PaperProductId
): { sides: (typeof PAPER_SIDES)[number]; label: string }[] {
  const labels = paperProductById(productId)?.sideLabels;
  if (labels) {
    return [
      { sides: DOUBLE_SIDED, label: labels[0] },
      { sides: SINGLE_SIDED, label: labels[1] },
    ];
  }
  return PAPER_SIDES.map((sides) => ({ sides, label: sides }));
}

/** The one business card size and stock (Gabe, 2026-12-15). */
export const BUSINESS_CARD_SIZE = '3.5" x 2" (US standard)';
export const BUSINESS_CARD_STOCK = "16pt UV Coated";

/** The two rack card sizes and one stock (Gabe's two price sheets, 2026-12-15). */
export const RACK_CARD_SIZE = '3.5" x 8.5"';
export const RACK_CARD_SIZE_LARGE = '4" x 9"';
export const RACK_CARD_STOCK = "16pt UV Coated";

/** Paper products whose blank-back option is the same price as printed back. */
export function paperSidesSamePrice(productId: PaperProductId): boolean {
  return Boolean(paperProductById(productId)?.sideLabels);
}

const size = (label: string, widthInches: number, heightInches: number): PaperSize => ({
  label,
  widthInches,
  heightInches,
});

export const paperProducts: PaperProduct[] = [
  {
    id: "business-cards",
    label: "Business Cards",
    singular: "Business Card",
    // Gabe, 2026-12-15: "really simple" — US standard size, 16 pt, UV
    // coated. One size and one stock, so the customer picks only a quantity
    // and single or double sided. Quantities are the ones on his price sheet
    // the same day ("use these quantity options as well").
    blurb: "US standard 3.5 x 2 in cards, 16 pt, UV coated.",
    sizes: [size(BUSINESS_CARD_SIZE, 3.5, 2)],
    stocks: [BUSINESS_CARD_STOCK],
    quantities: [25, 50, 100, 250, 500, 1000, 2500],
    finishing: [],
    sideLabels: ["Printed on back", "Blank on back"],
    shipStockFactor: 1.14,
  },
  {
    id: "rack-cards",
    label: "Rack Cards",
    singular: "Rack Card",
    // Gabe's two rack card price sheets, 2026-12-15: 3.5 x 8.5 in and 4 x 9
    // in, both 16 pt C2S, full color both sides, UV coated, no drill hole.
    // One stock, so the customer picks a size, a quantity and printed or
    // blank on back. Gabe, same day: "go all the way to 80k". The 3.5 x 8.5
    // sheet stops at 75,000, so 80,000 in that size has no listed price and
    // is a hand quote.
    blurb: "3.5 x 8.5 or 4 x 9 in cards for counters, racks and handouts. 16 pt, UV coated.",
    sizes: [size(RACK_CARD_SIZE, 3.5, 8.5), size(RACK_CARD_SIZE_LARGE, 4, 9)],
    stocks: [RACK_CARD_STOCK],
    quantities: [
      25, 50, 75, 100, 250, 500, 1000, 2500, 5000, 10000, 15000, 20000, 25000, 30000,
      35000, 40000, 45000, 50000, 55000, 60000, 65000, 70000, 75000, 80000,
    ],
    finishing: [],
    sideLabels: ["Printed on back", "Blank on back"],
    shipStockFactor: 1.14,
  },
  // Every other paper product: one standard 4over spec each, generated from
  // the shop's 4over account (lib/paper-4over-catalog.ts). Postcards,
  // trifold brochures, letterhead and menus keep their old ids.
  ...fourOverProducts.map(
    (item): PaperProduct => ({
      id: item.id,
      label: item.label,
      singular: item.singular,
      blurb: item.blurb,
      sizes: [size(item.size.label, item.size.widthInches, item.size.heightInches)],
      stocks: [item.stock],
      quantities: item.quantities,
      finishing: [],
      shipStockFactor: item.shipStockFactor,
      spec4over: item.spec4over,
      sideLabels: item.blankBackSamePrice ? item.sideLabels : undefined,
      sidesFixed: item.sidesFixed,
    })
  ),
];

export function paperProductById(id: unknown): PaperProduct | undefined {
  return paperProducts.find((product) => product.id === id);
}

/** The ordering a customer's choices are held in. */
export type PaperSpec = {
  productId: PaperProductId;
  size: string;
  stock: string;
  quantity: number;
  sides: (typeof PAPER_SIDES)[number];
  finishing: string[];
  notes: string;
  /**
   * How a shipped order travels (lib/paper-shipping.ts): "ground", "2day" or
   * "nextday". Optional so older payloads and fixtures still read; missing
   * means ground. Ignored for local pickup.
   */
  shipMethod?: string;
};

export function defaultPaperSpec(productId: PaperProductId = "business-cards"): PaperSpec {
  const product = paperProductById(productId) ?? paperProducts[0];

  return {
    productId: product.id,
    size: product.sizes[0].label,
    stock: product.stocks[0],
    quantity: product.quantities[Math.min(1, product.quantities.length - 1)],
    sides: DOUBLE_SIDED,
    finishing: [],
    notes: "",
  };
}

/**
 * Re-point a spec at another product, keeping what still applies.
 *
 * Switching from business cards to postcards must not leave a "16pt Soft
 * Touch" stock or a 2,500-piece run selected on a product that does not sell
 * them: the stale value would validate nowhere and fail late, at submit.
 */
export function paperSpecForProduct(
  spec: PaperSpec,
  productId: PaperProductId
): PaperSpec {
  const product = paperProductById(productId) ?? paperProducts[0];

  return {
    productId: product.id,
    size: product.sizes.some((s) => s.label === spec.size) ? spec.size : product.sizes[0].label,
    stock: product.stocks.includes(spec.stock) ? spec.stock : product.stocks[0],
    quantity: product.quantities.includes(spec.quantity)
      ? spec.quantity
      : product.quantities[Math.min(1, product.quantities.length - 1)],
    sides: spec.sides,
    finishing: spec.finishing.filter((item) => product.finishing.includes(item)),
    notes: spec.notes,
    shipMethod: spec.shipMethod,
  };
}

export type PaperSpecErrors = Partial<Record<keyof PaperSpec, string>>;

/**
 * What is wrong with a spec, by field. Empty means it can be quoted.
 *
 * Checked against the catalogue rather than against the form: the server runs
 * this too, and a payload that names a stock the product does not offer is not
 * one to price, whoever built it.
 */
export function validatePaperSpec(spec: PaperSpec | null | undefined): PaperSpecErrors {
  const errors: PaperSpecErrors = {};
  const product = paperProductById(spec?.productId);

  if (!spec || !product) {
    return { productId: "Choose what you would like printed." };
  }

  if (!product.sizes.some((s) => s.label === spec.size)) {
    errors.size = "Choose one of the available sizes.";
  }

  if (!product.stocks.includes(spec.stock)) {
    errors.stock = "Choose one of the available paper stocks.";
  }

  if (!product.quantities.includes(spec.quantity)) {
    errors.quantity = "Choose one of the available quantities.";
  }

  if (!PAPER_SIDES.includes(spec.sides)) {
    errors.sides = "Choose single-sided or double-sided.";
  }

  if (
    !Array.isArray(spec.finishing) ||
    spec.finishing.some((item) => !product.finishing.includes(item))
  ) {
    errors.finishing = "One of the finishing options is not offered for this product.";
  }

  return errors;
}

/** The spec as readable lines, for the shop email and the Printavo description. */
export function describePaperSpec(spec: PaperSpec): string[] {
  const product = paperProductById(spec.productId);

  return [
    `Product: ${product?.label ?? spec.productId}`,
    `Size: ${spec.size}`,
    `Stock: ${spec.stock}`,
    `Quantity: ${spec.quantity.toLocaleString("en-US")}`,
    `Printing: ${product?.sidesFixed ?? spec.sides}`,
    ...(spec.finishing.length ? [`Finishing: ${spec.finishing.join(", ")}`] : []),
    ...(spec.notes.trim() ? [`Notes: ${spec.notes.trim()}`] : []),
  ];
}

/**
 * A paper spec out of a payload's `product` object, or null.
 *
 * `/api/quote` is public, so every field is caller-supplied text. This only
 * COERCES to the right types; it does not decide the spec is valid. Validity is
 * validatePaperSpec's job, and a payload that fails it is refused by the route.
 *
 * Fields on the payload: `paperProductId`, `size`, `stock`, `quantity`, `sides`,
 * `finishing` (array) and `paperNotes`.
 */
export function paperSpecFromProduct(product: Record<string, unknown>): PaperSpec | null {
  const productId = paperProductById(product.paperProductId)?.id;
  if (!productId) return null;

  const text = (value: unknown) => (typeof value === "string" ? value : "");
  const quantity = Number(product.quantity);

  return {
    productId,
    size: text(product.size),
    stock: text(product.stock),
    quantity: Number.isFinite(quantity) ? quantity : 0,
    sides: text(product.sides) as PaperSpec["sides"],
    finishing: Array.isArray(product.finishing) ? product.finishing.map(text).filter(Boolean) : [],
    notes: text(product.paperNotes).slice(0, 2000),
    shipMethod: ["ground", "2day", "nextday"].includes(text(product.shipMethod))
      ? text(product.shipMethod)
      : "ground",
  };
}

/** Stored on the order. Names no supplier (Gabe, 2026-12-16: "dont name the supplier"). */
export const PAPER_QUOTE_NOTE = "Paper printing is priced by hand.";

/**
 * THE ORDER AS THE SERVER WILL STORE AND SEND IT: no money in it.
 *
 * `/api/quote` is public and `pricing` arrives from the browser. For paper
 * every figure in it is replaced here, before the record, the shop email, the
 * Printavo quote or anything else reads it: a total of $0, a hand quote, no
 * discount, no shipping, no setup, no rush. A tampered `pricing.total` on a
 * paper order therefore cannot reach an invoice line, and no code path can
 * mistake a paper order for a priced one.
 *
 * The other half of the guarantee is that nothing here can raise a payment
 * link at all: see isPaperProduct in lib/order-flow.ts, which is a SHAPE
 * predicate with no authority counterpart.
 */
export function paperQuoteOrder<T extends Record<string, unknown>>(order: T): T {
  return {
    ...order,
    discount: null,
    pricing: { total: 0, quoteRequired: true, note: PAPER_QUOTE_NOTE },
  };
}
