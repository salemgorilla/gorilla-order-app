import type { buildPrintavoQuotePlan } from "../../lib/printavo";

type Plan = ReturnType<typeof buildPrintavoQuotePlan>;

/**
 * What Printavo will bill for a plan, worked out in whole cents.
 *
 * ── WHY IT DOES NOT IMPORT lib/printavo-rounding.ts ───────────────────────
 * Four test files used to carry their own copy of this, and every copy summed
 * the exact rows and rounded once — the same wrong belief the engine held. So
 * quote and invoice agreed in every test while a real two-design order came
 * out a cent apart (GS-20261218-FG35KRX1, 2026-12-18). This one is written
 * from two real bills, in integer arithmetic, and shares no code with the
 * app: if the app's rule is wrong again, this disagrees with it.
 *
 * The rule: unit stored to four decimals, times the count, each ROW to the
 * cent with half a cent going up; rows summed; tax on the taxed rows.
 */
export function printavoBill(plan: Plan) {
  // Hundredths of a cent. toFixed(4) first, because that is what is stored.
  const units = (price: number) => Math.round(Number(price.toFixed(4)) * 10_000);
  const rowCents = (price: number, count: number) =>
    Math.floor((units(price) * count + 50) / 100);

  const goods = plan.lineItems.reduce(
    (sum, line) => sum + rowCents(line.price, Math.max(1, line.quantity)),
    0
  );
  const fees = plan.feeLineItems.reduce((sum, fee) => sum + rowCents(fee.price, 1), 0);
  const taxedFees = plan.feeLineItems
    .filter((fee) => fee.taxed)
    .reduce((sum, fee) => sum + rowCents(fee.price, 1), 0);
  const shipping = rowCents(plan.shippingLineItem?.price ?? 0, 1);

  const rate = plan.salesTaxRate ?? 0;
  const taxable = (plan.salesTaxRate === null ? 0 : goods) + taxedFees;
  // rate is a percentage with two decimals at most: 6.25 -> 625 / 10,000.
  const tax = Math.floor((taxable * Math.round(rate * 100) + 5_000) / 10_000);
  const preTax = goods + fees + shipping;

  return {
    preTax: preTax / 100,
    taxable: taxable / 100,
    tax: tax / 100,
    total: (preTax + tax) / 100,
  };
}
