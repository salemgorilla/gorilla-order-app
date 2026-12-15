/**
 * 4OVER PAPER PRODUCTS — GENERATED from gorilla-lab/4over/products.json
 * (read from the shop's 4over account, 2026-12-15). Do not edit by hand:
 * change the JSON and regenerate, so the catalogue and the cost sheets
 * (lib/paper-4over-sheets.ts) can never disagree.
 *
 * Gabe, 2026-12-15: "add every product to the paper section". One standard
 * 4over spec per kind of product; `spec4over` is the exact 4over setup the
 * cost was read for, so the shop orders the same thing it priced.
 */
export type FourOverProductId =
  | "greeting-cards";
export type FourOverProduct = {
  id: FourOverProductId;
  label: string;
  singular: string;
  blurb: string;
  size: { label: string; widthInches: number; heightInches: number };
  stock: string;
  quantities: number[];
  /** The exact 4over product and options the cost was read for. Shop-facing. */
  spec4over: string;
  /** Shipping weight of the stock against 4over 14pt C2S (1). See lib/paper-shipping.ts. */
  shipStockFactor: number;
  /** Printed and blank on back (or inside) cost the same here. */
  blankBackSamePrice: boolean;
  /** Chip wording for printed / blank on the second side. */
  sideLabels: [string, string];
};
export const fourOverProducts: FourOverProduct[] = [
  {
    id: "greeting-cards",
    label: "Greeting Cards",
    singular: "Greeting Card",
    blurb: "Folded 5 x 7 in cards (7 x 10 flat), 14 pt, UV coated outside. Envelopes not included.",
    size: { label: "5\" x 7\" folded (7\" x 10\" flat)", widthInches: 7, heightInches: 10 },
    stock: "14pt UV Coated",
    quantities: [25, 50, 75, 100, 250, 500, 1000, 2500, 5000, 10000],
    spec4over: "4over Standard Greeting Cards: 7\" x 10\", 14PT C2S, 4/4, UV Coating Front Only, Score in Half, No Gift Card Slits, No Blank Envelopes, 4 business days",
    shipStockFactor: 1,
    blankBackSamePrice: true,
    sideLabels: ["Printed inside", "Blank inside"],
  },
];
