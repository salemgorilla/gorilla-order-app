import type { GorillaCatalogColor, GorillaCatalogProduct } from "./ss-activewear";
import { catalogSizePrices } from "./ss-activewear";
import { HOODIE_SPECIAL, hoodieSpecialPhotos } from "./hoodie-special";

/**
 * THE CUTTER & BUCK HOODIE IN THE REGULAR BUILDER.
 *
 * SERVER ONLY: this file holds the shop's cost. The order page imported one
 * function from it, which put the cost in the script every visitor downloads
 * (found 2026-12-29). That function is in lib/hoodie-special.ts now, and
 * tests/cutter-buck-catalog.test.ts keeps this file off the page.
 *
 * Gabe, 2026-12-15: "I want to use the cutter and buck hoodies price and
 * images for kiosk, order app and pro desk". The order page, the counter
 * kiosk and Pro Desk are one page (app/page.tsx), so the hoodie they offer
 * is whatever the catalogue route serves for the hoodie line in
 * lib/apparel-catalog.ts. That line was the Gildan 18500 from S&S; it is
 * now the 50 Hoodie Special's own blank, the Clique Stockholm Pullover
 * Hoodie, Cutter & Buck MQK00107.
 *
 * Cutter & Buck sells it direct, so S&S is never asked about it. This file
 * builds the same product shape the S&S catalogue returns, so the builder,
 * the size grid, the estimate, the mockup and the payload read it with no
 * new code path:
 *   colours, sizes and photos  the special's own (lib/hoodie-special.ts),
 *                              so both offers show the same eight hoodies
 *   the blank's cost           BLANK_COST below, through the matrix's own
 *                              markup and the 3% retail uplift, exactly as an
 *                              S&S customer price is
 *
 * The 50 Hoodie Special is untouched: its flat price is still its own file,
 * and only read when the customer presses the special's button.
 */
export const CUTTER_BUCK_HOODIE = {
  /** The catalogue key. Not an S&S styleID: never sent to S&S. */
  style: HOODIE_SPECIAL.catalogStyle,
  brandName: HOODIE_SPECIAL.supplier,
  styleName: "Clique Stockholm Pullover Hoodie",
  /**
   * Gorilla's cost per hoodie, any size. Cutter & Buck's rep, Jeff Levinson,
   * 2026-09-11 and again 2026-10-12: "Pricing is $9.60 S-5XL" — "we do not
   * upcharge for larger sizes". XS is sold at the same price, as the special
   * already does. Change the cost here and nowhere else.
   */
  blankCost: 9.6,
};

/** The Cutter & Buck hoodie, in the catalogue route's product shape. */
export function cutterBuckHoodieProduct(): GorillaCatalogProduct {
  const prices = catalogSizePrices(CUTTER_BUCK_HOODIE.blankCost);

  const colors: GorillaCatalogColor[] = HOODIE_SPECIAL.colors.map((color) => {
    const photos = hoodieSpecialPhotos(color.name);

    return {
      colorName: color.name,
      colorHex: color.hex,
      swatchImage: null,
      frontImage: photos?.front ?? null,
      backImage: photos?.back ?? null,
      sideImage: null,
      isAvailable: true,
      outOfStock: false,
      sizes: HOODIE_SPECIAL.sizes.map((sizeName) => ({
        sku: `${CUTTER_BUCK_HOODIE.style}-${color.name}-${sizeName}`,
        sizeName,
        markedUpPrice: prices.markedUpPrice,
        priceByMarkup: { ...prices.priceByMarkup },
        isAvailable: true,
        outOfStock: false,
      })),
    };
  });

  return {
    id: `${CUTTER_BUCK_HOODIE.brandName}-${CUTTER_BUCK_HOODIE.styleName}-${CUTTER_BUCK_HOODIE.style}`,
    brandName: CUTTER_BUCK_HOODIE.brandName,
    styleName: CUTTER_BUCK_HOODIE.styleName,
    displayName: `${CUTTER_BUCK_HOODIE.brandName} ${CUTTER_BUCK_HOODIE.styleName}`,
    catalogStyle: CUTTER_BUCK_HOODIE.style,
    colors,
  };
}
