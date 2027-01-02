/**
 * PAYING LESS WITHOUT A CARD, AND PAYING AT THE SHOP.
 *
 * Gabe, 2026-12-29: "At the page where they pay, they can be alerted that
 * paying by ACH or bringing a check or cash would be less. And if they come
 * pay physically with cash or check, they can finish their order, submit it
 * and finalize it in person here, and we mark it paid manually to continue
 * the process."
 *
 * ── WHAT THIS IS, LEGALLY ─────────────────────────────────────────────────
 * A DISCOUNT for bank transfer, check or cash. Never a fee on a card, under
 * any name: Massachusetts bans card surcharges (lib/retail.ts). Every string
 * here says what the customer saves.
 *
 * ── HOW MUCH ──────────────────────────────────────────────────────────────
 *   stickers, signs, banners, posters   the 3% inside the retail price. The
 *   and regular garments                flat fees have none in them, so none
 *                                       comes off them (lib/bank-saving.ts).
 *   the 50 Hoodie Special               3% off its flat price. That price was
 *                                       never raised by 3%, so there is no
 *                                       "undo"; the shop takes 3% off it
 *                                       (Gabe, 2026-12-28).
 *   the sticker and tee deals, paper    nothing. Their prices carry no 3%, so
 *                                       a discount would come out of the deal.
 *                                       The deals can still be paid in person.
 *
 * Tax stays on the full price (Gabe, 2026-11-11), so the saving comes off the
 * taxed total as one figure.
 *
 * ── AN UNPAID IN-PERSON ORDER IS NOT AN APPROVED ONE ──────────────────────
 * It is a real Printavo order in the same first status as every web order,
 * named PAY AT SHOP, with no payment link raised and none emailed. Nothing in
 * the app moves it: a person records the payment in Printavo and carries on.
 *
 * ── SERVER ONLY ───────────────────────────────────────────────────────────
 * This file imports lib/auto-bill.ts, which reaches the discount codes. What
 * the browser needs is in lib/pay-less.ts.
 */

import { isDealOrder } from "./auto-bill";
import { apparelBankSaving, signsBankSaving, stickerBankSaving } from "./bank-saving";
import { HOODIE_SPECIAL } from "./hoodie-special";
import { classifyOrderFlow, isPaperProduct } from "./order-flow";
import {
  SHOP_ADDRESS,
  hoodieSpecialSaving,
  inPersonFigures,
  usd,
  type PayInPerson,
} from "./pay-less";
import { DEPOSIT_FRACTION } from "./payment-ceiling";
import { cents } from "./retail";
import type { SignsPricingLine } from "./signs-pricing";
import { SALES_TAX, chargeableTotal } from "./tax";

type AnyRecord = Record<string, unknown>;

/** In the Printavo order's name, so the job list shows it and search finds it. */
export const PAY_AT_SHOP_LABEL = "PAY AT SHOP";

/** What bank transfer, check or cash takes off this order. Zero for none. */
export function payLessSaving(order: AnyRecord): number {
  const product = (order.product || {}) as AnyRecord;
  const total = Number(((order.pricing || {}) as AnyRecord).total);

  if (!(total > 0) || isPaperProduct(product)) return 0;
  if (String(product.promo ?? "") === HOODIE_SPECIAL.id) {
    return hoodieSpecialSaving(total);
  }
  if (isDealOrder(order)) return 0;

  const pricing = (order.pricing || {}) as AnyRecord;
  const amount = (value: unknown) => Number(value) || 0;

  switch (classifyOrderFlow(order)) {
    case "signs":
      return signsBankSaving({
        total,
        lines: Array.isArray(pricing.lines) ? (pricing.lines as SignsPricingLine[]) : [],
      });
    case "apparel":
      return apparelBankSaving({
        total,
        setupTotal: amount(pricing.setupTotal),
        inkChangeTotal: amount(pricing.inkChangeTotal),
        rushFee: amount(pricing.rushFee),
        bankPart: pricing.bankPart as { card: number; saving: number } | undefined,
      });
    default:
      return stickerBankSaving({
        total,
        setupPrice: amount(pricing.setupPrice),
        minimumPrice: amount(pricing.minimumPrice),
      });
  }
}

/**
 * Did the customer choose to pay at the shop? Read positively: a payload that
 * says anything else, or nothing, is an ordinary online order.
 */
export function choseInPerson(order: AnyRecord): boolean {
  const payment = (order.payment || {}) as AnyRecord;

  return payment.method === "in-person";
}

/** The same figures from a priced order. Null when it has no chargeable total. */
export function inPersonPlan(order: AnyRecord, deposit: boolean): PayInPerson | null {
  const cardTotal = chargeableTotal(order);

  if (cardTotal === null || !(cardTotal > 0)) return null;

  return inPersonFigures({ cardTotal, saving: payLessSaving(order), deposit });
}

/**
 * The plan after Printavo has been asked what it holds.
 *
 * Printavo's balance is what staff record the payment against, so its figure
 * wins when it is the discounted one. It may sit a few cents under ours if
 * Printavo works tax out after the discount; it must never be further off
 * than that tax, or above ours. Anything else means the discount did not
 * take, and the customer is still told the price they were promised: the
 * production note says how to put the discount on by hand.
 */
export function settleWithPrintavo(
  plan: PayInPerson,
  outstanding: number | undefined
): PayInPerson {
  if (outstanding === undefined || !(outstanding > 0)) return plan;

  const under = cents(plan.total - outstanding);
  const mostTaxCouldMove =
    cents(plan.saving * (SALES_TAX.ratePercent / 100)) + 0.02;

  if (under < 0 || under > mostTaxCouldMove) return plan;

  return {
    ...plan,
    total: cents(outstanding),
    due: plan.deposit ? cents(outstanding * DEPOSIT_FRACTION) : cents(outstanding),
  };
}

/** The shop's own email: what this order is waiting for. */
export function inPersonShopNote(plan: PayInPerson): string {
  const take = plan.deposit
    ? `Take at least ${usd(plan.due)} (half of ${usd(plan.total)}) to start.`
    : `Take ${usd(plan.due)}.`;

  return (
    `PAYING IN PERSON, cash or check. NOT paid yet, and no payment link was sent. ` +
    `${take} Hold it until the payment is recorded in Printavo.`
  );
}

/** Printavo production note (staff only): the hold, then how to mark it paid. */
export function inPersonStaffSteps(plan: PayInPerson): string[] {
  return [
    "PAY AT SHOP - HOLD UNTIL A PAYMENT SHOWS ON THIS ORDER. Do not order goods or start before then.",
    plan.deposit
      ? `1. Take at least ${usd(plan.due)} in cash or a check (half of ${usd(plan.total)}).`
      : `1. Take ${usd(plan.due)} in cash or a check.`,
    plan.saving > 0
      ? `2. The ${usd(plan.saving)} cash or check discount should already be on this order. If the total is not about ${usd(plan.total)}, enter ${usd(plan.saving)} as the Discount first.`
      : `2. Check that the total reads ${usd(plan.total)}.`,
    "3. Payments/Expenses, + Payment: enter the amount and pick cash or check.",
    plan.deposit
      ? "4. Carry on as usual. Collect the balance before it leaves the shop."
      : "4. When nothing is left to pay, carry on as usual.",
    ...(plan.saving > 0
      ? ["Paying by card after all? Take the discount off first."]
      : []),
  ];
}

/** Production note on an ORDINARY order, for the customer who turns up with cash. */
export function walkInDiscountNote(saving: number): string[] {
  return saving > 0
    ? [
        `If they bring cash or a check: enter ${usd(saving)} as the Discount, then record it under Payments/Expenses, + Payment.`,
      ]
    : [];
}

/** One paragraph for the online payment email. Empty when nothing is saved. */
export function payLessEmailText(plan: PayInPerson | null | undefined): string {
  if (!plan || !(plan.saving > 0)) return "";

  const clears = plan.deposit ? "your full payment clears" : "it clears";

  return (
    `Want to pay ${usd(plan.saving)} less? Pay by bank transfer (ACH) on the ` +
    `payment page and we refund ${usd(plan.saving)} once ${clears}. Or bring a ` +
    `check or cash to ${SHOP_ADDRESS}, and your total is ${usd(plan.total)}.\n\n`
  );
}
