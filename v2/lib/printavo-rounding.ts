import { cents } from "./retail";

/**
 * HOW PRINTAVO TURNS ROWS INTO A BILL.
 *
 * It stores a unit price to four decimals, multiplies by the quantity, and
 * rounds THAT ROW to the cent (half a cent goes up). The rows are then summed
 * and the tax is worked out on the rounded rows.
 *
 * ── HOW WE KNOW ───────────────────────────────────────────────────────────
 * This app used to add the exact rows and round once at the end, on the
 * belief that Printavo did. Two real multi-design bills say otherwise:
 *
 *   GS-20261218-FG35KRX1  2 x (65 @ $1.2113 = 78.7345), setup $23.18
 *       round once   157.47 + 9.84 tax + 23.18 = $190.49   what the page said
 *       round rows   157.46 + 9.84 tax + 23.18 = $190.48   what Printavo asked
 *
 *   GS-20260928-2IESH8SB  12 @ 0.66, 2 x (50 @ 0.4025 = 20.125), 100 @ 0.735,
 *       setup $37.50
 *       round once   121.67 + 7.60 tax + 37.50 = $166.77   what the old rule gives
 *       round rows   121.68 + 7.61 tax + 37.50 = $166.79   what was PAID
 *
 * The second one also settles which way half a cent goes: two rows of 20.125
 * only reach $166.79 if each becomes 20.13.
 *
 * NOT settled by those two: whether tax is taken on the sum of the rows or
 * row by row. Both readings give the same figure on every bill we have, and
 * this models the sum.
 */
export function billedRow(unitPrice: number, quantity: number): number {
  return cents(storedUnit(unitPrice) * quantity);
}

/** A unit price as Printavo stores it: four decimals. */
export function storedUnit(unitPrice: number): number {
  return Math.round(unitPrice * 10_000 + 1e-7) / 10_000;
}

/**
 * What a row TOTAL becomes once it has been divided into a four-decimal unit
 * and multiplied back out.
 *
 * Signs price a run and then divide it into a per-piece figure for the
 * invoice row. $1,000.00 over 184 pieces is $5.4348 each, and 184 of those is
 * $1,000.00 again, but not every total survives the trip: past 100 pieces the
 * lost digits can add up to a cent. Quoting this figure instead of the
 * original is what keeps the page on the invoice.
 */
export function billedRowFromTotal(total: number, quantity: number): number {
  const count = Math.max(1, Math.floor(quantity || 1));
  return billedRow(total / count, count);
}
