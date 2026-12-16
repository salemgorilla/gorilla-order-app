/**
 * PAPER PROOF GEOMETRY — the numbers the on-screen guides are drawn from.
 *
 * Gabe, 2026-12-16: we draw OUR OWN guides, from numbers. Nobody's template
 * image is shown, copied or shipped, and no file name from any template is
 * kept here. A dimension is a fact; a drawing is somebody's work.
 *
 * ── WHERE THE NUMBERS COME FROM ───────────────────────────────────────────
 * Measured on 44 flat-product template sheets (2026-12-16), every one checked
 * against the size printed on its own sheet:
 *
 *   - the sheet is the finished size plus 1/16 inch on every side (a business
 *     card sheet is 3.625 x 2.125);
 *   - the safe line sits 1/16 inch inside the cut line (Gabe: "safe area is
 *     1/16 inch inside the cut line, follow the template", no 1/8 tier);
 *   - the worst error against any drawn line was 0.011 inch.
 *
 * Only plain rectangles are here: business cards, rack cards (two sizes) and
 * postcards. Folds, die cuts, rounded corners and every other product are
 * not drawn, and `paperProofGeometry` returns null for them — absence IS the
 * fallback, so there is no flag to forget. Those products keep showing the
 * plain "your request" preview.
 *
 * ── WIDE AND TALL ─────────────────────────────────────────────────────────
 * A tall card is the same product at the same price as a wide one (Gabe), so
 * orientation is a drawing choice and never a product. `layout` follows the
 * customer's art when there is art, and otherwise the product's own default:
 * business cards and postcards wide, rack cards tall.
 *
 * Nothing here is money. No price, no fee, no rate, and no word about who
 * prints the job.
 */

import { DOUBLE_SIDED, paperProductById, type PaperProductId, type PaperSpec } from "./paper";

/** Extra paper past the cut line, per side. The art must reach it. */
export const PROOF_BLEED_IN = 0.0625;

/** How far inside the cut line text and logos should stay. */
export const PROOF_SAFE_IN = 0.0625;

/** Rounding slack when matching a catalogue size to a measured one. */
const SIZE_MATCH_IN = 0.01;

export type ProofLayout = "wide" | "tall";

export const PROOF_LAYOUTS: readonly ProofLayout[] = ["wide", "tall"];

export function isProofLayout(value: unknown): value is ProofLayout {
  return value === "wide" || value === "tall";
}

type ProofSize = {
  productId: PaperProductId;
  /** Finished size, short side first. Matched to the catalogue as an unordered pair. */
  short: number;
  long: number;
  /** What the drawing starts as when there is no art to follow. */
  defaultLayout: ProofLayout;
};

/**
 * The finished sizes that have measured guides.
 *
 * Each row must equal a catalogue size (lib/paper.ts) as an unordered pair
 * within 0.01 inch; tests/paper-proof-geometry.test.ts walks the catalogue
 * both ways, so a size that is renamed or added there cannot silently lose
 * or gain a proof here.
 */
const PROOF_SIZES: readonly ProofSize[] = [
  { productId: "business-cards", short: 2, long: 3.5, defaultLayout: "wide" },
  { productId: "rack-cards", short: 3.5, long: 8.5, defaultLayout: "tall" },
  { productId: "rack-cards", short: 4, long: 9, defaultLayout: "tall" },
  { productId: "postcards", short: 4, long: 6, defaultLayout: "wide" },
];

export type ProofGeometry = {
  /** The shop's own id for this drawing, built from the spec. Never a file name. */
  templateId: string;
  productId: PaperProductId;
  layout: ProofLayout;
  /** The cut line, in inches, as laid out (wide: width is the long side). */
  trim: { w: number; h: number };
  /** The paper the art lives on: the cut size plus the bleed on every side. */
  sheet: { w: number; h: number };
  bleed: number;
  safe: number;
};

/** `3.5`, `2`, `3.625` — no trailing zeros, no float noise. */
export function formatInches(value: number): string {
  return String(Number(value.toFixed(4)));
}

/** `3.5" x 2"`, the way the catalogue and the spec rows write a size. */
export function describeInches(size: { w: number; h: number }): string {
  return `${formatInches(size.w)}" x ${formatInches(size.h)}"`;
}

/** `3.5 x 2 in`, for sentences and shop lines. */
export function describeInchesPlain(size: { w: number; h: number }): string {
  return `${formatInches(size.w)} x ${formatInches(size.h)} in`;
}

/**
 * A length in sixteenths, the way a print shop says it: 0.0625 is "1/16",
 * 0.125 is "1/8". Customer copy asks for a bleed in these words, so the copy
 * reads the number rather than carrying its own spelling of it.
 */
export function inchFraction(value: number): string {
  const sixteenths = Math.round(value * 16);
  if (sixteenths <= 0) return "0";

  let top = sixteenths;
  let bottom = 16;
  while (top % 2 === 0 && bottom % 2 === 0) {
    top /= 2;
    bottom /= 2;
  }

  return bottom === 1 ? String(top) : `${top}/${bottom}`;
}

function measuredSize(spec: Pick<PaperSpec, "productId" | "size">): ProofSize | null {
  const product = paperProductById(spec.productId);
  const size = product?.sizes.find((entry) => entry.label === spec.size);
  if (!product || !size) return null;

  const short = Math.min(size.widthInches, size.heightInches);
  const long = Math.max(size.widthInches, size.heightInches);

  return (
    PROOF_SIZES.find(
      (row) =>
        row.productId === product.id &&
        Math.abs(row.short - short) <= SIZE_MATCH_IN &&
        Math.abs(row.long - long) <= SIZE_MATCH_IN
    ) ?? null
  );
}

/** Does this spec have guides to draw? (Only stage-one plain rectangles do.) */
export function paperProofSupported(spec: Pick<PaperSpec, "productId" | "size">): boolean {
  return measuredSize(spec) !== null;
}

/** The layout a spec starts as, before any art or choice. Null when unsupported. */
export function paperProofDefaultLayout(
  spec: Pick<PaperSpec, "productId" | "size">
): ProofLayout | null {
  return measuredSize(spec)?.defaultLayout ?? null;
}

/** The drawing for a spec in one layout, or null when the spec has none. */
export function paperProofGeometry(
  spec: Pick<PaperSpec, "productId" | "size">,
  layout: ProofLayout
): ProofGeometry | null {
  const row = measuredSize(spec);
  if (!row) return null;

  const trim =
    layout === "wide" ? { w: row.long, h: row.short } : { w: row.short, h: row.long };
  const sheet = {
    w: trim.w + 2 * PROOF_BLEED_IN,
    h: trim.h + 2 * PROOF_BLEED_IN,
  };

  return {
    templateId: `${row.productId}-${formatInches(trim.w)}x${formatInches(trim.h)}-${layout}`,
    productId: row.productId,
    layout,
    trim,
    sheet,
    bleed: PROOF_BLEED_IN,
    safe: PROOF_SAFE_IN,
  };
}

/**
 * Does the second side print? Only where the customer is offered the choice
 * and chose a printed back: the catalogue stores that as "Double-sided" with
 * a product-specific chip label ("Printed on back"), and a product with one
 * fixed way of printing has no second file to ask for.
 */
export function paperPrintsBack(spec: Pick<PaperSpec, "productId" | "sides">): boolean {
  const product = paperProductById(spec.productId);
  if (!product || product.sidesFixed) return false;
  return spec.sides === DOUBLE_SIDED;
}

/** "business card", "rack card", "postcard": the product in a sentence. */
export function paperProofNoun(productId: PaperProductId): string {
  return (paperProductById(productId)?.singular ?? "card").toLowerCase();
}
