import type { ApparelCartQuote } from "./apparel-cart";
import { getInkColorCount } from "./apparel-pricing";
import { isLightGarment } from "./light-garments";

/**
 * BLACK FRIDAY TEE DEALS: a set number of tees, one front print, ONE FIXED
 * PRICE.
 *
 * Gabe, 2026-11-23: "Let's do fifty dollars off twelve t-shirts and a hundred
 * dollars off twenty-four t-shirts. And that's off the full price." Then:
 * "also mention that there's no setup." Later: "Let's offer the 24 deal to
 * any color tee shirt from the Gildan 500[0] series." Earlier the same day:
 * "everything will be canned pricing ... so it'll always be the same price",
 * "They can't add more, they can't add less", and "2 color is strictly 2
 * color. No 3 color no underbase after 1 color images."
 *
 * So each deal is a flat price for exactly its count on one blank. The
 * customer adds artwork, a colour and their sizes; nothing they pick moves
 * the total, and no setup or screen fee is charged on top.
 *
 * ── HOW THE PRICES WERE SET (2026-11-23) ─────────────────────────────────
 * `regularPrice` is the app's own full estimate for the same order: one
 * front print, before sizes (its usual mix, about 15% 2XL/3XL), screens
 * included, from the live S&S price. The deal is that less Gabe's dollars
 * off, per tee rounded DOWN to the cent so the saving is never short of what
 * the card promises.
 *
 *   12 Basic Tees (Gildan 2000), 1 color, white
 *     $83.40 + $72.00 + $25.00 = $180.40, less $50 = $130.40 -> $10.86, $130.32
 *   (Priced on the Gildan 2000; the deal moved to the Gildan 5000 on
 *   2026-11-24 at the same price, per Gabe.)
 *
 * The 24-tee deals are on the Gildan 5000 Heavy Cotton (S&S style 16), any
 * colour. Its S to XL cost the same in every colour; 2XL and 3XL cost less
 * in White and Natural than in the rest, so the blended estimate moves a few
 * cents a shirt with colour. Each deal takes its CHEAPEST colour's regular
 * price, so every colour saves at least the $100 the card promises:
 *
 *   24 tees, 1 color, White   $154.80 + $108.00 + $25.00 = $287.80
 *                             (Ash or Sand $292.60), less $100 = $187.80
 *                             -> $7.82 a tee, $187.68
 *   24 tees, 2 screens, White $154.80 + $159.60 + $50.00 = $364.40
 *                             (any dark colour, 1 color + underbase, $369.20),
 *                             less $100 = $264.40 -> $11.01 a tee, $264.24
 *
 * A dark tee needs the white underbase, which counts as a colour (Gabe,
 * 2026-11-21), so 1-colour art on a dark tee is two screens. The 24-tee
 * 1-colour deal is light tees only; on the 24-tee 2-color deal a dark tee
 * takes 1-colour art. The 12-tee deal is 1-colour art on ANY tee: Gabe,
 * 2026-11-28, "Same price, all colors", so its dark tees get the underbase
 * at the same $130.32 and the 24-piece two-colour minimum does not apply.
 *
 * ── THE REGULAR PRICES SINCE 2026-12-29 ──────────────────────────────────
 * The app's own prices changed that day (lib/apparel-pricing-config.ts: a new
 * printing matrix, and the blank at cost x 1.5), so `regularPrice` was worked
 * out again, on the same White Gildan 5000 and this time with the 3% the app
 * charges. The DEAL prices are Gabe's and did not move:
 *
 *   12 tees, 1 color    $48.00 + $122.40 + $25.75 = $196.15   (was $180.40)
 *   24 tees, 1 color    $96.00 + $194.16 + $25.75 = $315.91   (was $287.80)
 *   24 tees, 2 screens  $96.00 + $212.16 + $51.50 = $359.66   (was $364.40)
 *
 * The last one then saved $95.42, not $100, so nothing says "$100 off" any
 * more: the shop's note works the saving out. The blank is the November
 * supplier price ($4.00 a tee at x 1.5 with the 3%); S&S was refusing the
 * app's login on the 29th, so it could not be read again. tests/tee-deal.test.ts
 * reworks all three from the matrix, so a change there shows up here.
 *
 * Later the same day the blank moved to SanMar's regular price
 * (lib/garment-price-list.ts), and these were worked out again the same way
 * on the same White Gildan 5000: $205.15, $333.91 and $377.66.
 *
 * 2027-01-01: the screen in each is a flat $25, without the 3% (lib/retail.ts),
 * so they read $204.40, $333.16 and $376.16. The deal prices did not move.
 * 2027-01-02: tees got a print price list of their own, so the same three orders
 * read $205.00, $277.00 and $316.16. The deal prices did not move.
 *
 * Change a price here and nowhere else; tests/tee-deal.test.ts pins them.
 * Apparel is a quote the shop confirms before invoicing (AGENTS.md).
 */
/**
 * ARE THE THREE TEE DEALS RUNNING? Gabe, 2027-01-02: "End them in the test."
 *
 * Off: no card, strip, offer or add-on shows one, a tee order is priced off the
 * tees' list, an old link opens the ordinary tee order (START_ALIASES in
 * lib/products.tsx), and the quote endpoint refuses a deal price sent by a tab
 * that was already open. The rules and prices below stay, and their tests turn
 * this on to check them.
 */
export const TEE_DEAL_SWITCH = { open: false };

/** Sizes the flat price covers. */
export const TEE_DEAL_SIZES = ["S", "M", "L", "XL", "2XL", "3XL"] as const;
/** One front print. The chart's front placements (lib/print-placements.ts). */
export const TEE_DEAL_FRONTS = ["Left Chest", "Center Chest", "Front", "Oversize Front"];

/**
 * Gildan 5000 Heavy Cotton (S&S style 16), the blank for all three deals.
 * The 12-tee deal began on the Gildan 2000 Basic Tee; Gabe, 2026-11-24:
 * "Gildan 5000 for both." Its price was left as set.
 */
const HEAVY_COTTON_TEE = { style: "16", garment: "Heavy Cotton Tee", blank: "Gildan 5000" } as const;

export const TEE_DEALS = [
  {
    id: "tees-12-1c",
    name: "12 Tees, 1-Color Front",
    // Gabe, 2026-11-24: "Gildan 5000 for both." The price stays as set.
    ...HEAVY_COTTON_TEE,
    /** Exactly this many. */
    quantity: 12,
    /** Per tee. quantity x this is the whole price. */
    unitPrice: 10.86,
    /** The app's full price for the same order, setup included. */
    regularPrice: 205,
    /** Ink colours the art may print in. */
    maxInks: 1,
    /**
     * Screens on press, white underbase included. Gabe, 2026-11-28: "Same
     * price, all colors" for the 12-tee deal, so a dark tee's underbase is
     * the second screen, at no charge and with no 24-piece minimum.
     */
    maxScreens: 2,
  },
  {
    id: "tees-24-1c",
    name: "24 Tees, 1-Color Front",
    ...HEAVY_COTTON_TEE,
    quantity: 24,
    unitPrice: 7.82,
    regularPrice: 277,
    maxInks: 1,
    maxScreens: 1,
  },
  {
    id: "tees-24-2c",
    name: "24 Tees, 2-Color Front",
    ...HEAVY_COTTON_TEE,
    quantity: 24,
    unitPrice: 11.01,
    regularPrice: 316.16,
    maxInks: 2,
    maxScreens: 2,
  },
] as const;


export type TeeDealId = (typeof TEE_DEALS)[number]["id"];
export type TeeDeal = (typeof TEE_DEALS)[number];

/** The tee deals a customer can have today. */
export function openTeeDeals(): readonly TeeDeal[] {
  return TEE_DEAL_SWITCH.open ? TEE_DEALS : [];
}

/** The running deal this order is on. Null on a regular order. */
export function teeDealFor(promo: unknown): TeeDeal | null {
  return openTeeDeals().find((deal) => deal.id === promo) ?? null;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** The deal's whole price: its count x the per-tee price. */
export function teeDealTotal(deal: TeeDeal): number {
  return round2(deal.unitPrice * deal.quantity);
}

/**
 * The deal's quote, in the shape every apparel surface already reads: one
 * garment line, the count x the flat price, and nothing else. Printing, screens,
 * underbase and rush are zero because the price includes or waives them,
 * so Printavo writes one row and the total never moves.
 */
export function quoteTeeDeal(
  deal: TeeDeal,
  input: { colorName: string; sizeBreakdown: string }
): ApparelCartQuote {
  const quantity = deal.quantity;
  const total = teeDealTotal(deal);
  return {
    lines: [
      {
        id: "line-1",
        garmentLabel: `${deal.name} - ${deal.garment}`,
        colorName: input.colorName,
        catalogStyle: deal.style,
        garmentUnitPrice: deal.unitPrice,
        garmentTotal: total,
        quantity,
        sizeBreakdown: input.sizeBreakdown,
      },
    ],
    garmentRow: null,
    quantity,
    garmentTotal: total,
    garmentUnitPrice: deal.unitPrice,
    underbaseFeePerPiece: 0,
    printUnitPrice: 0,
    printTotal: 0,
    setupTotal: 0,
    total,
    unitPrice: deal.unitPrice,
    inkColorCount: deal.maxInks,
    colorsByLocation: [deal.maxScreens],
    locationCount: 1,
    printTierQuantity: quantity,
    rushFee: 0,
  };
}

const sizeName = (entry: string) => entry.split("-")[0].trim().toUpperCase();
const sizeCount = (entry: string) => Number(entry.split("-")[1]) || 0;

/** "M-12, L-12" read into its sizes and the total. */
function readSizes(breakdown: string): { sizes: string[]; total: number } {
  const entries = (breakdown || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return {
    sizes: entries.map(sizeName),
    total: entries.reduce((sum, e) => sum + sizeCount(e), 0),
  };
}

/**
 * Why a quote does not fit the deal, in words for the customer, or null.
 * The same rules for the form and for the quote endpoint.
 */
export function teeDealProblem(
  deal: TeeDeal,
  input: {
    catalogStyle?: string;
    garmentColor: string;
    printLocations: string[];
    inkColors: string;
    inkColorsByLocation?: Record<string, string>;
    /** "M-12, L-12": the sizes ARE the quantity, and must make the deal's count. */
    sizeBreakdown: string;
    /** Added garments on the quote. The deal is one tee. */
    extraLines?: number;
  }
): string | null {
  if (input.catalogStyle !== deal.style) {
    return `The deal is on the ${deal.garment}. Pick the ${deal.garment}, or use a regular quote.`;
  }
  if ((input.extraLines ?? 0) > 0) {
    return "The deal is one tee style. Remove the added garment, or use a regular quote.";
  }

  const dark = !isLightGarment(input.garmentColor);
  if (dark && deal.maxScreens < 2) {
    return `The 1-color deal is for light tees (white, off-white, Ash, Natural or Sand). A dark tee needs a white underbase, so pick the 2-color deal for it.`;
  }

  if (input.printLocations.length !== 1 || !TEE_DEAL_FRONTS.includes(input.printLocations[0])) {
    return "The deal is one print on the front. Pick one front placement.";
  }

  const inkText = input.inkColorsByLocation?.[input.printLocations[0]] || input.inkColors;
  const inks = getInkColorCount(inkText);
  if (!/^\d/.test(inkText) || inks > deal.maxInks) {
    return `The ${deal.name} deal prints ${deal.maxInks === 1 ? "1 color" : "up to 2 colors"}.`;
  }
  if (inks + (dark ? 1 : 0) > deal.maxScreens) {
    return `On a dark tee the white underbase counts as a color, so the 2-color deal takes 1-color art. Pick a light tee (white, off-white, Ash, Natural or Sand), or use a regular quote.`;
  }

  const { sizes, total } = readSizes(input.sizeBreakdown);
  const outside = sizes.filter((s) => !(TEE_DEAL_SIZES as readonly string[]).includes(s));
  if (outside.length > 0) {
    return `The deal covers sizes ${TEE_DEAL_SIZES[0]} to ${TEE_DEAL_SIZES[TEE_DEAL_SIZES.length - 1]}. Remove ${outside.join(", ")}.`;
  }
  const want = deal.quantity;
  if (total !== want) {
    return total === 0
      ? `Enter your sizes. They need to add up to exactly ${want} tees.`
      : `Your sizes add up to ${total}. The deal is exactly ${want} tees, so ${
          total < want ? `add ${want - total}` : `take off ${total - want}`
        }.`;
  }

  return null;
}

/** The line the shop reads beside the figure. */
export function teeDealNote(deal: TeeDeal): string {
  return `Black Friday deal, ${deal.name}: exactly ${deal.quantity} ${deal.garment}s (${deal.blank}), sizes ${TEE_DEAL_SIZES[0]}-${
    TEE_DEAL_SIZES[TEE_DEAL_SIZES.length - 1]
  }, one front print, flat $${deal.unitPrice.toFixed(2)} a tee ($${teeDealTotal(deal).toFixed(
    2
  )}, $${(deal.regularPrice - teeDealTotal(deal)).toFixed(2)} off the regular $${deal.regularPrice.toFixed(2)}), printing included, no setup fee. ${
    deal.maxInks === 1 && deal.maxScreens === 2 ? "1-color art on any tee color; a dark tee gets the white underbase at no charge. " : ""
  }Never more than ${deal.maxScreens} screen${deal.maxScreens === 1 ? "" : "s"}, underbase included.`;
}

/**
 * The quote endpoint's check of a submitted tee deal (app/api/quote). The
 * browser enforces all of this; a request that skipped the form still cannot
 * carry the deal on a quote it does not fit, or at another price.
 */
export function teeDealSubmissionProblem(
  product: Record<string, unknown>,
  pricing: Record<string, unknown> | undefined
): string | null {
  const deal = teeDealFor(product.promo);
  if (!deal) {
    const ended = TEE_DEALS.find((d) => d.id === product.promo || d.id === pricing?.promo);
    return ended
      ? `The ${ended.name} deal has ended. Please refresh the page to see the price for your tees.`
      : null;
  }

  const supplier = (product.supplier ?? {}) as Record<string, unknown>;
  if (Number(product.quantity) !== deal.quantity) {
    return `The ${deal.name} deal is exactly ${deal.quantity} tees.`;
  }
  const problem = teeDealProblem(deal, {
    catalogStyle: String(supplier.catalogStyle ?? ""),
    garmentColor: String(product.garmentColor ?? ""),
    printLocations: Array.isArray(product.printLocations) ? product.printLocations.map(String) : [],
    inkColors: String(product.inkColors ?? ""),
    sizeBreakdown: String(product.sizeBreakdown ?? ""),
    extraLines: str(product.garmentLines) ? 1 : 0,
  });
  if (problem) return problem;

  if (
    !pricing ||
    String(pricing.promo ?? "") !== deal.id ||
    Number(pricing.unitPrice) !== deal.unitPrice ||
    Math.abs(Number(pricing.total) - teeDealTotal(deal)) > 0.005
  ) {
    return `The ${deal.name} price did not match the deal. Please refresh and try again.`;
  }
  return null;
}

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}
