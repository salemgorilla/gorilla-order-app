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
 *   check    Anything else (apparel estimates, special orders): the price is
 *            an estimate the shop confirms first. Offered in STAFF mode only,
 *            behind "I've checked the price in Printavo" — a person is
 *            standing at the screen and is the review. A customer on their
 *            own is told a member of staff will confirm it and take payment.
 *   never    Paper (the shop prices it with its trade partner and it never
 *            bills), a quote that did not reach Printavo, or a website order.
 * ──────────────────────────────────────────────────────────────────────────
 */

import type { AutoBillDecision } from "./auto-bill";
import type { KioskSession } from "./kiosk";

export type KioskRegister = {
  /** The Printavo public invoice page, where the customer pays. */
  payUrl: string;
  /**
   * True when the server priced this order and the website would have billed
   * it unattended. False means staff check the price before showing the code.
   */
  priced: boolean;
  /** Over the full-payment ceiling: the shop asks for a 50% deposit. */
  deposit: boolean;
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
  isPaper: boolean;
  /**
   * Whichever lib/auto-bill decision applies to this order, made with
   * `kioskSession: false` — "would the website bill this?". Null when none
   * of them said yes.
   */
  counterBill: AutoBillDecision | null;
}): KioskRegister | null {
  if (!input.kiosk) return null;
  if (!input.printavoCreated) return null;
  if (!isPayableUrl(input.publicUrl)) return null;
  if (input.isPaper) return null;

  if (input.counterBill?.bill) {
    return {
      payUrl: input.publicUrl,
      priced: true,
      deposit: Boolean(input.counterBill.deposit),
    };
  }

  if (input.kiosk.mode === "staff") {
    return { payUrl: input.publicUrl, priced: false, deposit: false };
  }

  return null;
}
