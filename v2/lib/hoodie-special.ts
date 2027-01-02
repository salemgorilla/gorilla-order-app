import type { ApparelCartQuote } from "./apparel-cart";
import { isLightGarment } from "./light-garments";

/**
 * THE 50 HOODIE SPECIAL — a flat-rate offer inside the apparel flow.
 *
 * Gabe, 2026-11-23: "Can we add a button in the apparel section, for the 50
 * hoody special? It should be a flat fee, nothing will change the end price
 * as it's a fixed rate. They can upload art, add sizes and as long as it's 2
 * colors or under, there should be 2 pricing outcomes."
 *
 * The offer itself is the one he has been running since 17 Nov (his own
 * art email, the 19 Nov blast and the pitches): 50 printed hoodies, one
 * price for a front print and one for front and back, XS to 5XL, up to 2
 * ink colours per side, setup included. It was $27 and $33 until 2026-12-29,
 * when the regular garment prices fell (lib/apparel-pricing-config.ts) and
 * passed under it. Gabe, that day: "Can we rework the special to adjust to
 * these new prices?", then yes to $21 and $28. The regular hoodie prices fell
 * again in the 2027-01-02 draft, and front and back went to $23 with them
 * (Gabe, asked about $23: "I can reprint it", his sign). Draft only: the live
 * special is still $28.
 *
 * Gabe, 2026-11-23, two more rules, both hard:
 * - "use cutter and buck blank" / "Cutter and Buck is the only option for
 *   the 50 hoodie." ONE blank, no picker: the Clique Stockholm Pullover
 *   Hoodie, Cutter & Buck style MQK00107, the hoodie he already buys from
 *   them (his 14 Oct order, MQK00107BL). It is bought from Cutter & Buck
 *   direct, NOT from S&S, so the S&S catalogue is never asked about it.
 * - "there's the limit of two colors printing, so there's no breaking that
 *   rule." Two inks per printed side, one front print and at most one back
 *   print, checked here, in the form, and again by the quote endpoint.
 *
 * ── WHY THIS IS NOT THE MATRIX ─────────────────────────────────────────────
 * The regular apparel engine (lib/apparel-cart.ts) prices garments from S&S,
 * printing from the matrix, screens at $25 a colour, plus underbase and rush.
 * Every one of those is something the special promises NOT to charge. Running
 * the special through that engine and then overriding its answer would leave
 * two prices in one quote; this file is the special's whole price instead,
 * and it returns the same ApparelCartQuote shape so every surface that reads
 * an apparel quote (summary, review, shop email, Printavo rows) keeps
 * working without learning a new one.
 *
 * Nothing about the regular flow changes: its minimums, colour order and
 * placements are untouched, and this file is only read when the customer has
 * pressed the special's button.
 *
 * ── THE NUMBERS ARE GABE'S ─────────────────────────────────────────────────
 * Change them here and nowhere else. tests/hoodie-special.test.ts pins them.
 */
export const HOODIE_SPECIAL = {
  /** Stored on the quote and shown to the shop. */
  id: "hoodie-50" as const,
  name: "50 Hoodie Special",
  /** Per piece, front print only. */
  frontPrice: 21,
  /** Per piece, front and back. */
  frontAndBackPrice: 23,
  /**
   * The small tag on the landing ad and the apparel step's card (Gabe,
   * 2026-12-29: "Maybe on the app it could also say like new price drop").
   * Empty takes it off both. On the special only: some regular orders went
   * UP on the same day, so it must never sit beside a regular price.
   */
  priceDropTag: "New price drop",
  /**
   * What a customer saves by paying with bank transfer, check or cash: 3% off
   * the flat price (Gabe, 2026-12-28 and 12-29). See lib/pay-in-person.ts.
   */
  payLessFraction: 0.03,
  /**
   * The fewest pieces the special takes. "50 printed hoodies" — read as a
   * floor, not an exact pack: a customer who needs 60 pays the same flat
   * rate per piece rather than being pushed onto a dearer regular quote.
   * The shop confirms every apparel estimate before invoicing, so a very
   * large special order is still Gabe's to accept.
   */
  minPieces: 50,
  /**
   * The first count at which the regular price for the same hoodies is LOWER
   * than the special, by how many screens the job burns (underbase included).
   *
   * The regular price keeps falling as the run grows and the special does not,
   * so a flat price sold as a deal turns into the dearer one. From these counts
   * the special steps aside and says so. One kind of order never gets it: a
   * 1-colour front on White or Ash is lower at the regular price from 50, the
   * special's own first count.
   *
   * Worked out from the real engine, by card, and held to it by
   * tests/hoodie-special-vs-regular.test.ts: change a price and that fails
   * with the new counts. Null lets the special run at any size again.
   */
  regularIsLowerFrom: {
    front: { 1: 50, 2: 65, 3: 102 },
    frontAndBack: { 2: 66, 3: 82, 4: 118, 5: 127, 6: 136 },
  } as Record<"front" | "frontAndBack", Record<number, number>> | null,
  /** Up to this many ink colours on EACH printed side. */
  maxInksPerSide: 2,
  /**
   * The last day the button is offered, in the shop's own time zone, or null
   * for no end date.
   *
   * It was "2026-12-01" ("order by December 1st"). Gabe, 2026-12-01: "The
   * special does not end today, the deadline for Xmas delivery ends today",
   * so there is no end date now, and the answer to "when will I get it" is
   * the turnaround below instead of a cut-off. Give it a date again, in
   * YYYY-MM-DD, and the button goes from the day after.
   */
  lastDay: null as string | null,
  /**
   * What the customer is told about timing (Gabe, 2026-12-01: "Just let
   * people know that it is a 2/3 week turnaround"). The date picker's own
   * floor for apparel is 14 business days (lib/turnaround.ts), which sits
   * inside this.
   */
  turnaround: "2 to 3 weeks",
  /**
   * THE ONLY BLANK. Cutter & Buck's style number, used for the placement
   * sizes and the shop's supplier block, never for price, and never sent
   * to S&S (Cutter & Buck sells it direct). Gabe, 2026-11-23: "Cutter and
   * Buck is the only option for the 50 hoodie."
   */
  catalogStyle: "MQK00107",
  supplier: "Cutter & Buck",
  supplierProductName: "Clique Stockholm Pullover Hoodie (Cutter & Buck MQK00107)",
  garmentLabel: "Stockholm Pullover Hoodie",
  /**
   * The eight colours on the special's art, under the Stockholm's own
   * colour names, so the shop orders the right blank. Most-ordered first
   * (Gabe, 2026-11-21). Hex values are garment colours for the swatch,
   * not UI tokens.
   */
  colors: [
    { name: "Black", hex: "#111111" },
    { name: "Dark Navy", hex: "#0c1c47" },
    { name: "Grey Melange", hex: "#9a9fa3" },
    { name: "Anthracite Melange", hex: "#4a4a4f" },
    { name: "Ash", hex: "#d9d9d9" },
    { name: "White", hex: "#f4f4f2" },
    { name: "Royal Blue", hex: "#1f4fa0" },
    { name: "Red", hex: "#c62f2f" },
  ],
  /** One price across every size. */
  sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"],
  /**
   * Where the front and back prints can go on a pullover hoodie — the
   * chart's own placements (lib/print-placements.ts), so the sizes shown
   * are the shop's. The price does not depend on which.
   */
  frontPlacements: ["Front", "Center Chest", "Left Chest"],
  backPlacements: ["Back", "Upper Back"],
  /**
   * The special's own size words, where they are not the regular form's. Its
   * one price covers a back up to 14" wide, as it always has: there is no
   * oversize back to hand over to (Gabe, 2027-01-01, kept the special as it is).
   */
  placementSizes: {
    Back: 'Full back, 10–14" wide, below the hood',
    "Upper Back": '10–14" wide, below the hood',
  } as Record<string, string>,
};

/** True for a catalogue style that is bought direct, not from S&S. */
export function isDirectCatalogStyle(style: string): boolean {
  return style === HOODIE_SPECIAL.catalogStyle;
}

export type HoodieSpecialSides = "front" | "frontAndBack";

/**
 * THE SPECIAL'S OWN HOODIE PHOTOS, for the instant mockup (Gabe, 2026-11-30:
 * "include the hoody images for an instant mock up", "front and back for each
 * color", "without model").
 *
 * Cutter & Buck's product photographs of the Stockholm Pullover Hoodie
 * (MQK00107) on a mannequin, no model, from their dealer image library
 * (cbcorporate.com/ImageLibrary/MQK00107BL): one front and one back per
 * colour, 1000x1250 like the S&S photos the zones are measured on, saved in
 * public/hoodie-special/ so the compositor draws them from our own origin
 * (a cross-origin canvas source would taint and the mockup would never
 * appear). The slug is the file name; the C&B colour code it came from is in
 * the comment beside it.
 */
const HOODIE_SPECIAL_PHOTO_SLUGS: Record<string, string> = {
  Black: "black", // BL
  "Dark Navy": "dark-navy", // DN
  "Grey Melange": "grey-melange", // GMG
  "Anthracite Melange": "anthracite-melange", // ANM
  Ash: "ash", // ASH
  White: "white", // WH
  "Royal Blue": "royal-blue", // RYB
  Red: "red", // RD
};

/** The front and back photograph of a special colour, or null for any other. */
export function hoodieSpecialPhotos(
  colorName: string | null | undefined
): { front: string; back: string } | null {
  const slug = HOODIE_SPECIAL_PHOTO_SLUGS[String(colorName ?? "")];

  return slug
    ? {
        front: `/hoodie-special/${slug}-front.jpg`,
        back: `/hoodie-special/${slug}-back.jpg`,
      }
    : null;
}

/** Today's date in Salem, as YYYY-MM-DD. The offer ends on the shop's clock. */
export function shopTodayIso(now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Is the special still on offer? Through the whole of its last day. */
export function isHoodieSpecialOpen(today: string = shopTodayIso()): boolean {
  return HOODIE_SPECIAL.lastDay === null || today <= HOODIE_SPECIAL.lastDay;
}

/** The turnaround sentence, once, for the screen and the quote. */
export function hoodieSpecialTurnaroundNote(): string {
  return `Turnaround is ${HOODIE_SPECIAL.turnaround}.`;
}

/** Which of the two prices a set of print locations gets. */
export function hoodieSpecialSides(printLocations: string[]): HoodieSpecialSides {
  return printLocations.some((location) =>
    HOODIE_SPECIAL.backPlacements.includes(location)
  )
    ? "frontAndBack"
    : "front";
}

export function hoodieSpecialUnitPrice(printLocations: string[]): number {
  return hoodieSpecialSides(printLocations) === "frontAndBack"
    ? HOODIE_SPECIAL.frontAndBackPrice
    : HOODIE_SPECIAL.frontPrice;
}

/**
 * Is the regular price lower than the special for this order? The count, the
 * sides, and how many screens they burn; nothing else moves either price.
 */
export function regularBeatsHoodieSpecial(input: {
  quantity: number;
  colorName: string;
  printLocations: string[];
  /** Ink colours at each location, underbase NOT counted, in order. */
  inks: number[];
}): boolean {
  if (!HOODIE_SPECIAL.regularIsLowerFrom) return false;

  const underbase = isLightGarment(input.colorName) ? 0 : 1;
  const screens = input.inks.reduce((sum, ink) => sum + ink + underbase, 0);
  const from =
    HOODIE_SPECIAL.regularIsLowerFrom[hoodieSpecialSides(input.printLocations)][screens];

  return from !== undefined && input.quantity >= from;
}

/** What the customer is told when it is. */
export function regularIsLowerMessage(quantity: number): string {
  return `At ${quantity} hoodies our regular price is lower than the special. Switch to a regular quote to get it.`;
}

/** "1 color" / "2 colors" → 1 / 2. Anything else reads as more than the cap. */
function inkCount(inkColors: string | undefined): number {
  const match = /^(\d+)/.exec(inkColors || "");
  return match ? Number(match[1]) : Number.POSITIVE_INFINITY;
}

/** The same question, from the builder's own choices. */
export function regularIsLowerForChoices(input: {
  quantity: number;
  colorName: string;
  printLocations: string[];
  inkColors: string;
  inkColorsByLocation?: Record<string, string>;
}): boolean {
  return regularBeatsHoodieSpecial({
    quantity: input.quantity,
    colorName: input.colorName,
    printLocations: input.printLocations,
    inks: input.printLocations.map((location) =>
      inkCount(input.inkColorsByLocation?.[location] || input.inkColors)
    ),
  });
}

/** The ink options the special offers on each side. */
export const HOODIE_SPECIAL_INK_OPTIONS = ["1 color", "2 colors"];

/** Clamp any ink choice to what the special covers. */
export function clampHoodieSpecialInk(inkColors: string | undefined): string {
  return inkCount(inkColors) <= 1 ? "1 color" : "2 colors";
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * The special's quote, in the shape every apparel surface already reads.
 *
 * One garment line at the flat per-piece price, and NOTHING else: printing,
 * screens, underbase and rush are all zero because the special includes or
 * waives them. lib/printavo.ts only writes the printing and setup rows when
 * they are above zero, so the invoice is one row, N × the flat price,
 * and adds up to the screen to the cent with no division anywhere.
 */
export function quoteHoodieSpecial(input: {
  quantity: number;
  colorName: string;
  printLocations: string[];
  sizeBreakdown: string;
}): ApparelCartQuote {
  const quantity = Math.max(0, Math.floor(input.quantity || 0));
  const unit = hoodieSpecialUnitPrice(input.printLocations);
  const total = round2(unit * quantity);
  const locationCount = Math.max(1, input.printLocations.length);

  return {
    lines:
      quantity > 0
        ? [
            {
              id: "line-1",
              garmentLabel: hoodieSpecialLineLabel(input.printLocations),
              colorName: input.colorName,
              catalogStyle: HOODIE_SPECIAL.catalogStyle,
              garmentUnitPrice: unit,
              garmentTotal: total,
              quantity,
              sizeBreakdown: input.sizeBreakdown,
            },
          ]
        : [],
    garmentRow: null,
    quantity,
    garmentTotal: total,
    garmentUnitPrice: quantity > 0 ? unit : 0,
    underbaseFeePerPiece: 0,
    printUnitPrice: 0,
    printTotal: 0,
    setupTotal: 0,
    total,
    unitPrice: quantity > 0 ? unit : 0,
    inkColorCount: 0,
    colorsByLocation: [],
    locationCount,
    printTierQuantity: quantity,
    // Always present and always zero: a rush date does not change the
    // special's price. The date rules themselves still apply.
    rushFee: 0,
  };
}

/**
 * ONE FILE, BOTH SIDES (Gabe, 2026-11-30): "if they only upload one image yet
 * are ordering front and back, we can assume the one image will be printed on
 * both the front and the back respectively."
 *
 * The apparel flow takes one artwork file and draws it at every placement
 * (components/preview/ApparelPreview.tsx), so this is what the app already
 * does. It is said out loud, on the screen and to the shop, so a
 * front-and-back order with one file is never a question at the press: the
 * shop prints that file on both sides, and anything different goes in the
 * notes and is settled on the proof.
 */
export function hoodieSpecialArtRule(
  printLocations: string[],
  hasBackFile = false
): string | null {
  if (hoodieSpecialSides(printLocations) !== "frontAndBack") return null;

  return hasBackFile
    ? "Your front file prints on the front and your back file on the back."
    : "For a different back design, add a separate back file on the Artwork step. With one file, it prints on both the front and the back.";
}

/** The same rule, as the shop reads it. */
export function hoodieSpecialShopArtLine(
  printLocations: string[],
  backFileName?: string
): string | null {
  if (hoodieSpecialSides(printLocations) !== "frontAndBack") return null;

  return backFileName
    ? `ART: two files. The FRONT file goes on the front, "${backFileName}" goes on the BACK. Confirm on the proof.`
    : "ART: one file uploaded. Print it on BOTH the front and the back unless the customer's notes say otherwise. Confirm on the proof.";
}

/** What the garment line is called on the invoice and in the shop email. */
export function hoodieSpecialLineLabel(printLocations: string[]): string {
  return hoodieSpecialSides(printLocations) === "frontAndBack"
    ? `${HOODIE_SPECIAL.name} - ${HOODIE_SPECIAL.garmentLabel}, front and back print`
    : `${HOODIE_SPECIAL.name} - ${HOODIE_SPECIAL.garmentLabel}, front print`;
}

/** The sentence the shop reads to know what the figure stood on. */
export function hoodieSpecialNote(printLocations: string[]): string {
  const unit = hoodieSpecialUnitPrice(printLocations);
  const sides =
    hoodieSpecialSides(printLocations) === "frontAndBack"
      ? "front and back"
      : "front only";

  return `${HOODIE_SPECIAL.name}: flat $${unit.toFixed(
    2
  )} per hoodie (${sides}), any size XS-5XL, on the ${
    HOODIE_SPECIAL.supplier
  } ${HOODIE_SPECIAL.garmentLabel} only, setup included. ${hoodieSpecialInkRule()} ${hoodieSpecialTurnaroundNote()} Final pricing reviewed by Gorilla Printing.`;
}

/**
 * The hard rule, as the shop reads it. The white underbase a dark hoodie
 * takes is part of the print, not one of the customer's two inks: the
 * special is sold as "up to 2 ink colors per side" on all eight colours,
 * seven of which are dark.
 */
export function hoodieSpecialInkRule(): string {
  return `HARD LIMIT: ${HOODIE_SPECIAL.maxInksPerSide} ink colors per side, no exceptions (underbase on dark hoodies included).`;
}

/**
 * What stops a special from being submitted. Only the special's own rules:
 * the contact, date and artwork rules are the regular apparel ones and run
 * beside these (lib/validation.ts).
 */
export function hoodieSpecialFieldErrors(input: {
  quantity: number;
  sizeQuantityTotal: number;
  colorName: string;
  printLocations: string[];
  inkColors: string;
  inkColorsByLocation?: Record<string, string>;
  /** What the artwork reader counted, when it has read the file. */
  artworkColorCount?: number | null;
  /** The customer's own tick: "my art prints in 2 colors or fewer a side". */
  artConfirmed?: boolean;
  today?: string;
}): { quantity?: string; printLocations?: string; artwork?: string } {
  const errors: { quantity?: string; printLocations?: string; artwork?: string } = {};

  if (!isHoodieSpecialOpen(input.today)) {
    errors.quantity = `The ${HOODIE_SPECIAL.name} ended ${formatLastDay()}. Switch back to the regular hoodie quote to carry on.`;
    return errors;
  }

  if (!(input.sizeQuantityTotal > 0)) {
    errors.quantity = `Enter your sizes. The special starts at ${HOODIE_SPECIAL.minPieces} hoodies.`;
  } else if (input.sizeQuantityTotal < HOODIE_SPECIAL.minPieces) {
    errors.quantity = `The special starts at ${HOODIE_SPECIAL.minPieces} hoodies. You have ${input.sizeQuantityTotal}, so add ${
      HOODIE_SPECIAL.minPieces - input.sizeQuantityTotal
    } more.`;
  } else if (
    regularIsLowerForChoices({ ...input, quantity: input.sizeQuantityTotal })
  ) {
    errors.quantity = regularIsLowerMessage(input.sizeQuantityTotal);
  }

  const front = input.printLocations.filter((location) =>
    HOODIE_SPECIAL.frontPlacements.includes(location)
  );
  const back = input.printLocations.filter((location) =>
    HOODIE_SPECIAL.backPlacements.includes(location)
  );
  const others = input.printLocations.filter(
    (location) =>
      !HOODIE_SPECIAL.frontPlacements.includes(location) &&
      !HOODIE_SPECIAL.backPlacements.includes(location)
  );
  // One front print and at most one back print: two prints on one side
  // would be four inks on that side.
  if (front.length !== 1 || back.length > 1 || others.length > 0) {
    errors.printLocations = "Choose where the front print goes.";
  } else if (
    !HOODIE_SPECIAL.colors.some((color) => color.name === input.colorName)
  ) {
    // Unreachable from the form (the colour is only ever picked from the
    // special's own list), but a quote must never name a blank the special
    // does not offer. Filed under the print question: there is no colour
    // field key, and this group sits directly under the swatches.
    errors.printLocations = "Pick one of the special's hoodie colors.";
  }

  const overCap = input.printLocations.some(
    (location) =>
      inkCount(input.inkColorsByLocation?.[location] || input.inkColors) >
      HOODIE_SPECIAL.maxInksPerSide
  );
  if (overCap) {
    errors.printLocations = `The special covers up to ${HOODIE_SPECIAL.maxInksPerSide} ink colors per side.`;
  }

  // The reader's count is an estimate (a background or soft edges read as
  // extra colours), so it cannot refuse the art by itself. It can refuse to
  // let a busy file through unexamined: the customer says, with their own
  // tick, that it prints in two a side, or takes a regular quote.
  if (
    typeof input.artworkColorCount === "number" &&
    input.artworkColorCount > HOODIE_SPECIAL.maxInksPerSide &&
    !input.artConfirmed
  ) {
    errors.artwork = `Your art reads as about ${input.artworkColorCount} colors. The special prints ${HOODIE_SPECIAL.maxInksPerSide} colors per side at most. Confirm your art is ${HOODIE_SPECIAL.maxInksPerSide} colors per side, or use a regular quote.`;
  }

  return errors;
}

/** "December 1" — for customer copy. Empty when there is no end date. */
export function formatLastDay(): string {
  if (HOODIE_SPECIAL.lastDay === null) return "";

  const [year, month, day] = HOODIE_SPECIAL.lastDay.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

/**
 * The quote endpoint's own check of a submitted special (app/api/quote).
 * The browser enforces all of this; a request that did not come through the
 * form still cannot carry a third ink, a second print on one side, another
 * colour, or a price other than the flat one. Returns the reason, or null.
 */
export function hoodieSpecialSubmissionProblem(
  product: Record<string, unknown>,
  pricing: Record<string, unknown> | undefined
): string | null {
  const printLocations = Array.isArray(product.printLocations)
    ? product.printLocations.map(String)
    : [];
  const front = printLocations.filter((l) => HOODIE_SPECIAL.frontPlacements.includes(l));
  const back = printLocations.filter((l) => HOODIE_SPECIAL.backPlacements.includes(l));
  if (
    front.length !== 1 ||
    back.length > 1 ||
    front.length + back.length !== printLocations.length
  ) {
    return `The ${HOODIE_SPECIAL.name} prints one front and at most one back.`;
  }

  // "2 colors" or "Front 2 colors · Back 1 color": every count must be 1 or 2.
  const inkText = String(product.inkColors ?? "");
  const counts = [...inkText.matchAll(/(\d+)\s*colou?rs?/gi)].map((m) => Number(m[1]));
  if (
    counts.length === 0 ||
    /full|not sure|\+/i.test(inkText) ||
    counts.some((n) => n < 1 || n > HOODIE_SPECIAL.maxInksPerSide)
  ) {
    return `The ${HOODIE_SPECIAL.name} covers up to ${HOODIE_SPECIAL.maxInksPerSide} ink colors per side.`;
  }

  if (!HOODIE_SPECIAL.colors.some((c) => c.name === String(product.garmentColor ?? ""))) {
    return `The ${HOODIE_SPECIAL.name} comes in its own eight hoodie colors only.`;
  }

  const quantity = Number(product.quantity);
  if (!(quantity >= HOODIE_SPECIAL.minPieces)) {
    return `The ${HOODIE_SPECIAL.name} starts at ${HOODIE_SPECIAL.minPieces} hoodies.`;
  }

  // One count said once means every side; otherwise they are in order.
  const inks = printLocations.map((_, index) => counts[index] ?? counts[0]);
  if (
    regularBeatsHoodieSpecial({
      quantity,
      colorName: String(product.garmentColor),
      printLocations,
      inks,
    })
  ) {
    return regularIsLowerMessage(quantity);
  }

  const unit = hoodieSpecialUnitPrice(printLocations);
  if (
    !pricing ||
    Number(pricing.unitPrice) !== unit ||
    Math.abs(Number(pricing.total) - unit * quantity) > 0.005
  ) {
    return `The ${HOODIE_SPECIAL.name} price did not match the flat rate. Please refresh and try again.`;
  }

  return null;
}
