/**
 * The institution — one place the shop says where and what it is.
 *
 * Provenance is spec furniture: the header, the footer and the pickup
 * notice all point at these strings, so the address cannot drift between
 * surfaces the way copy pasted three times eventually does. Real values
 * only; a code, a street or a number that appears here has to exist.
 */
export const SHOP = {
  name: "Gorilla Printing",
  street: "47 Canal Street",
  city: "Salem",
  state: "Massachusetts",
  stateCode: "MA",
  email: "quote@gorillasalem.com",
  phone: "(978) 745-7755",
  /** The year the shop opened — Gabe, 2026-09-07. */
  established: 2003,
} as const;

/** The shop's line as a link a phone can dial. */
export const SHOP_TEL = `tel:+1${SHOP.phone.replace(/\D/g, "")}`;
