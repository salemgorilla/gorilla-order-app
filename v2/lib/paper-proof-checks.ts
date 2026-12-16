/**
 * PAPER PROOF CHECKS — what the browser can honestly say about a file.
 *
 * Pure: a read of the file plus the drawing's geometry in, codes out. No
 * words live here (lib/paper-proof-copy.ts turns codes into sentences), so a
 * payload that carries only codes cannot carry anybody's text into the shop's
 * inbox, and a sentence can be reworded without touching a rule.
 *
 * ── ADVISORY, ALWAYS ──────────────────────────────────────────────────────
 * Gabe, 2026-12-16: warnings never block ordering. Artwork is optional for
 * paper (getPaperFieldErrors) and a blocking rule would turn an enquiry into
 * an upload problem. So nothing here is a validation rule and nothing here
 * has a FieldKey: if one ever blocks, it joins lib/validation.ts and
 * FIELD_STEP, and its field is rendered on that step.
 *
 * ── WHAT IS NOT CHECKED, AND THE CAPTION SAYS SO ──────────────────────────
 * Fonts, colour mode, overprint, and text near the edge (pixels cannot tell
 * text from background). A green row is "the layout looks right from here",
 * never "approved" and never "print-ready".
 */

import {
  paperProofGeometry,
  type ProofGeometry,
  type ProofLayout,
} from "./paper-proof-geometry";
import type { PaperSpec } from "./paper";

/** 300 pixels per inch is what a press wants; 295 is 300 less rounding. */
export const SHARP_MIN_PPI = 295;
/** Below this the file will print visibly blurry. */
export const SOFT_MIN_PPI = 150;
/** How far a file's shape may be from a target's before it no longer "matches". */
export const FIT_TOLERANCE = 0.015;
/**
 * Two targets this close in how well they fit are a tie. A 4 x 6 card and its
 * bleed sheet differ by only 1% in shape, so a file between the two cannot
 * honestly be called either.
 */
export const FIT_TIE = 0.0025;
/** The share of the outer ring that must be coloured before bleed is asked of the art. */
export const EDGE_INK_MIN = 0.6;

export type ProofLevel = "pass" | "warn" | "fail" | "note";

export type ProofCheckId = "sharpness" | "shape" | "bleed" | "back" | "file";

export type ProofCode =
  | "sharp"
  | "soft"
  | "small"
  | "match-trim"
  | "match-bleed"
  | "mismatch"
  | "reaches"
  | "stops-at-cut"
  | "white-edges"
  | "cannot-tell"
  | "no-back"
  | "cannot-draw";

/** Which codes each check may carry. The server accepts nothing outside this. */
export const CHECK_CODES: Record<ProofCheckId, readonly ProofCode[]> = {
  sharpness: ["sharp", "soft", "small"],
  shape: ["match-trim", "match-bleed", "mismatch"],
  bleed: ["reaches", "stops-at-cut", "white-edges", "cannot-tell"],
  back: ["no-back"],
  file: ["cannot-draw"],
};

/**
 * How serious each code is. Fixed per code, so a level can never disagree with
 * the code it labels. "fail" is shown as the loudest warning and still blocks
 * nothing.
 */
export const CODE_LEVEL: Record<ProofCode, ProofLevel> = {
  sharp: "pass",
  soft: "warn",
  small: "fail",
  "match-trim": "pass",
  "match-bleed": "pass",
  mismatch: "warn",
  reaches: "pass",
  "stops-at-cut": "warn",
  "white-edges": "note",
  "cannot-tell": "note",
  "no-back": "warn",
  "cannot-draw": "note",
};

export type ProofCheck = { id: ProofCheckId; code: ProofCode };

/** How the art sits on the sheet. */
export type ProofFit =
  /** The art is the finished size: it stops at the cut line. */
  | "trim"
  /** The art is the finished size plus bleed: it reaches the bleed edge. */
  | "bleed"
  /** Between the two, too close to call. Graded as the finished size. */
  | "either"
  /** Neither: scaled to fill the sheet, so the edges are cropped. */
  | "cover";

export const PROOF_FITS: readonly ProofFit[] = ["trim", "bleed", "either", "cover"];

export type ProofSideId = "front" | "back";

/** What the browser learned about one side's file. */
export type ProofSideRead =
  | { kind: "none" }
  /** Still being read. Shown as such; never sent as a result. */
  | { kind: "reading" }
  /** A PNG or JPG the browser drew. `edgeInk` is the covered share of the outer ring. */
  | { kind: "image"; w: number; h: number; edgeInk: number | null }
  /** Any file the browser will not draw: PDF, AI, EPS, SVG, or one that would not decode. */
  | { kind: "received"; format: ProofFormat };

export const PROOF_FORMATS = ["pdf", "ai", "eps", "svg", "other"] as const;
export type ProofFormat = (typeof PROOF_FORMATS)[number];

/**
 * How a side's art is coming, for a side with no file.
 *
 * Gabe, 2026-12-16, asked to keep "Back not added" but to let people send art
 * at a later date or another way: another file type or size, or by email. So a
 * side with no file offers four plain choices, and any but the first replaces
 * that side's "no file" warning with a calm line saying how to send it.
 * Advisory like everything here: nothing about it blocks an order.
 */
export type ProofDelivery =
  /** They will upload it here. The default, and the only one that keeps the warning. */
  | "upload"
  /** They will email it or send a link. */
  | "email"
  /** They will send it when they have it. */
  | "later"
  /** A different file type or size than the form takes; they will send it separately. */
  | "other";

export const PROOF_DELIVERIES: readonly ProofDelivery[] = ["upload", "email", "later", "other"];

export function isProofDelivery(value: unknown): value is ProofDelivery {
  return typeof value === "string" && (PROOF_DELIVERIES as readonly string[]).includes(value);
}

export type ProofSideResult = {
  side: ProofSideId;
  kind: "none" | "reading" | "image" | "received";
  /**
   * Only on a side with NO file, and only when the customer said they will
   * send it another way. Absent means upload (the default), so a payload with
   * no choice made is exactly the payload it was before the choice existed.
   */
  delivery?: ProofDelivery;
  format?: ProofFormat;
  px?: { w: number; h: number };
  ppi?: number;
  fit?: ProofFit;
  checks: ProofCheck[];
};

/**
 * Has this side been dealt with: a file is on it (drawn, received, or still
 * being read), or the customer has said how it will come? A side that has been
 * dealt with is what makes "back not added" worth saying about the other one.
 */
export function sideAddressed(side: Pick<ProofSideResult, "kind" | "delivery">): boolean {
  return side.kind !== "none" || side.delivery !== undefined;
}

/** Why the drawing is wide or tall. The shop reads this to know how firm it is. */
export type ProofLayoutBy = "art" | "choice" | "default";

export const PROOF_LAYOUT_BY: readonly ProofLayoutBy[] = ["art", "choice", "default"];

/**
 * What rides with the order as `order.paperProof` (a sibling of `artwork`,
 * never inside `product`). Codes and numbers only: every word the shop reads
 * about it is built here from the codes, so a hand-made payload can put no
 * text of its own in front of anyone (lib/paper-proof-payload.ts).
 */
export type PaperProofPayload = {
  v: 1;
  /** Re-derived from the spec on the server, whatever the browser sent. */
  templateId: string;
  layout: ProofLayout;
  layoutBy: ProofLayoutBy;
  sides: ProofSideResult[];
};

/** Is this a number the shape logic can use? */
const usable = (value: number) => Number.isFinite(value) && value > 0;

/**
 * Where the art sits: the target whose shape it matches best, within
 * tolerance; "either" when two targets fit about equally; "cover" otherwise.
 */
export function fitArt(art: { w: number; h: number }, geometry: ProofGeometry): ProofFit {
  if (!usable(art.w) || !usable(art.h)) return "cover";

  const shape = art.w / art.h;
  const trimError = Math.abs(shape / (geometry.trim.w / geometry.trim.h) - 1);
  const sheetError = Math.abs(shape / (geometry.sheet.w / geometry.sheet.h) - 1);

  if (Math.min(trimError, sheetError) > FIT_TOLERANCE) return "cover";

  if (
    trimError <= FIT_TOLERANCE &&
    sheetError <= FIT_TOLERANCE &&
    Math.abs(trimError - sheetError) < FIT_TIE
  ) {
    return "either";
  }

  return trimError <= sheetError ? "trim" : "bleed";
}

/**
 * Pixels per inch at the size the art will be printed, rounded to a whole
 * number: the smaller axis of the fitted box. Embedded dpi tags are ignored on
 * purpose (a screenshot says 72 or 96 and prints exactly as well as its pixels).
 */
export function ppiFor(
  art: { w: number; h: number },
  geometry: ProofGeometry,
  fit: ProofFit
): number {
  const box = fit === "trim" || fit === "either" ? geometry.trim : geometry.sheet;
  return Math.round(Math.min(art.w / box.w, art.h / box.h));
}

/** Judged on the rounded figure, so the number on screen and its verdict agree. */
export function classifyPpi(ppi: number): "sharp" | "soft" | "small" {
  if (ppi >= SHARP_MIN_PPI) return "sharp";
  if (ppi >= SOFT_MIN_PPI) return "soft";
  return "small";
}

function bleedCode(fit: ProofFit, edgeInk: number | null): ProofCode {
  if (edgeInk === null) return "cannot-tell";
  // A white or see-through edge has nothing to bleed: paper shows through and
  // that is what the customer drew.
  if (edgeInk < EDGE_INK_MIN) return "white-edges";
  if (fit === "bleed") return "reaches";
  if (fit === "trim") return "stops-at-cut";
  return "cannot-tell";
}

/**
 * One side's result from what was read. `delivery` is what the customer said
 * about a side with no file, and means nothing for a side that has one: a file
 * on the side settles it.
 */
export function evaluateSide(
  side: ProofSideId,
  read: ProofSideRead,
  geometry: ProofGeometry,
  delivery: ProofDelivery = "upload"
): ProofSideResult {
  if (read.kind === "none") {
    // Key order matters: lib/paper-proof-payload.ts builds the same object, and
    // the browser's payload is checked against the server's by comparing them.
    return { side, kind: "none", ...(delivery !== "upload" ? { delivery } : {}), checks: [] };
  }

  if (read.kind === "reading") return { side, kind: "reading", checks: [] };

  if (read.kind === "received") {
    return {
      side,
      kind: "received",
      format: read.format,
      checks: [{ id: "file", code: "cannot-draw" }],
    };
  }

  const fit = fitArt(read, geometry);
  const ppi = ppiFor(read, geometry, fit);
  const checks: ProofCheck[] = [
    { id: "sharpness", code: classifyPpi(ppi) },
    {
      id: "shape",
      code: fit === "cover" ? "mismatch" : fit === "bleed" ? "match-bleed" : "match-trim",
    },
  ];

  // A scaled-to-fill file has its edges cropped to the sheet, so whether the
  // art "reaches the bleed" is no longer a question about the file.
  if (fit !== "cover") checks.push({ id: "bleed", code: bleedCode(fit, read.edgeInk) });

  return { side, kind: "image", px: { w: read.w, h: read.h }, ppi, fit, checks };
}

/**
 * Both sides, in the order they print. `back` is null when the back does not
 * print, so nothing is said about it. A printed back with no file is a note
 * only once the front has been dealt with (a file on it, or the customer
 * saying how it will come) to be the other half of, and only while the
 * customer has not said they will send the back another way: that choice
 * replaces the warning, it does not sit beside it.
 */
export function evaluateProof(input: {
  geometry: ProofGeometry;
  front: ProofSideRead;
  back: ProofSideRead | null;
  /** What the customer said about each side with no file. Missing means upload. */
  delivery?: Partial<Record<ProofSideId, ProofDelivery>>;
}): ProofSideResult[] {
  const front = evaluateSide("front", input.front, input.geometry, input.delivery?.front);
  if (input.back === null) return [front];

  const back = evaluateSide("back", input.back, input.geometry, input.delivery?.back);

  if (back.kind === "none" && back.delivery === undefined && sideAddressed(front)) {
    back.checks = [{ id: "back", code: "no-back" }];
  }

  return [front, back];
}

/**
 * What is worth a look, across every side.
 *
 * `drawn` counts only the sides the browser could actually draw. A PDF it
 * could not draw has been received, not looked at, and "looks right" must
 * never be said about a file nobody read.
 */
export function proofSummary(sides: readonly ProofSideResult[]): {
  drawn: number;
  worthALook: number;
} {
  const checks = sides.flatMap((side) => side.checks);

  return {
    drawn: sides.filter((side) => side.kind === "image").length,
    worthALook: checks.filter((check) => {
      const level = CODE_LEVEL[check.code];
      return level === "warn" || level === "fail";
    }).length,
  };
}

/**
 * The layout the art itself points at, or null when it does not decide.
 *
 * The one whose shape is closer, compared as a ratio so wide-vs-tall is
 * symmetric: a square file is exactly as far from one as the other, and
 * that tie falls through to the product's default.
 */
export function layoutFromArt(
  reads: readonly ProofSideRead[],
  spec: Pick<PaperSpec, "productId" | "size">
): ProofLayout | null {
  const wide = paperProofGeometry(spec, "wide");
  const tall = paperProofGeometry(spec, "tall");
  const image = reads.find((read) => read.kind === "image");

  if (!wide || !tall || !image || image.kind !== "image") return null;
  if (!usable(image.w) || !usable(image.h)) return null;

  const shape = image.w / image.h;
  const wideGap = Math.abs(Math.log(shape / (wide.trim.w / wide.trim.h)));
  const tallGap = Math.abs(Math.log(shape / (tall.trim.w / tall.trim.h)));

  if (Math.abs(wideGap - tallGap) < 1e-9) return null;
  return wideGap < tallGap ? "wide" : "tall";
}

/**
 * The covered share of the outer ring of an RGBA picture: opaque, and not
 * paper white. Pure, so it can be tested without a browser; the reader feeds
 * it a downscaled copy of the file.
 */
export function edgeInkShare(data: ArrayLike<number>, w: number, h: number): number {
  if (!(w > 0 && h > 0)) return 0;

  let ring = 0;
  let covered = 0;

  const probe = (x: number, y: number) => {
    const at = (y * w + x) * 4;
    ring += 1;
    if (data[at + 3] >= 128 && Math.min(data[at], data[at + 1], data[at + 2]) < 240) {
      covered += 1;
    }
  };

  for (let x = 0; x < w; x += 1) {
    probe(x, 0);
    if (h > 1) probe(x, h - 1);
  }

  for (let y = 1; y < h - 1; y += 1) {
    probe(0, y);
    if (w > 1) probe(w - 1, y);
  }

  return ring === 0 ? 0 : covered / ring;
}
