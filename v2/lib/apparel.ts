import type { DtfSize, PrintMethod } from "./dtf";
import { DEFAULT_STITCHES } from "./embroidery";
import type { RequestedGarment } from "./garment-request";

export const apparelCatalog = {
  quantities: [12, 24, 36, 50, 75, 100, 150, 250, 500],
  garmentTypes: ["T-Shirts", "Hoodies", "Crewnecks", "Long Sleeves", "Hats"],
  // Most-ordered first, the same order as lib/garment-color-ranking.ts.
  // Only shown when the live S&S catalogue fails to load.
  garmentColors: [
    "Black",
    "Navy",
    "Heather Gray",
    "White",
    "Red",
    "Forest Green",
    "Custom / Not Sure",
  ],
  // Gabe's placement chart, 2026-11-21 — the ids, sizes and which garments
  // offer which live in lib/print-placements.ts. "Front" and "Back" are the
  // chart's full front and full back. Anything else (tags, hats, custom
  // placement) still goes through the special-order request.
  printLocations: [
    "Left Chest",
    "Center Chest",
    "Front",
    "Oversize Front",
    "Left Sleeve",
    "Right Sleeve",
    "Collar Back",
    "Upper Back",
    "Back",
    "Oversize Back",
  ],
  inkColors: [
    "1 color",
    "2 colors",
    "3 colors",
    "4 colors",
    "5+ colors / Full color / Not sure",
  ],
};

export const defaultApparelQuote = {
  garmentType: "T-Shirts",
  quantity: 24,
  // White, deliberately. Every non-White garment gets charged an underbase
  // (see hasUnderbase in app/page.tsx), so defaulting to Black meant every
  // customer opened apparel with a surcharge already applied for a choice
  // they had not made. White is the honest zero.
  garmentColor: "White",
  printLocations: ["Front"],
  inkColors: "1 color",
  /**
   * Colours for ONE placement, when it differs from `inkColors` above.
   *
   * Gabe, 2026-09-07: "Front is 2 color, back is 1." Sparse deliberately —
   * a location with no entry uses the order-level value, so a customer who
   * never opens this pays exactly what they always did, and a payload
   * written before the field existed still prices correctly.
   */
  inkColorsByLocation: {} as Record<string, string>,
  /** Placements the customer turned the white base off for (lib/white-base.ts). */
  whiteBaseOff: [] as string[],
  /**
   * Screen printing or DTF transfers (lib/dtf.ts). One method for the whole
   * quote, like the artwork. DTF asks for a size per placement instead of an
   * ink count; a placement with no entry in `dtfSizes` prints at its usual
   * size.
   */
  printMethod: "screen" as PrintMethod,
  dtfSizes: {} as Record<string, DtfSize>,
  /**
   * Ink colours swapped part way through the run, so some shirts print in a
   * different ink. Screen printing only; $30 each (apparelPricingConfig).
   */
  inkChanges: 0,
  /** Different pieces of art across the placements; null is one each. */
  dtfImages: null as number | null,
  /** The shop has printed this design as DTF before: no setup. */
  dtfRepeatDesign: false,
  /** The stitch band a hat is priced in (lib/embroidery.ts). */
  embroideryStitches: DEFAULT_STITCHES,
  /** The shop has stitched this design before: no digitizing. */
  embroideryRepeatDesign: false,
  sizeBreakdown: "",
  /**
   * The customer needs something outside the simple menu (a different garment,
   * another print location, embroidery, hats…). Turns the whole submission into
   * a "NEED TO QUOTE" special order instead of an online estimate.
   */
  specialOrder: false,
  specialOrderNotes: "",
  /**
   * The customer is on "Is there something you didn't see?"
   * (lib/garment-request.ts): garments named or described, no configurator,
   * an estimate from the shop first. `specialOrder` is on with it, which is
   * what keeps any price and payment link off the order.
   */
  quoteFirst: false,
  /** Garments they picked from the search or a quoted-first card. */
  requestedGarments: [] as RequestedGarment[],
  /**
   * A flat-rate offer the customer chose from the apparel section — today
   * only "hoodie-50", the 50 Hoodie Special (lib/hoodie-special.ts). Empty
   * on every regular quote, which then prices exactly as it always has.
   */
  promo: "",
  /**
   * The special's art tick: the customer says their art prints in 2 colors
   * or fewer per side. Only asked when the artwork reader counts more.
   */
  promoArtConfirmed: false,
};

export type ApparelQuote = typeof defaultApparelQuote;
