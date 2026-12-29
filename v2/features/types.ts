import type { KioskRegister } from "../lib/kiosk-register";
import type { PayInPerson } from "../lib/pay-less";

// Shared types for the quote-builder feature components.

/**
 * Present and `ready` only for stickers, the one flow that prices itself
 * completely and so can take payment without the shop looking first.
 */
export type StickerCheckout = {
  ready: boolean;
  /**
   * True when `amount` is a 50% DEPOSIT rather than the whole invoice, on
   * orders over the full-payment ceiling (lib/auto-bill.ts). The screen has
   * to say so: a customer who pays what looks like the bill and then gets a
   * second one has been misled, even when the second one was the deal.
   */
  deposit?: boolean;
  payUrl?: string;
  amount?: number;
  error?: string;
};

export type QuoteConfirmation = {
  quoteNumber: string;
  receivedAt: string;
  message: string;
  /**
   * Files that did not travel with the quote — too big for the inline path
   * after the direct upload failed. The customer must be told on screen:
   * for signs and apparel this screen is the ONLY channel they have.
   */
  droppedArtwork?: { id: string; name: string; size: number }[];
  checkout?: StickerCheckout | null;
  /** The customer chose to pay at the shop: what to bring. No pay link. */
  payInPerson?: PayInPerson | null;
  /** Beside a pay link: what ACH, check or cash would come to instead. */
  payLess?: PayInPerson | null;
  /**
   * This submit was a RETRY of one already received, so nothing was created
   * a second time. Said on screen because the alternative is a customer
   * pressing submit a third time, or quietly assuming they have been charged
   * twice — and for signs and apparel this screen is the only channel they
   * have. See lib/idempotency.ts.
   */
  duplicate?: boolean;
  /**
   * What happened to the customer's Printavo record. Shown at the counter
   * only — see lib/customer-record.ts for why the website does not get it.
   */
  customerRecord?: {
    created: boolean;
    skipped?: boolean;
    matchedExistingCustomer?: boolean;
    createdCustomer?: boolean;
  } | null;
  /**
   * Whether Printavo accepted the quote. Decides whether a tracking link is
   * offered at all — /track queries Printavo, so without this the link
   * answers "no such order". See canOfferTracker in lib/order-status.
   */
  printavoCreated?: boolean;
  /**
   * THE FIGURE THE CUSTOMER IS ACTUALLY CHARGED.
   *
   * The confirmation screen derived its total from client React state, so
   * it showed the BROWSER's number while Printavo emailed a payable link
   * for the server's. The route already returns the repriced figure as
   * `quote.pricing` and already logs the disagreement —
   *
   *     PRICE MISMATCH on GS-…: browser said $53.80, server computed
   *     $85.00. Charging the server figure.
   *
   * — but nothing reached the customer, and the same screen printed two
   * different numbers, because the pay button's amount comes from Printavo
   * and is real.
   *
   * A tab opened before a pricing deploy and submitted after is all it
   * takes, and this repo re-rated stickers four times in two days.
   *
   * Absent on an older response or a flow the server does not reprice; the
   * screen then falls back to client state exactly as before.
   */
  serverPricing?: Record<string, number> | null;
  /**
   * The counter register: where the customer pays at the kiosk, by QR code
   * or on the counter screen. Kiosk orders only, decided on the server —
   * see lib/kiosk-register.ts. Absent on the website.
   */
  register?: KioskRegister | null;
};

export type SsCatalogSize = {
  sku: string;
  sizeName: string;
  /** At the matrix's base markup (cost × 1.5) — what the size grid shows. */
  markedUpPrice: number;
  /**
   * The same size at every blank markup the matrix uses, keyed "150" /
   * "140" / "130" (lib/apparel-pricing-config.ts garmentMarkupKey). Computed
   * server-side from the unrounded S&S price; the estimate re-prices the
   * blank at the chosen run size's markup from here. Absent on fixtures
   * captured before 6 Sep — lib/apparel-blend.ts derives by ratio then.
   */
  priceByMarkup?: Record<string, number>;
  isAvailable: boolean;
  outOfStock: boolean;
};

export type SsCatalogColor = {
  colorName: string;
  colorHex: string | null;
  swatchImage: string | null;
  frontImage: string | null;
  backImage: string | null;
  sideImage: string | null;
  isAvailable: boolean;
  outOfStock: boolean;
  sizes: SsCatalogSize[];
};

export type SsCatalogProduct = {
  id: string;
  brandName: string;
  styleName: string;
  displayName: string;
  customerLabel: string;
  customerCategory: string;
  catalogStyle: string;
  catalogNotes: string;
  colors: SsCatalogColor[];
};

export type SsCatalogResponse = {
  products: SsCatalogProduct[];
  error?: string;
};
