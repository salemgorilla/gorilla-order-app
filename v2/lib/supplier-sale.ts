/**
 * IS THIS FIGURE A SUPPLIER'S SALE PRICE?
 *
 * Gabe, 2027-01-01: "For sanmar, always use the default price, never the sale
 * price", and "S&S same rule, use the base price and not the sale price".
 *
 * Both suppliers send "your price" beside the sale and case prices, and during
 * a sale "your price" can BE the sale price. Nothing else in the answer says
 * so: it is told by the two being equal.
 *
 * A sale price that is no lower than the case price is no sale. Without a case
 * price to compare with, a figure equal to the sale price counts as one: a
 * price nobody can vouch for is left out, not guessed.
 */
export function isSalePrice(
  price: number,
  { salePrice, casePrice }: { salePrice: number; casePrice: number }
): boolean {
  if (!(price > 0) || !(salePrice > 0)) return false;
  if (casePrice > 0 && salePrice >= casePrice) return false;
  return price === salePrice;
}
