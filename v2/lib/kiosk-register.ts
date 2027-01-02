/**
 * The kiosk register — taking payment at the counter.
 *
 * Gabe, 2026-12-07: the counter kiosk should end at "a register for the s[taff]
 * to run the charge or QR code for them to get a pay link".
 *
 * ── WHAT IT DOES, AND WHAT IT DELIBERATELY DOES NOT ──────────────────────
 * A kiosk order still raises NO Printavo payment request. Creating one emails
 * a live payable link, and at the counter that email goes to an address typed
 * on a shared machine, often by somebody hearing it out loud (lib/kiosk.ts).
 * That rule stands.
 *
 * What the register uses instead is the quote's own PUBLIC INVOICE PAGE —
 * the `publicUrl` Printavo returns from quoteCreate, the same page the web
 * flow's "Pay now" button opens. It is shown, not sent:
 *
 *   - as a QR code the customer scans with their own phone, and pays there;
 *   - as a button that opens the same page on the counter screen, so staff
 *     can key the card in for them.
 *
 * Nothing is emailed, nothing is charged by this app, and the amount on that
 * page is Printavo's own invoice total, never a figure computed here.
 *
 * ── WHEN IT IS OFFERED ───────────────────────────────────────────────────
 * The money rule is the website's, read from the SAME decisions in
 * lib/auto-bill.ts, asked as if the order were not at a kiosk:
 *
 *   priced   Stickers, signs, banners and the fixed-price deals — the flows
 *            the server reprices and the website already bills unattended.
 *            The pay code shows straight away.
 *   approve  STAFF mode, every flow (Gabe, 2026-12-07: "I need the end
 *            result to be an invoice they can pay, not a quote. I will be
 *            approving the cost"). The pay code shows only after the
 *            approver has checked Printavo's own total and turned the order
 *            into an invoice (app/api/kiosk-invoice). A customer on their own
 *            with an estimate is told staff will confirm it and take payment.
 *   never    Paper (the shop prices it with its trade partner and it never
 *            bills), a quote that did not reach Printavo, or a website order.
 * ──────────────────────────────────────────────────────────────────────────
 */

import type { PriceByHand } from "./price-by-hand";
import type { AutoBillDecision } from "./auto-bill";
import type { KioskSession } from "./kiosk";

export type KioskRegister = {
  /** The Printavo public invoice page, where the customer pays. */
  payUrl: string;
  /** The Printavo order: for the approval call, and to see when it is paid. */
  quoteId?: string;
  /**
   * True when the server priced this order and the website would have billed
   * it unattended: the self-serve pay code shows straight away. False means
   * the approver checks the price and makes it an invoice first.
   */
  priced: boolean;
  /** Over the full-payment ceiling: the shop asks for a 50% deposit. */
  deposit: boolean;
  /**
   * The garment had no price, so the Printavo quote holds none. The approver
   * is told to add it first (lib/garment-cost.ts). Absent on any other order.
   */
  garmentCostMissing?: boolean;
  /** The same for an order the shop prices by hand (lib/price-by-hand.ts). */
  priceByHand?: PriceByHand;
};

/** Only an https address is ever turned into a QR code or a button. */
export function isPayableUrl(url: string) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function decideKioskRegister(input: {
  kiosk: KioskSession | null;
  printavoCreated: boolean;
  publicUrl: string;
  quoteId?: string;
  isPaper: boolean;
  /**
   * Whichever lib/auto-bill decision applies to this order, made with
   * `kioskSession: false` — "would the website bill this?". Null when none
   * of them said yes.
   */
  counterBill: AutoBillDecision | null;
  /** lib/garment-cost.ts, asked of the order that was filed. */
  garmentCostMissing?: boolean;
  priceByHand?: PriceByHand | null;
}): KioskRegister | null {
  if (!input.kiosk) return null;
  if (!input.printavoCreated) return null;
  if (!isPayableUrl(input.publicUrl)) return null;
  if (input.isPaper) return null;

  // Staff: every order goes through the approver, priced or not.
  if (input.kiosk.mode === "staff") {
    return {
      payUrl: input.publicUrl,
      quoteId: input.quoteId || "",
      priced: false,
      deposit: Boolean(input.counterBill?.bill && input.counterBill.deposit),
      ...(input.garmentCostMissing ? { garmentCostMissing: true } : {}),
      ...(input.priceByHand ? { priceByHand: input.priceByHand } : {}),
    };
  }

  if (input.counterBill?.bill) {
    return {
      payUrl: input.publicUrl,
      quoteId: input.quoteId || "",
      priced: true,
      deposit: Boolean(input.counterBill.deposit),
    };
  }

  return null;
}
