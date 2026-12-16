/**
 * PAPER PROOF PAYLOAD — what rides with the order, and what the server keeps.
 *
 * `order.paperProof` is a SIBLING of `artwork`, never a field of `product`.
 * The classifiers in lib/order-flow.ts read `product` (`supplier`,
 * `garmentType`, `signType`, and the words in `type`), so anything that lands
 * there can turn a paper order into some other flow. Nothing in this file can:
 * `product.type` stays "Paper Printing" and the proof never touches it.
 *
 * ── THE BROWSER IS NOT TRUSTED, EVEN FOR WORDS ────────────────────────────
 * /api/quote is public. The proof is advisory and moves no money, but the
 * shop reads it in the inbox it replies to customers from, and in the job's
 * production note. So the server keeps only what it can recognise:
 *
 *   - the template id is RE-DERIVED from the spec, never taken from the body;
 *   - every enum is a whitelist, every number is clamped, every array is capped;
 *   - a check is a pair of ids, and a code is only accepted under the check it
 *     belongs to (CHECK_CODES), so a "sharp" cannot pose as a "no back";
 *   - the shop's sentences are built from those codes (lib/paper-proof-copy.ts).
 *
 * A hostile payload therefore injects no words: whatever it says, the shop
 * reads our sentences or nothing.
 */

import {
  CHECK_CODES,
  PROOF_FITS,
  PROOF_FORMATS,
  PROOF_LAYOUT_BY,
  isProofDelivery,
  type PaperProofPayload,
  type ProofCheck,
  type ProofCheckId,
  type ProofFit,
  type ProofFormat,
  type ProofLayoutBy,
  type ProofSideId,
  type ProofSideResult,
} from "./paper-proof-checks";
import {
  isProofLayout,
  paperPrintsBack,
  paperProofGeometry,
  type ProofLayout,
} from "./paper-proof-geometry";
import { paperSpecFromProduct, type PaperSpec } from "./paper";

type AnyRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is AnyRecord =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** A file larger than this on a side is not a picture of a card. */
const MAX_PIXELS = 1_000_000;
const MAX_PPI = 100_000;
/** Two sides and nothing else. */
const MAX_SIDES = 2;
const MAX_CHECKS_PER_SIDE = 5;

/**
 * Which checks can exist for each kind of side. A side with no file can only
 * be "back not added"; a file the preview could not draw can only be "can't
 * show this"; a drawn picture has the other three. Holding this here keeps a
 * hand-made payload from describing a file that was never read.
 */
const CHECKS_FOR_KIND: Record<ProofSideResult["kind"], readonly ProofCheckId[]> = {
  none: ["back"],
  reading: [],
  received: ["file"],
  image: ["sharpness", "shape", "bleed"],
};

/** The payload for the order, from what the browser worked out. */
export function buildPaperProofPayload(input: {
  templateId: string;
  layout: ProofLayout;
  layoutBy: ProofLayoutBy;
  sides: readonly ProofSideResult[];
}): PaperProofPayload {
  return {
    v: 1,
    templateId: input.templateId,
    layout: input.layout,
    layoutBy: input.layoutBy,
    // A side still being read is sent as received: the shop gets the file
    // either way, and "still reading" is a state of a screen, not of an order.
    sides: input.sides.map((side) =>
      side.kind === "reading"
        ? { side: side.side, kind: "received", format: "other", checks: [] }
        : side
    ),
  };
}

function wholeNumber(value: unknown, max: number): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const whole = Math.round(value);
  return whole >= 1 && whole <= max ? whole : null;
}

function cleanChecks(raw: unknown, kind: ProofSideResult["kind"]): ProofCheck[] {
  if (!Array.isArray(raw)) return [];

  const seen = new Set<ProofCheckId>();
  const checks: ProofCheck[] = [];

  for (const entry of raw.slice(0, MAX_CHECKS_PER_SIDE)) {
    if (!isRecord(entry)) continue;

    const id = entry.id as ProofCheckId;
    const allowed = Object.prototype.hasOwnProperty.call(CHECK_CODES, id) ? CHECK_CODES[id] : null;

    if (!allowed || seen.has(id) || !CHECKS_FOR_KIND[kind].includes(id)) continue;
    if (typeof entry.code !== "string" || !allowed.includes(entry.code as never)) continue;

    seen.add(id);
    checks.push({ id, code: entry.code as ProofCheck["code"] });
  }

  return checks;
}

function cleanSide(raw: unknown): ProofSideResult | null {
  if (!isRecord(raw)) return null;
  if (raw.side !== "front" && raw.side !== "back") return null;

  const side: ProofSideId = raw.side;
  const kind = raw.kind === "image" || raw.kind === "received" ? raw.kind : "none";
  const checks = cleanChecks(raw.checks, kind);

  if (kind === "none") {
    // How the customer said the art is coming. Only a side with no file has a
    // choice to make (a file on it settles it), only the four known words are
    // kept, and anything but "upload" replaces the "back not added" warning
    // rather than sitting beside it, so the two can never be sent together.
    // Same key order as evaluateSide builds, or the browser's payload and the
    // server's would stop comparing equal.
    const delivery = isProofDelivery(raw.delivery) ? raw.delivery : "upload";

    return {
      side,
      kind,
      ...(delivery !== "upload" ? { delivery } : {}),
      checks: delivery === "upload" ? checks : [],
    };
  }

  if (kind === "received") {
    const format = (PROOF_FORMATS as readonly string[]).includes(raw.format as string)
      ? (raw.format as ProofFormat)
      : "other";

    return { side, kind, format, checks };
  }

  const px = isRecord(raw.px)
    ? { w: wholeNumber(raw.px.w, MAX_PIXELS), h: wholeNumber(raw.px.h, MAX_PIXELS) }
    : null;
  const ppi = wholeNumber(raw.ppi, MAX_PPI);
  const fit = (PROOF_FITS as readonly string[]).includes(raw.fit as string)
    ? (raw.fit as ProofFit)
    : null;

  return {
    side,
    kind,
    ...(px && px.w && px.h ? { px: { w: px.w, h: px.h } } : {}),
    ...(ppi ? { ppi } : {}),
    ...(fit ? { fit } : {}),
    checks,
  };
}

/**
 * The proof as the server will keep it, or null.
 *
 * Null for anything it cannot stand behind: no spec, a product with no
 * guides, a body that is not our version, or a layout it does not know. A
 * missing proof costs the shop a convenience and never the order.
 */
export function sanitizePaperProof(
  raw: unknown,
  spec: Pick<PaperSpec, "productId" | "size" | "sides"> | null | undefined
): PaperProofPayload | null {
  if (!spec || !isRecord(raw) || raw.v !== 1) return null;
  if (!isProofLayout(raw.layout)) return null;

  const geometry = paperProofGeometry(spec, raw.layout);
  if (!geometry) return null;

  const layoutBy = (PROOF_LAYOUT_BY as readonly string[]).includes(raw.layoutBy as string)
    ? (raw.layoutBy as ProofLayoutBy)
    : "default";

  const printsBack = paperPrintsBack(spec);
  const byId = new Map<ProofSideId, ProofSideResult>();

  for (const entry of (Array.isArray(raw.sides) ? raw.sides : []).slice(0, MAX_SIDES)) {
    const side = cleanSide(entry);
    if (side && !byId.has(side.side)) byId.set(side.side, side);
  }

  // Assembled from the SPEC, not from what was sent: a back file for an order
  // whose back is blank is not part of this job, and an order whose back
  // prints always has both sides in the result.
  return {
    v: 1,
    templateId: geometry.templateId,
    layout: raw.layout,
    layoutBy,
    sides: [
      byId.get("front") ?? { side: "front", kind: "none", checks: [] },
      ...(printsBack
        ? [byId.get("back") ?? ({ side: "back", kind: "none", checks: [] } as ProofSideResult)]
        : []),
    ],
  };
}

/** The sanitized proof of an order's own payload, or null. */
export function paperProofOf(order: AnyRecord): PaperProofPayload | null {
  const product = isRecord(order.product) ? order.product : {};
  const spec = paperSpecFromProduct(product);

  return sanitizePaperProof(order.paperProof, spec);
}

/**
 * The order with `paperProof` replaced by its sanitized self, or removed.
 * Untouched (same object) when there is none, so every other order passes
 * through exactly as it came.
 */
export function cleanPaperProofOrder<T extends AnyRecord>(order: T): T {
  if (!("paperProof" in order)) return order;

  const { paperProof: _raw, ...rest } = order;
  const clean = paperProofOf(order);

  return (clean ? { ...rest, paperProof: clean } : rest) as T;
}
