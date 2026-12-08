// Signs & Banners catalog.
//
// Each product declares how it is priced (see lib/signs-pricing.ts):
//   "yard"   - per-unit corrugated quantity table
//   "banner" - $/sqft
//   "poster" - $/sqft
//   "rigid"  - $/sqft by material
//   null     - quoted by hand, no online price
//
// To add/edit products, sizes, materials or finishing, edit the arrays below.
// To change PRICES, edit lib/signs-pricing-config.ts.

import { signsPricingConfig } from "./signs-pricing-config";

export const CUSTOM_SIZE = "Custom size";

/**
 * Yard signs are frozen at one size.
 *
 * Unlike banners and rigid signs, which price per square foot at any
 * dimension, yard signs price from a per-unit quantity table keyed on the
 * size STRING ('18" x 24"'). Opening them to free entry would mean every
 * typed dimension missed the table and fell through to hand-pricing.
 */
export const YARD_SIGN_WIDTH_INCHES = 18;
export const YARD_SIGN_HEIGHT_INCHES = 24;
export const YARD_SIGN_SIZE_KEY = '18" x 24"';

/**
 * The key the yard-sign price table is looked up by, derived from real
 * dimensions so the table still resolves once sizes are typed rather than
 * picked. Returns "" when the dimensions match no table entry, which the
 * pricing engine correctly treats as priced-by-hand.
 */
export function getYardSignSizeKey(widthInches: number, heightInches: number) {
  return `${widthInches}" x ${heightInches}"`;
}

export type SignPricingMethod = "yard" | "banner" | "poster" | "rigid" | null;

export type SignSize = {
  label: string;
  widthInches: number;
  heightInches: number;
};

export type SignFamily = "banners" | "signs" | "posters";

/**
 * The two large-format pipelines (Gabe, 2026-08-23): banners and signs are
 * separate PRODUCTS with separate carts — a banner quote holds only banners,
 * a signs quote only signs. They share the pricing machinery below because
 * every design prices by its own product either way; what the family decides
 * is which products a flow offers, what a fresh design starts as, and what
 * the record downstream calls the order.
 */
export const SIGN_FAMILIES: Record<
  SignFamily,
  {
    label: string;
    noun: string;
    defaultProductId: string;
    /**
     * The payload's `product.type`, when it is not `label`. The signs
     * auto-bill gate (maySignsAutoBill in lib/order-flow.ts) demands the type
     * name the pipeline — "sign" or "banner" — so a family whose customer
     * label does not has to say it here, rather than the gate being widened.
     */
    payloadType?: string;
  }
> = {
  banners: { label: "Vinyl Banners", noun: "banners", defaultProductId: "vinyl-banner" },
  signs: { label: "Signs", noun: "signs", defaultProductId: "yard-sign" },
  // Shown under Paper Printing in the menu (Gabe, 2026-12-08), priced and
  // billed by this same machinery. "Posters" alone would fail the signs
  // auto-bill gate, which needs the type to name the pipeline, and the posters
  // would silently stop taking payment — so the payload type says "Signs".
  posters: {
    label: "Posters",
    noun: "posters",
    defaultProductId: "poster",
    payloadType: "Signs - Posters",
  },
};

export type SignProduct = {
  id: string;
  label: string;
  blurb: string;
  /** Which of the two large-format pipelines sells this. */
  family: SignFamily;
  pricingMethod: SignPricingMethod;
  sizes: SignSize[];
  materials: string[];
  finishing: string[];
  allowDoubleSided: boolean;
  allowStakes: boolean;
};

export const signProducts: SignProduct[] = [
  {
    id: "vinyl-banner",
    family: "banners",
    label: "Vinyl Banner",
    blurb: "Full-color banner for events, storefronts, and fields.",
    pricingMethod: "banner",
    sizes: [
      { label: "2' x 4'", widthInches: 48, heightInches: 24 },
      { label: "3' x 6'", widthInches: 72, heightInches: 36 },
      { label: "4' x 8'", widthInches: 96, heightInches: 48 },
      { label: "2' x 8'", widthInches: 96, heightInches: 24 },
    ],
    // These MUST match the keys in signsPricingConfig.banner.perSqftByMaterial.
    materials: [
      "13 oz Scrim Vinyl",
      "18 oz Heavy Duty Vinyl",
      "Mesh Vinyl (windy areas)",
    ],
    // 18 oz is heavy enough that hemming is optional, so the hem choice is
    // spelled out rather than hidden behind "No Finishing".
    finishing: ["Hemmed + Grommets", "Pole Pockets", "No Hem or Grommets"],
    allowDoubleSided: true,
    allowStakes: false,
  },
  {
    id: "yard-sign",
    family: "signs",
    label: "Yard Sign",
    blurb: "Coroplast lawn signs for events, real estate, and campaigns.",
    pricingMethod: "yard",
    // These labels MUST match the keys in signsPricingConfig.yardSigns.sizes
    sizes: [
      { label: '18" x 24"', widthInches: 24, heightInches: 18 },
      { label: '24" x 36"', widthInches: 36, heightInches: 24 },
    ],
    // One stock, no thickness choice. The shop runs a single coroplast for
    // yard signs, so "4mm vs 10mm" was a question with only one real answer —
    // and the yard price table is keyed on size, never on material, so the
    // second entry never changed a price either.
    materials: ["Coroplast"],
    finishing: ["Signs Only", "With Step Stakes"],
    allowDoubleSided: true,
    allowStakes: true,
  },
  {
    id: "rigid-sign",
    family: "signs",
    label: "Rigid Sign",
    blurb: "Durable indoor/outdoor signage that lasts.",
    pricingMethod: "rigid",
    sizes: [
      { label: '12" x 18"', widthInches: 18, heightInches: 12 },
      { label: '18" x 24"', widthInches: 24, heightInches: 18 },
      { label: "2' x 3'", widthInches: 36, heightInches: 24 },
      { label: "4' x 8'", widthInches: 96, heightInches: 48 },
    ],
    materials: [
      'PVC 1/8"',
      'PVC 1/4"',
      'PVC 1/2"',
      'Dibond 1/8"',
      'Dibond 1/4"',
      'AlumaCorr 0.2"',
      'AlumaCorr 0.4"',
      "Aluminum 040",
      "Aluminum 080",
      'Corrugated 1/4"',
      'Corrugated 1/2"',
    ],
    // Holes used to be a finishing choice here, free either way. They are a
    // paid service now ($5 per sign, Gabe 2026-09-05) and live with rounded
    // corners under SIGN_ADD_ONS, unticked by default — so nobody is charged
    // for a default they did not choose. One finishing option means the
    // selector does not render.
    finishing: ["Standard"],
    allowDoubleSided: true,
    allowStakes: false,
  },
  /**
   * Posters (Gabe, 2026-12-08): out of Signs and into the Paper Printing part
   * of the menu — "Move posters from sign category all together … Move it to
   * paper printing" — keeping the instant price and online pay ("Keep
   * instant price"). So they are their own pipeline with their own cart, on
   * exactly the pricing they had: $/sqft, the signs minimum, the signs
   * turnaround. Only where they are offered changed.
   *
   * No "Laminated": "We do not laminate here". One finishing option means the
   * selector does not render.
   */
  {
    id: "poster",
    family: "posters",
    label: "Poster",
    blurb: "Large-format indoor posters.",
    pricingMethod: "poster",
    sizes: [
      { label: '18" x 24"', widthInches: 24, heightInches: 18 },
      { label: '24" x 36"', widthInches: 36, heightInches: 24 },
      { label: "3' x 4'", widthInches: 48, heightInches: 36 },
    ],
    materials: ["Indoor Poster Paper"],
    finishing: ["Standard"],
    allowDoubleSided: false,
    allowStakes: false,
  },
  {
    id: "window-graphics",
    family: "signs",
    label: "Window & Wall Graphics",
    blurb: "Adhesive window and wall graphics — quoted to your space.",
    pricingMethod: null, // quoted by hand
    sizes: [],
    materials: ["Adhesive Vinyl", "Perforated Window Vinyl"],
    finishing: ["Standard", "Laminated"],
    allowDoubleSided: false,
    allowStakes: false,
  },
];

/**
 * Whether an id names a product this catalogue still sells.
 *
 * getSignProduct() falls back to the first product for an id it does not
 * know, which is right for display and wrong for money: a design for a
 * product that is not in this catalogue would otherwise be priced and billed
 * as a vinyl banner. The pricer asks this first.
 */
export function isSignProductId(productId: unknown): boolean {
  return signProducts.some((p) => p.id === productId);
}

export function getSignProduct(productId: string): SignProduct {
  return signProducts.find((p) => p.id === productId) || signProducts[0];
}

/**
 * Per-sign services on yard and rigid signs — $5 each, per sign. Priced in
 * lib/signs-pricing.ts from signsPricingConfig.signAddOns; the keys here
 * must match those.
 */
export const SIGN_ADD_ONS = [
  {
    key: "roundedCorners",
    label: "Rounded Corners",
    detail: "Corners cut to a radius instead of square. $5 per sign.",
  },
  {
    key: "holes",
    label: "Holes",
    detail: "Drilled for screws or zip ties. $5 per sign.",
  },
] as const;

/** The products that offer SIGN_ADD_ONS. */
export function allowsSignAddOns(product: SignProduct): boolean {
  return product.pricingMethod === "yard" || product.pricingMethod === "rigid";
}

/** Where velcro can go on a banner, in the order the chips show. */
export const VELCRO_PLACEMENTS = ["top", "middle", "bottom", "sides", "all"] as const;
export type VelcroPlacement = (typeof VELCRO_PLACEMENTS)[number] | "";

/** Banner finishing add-ons the customer can tick on. */
export const BANNER_ADD_ONS = [
  {
    key: "polePockets",
    label: "Pole Pockets",
    detail: "Sewn sleeves for a pole. Replaces grommets on those edges.",
  },
  {
    key: "windSlits",
    label: "Wind Slits",
    // Replaced the old "mesh vinyl is sturdier" line: mesh is no longer
    // offered, and wind slits solve the same problem on a solid banner.
    detail: "Half-moon cuts that let wind pass through. The fix for windy spots.",
  },
  {
    key: "reinforcedWebbing",
    label: "Webbing / D-Rings / Rope",
    detail:
      "Heavy-duty reinforcement for big or high-wind banners. $6 per linear foot around the edge.",
  },
] as const;

/** The one material/build the shop reinforces. */
export const REINFORCEMENT_MATERIAL = "13 oz Scrim Vinyl";
export const REINFORCEMENT_ADD_ON_KEY = "reinforcedWebbing";

/**
 * Webbing / D-rings / rope is offered on 13 oz double-sided banners only.
 *
 * A double-sided 13 oz is built "sewn" — two banners sewn back to back, since
 * 13 oz shows through — and that is the heavy, high-load construction the
 * reinforcement exists for. Anything else either does not need it or is not
 * built in a way that takes it.
 *
 * The UI and the pricing engine both go through this, so the checkbox and the
 * charge can never disagree. A rule enforced only in the UI leaks: the quote
 * payload carries whatever is in state.
 */
export function allowsReinforcement(material: string, doubleSided: boolean) {
  return doubleSided && String(material).trim() === REINFORCEMENT_MATERIAL;
}

/** Add-ons valid for the chosen material and build. */
export function getBannerAddOns(material: string, doubleSided: boolean) {
  if (allowsReinforcement(material, doubleSided)) return BANNER_ADD_ONS;
  return BANNER_ADD_ONS.filter(
    (addOn) => addOn.key !== REINFORCEMENT_ADD_ON_KEY
  );
}

/**
 * One design in a signs quote.
 *
 * ── WHY THIS IS A LIST NOW ────────────────────────────────────────────────
 * A signs quote used to be exactly one sign. A real order is often not: three
 * yard-sign layouts for the same campaign, or a banner and two rigid signs
 * for one storefront. Sending those as three separate quotes makes the
 * customer type their details three times and gives the shop three jobs to
 * reconcile by hand.
 *
 * The sticker cart already solved this shape, so this mirrors it deliberately
 * rather than inventing a second one: a list of designs, each with its own id
 * and its own artwork, priced independently and summed.
 *
 * The $15 setup fee is charged PER DESIGN, which is what makes the sum
 * correct without restructuring the engine — calculateSignsPricing already
 * prices exactly one design including its own setup, so a cart is the sum of
 * its designs. See lib/signs-cart.ts.
 */
export const defaultSignsDesign = {
  /** Stable per-design key. Artwork and errors are bound to it, never to an index. */
  id: "design-1",
  productId: "vinyl-banner",
  quantity: 1,
  size: "3' x 6'",
  customSize: "",
  customWidthInches: 0,
  customHeightInches: 0,
  material: "13 oz Scrim Vinyl",
  finishing: "Hemmed + Grommets",
  doubleSided: false,
  bannerAddOns: [] as string[],
  /** Per-sign services on yard and rigid signs — SIGN_ADD_ONS keys. */
  signAddOns: [] as string[],
  /** Velcro placement on a banner; "" for none. */
  velcro: "" as VelcroPlacement,
  /**
   * A shop-authored template the customer personalised, or null when they are
   * uploading their own artwork. The two are alternatives — see
   * lib/templates.ts.
   */
  templateId: null as string | null,
  /** Field id -> what the customer typed. */
  templateText: {} as Record<string, string>,
  /**
   * This design's artwork file. Signs used to keep one file on the ORDER,
   * which cannot describe a quote with three different signs in it.
   */
  artwork: { file: null } as { file: File | null },
};

export type SignsDesign = typeof defaultSignsDesign;

/** A signs quote: one or more designs, priced together. */
export type SignsQuote = {
  designs: SignsDesign[];
  /**
   * "My material / size / finish isn't listed" — off unless the customer
   * says so. Per QUOTE, not per design, and deliberately: a cart where one
   * design bills and another does not would raise a link for part of an
   * order, which is a worse thing to explain than a whole order quoted by
   * hand. See components/SpecialOrderEscape and lib/auto-bill.ts.
   */
  specialOrder?: boolean;
  specialOrderNotes?: string;
};

let designSequence = 0;

/**
 * A new design. Ids are generated, never derived from position — binding
 * artwork or errors to an index is the bug the sticker cart already had
 * (CART-PLAN §Per-item artwork), and removing design 1 renumbers everything
 * after it.
 */
export function createSignsDesign(
  overrides: Partial<SignsDesign> = {}
): SignsDesign {
  designSequence += 1;

  return {
    ...defaultSignsDesign,
    id: `sign-${designSequence}-${Math.random().toString(36).slice(2, 8)}`,
    templateText: {},
    bannerAddOns: [],
    signAddOns: [],
    velcro: "",
    artwork: { file: null },
    ...overrides,
  };
}

/**
 * A fresh quote — one new design, with an id nothing else has held.
 *
 * ── WHY THIS IS A FUNCTION ────────────────────────────────────────────────
 * `defaultSignsQuote` below is a module CONSTANT, created once at import. Its
 * design therefore carries one fixed id for the life of the page, and the app
 * keys per-design artwork previews on that id. Handing it to "Start a new
 * quote" gave the next customer a design whose id still matched an entry in
 * the preview map, so a brand-new empty quote rendered the PREVIOUS
 * customer's artwork — worst at the kiosk, which is one customer after
 * another on the shop's own terminal.
 *
 * The sticker cart already had this exact bug and already fixes it the same
 * way, two lines away in startNewQuote: "A fresh item, not the one baked into
 * defaultOrder at import time — reusing it would hand every reset order the
 * same design id." Signs missed the memo when they grew a design list.
 */
/** The products one pipeline offers. Hard split: no flow ever lists both. */
export function getSignFamilyProducts(family: SignFamily): SignProduct[] {
  return signProducts.filter((product) => product.family === family);
}

/**
 * A fresh design for one pipeline, starting on that family's default product.
 *
 * `createSignsDesign()` bare keeps its historical vinyl-banner default (the
 * price sheet and half the test-bed are built on it); flows must use this so
 * "Add another" inside the Signs pipeline cannot hand the customer a banner.
 */
export function createSignsDesignForFamily(family: SignFamily): SignsDesign {
  const productId = SIGN_FAMILIES[family].defaultProductId;

  // The base defaults ARE the banner defaults, byte for byte — keep them,
  // including the historical 3' x 6' the entry price is quoted at.
  if (productId === defaultSignsDesign.productId) {
    return createSignsDesign();
  }

  /**
   * Any other product must bring its OWN spec, exactly as
   * handleSignProductSelect resets it when a customer switches products.
   * Overriding only productId shipped the Signs pipeline's default as a
   * yard sign in "13 oz Scrim Vinyl" with "Hemmed + Grommets" — banner
   * leftovers no yard sign offers. The price never moved (yard pricing
   * keys on size alone) and any click on the product picker corrected it,
   * so it survived five days: only a customer who accepted every default
   * sent the shop a build sheet asking for a hemmed coroplast lawn sign,
   * with neither Finishing chip readable as selected on screen.
   */
  const product = getSignProduct(productId);

  return createSignsDesign({
    productId,
    size: product.sizes[0]?.label ?? CUSTOM_SIZE,
    material: product.materials[0],
    finishing: product.finishing[0],
    doubleSided: false,
  });
}

export function createSignsQuote(family: SignFamily = "banners"): SignsQuote {
  return { designs: [createSignsDesignForFamily(family)] };
}

/** Which pipeline a quote's designs belong to — read off design 1. */
export function getSignsQuoteFamily(quote: SignsQuote): SignFamily {
  const first = quote.designs[0];
  return first ? getSignProduct(first.productId).family : "signs";
}

/**
 * The shape a signs quote starts in. Safe as an INITIAL value; never reuse it
 * for a reset — call createSignsQuote() so the new quote gets a new id.
 */
export const defaultSignsQuote: SignsQuote = createSignsQuote("banners");

/** All selectable size labels for a product, including the custom option. */
/**
 * Whether a product can be printed double-sided in the chosen material.
 *
 * Product-level `allowDoubleSided` is not enough for banners: rigid and
 * corrugated take double-sided fine, but among banners only 18 oz can — 13 oz
 * shows through and mesh is perforated.
 *
 * The UI and the pricing engine both go through this rule, so the checkbox
 * and the surcharge can never disagree.
 */
export function allowsDoubleSided(product: SignProduct, material: string) {
  if (!product.allowDoubleSided) return false;

  if (product.pricingMethod === "banner") {
    return Boolean(signsPricingConfig.banner.doubleSided[material]);
  }

  return true;
}

/**
 * How a banner material achieves double-sided, for customer-facing copy.
 * "sewn" costs materially more than "surcharge", so the UI says so up front
 * rather than letting the price jump without explanation.
 */
export function getDoubleSidedMethod(product: SignProduct, material: string) {
  if (product.pricingMethod !== "banner") return null;
  return signsPricingConfig.banner.doubleSided[material]?.method ?? null;
}

/**
 * Finishing options valid for the chosen material.
 *
 * Skipping the hem is offered on 18 oz only — 13 oz and mesh need the
 * reinforced edge — so the option is removed rather than shown and refused.
 */
export function getFinishingOptions(product: SignProduct, material: string) {
  if (product.pricingMethod !== "banner") return product.finishing;

  const cfg = signsPricingConfig.banner;
  if (cfg.noHemMaterials.includes(material)) return product.finishing;

  return product.finishing.filter((f) => f !== cfg.noHemFinishingLabel);
}

export function getSizeOptions(product: SignProduct) {
  const labels = product.sizes.map((s) => s.label);
  return product.sizes.length > 0 ? [...labels, CUSTOM_SIZE] : [CUSTOM_SIZE];
}

/**
 * Human-readable size — the one the customer is buying.
 *
 * ── WHAT THIS USED TO REPORT ──────────────────────────────────────────────
 * `quote.size`, which is a leftover preset LABEL. Since sizes became typed
 * width and height, that label is whatever getSizeOptions(product)[0] happens
 * to be and has nothing to do with what was entered. A rigid sign typed at
 * 25" x 37" priced correctly off 6.42 sqft and then reported itself as
 * 12" x 18" — to the summary card, to the review screen, to the shop email,
 * and into the Printavo payload as `product.size`. The shop would have cut
 * the wrong sign.
 *
 * It now derives from getSignDimensions, the same function the PRICE derives
 * from, so the label and the money can no longer disagree. Yard signs are
 * frozen at 18" x 24" there, which is exactly what their label should say.
 */
export function getSignSizeLabel(quote: SignsDesign) {
  const { widthInches, heightInches } = getSignDimensions(quote);

  if (widthInches > 0 && heightInches > 0) {
    return `${widthInches}" x ${heightInches}"`;
  }

  // Nothing resolves at all — a product with no sizes and nothing typed, i.e.
  // window graphics. Saying so beats inventing a size: this string reaches
  // the shop. (A product that HAS presets never lands here; getSignDimensions
  // falls back to its first preset, and the price uses that same fallback.)
  return quote.customSize.trim() || "Size not specified";
}

/** Finished dimensions of one piece, in inches. */
export function getSignDimensions(quote: SignsDesign) {
  const product = getSignProduct(quote.productId);

  // Yard signs are frozen — the customer never types their dimensions.
  if (product.pricingMethod === "yard") {
    return {
      widthInches: YARD_SIGN_WIDTH_INCHES,
      heightInches: YARD_SIGN_HEIGHT_INCHES,
    };
  }

  // Everything else is typed. Presets are gone, so the custom fields are the
  // only source; the old label lookup is kept below purely so a quote created
  // before this change still resolves.
  if (quote.customWidthInches > 0 && quote.customHeightInches > 0) {
    return {
      widthInches: quote.customWidthInches,
      heightInches: quote.customHeightInches,
    };
  }

  const size = product.sizes.find((s) => s.label === quote.size);

  return {
    widthInches: size?.widthInches || 0,
    heightInches: size?.heightInches || 0,
  };
}
