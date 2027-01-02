import { achRefund, cents } from "./retail";
import type { SignsPricingLine } from "./signs-pricing";

/**
 * WHAT A BANK TRANSFER, CHECK OR CASH TAKES OFF AN ORDER.
 *
 * Gabe, 2027-01-01: "for the entire order, add 3% to everything but the fees.
 * And then if the person pays with bank or cash or check ... they get the 3%
 * that was added removed." And: "No discount for fees."
 *
 * So the order without its flat fees is the part that carries the 3%, and the
 * saving is that 3% and nothing more. The customer lands on the price before
 * it was added, which is a little more than 3% off the card price would leave
 * them paying.
 *
 * ── WHAT COUNTS AS A FEE HERE ─────────────────────────────────────────────
 *   flat, no 3%, no saving   screens, oversize screens, ink changes, DTF, sign
 *                            and sticker setup, digitizing, rush
 *   carries the 3%           everything else, as it did before: goods,
 *                            printing, sign add-ons, shipping, the minimums
 *
 * RUSH is a flat fee too (Gabe, 2027-01-01: "Keep rush flat"): 25% of the price
 * before the 3%, the same dollars however the customer pays. The carts work
 * that price out with this file, as the total less this saving
 * (lib/apparel-cart.ts, lib/signs-cart.ts).
 *
 * TEES PRICED OFF THEIR OWN LIST, AND EMBROIDERY (2027-01-02), give the 3% back
 * price by price: the garment and each print or stitched design drop to the
 * list's figure before it, and the count multiplies those. Taking 1.03 out of the sum would land some cents away from
 * the list. The quote carries that part and its saving (`bankPart`).
 *
 * AT THE MINIMUM the whole figure is the minimum, and the 3% was added to all
 * of it ($60 reads $61.80 by card), so all of it comes back off.
 *
 * One file, read by the screens and by the server (lib/pay-in-person.ts), so
 * the figure the customer is shown is the one the shop refunds.
 */
export function bankSaving(order: {
  /** The pre-tax card price, everything in it. */
  total: number;
  /** The part of it that never had the 3% added. */
  flatFees: number;
  rushFee?: number;
  /** The order was lifted to the product's minimum. */
  atMinimum?: boolean;
}): number {
  const total = Number(order.total) || 0;
  const rushFee = Math.max(0, Number(order.rushFee) || 0);
  const beforeRush = cents(total - rushFee);
  if (!(beforeRush > 0)) return 0;

  const flatFees = order.atMinimum ? 0 : Math.max(0, Number(order.flatFees) || 0);

  return achRefund(cents(beforeRush - flatFees));
}

/** Signs, banners and posters, from the priced quote or its payload. */
export function signsBankSaving(pricing: {
  total: number;
  lines: SignsPricingLine[];
}): number {
  const sumOf = (kind: SignsPricingLine["kind"]) =>
    cents(
      pricing.lines
        .filter((line) => line.kind === kind)
        .reduce((sum, line) => sum + (Number(line.amount) || 0), 0)
    );

  return bankSaving({
    total: pricing.total,
    flatFees: sumOf("setup"),
    rushFee: sumOf("rush"),
    atMinimum: sumOf("minimum") > 0,
  });
}

/** Stickers. A discount code has already come off every figure here. */
export function stickerBankSaving(pricing: {
  total: number;
  setupPrice: number;
  minimumPrice?: number;
}): number {
  return bankSaving({
    total: pricing.total,
    flatFees: pricing.setupPrice,
    atMinimum: Number(pricing.minimumPrice) > 0,
  });
}

/** Garments: printed, DTF or embroidered. */
export function apparelBankSaving(pricing: {
  total: number;
  setupTotal: number;
  inkChangeTotal?: number;
  rushFee?: number;
  bankPart?: { card: number; saving: number };
}): number {
  const partCard = Math.max(0, Number(pricing.bankPart?.card) || 0);
  const partSaving = Math.max(0, Number(pricing.bankPart?.saving) || 0);

  return cents(
    partSaving +
      bankSaving({
        total: cents(pricing.total - partCard),
        flatFees: cents(
          (Number(pricing.setupTotal) || 0) + (Number(pricing.inkChangeTotal) || 0)
        ),
        rushFee: pricing.rushFee,
      })
  );
}
