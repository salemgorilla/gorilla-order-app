// Signs & Banners pricing — taken from Gorilla Salem's in-shop price boards,
// then raised 10% on 2026-08-02 and rounded up to the nearest $0.50. The
// printed shop boards still show the pre-raise rates and will not match this
// file until they are reprinted.
//
// The two banner finishing add-ons (pole pockets, wind slits) are EXCLUDED
// from that raise — see the note on `addOns` below.
//
// EDIT PRICES HERE. Nothing else needs to change when rates move.
//
// Tier rule: tiers are ranges. `minQuantity: 10` means 10–19, `20` means
// 20–29, and the largest tier is open-ended (30+ / 40+).

import { retail2, retail4 } from "./retail";

export type SignQuantityTier = {
  minQuantity: number;
  single: number; // price EACH, single-sided
  double: number; // price EACH, double-sided
};

export type YardSignSizePricing = {
  /** Price for a single sign (qty 1), single-sided. */
  singleUnitPrice: number;
  tiers: SignQuantityTier[];
};

/** What one square foot costs, by the size of the banner it is part of. */
export type BannerSizeRates = { small: number; middle: number; large: number };

/**
 * THE SHOP'S OLD PRICE BOOK, as set in the file's own notes. Edit prices HERE.
 *
 * Exported for tests/retail-uplift.test.ts ONLY — never price from it. What
 * the app prices from is `signsPricingConfig` at the
 * bottom of this file: every PRICE below plus 3% (Gabe's retail price, 2026-11-11 — see
 * lib/retail.ts) except setup, a flat fee with no 3% on it (2027-01-01), and
 * nothing else changed. Ratios (the two-thirds second side),
 * quantities, footage and labels are not prices and are left alone.
 */
export const engineSignsConfig = {
  // ---------------- Order-level fees (from the PRICING GUIDE board) -------
  /**
   * Setup, PER DESIGN, on every signs and banners order — every sign type,
   * every size, standard or not. Gabe set this on 2026-08-22, replacing a
   * $16.50 order fee plus a $22 custom size fee.
   *
   * "Per design" and "per order" are the same number today: the signs builder
   * takes ONE artwork or ONE template per quote, unlike the sticker cart,
   * which carries several designs and prices setup per design in
   * lib/pricing.ts. If signs ever grow a multi-design cart, this fee is
   * charged per design in it, and the line label already says so.
   */
  setupFee: 15,

  /**
   * ORDER MINIMUMS, by pipeline — Gabe, 2026-09-05.
   *
   *   signs    $60   yard signs, rigid signs, window graphics
   *   posters  $60   posters (their own card since 2026-12-08, same floor)
   *   banners  $45   vinyl banners
   *
   * Applied to the whole quote, once, after the design totals and setup are
   * summed and before rush and tax (lib/signs-cart.ts): a quote that comes
   * to less is priced AT the minimum, with a "Minimum order" line making up
   * the difference. The top-up is the price of the goods, not a separately
   * stated service, so it is TAXED like the goods — unlike setup, add-ons
   * and rush, which are fees and are not (lib/tax.ts).
   *
   * Why it exists: a 1' x 2' banner priced at $18 + $15 setup, and one
   * 18" x 24" yard sign at $46. Small orders take the same set-up, proofing
   * and handling as large ones, and those figures were under what the work
   * costs. Chosen over a floor on the no-hem credit (PRICING.md, D10) as the
   * trade's standard answer to the same problem.
   */
  minimumOrder: {
    signs: 60,
    banners: 45,
    // Posters left the Signs card for Paper Printing (2026-12-08) keeping
    // the price they had, and that price included the signs minimum.
    posters: 60,
  } as Record<"signs" | "banners" | "posters", number>,

  /**
   * Double-sided surcharge, per square foot, for the $/sqft products.
   * (Yard signs are not included — their table already has its own
   * double-sided column.)
   */
  doubleSidedPerSqft: 8,
  doubleSidedMethods: ["rigid", "banner"] as const,

  // ---------------- Corrugated / yard signs (priced per unit) -------------
  yardSigns: {
    stepStakePerSign: 2.5,

    sizes: {
      '18" x 24"': {
        singleUnitPrice: 31,
        tiers: [
          { minQuantity: 30, single: 11, double: 18 },
          { minQuantity: 20, single: 12.5, double: 19 },
          { minQuantity: 10, single: 13.5, double: 20 },
          { minQuantity: 6, single: 15.5, double: 22 },
          { minQuantity: 2, single: 25.5, double: 44 },
        ],
      },
      '24" x 36"': {
        singleUnitPrice: 35.5,
        tiers: [
          { minQuantity: 40, single: 14, double: 16.5 },
          { minQuantity: 30, single: 15, double: 18.5 },
          { minQuantity: 20, single: 16.5, double: 21 },
          { minQuantity: 10, single: 24.5, double: 30 },
          { minQuantity: 6, single: 32, double: 43 },
          { minQuantity: 2, single: 34.5, double: 55 },
        ],
      },
    } as Record<string, YardSignSizePricing>,
  },

  // ---------------- Square-foot priced products --------------------------
  banner: {
    /**
     * Fallback rate, used for any banner material without an explicit rate
     * below. Includes hems + standard grommets.
     */
    perSqft: 9,

    /**
     * Per-material rates. Banners used to be a single flat rate regardless of
     * material — this mirrors the rigid.perSqftByMaterial pattern so heavier
     * stock can carry its own price.
     *
     * 18 oz is the standard rate + $3.50/sqft (was +$3 before the raise).
     *
     * SINGLE SIDED 13 oz and 18 oz no longer price from here (2027-01-01): see
     * `singleSidedBySize`. These are what mesh, and both double-sided builds,
     * are still worked out from, and they did not move.
     */
    perSqftByMaterial: {
      "13 oz Scrim Vinyl": 9,
      "18 oz Heavy Duty Vinyl": 12.5, // standard rate + $3.50/sqft
      "Mesh Vinyl (windy areas)": 9,
    } as Record<string, number>,

    /**
     * Single sided rates by the size of ONE banner, never the whole order
     * (Gabe, 2027-01-01). Hems and standard grommets included, as above.
     *
     *   small   up to and including 12 sqft
     *   middle  over 12 and under 24 sqft
     *   large   24 sqft and up
     *
     * A middle banner never costs less than a 12 sqft one or more than a
     * 24 sqft one, so a bigger banner never costs less
     * (bannerPriceEach in lib/signs-pricing.ts).
     *
     * A material that is not here has one rate, `perSqftByMaterial`. Mesh is
     * the one. Double sided does not read this.
     */
    singleSidedSmallUpToSqft: 12,
    singleSidedLargeFromSqft: 24,
    singleSidedBySize: {
      "13 oz Scrim Vinyl": { small: 9, middle: 7, large: 6 },
      "18 oz Heavy Duty Vinyl": { small: 12, middle: 9.5, large: 8 },
    } as Record<string, BannerSizeRates>,

    /**
     * The sqft rate includes hems. 18 oz is heavy enough not to need them, so
     * skipping the hem credits back the labour: $2.50 per linear foot of edge,
     * i.e. the banner's perimeter, per banner.
     *
     * A 3' x 6' banner has an 18 ft perimeter, so the credit is $45.
     */
    noHemCreditPerLinearFoot: 2.5,

    /** The finishing option that means "no hem" (must match signs.ts). */
    noHemFinishingLabel: "No Hem or Grommets",

    /**
     * Only these banner materials may skip the hem. 13 oz and mesh always get
     * hemmed — they need the reinforced edge to survive, so the option is not
     * offered and the credit never applies to them.
     */
    noHemMaterials: ["18 oz Heavy Duty Vinyl"] as string[],

    /**
     * How each banner material can be printed double-sided. A material absent
     * from this map cannot be double-sided at all (mesh is perforated, so
     * there is nothing to block show-through).
     *
     *   "surcharge" — printed both sides on one panel, at the standard
     *                 doubleSidedPerSqft rate. 18 oz is opaque enough.
     *
     *   "sewn"      — 13 oz shows through, so it is two banners sewn back to
     *                 back: double the material, plus a construction charge
     *                 per linear foot of sewn edge (the perimeter).
     *
     * Rigid, corrugated and the other sign types are unaffected — this map is
     * banner-only.
     */
    doubleSided: {
      "18 oz Heavy Duty Vinyl": { method: "surcharge" as const },
      "13 oz Scrim Vinyl": {
        method: "sewn" as const,
        constructionPerLinearFoot: 11,
      },
    } as Record<
      string,
      { method: "surcharge" | "sewn"; constructionPerLinearFoot?: number }
    >,

    /**
     * Finishing add-ons. Hems and standard grommets are INCLUDED in the sqft
     * rate.
     *
     * These two came from market research rather than the shop board, and are
     * DELIBERATELY EXCLUDED from the 10% raise of 2026-08-02 — Gabe confirmed
     * them as Gorilla's own rates in v3.14.0 and asked to leave them as they
     * are. Do not sweep them into a future across-the-board raise without
     * asking.
     *
     *   pole pockets  $15 flat per banner
     *   wind slits    $6 flat per banner
     *   webbing/D-rings/rope: quoted by hand, recommended over ~100 sqft
     */
    addOns: {
      polePockets: { label: "Pole Pockets", flat: 15, quoteByHand: false },
      windSlits: { label: "Wind Slits", flat: 6, quoteByHand: false },
      reinforcedWebbing: {
        label: "Webbing / D-Rings / Rope",
        flat: 0,
        quoteByHand: false,
        // Priced by the linear foot of EDGE, because that is what the work
        // actually is — webbing is sewn around the perimeter, so it scales
        // with the distance around the banner, not with its area.
        //
        //   24" x 96"  ->  2 x (24 + 96) = 240" = 20 linear ft
        //   20 ft x $6 = $120
        perLinearFoot: 6,
      },
    },

    /** Above this many sqft, suggest reinforcement. */
    recommendReinforcementOverSqft: 100,
  },

  poster: {
    perSqft: 5.5,
  },

  rigid: {
    // Price per square foot by material, from the rigid sign board.
    //
    // +$4 on every material — Gabe, 2026-09-14: "add $4 to all the rigid
    // sign materials per sq ft" (Dibond 1/8" $11 → $15 was the first of
    // them). The three bands were $9 / $11 / $13.50.
    perSqftByMaterial: {
      'PVC 1/8"': 13,
      'Corrugated 1/4"': 13,

      'Dibond 1/8"': 15,
      'PVC 1/4"': 15,
      'AlumaCorr 0.2"': 15,
      "Aluminum 040": 15,
      'Corrugated 1/2"': 15,

      'PVC 1/2"': 17.5,
      'AlumaCorr 0.4"': 17.5,
      "Aluminum 080": 17.5,
      'Dibond 1/4"': 17.5,
    } as Record<string, number>,

    /**
     * The SECOND side of a rigid sign costs one third less than the first —
     * Gabe, 2026-09-05. So a double-sided rigid sign is the material's rate
     * times (1 + 2/3): PVC 1/8" at $13 prints both sides at $21.67/sqft,
     * Dibond 1/4" at $17.50 at $29.17. Relative to the material, which the
     * flat +$8/sqft it replaces was not — that made the cheap stock's second
     * side dearer, proportionally, than the dear stock's.
     *
     * Rigid only. Banners keep their own double-sided rules (the 18 oz
     * surcharge, the 13 oz sewn build); yard signs have their own column.
     */
    secondSideFactor: 2 / 3,
  },

  /**
   * SELECTABLE SERVICES — Gabe, 2026-09-05, from the website's adder list
   * (PRICING.md, D7): "if the user selects that service, that cost should
   * be added, and non-taxable." Per sign. Offered on yard and rigid signs;
   * banners have velcro below. Every line these produce is kind "addOn",
   * which is untaxed like every other fee (lib/tax.ts).
   *
   * Not here, on purpose: custom size ($20 on the website; $0 in the app
   * since 22 Aug), double-sided ($7 flat on the website; per sqft here) and
   * step stakes ($2 there; $2.50 here). Gabe: "the app's, right now."
   */
  signAddOns: {
    roundedCorners: { label: "Rounded Corners", perSign: 5 },
    holes: { label: "Holes", perSign: 5 },
  } as Record<string, { label: string; perSign: number }>,

  /**
   * Velcro on banners: $1.50 per linear foot of the edge(s) it goes on.
   * The customer picks where — top, middle, bottom, the two sides, or all
   * of those — and the footage is that placement's edges of ONE banner,
   * times the quantity. "Middle" is a strip across the width.
   */
  velcro: {
    label: "Velcro",
    perLinearFoot: 1.5,
    placements: {
      top: { label: "Top", widths: 1, heights: 0 },
      middle: { label: "Middle", widths: 1, heights: 0 },
      bottom: { label: "Bottom", widths: 1, heights: 0 },
      sides: { label: "Sides", widths: 0, heights: 2 },
      all: { label: "All of the above", widths: 3, heights: 2 },
    } as Record<string, { label: string; widths: number; heights: number }>,
  },

  /**
   * Shown on every signs estimate, under the totals.
   *
   * It read "Tax not included." while the card directly above it printed an
   * estimated tax row and a tax-INCLUSIVE total — true when it was written,
   * false since the tax line landed, and flatly contradicting the number
   * beside it. Now it says which part of the bill the tax is on, which is
   * the question a customer actually has after this change: setup and rush
   * are fees, and fees are untaxed (Gabe, 2026-09-04).
   */
  taxNote: "Tax is estimated on the signs; setup and rush are not taxed.",
};

/**
 * The same book at retail: every dollar figure plus 3%, to the cent, but not
 * `setupFee`, which is flat.
 *
 * Written out field by field rather than by walking the object, on purpose: a
 * walker would also multiply minQuantity, footage and the 2/3 ratio, and the
 * next number someone adds would be inflated or not depending on its name.
 * A new PRICE added above has to be listed here, and
 * tests/retail-signs-config.test.ts fails until it is.
 */
export const signsPricingConfig: typeof engineSignsConfig = {
  ...engineSignsConfig,
  minimumOrder: {
    signs: retail2(engineSignsConfig.minimumOrder.signs),
    banners: retail2(engineSignsConfig.minimumOrder.banners),
    posters: retail2(engineSignsConfig.minimumOrder.posters),
  },
  doubleSidedPerSqft: retail2(engineSignsConfig.doubleSidedPerSqft),
  yardSigns: {
    stepStakePerSign: retail2(engineSignsConfig.yardSigns.stepStakePerSign),
    sizes: Object.fromEntries(
      Object.entries(engineSignsConfig.yardSigns.sizes).map(([key, size]) => [
        key,
        {
          singleUnitPrice: retail2(size.singleUnitPrice),
          tiers: size.tiers.map((tier) => ({
            minQuantity: tier.minQuantity,
            single: retail2(tier.single),
            double: retail2(tier.double),
          })),
        },
      ])
    ) as Record<string, YardSignSizePricing>,
  },
  banner: {
    ...engineSignsConfig.banner,
    perSqft: retail2(engineSignsConfig.banner.perSqft),
    perSqftByMaterial: Object.fromEntries(
      Object.entries(engineSignsConfig.banner.perSqftByMaterial).map(([key, rate]) => [
        key,
        retail2(rate),
      ])
    ) as Record<string, number>,
    // Four places, because $9.50 plus 3% is $9.785 and the cent is rounded on
    // the banner, not on the foot.
    singleSidedBySize: Object.fromEntries(
      Object.entries(engineSignsConfig.banner.singleSidedBySize).map(([key, rates]) => [
        key,
        {
          small: retail4(rates.small),
          middle: retail4(rates.middle),
          large: retail4(rates.large),
        },
      ])
    ) as Record<string, BannerSizeRates>,
    noHemCreditPerLinearFoot: retail2(engineSignsConfig.banner.noHemCreditPerLinearFoot),
    doubleSided: Object.fromEntries(
      Object.entries(engineSignsConfig.banner.doubleSided).map(([key, rule]) => [
        key,
        {
          ...rule,
          ...(rule.constructionPerLinearFoot === undefined
            ? {}
            : { constructionPerLinearFoot: retail2(rule.constructionPerLinearFoot) }),
        },
      ])
    ) as typeof engineSignsConfig.banner.doubleSided,
    addOns: {
      polePockets: {
        ...engineSignsConfig.banner.addOns.polePockets,
        flat: retail2(engineSignsConfig.banner.addOns.polePockets.flat),
      },
      windSlits: {
        ...engineSignsConfig.banner.addOns.windSlits,
        flat: retail2(engineSignsConfig.banner.addOns.windSlits.flat),
      },
      reinforcedWebbing: {
        ...engineSignsConfig.banner.addOns.reinforcedWebbing,
        flat: retail2(engineSignsConfig.banner.addOns.reinforcedWebbing.flat),
        perLinearFoot: retail2(engineSignsConfig.banner.addOns.reinforcedWebbing.perLinearFoot),
      },
    },
  },
  poster: { perSqft: retail2(engineSignsConfig.poster.perSqft) },
  rigid: {
    ...engineSignsConfig.rigid,
    perSqftByMaterial: Object.fromEntries(
      Object.entries(engineSignsConfig.rigid.perSqftByMaterial).map(([key, rate]) => [
        key,
        retail2(rate),
      ])
    ) as Record<string, number>,
  },
  signAddOns: Object.fromEntries(
    Object.entries(engineSignsConfig.signAddOns).map(([key, addOn]) => [
      key,
      { ...addOn, perSign: retail2(addOn.perSign) },
    ])
  ) as typeof engineSignsConfig.signAddOns,
  velcro: {
    ...engineSignsConfig.velcro,
    perLinearFoot: retail2(engineSignsConfig.velcro.perLinearFoot),
  },
};
