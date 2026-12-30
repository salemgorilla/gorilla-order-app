/**
 * THE SHORT LISTS: which blanks the shop offers for each kind of garment.
 *
 * Gabe, 2026-12-30: "present a couple of options that are like our standard
 * blanks", "maybe the top five choices in each product", and "it might not
 * even be five". Then "Draft it", to the list below. It came from counting
 * the shop's own orders, 320 of them over two years, most-ordered first.
 *
 * Everything else a customer might want is the "Is there something you
 * didn't see?" path (features/apparel/GarmentRequest.tsx), which is quoted
 * before anything is printed or paid.
 */
export type ApparelCatalogItem = {
  label: string;
  category: ApparelCategory;
  /** The app's key for the garment: orders, print zones, the color ranking. */
  style: string;
  /** Said to the customer, and matched against the garment search. */
  brand: string;
  styleName: string;
  notes: string;
  /** Photo number on the image host, for a card with no price behind it. */
  photo?: number;
};

/** In the order the builder shows them. */
export const APPAREL_CATEGORIES = [
  "T-Shirts",
  "Pullover Hoodies",
  "Zip Hoodies",
  "Crewnecks",
  "Long Sleeves",
  "Polos",
  "Youth",
  "Dad Hats",
  "Snapbacks",
  "Beanies",
] as const;
export type ApparelCategory = (typeof APPAREL_CATEGORIES)[number];

// Its price is SanMar's first and S&S's next (Gabe, 2026-12-29), so a new
// garment needs its colors in lib/garment-price-list.ts and its cost in the
// GARMENT_COSTS setting. Without a cost it is offered, and quoted first.
//
// The numeric keys are S&S styleIDs, which old quotes and reorder links carry.
// A new garment gets a key with a letter in it, so it can never be mistaken
// for another garment's S&S number.
export const apparelCatalogItems: ApparelCatalogItem[] = [
  {
    label: "Basic Tee",
    category: "T-Shirts",
    style: "39",
    brand: "Gildan",
    styleName: "2000",
    notes: "Gildan 2000 Ultra Cotton — budget-friendly staple tee.",
    photo: 17130,
  },
  {
    // The Black Friday tee deals' blank too (lib/tee-deal.ts).
    label: "Heavy Cotton Tee",
    category: "T-Shirts",
    style: "16",
    brand: "Gildan",
    styleName: "5000",
    notes: "Gildan 5000 Heavy Cotton.",
    photo: 16813,
  },
  {
    label: "Soft Cotton Tee",
    category: "T-Shirts",
    style: "BC3001",
    brand: "BELLA + CANVAS",
    styleName: "3001",
    notes: "Bella+Canvas 3001 — soft ring-spun cotton tee.",
    photo: 30671,
  },
  {
    label: "Premium Soft Tee",
    category: "T-Shirts",
    style: "7584",
    brand: "BELLA + CANVAS",
    styleName: "3001CVC",
    notes: "Bella+Canvas 3001CVC — softer retail-style tee.",
    photo: 79566,
  },
  {
    label: "Garment-Dyed Heavy Tee",
    category: "T-Shirts",
    style: "CC1717",
    brand: "Comfort Colors",
    styleName: "1717",
    notes: "Comfort Colors 1717 — heavyweight, washed-out colors.",
    photo: 34670,
  },
  {
    label: "Heavy Blend Hoodie",
    category: "Pullover Hoodies",
    style: "395",
    brand: "Gildan",
    styleName: "18500",
    notes: "Gildan 18500 Heavy Blend.",
    photo: 19750,
  },
  {
    label: "Pigment-Dyed Hoodie",
    category: "Pullover Hoodies",
    style: "PRM4500",
    brand: "Independent Trading Co.",
    styleName: "PRM4500",
    notes: "Independent PRM4500 — midweight, pigment-dyed.",
    photo: 65068,
  },
  {
    label: "Midweight Hoodie",
    category: "Pullover Hoodies",
    style: "SS4500",
    brand: "Independent Trading Co.",
    styleName: "SS4500",
    notes: "Independent SS4500 — 8.5 oz midweight.",
    photo: 31212,
  },
  {
    label: "Reverse Weave Hoodie",
    category: "Pullover Hoodies",
    style: "S101",
    brand: "Champion",
    styleName: "S101",
    notes: "Champion S101 Reverse Weave.",
    photo: 75290,
  },
  {
    // Gabe, 2026-12-15: "use the cutter and buck hoodies price and images
    // for kiosk, order app and pro desk". The 50 Hoodie Special's blank,
    // bought from Cutter & Buck direct, so NOT an S&S styleID: the
    // catalogue route builds it locally (lib/cutter-buck-catalog.ts) and
    // never sends it to S&S. Regular matrix pricing at any quantity (Gabe,
    // same day: "Regular pricing"); the special's flat price stays its own
    // button.
    label: "Classic Hoodie",
    category: "Pullover Hoodies",
    style: "MQK00107",
    brand: "Cutter & Buck",
    styleName: "Clique Stockholm",
    notes: "Cutter & Buck Clique Stockholm — pullover hoodie.",
  },
  {
    label: "Heavy Blend Zip Hoodie",
    category: "Zip Hoodies",
    style: "G18600",
    brand: "Gildan",
    styleName: "18600",
    notes: "Gildan 18600 Heavy Blend full-zip.",
    photo: 19893,
  },
  {
    label: "Midweight Zip Hoodie",
    category: "Zip Hoodies",
    style: "SS4500Z",
    brand: "Independent Trading Co.",
    styleName: "SS4500Z",
    notes: "Independent SS4500Z — 8.5 oz full-zip.",
    photo: 31216,
  },
  {
    label: "Classic Crewneck",
    category: "Crewnecks",
    style: "372",
    brand: "Gildan",
    styleName: "18000",
    notes: "Gildan 18000 Heavy Blend.",
    photo: 19539,
  },
  {
    label: "Heavyweight Crewneck",
    category: "Crewnecks",
    style: "NL9007",
    brand: "Next Level",
    styleName: "9007",
    notes: "Next Level 9007 heavyweight sweatshirt.",
    photo: 114402,
  },
  {
    label: "Long Sleeve Tee",
    category: "Long Sleeves",
    style: "135",
    brand: "Gildan",
    styleName: "2400",
    notes: "Gildan 2400 Ultra Cotton long sleeve.",
    photo: 17782,
  },
  {
    label: "Jersey Polo",
    category: "Polos",
    style: "G8800",
    brand: "Gildan",
    styleName: "8800",
    notes: "Gildan 8800 DryBlend jersey polo.",
    photo: 18514,
  },
  {
    label: "Youth Heavy Cotton Tee",
    category: "Youth",
    style: "G5000B",
    brand: "Gildan",
    styleName: "5000B",
    notes: "Gildan 5000B, youth sizes.",
    photo: 21029,
  },
  {
    label: "Youth Basic Tee",
    category: "Youth",
    style: "G2000B",
    brand: "Gildan",
    styleName: "2000B",
    notes: "Gildan 2000B, youth sizes.",
    photo: 21167,
  },
  {
    label: "Toddler Tee",
    category: "Youth",
    style: "G5100P",
    brand: "Gildan",
    styleName: "5100P",
    notes: "Gildan 5100P, toddler sizes 2T to 6T.",
    photo: 40590,
  },
];

export const apparelCatalogStyles = apparelCatalogItems.map((item) => item.style);

/**
 * On the short lists, and quoted first: hats are embroidered, and the app has
 * no embroidery price. Never sent to the catalogue route. Structured hats are
 * out on Gabe's word (2026-12-30): no style is a clear seller.
 */
export const quoteFirstCatalogItems: ApparelCatalogItem[] = [
  {
    label: "Classic Dad Hat",
    category: "Dad Hats",
    style: "VC300A",
    brand: "Valucap",
    styleName: "VC300A",
    notes: "Valucap VC300A — unstructured, bio-washed.",
    photo: 20492,
  },
  {
    label: "Pigment-Dyed Dad Hat",
    category: "Dad Hats",
    style: "LP101",
    brand: "Adams",
    styleName: "LP101",
    notes: "Adams LP101 — unstructured, pigment-dyed.",
    photo: 104970,
  },
  {
    label: "Flat Bill Snapback",
    category: "Snapbacks",
    style: "6089M",
    brand: "YP Classics",
    styleName: "6089M",
    notes: "YP Classics 6089M.",
    photo: 34673,
  },
  {
    label: "Cuffed Beanie",
    category: "Beanies",
    style: "SP12",
    brand: "Sportsman",
    styleName: "SP12",
    notes: "Sportsman SP12 — 12 inch cuffed knit.",
    photo: 25968,
  },
];

const ORDER = new Map(
  [...apparelCatalogItems, ...quoteFirstCatalogItems].map((item, index) => [item.style, index])
);

/** Short-list order, most-ordered first. Anything not on a list goes last. */
export function byShortListOrder(a: { catalogStyle: string }, b: { catalogStyle: string }): number {
  return (ORDER.get(a.catalogStyle) ?? ORDER.size) - (ORDER.get(b.catalogStyle) ?? ORDER.size);
}

/** A short-list garment to show as "quoted first", not as a price. */
export type QuoteFirstCard = {
  style: string;
  label: string;
  category: string;
  brand: string;
  styleName: string;
  image: string | null;
};

/**
 * The cards with no price behind them: the hats, and any listed garment the
 * catalogue came back without. A garment with no price is still offered, as a
 * quote, rather than shown with none (Gabe, 2026-11-28: no product without
 * pricing).
 */
export function quoteFirstCards(priced: ReadonlySet<string>): QuoteFirstCard[] {
  return [
    ...apparelCatalogItems.filter((item) => !priced.has(item.style)),
    ...quoteFirstCatalogItems,
  ].map((item) => ({
    style: item.style,
    label: item.label,
    category: item.category,
    brand: item.brand,
    styleName: item.styleName,
    image: item.photo
      ? `https://www.ssactivewear.com/Images/Color/${item.photo}_f_fl.jpg`
      : null,
  }));
}
