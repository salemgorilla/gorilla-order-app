export type ApparelCatalogItem = {
  label: string;
  category: string;
  style: string;
  notes: string;
};

// `style` is the app's key for the garment: orders, print zones and the color
// ranking are filed under it. Its price is SanMar's first and S&S's next
// (Gabe, 2026-12-29), so a new garment needs its colors in
// lib/garment-price-list.ts and its cost in the GARMENT_COSTS setting, or it
// is priced from S&S's feed alone.
//
// It began as the S&S **styleID** (S&S's own numeric id, verified against the
// live API). The products endpoint accepts either the styleID (e.g. "39") or
// the zero-padded partNumber (e.g. "00760"); manufacturer model names like
// "2000" or "3001CVC" do NOT work and return 404. To add a garment, look up
// its styleID in the S&S catalog (or the /v2/styles/ endpoint) — do not paste
// the manufacturer model number.
export const apparelCatalogItems: ApparelCatalogItem[] = [
  {
    label: "Basic Tee",
    category: "T-Shirts",
    style: "39",
    notes: "Gildan 2000 Ultra Cotton — budget-friendly staple tee.",
  },
  {
    label: "Premium Soft Tee",
    category: "T-Shirts",
    style: "7584",
    notes: "Bella+Canvas 3001CVC — softer retail-style tee.",
  },
  {
    // Gabe, 2026-12-15: "use the cutter and buck hoodies price and images
    // for kiosk, order app and pro desk". The 50 Hoodie Special's blank,
    // bought from Cutter & Buck direct, so NOT an S&S styleID: the
    // catalogue route builds it locally (lib/cutter-buck-catalog.ts) and
    // never sends it to S&S. It replaced the Gildan 18500 (S&S "395"),
    // parked below. Regular matrix pricing at any quantity (Gabe, same day:
    // "Regular pricing"); the special's flat price stays its own button.
    label: "Classic Hoodie",
    category: "Sweatshirts",
    style: "MQK00107",
    notes: "Cutter & Buck Clique Stockholm — pullover hoodie.",
  },
];

// Parked while apparel launches small — tees and hoodies only. Add back by
// moving an entry into apparelCatalogItems above; the styles are verified.
//   Classic Hoodie    Sweatshirts  style "395"   Gildan 18500 Heavy Blend
//                     (replaced by the Cutter & Buck hoodie, 2026-12-15)
//   Classic Crewneck  Sweatshirts  style "372"   Gildan 18000 Heavy Blend
//   Long Sleeve Tee   Long Sleeves style "135"   Gildan 2400 Ultra Cotton
//   Youth Soft Tee    Youth        style "10628" Bella+Canvas 3001YCVC

export const apparelCatalogStyles = apparelCatalogItems.map((item) => item.style);


/**
 * Garments offered ONLY on a Black Friday deal (lib/tee-deal.ts), never in
 * the regular builder. The catalogue route labels them like any other; the
 * order page loads one only while its deal is open.
 */
export const dealCatalogItems: ApparelCatalogItem[] = [
  {
    label: "Heavy Cotton Tee",
    category: "T-Shirts",
    style: "16",
    notes: "Gildan 5000 Heavy Cotton — the 24-tee Black Friday deals only.",
  },
];
