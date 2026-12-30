/**
 * WHERE FULL PAYMENT STOPS AND A DEPOSIT STARTS — one copy, for every reader.
 *
 * lib/auto-bill.ts decides with these and explains why they exist; read it
 * before changing either. They sit in a file of their own, importing nothing,
 * because the browser needs them too (the "how would you like to pay" step)
 * and auto-bill reaches lib/discount-codes.ts, which must never ship to it.
 */

/**
 * The most an order can be asked to pay IN FULL, unattended.
 *
 * Gabe, 2026-09-07: "All orders over $4999.99 should ask for 50% deposit,
 * and the remaining balance is due before or upon shipping or pickup."
 *
 * Written as the figure he named rather than as $5,000, because the boundary
 * is a real one: an order of exactly $5,000.00 IS over $4,999.99 and takes a
 * deposit. The ceiling this replaced was `> 5000`, which let $5,000.00
 * through at full price — a one-cent band on the wrong side of his rule.
 */
export const FULL_PAYMENT_CEILING = 4999.99;

/** Half, per Gabe. The balance is due before the job leaves the shop. */
export const DEPOSIT_FRACTION = 0.5;
