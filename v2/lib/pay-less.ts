/**
 * The figures and types for paying by ACH, check or cash that the BROWSER may
 * have. The rules, and why, are in lib/pay-in-person.ts, which is server only:
 * it reaches the discount codes, and those are never in the page.
 */

import { HOODIE_SPECIAL } from "./hoodie-special";
import { DEPOSIT_FRACTION } from "./payment-ceiling";
import { cents } from "./retail";
import { SHOP } from "./shop";

export type PayInPerson = {
  /** The whole order by check or cash, tax in, discount off. */
  total: number;
  /** What to bring to get started: all of it, or half on a deposit order. */
  due: number;
  /** How much less that total is than paying by card. */
  saving: number;
  /** Over the full-payment ceiling: half starts it, half before it leaves. */
  deposit: boolean;
};

/** The figures, from numbers already worked out (the browser's review step). */
export function inPersonFigures(input: {
  /** What paying by card would come to, tax included. */
  cardTotal: number;
  saving: number;
  deposit: boolean;
}): PayInPerson {
  const total = cents(input.cardTotal - input.saving);

  return {
    total,
    due: input.deposit ? cents(total * DEPOSIT_FRACTION) : total,
    saving: input.saving,
    deposit: input.deposit,
  };
}

/** 3% off the special's flat price. */
export function hoodieSpecialSaving(total: number): number {
  return Number(total) > 0
    ? cents(Number(total) * HOODIE_SPECIAL.payLessFraction)
    : 0;
}

export function usd(amount: number): string {
  return `$${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export const SHOP_ADDRESS = `${SHOP.street}, ${SHOP.city}`;
