/**
 * PAPER PROOF WORDS — every sentence the proof says, in one place.
 *
 * Codes in, text out. Nothing else in the app writes a word of the proof, so
 * three rules can be held by one test file instead of by everybody's memory:
 *
 *   - Customer text names no maker, no cost and no price. It also never says
 *     "approved" or "print-ready": this is a LAYOUT preview. Fonts, colour mode
 *     and text near the edge are not checked, and the caption says so.
 *   - Shop text is built from codes and numbers only (the payload cannot carry
 *     a sentence), so a hand-made request cannot put its own words into the
 *     shop's inbox or the job's production note.
 *   - Neither carries money. This feature raises no payment link and prices
 *     nothing.
 *
 * Voice: sentence case, direct, the shop's own. A bold lead, then one plain
 * sentence. Required state is never carried by colour: every row opens with a
 * word ("Sharp.", "Too small.").
 */

import {
  CODE_LEVEL,
  proofSummary,
  type PaperProofPayload,
  type ProofCheck,
  type ProofCode,
  type ProofDelivery,
  type ProofFit,
  type ProofFormat,
  type ProofLayoutBy,
  type ProofLevel,
  type ProofSideId,
  type ProofSideResult,
} from "./paper-proof-checks";
import {
  describeInches,
  describeInchesPlain,
  formatInches,
  inchFraction,
  paperProofGeometry,
  paperProofNoun,
  type ProofGeometry,
} from "./paper-proof-geometry";
import type { PaperSpec } from "./paper";
import { SHOP } from "./shop";

/** What a sentence may need to fill in. */
export type ProofCopyContext = {
  /** "business card", "rack card", "postcard". */
  noun: string;
  /** `3.5" x 2"`. */
  finished: string;
  /** `3.625" x 2.125"`. */
  withBleed: string;
  /** "1/16 inch". */
  bleed: string;
  ppi?: number;
  art?: { w: number; h: number };
  format?: ProofFormat;
};

export function proofCopyContext(
  geometry: ProofGeometry,
  side?: Pick<ProofSideResult, "ppi" | "px" | "format">
): ProofCopyContext {
  return {
    noun: paperProofNoun(geometry.productId),
    finished: describeInches(geometry.trim),
    withBleed: describeInches(geometry.sheet),
    bleed: `${inchFraction(geometry.bleed)} inch`,
    ppi: side?.ppi,
    art: side?.px,
    format: side?.format,
  };
}

const FORMAT_WORDS: Record<ProofFormat, string> = {
  pdf: "PDF files",
  ai: "AI files",
  eps: "EPS files",
  svg: "SVG files",
  other: "this kind of file",
};

/** A check as a bold lead and one sentence. */
export function checkCopy(
  check: ProofCheck,
  context: ProofCopyContext
): { lead: string; body: string; level: ProofLevel } {
  const { noun, finished, withBleed, bleed, ppi, art, format } = context;
  const level = CODE_LEVEL[check.code];

  const copy: Record<ProofCode, { lead: string; body: string }> = {
    sharp: {
      lead: "Sharp.",
      body: `About ${ppi ?? "?"} pixels per inch at this size. We look for 300.`,
    },
    soft: {
      lead: "A little soft.",
      body: `About ${ppi ?? "?"} pixels per inch at this size. 300 prints crisp; fine detail may look soft up close. A larger file fixes it.`,
    },
    small: {
      lead: "Too small.",
      body: `About ${ppi ?? "?"} pixels per inch at this size, so it will print blurry. Send a larger file, or a vector file (PDF, AI, EPS or SVG).`,
    },
    "match-trim": {
      lead: "Right shape.",
      body: `Your art matches the ${finished} finished size.`,
    },
    "match-bleed": {
      lead: "Right shape.",
      body: `Your art matches the finished size plus bleed (${withBleed}).`,
    },
    mismatch: {
      lead: "Different shape.",
      body: `Your art is ${art ? `${art.w} x ${art.h} pixels` : "a different shape"}; this ${noun} is ${finished}. We fitted it to fill the ${noun}, which cuts some off at the edges. Resize your art, or tell us in the notes how to place it.`,
    },
    reaches: {
      lead: "Runs to the edge.",
      body: "Your art goes past the cut line, so no white edge shows if the cut shifts a little.",
    },
    "stops-at-cut": {
      lead: "Stops at the cut line.",
      body: `Your art has color at its edges but nothing past the cut line, so a thin white edge can show. Extend it ${bleed} past the cut line on every side. That extra is the bleed.`,
    },
    "white-edges": {
      lead: "White edges.",
      body: "Nothing needs to run to the edge on this one.",
    },
    "cannot-tell": {
      lead: "Bleed: we'll check.",
      body: `We can't tell from here whether your art includes the extra ${bleed} past the cut line.`,
    },
    "no-back": {
      lead: "Back not added.",
      body: `This ${noun} prints on both sides. Add your back art, pick another way to send it below, or tell us in the notes what goes on the back.`,
    },
    "cannot-draw": {
      lead: "We can't show this file here.",
      body: `This preview can't draw ${FORMAT_WORDS[format ?? "other"]}, so it shows the empty ${noun}. Your file is received and we check it by hand.`,
    },
  };

  return { ...copy[check.code], level };
}

/** The one line above the checks. Null when nothing was drawn to speak about. */
export function summaryCopy(sides: readonly ProofSideResult[]): string | null {
  const { drawn, worthALook } = proofSummary(sides);

  if (drawn === 0) return null;
  if (worthALook === 0) return "Looks right from here.";
  return worthALook === 1 ? "1 thing worth a look." : `${worthALook} things worth a look.`;
}

export type LegendLine = "cut" | "bleed" | "safe";

/** The three lines, in the order they sit from the outside in. */
export function legendCopy(context: ProofCopyContext): { id: LegendLine; name: string; says: string }[] {
  return [
    { id: "bleed", name: "Bleed edge", says: `Extend your art to this line, ${context.bleed} past the cut line, so no white edge shows if the cut shifts a little.` },
    { id: "cut", name: "Cut line", says: `We trim the ${context.noun} here.` },
    { id: "safe", name: "Safe area", says: "Keep text and logos inside this line." },
  ];
}

/**
 * Said under every proof, whatever it found. It carries the two things a
 * green row must never be read as: a promise it will print right, and a check
 * of anything the browser cannot see.
 */
export const PROOF_CAPTION =
  "Layout preview only. This doesn't check fonts, color mode or text near the edge. We look over your real file by hand before anything prints, and we tell you if it needs a fix. Please don't draw these lines in your file.";

export const PROOF_EYEBROW = "Proof preview";

export function proofHeading(noun: string): string {
  return `Your art on a ${noun}`;
}

/** `Finished 3.5" x 2" · bleed 1/16"` for the mono spec row. */
export function proofSpecRow(geometry: ProofGeometry): string {
  return `Finished ${describeInches(geometry.trim)} · bleed ${inchFraction(geometry.bleed)}"`;
}

export const LAYOUT_LABEL = { wide: "Wide", tall: "Tall" } as const;

/** Said only when the art, not the customer, decided the layout. */
export const LAYOUT_FROM_ART = "Matched to the shape of your art.";

/**
 * Said under the Wide / Tall chips (Gabe, 2026-12-16, a tall card is the same
 * product at the same price). True by construction: the layout is a drawing
 * choice and is not in the spec anything is priced from. It states no amount.
 */
export const LAYOUT_SAME_PRICE = "Same price either way.";

/* ── SENDING A SIDE ANOTHER WAY ───────────────────────────────────────────
 * Gabe, 2026-12-16: keep "Back not added", but let people send art later, or
 * as another file type or size, or by email. A side with no file offers these
 * four choices; any but the first replaces that side's "no file" warning with
 * a calm line saying how to send it. */

export const DELIVERY_LABEL: Record<ProofDelivery, string> = {
  upload: "Upload it here",
  email: "I'll email it or send a link",
  later: "I'll send it later",
  other: "I have a different file type or size and will send it separately",
};

/** "front art" or "back art" where two sides print, plain "art" where one does. */
export function deliverySideWord(side: ProofSideId, printsBack: boolean): string {
  return printsBack ? `${side} art` : "art";
}

export function deliveryHeading(word: string): string {
  return `How will you send your ${word}?`;
}

/**
 * The calm line that stands in for a "no file" warning once the customer has
 * said how the art is coming. It shows the shop's address as the rest of the
 * app does (lib/shop.ts) and asks for the quote number, which the customer
 * gets when they send this request. It is not a check and not an approval.
 */
export function deliveryCopy(
  delivery: Exclude<ProofDelivery, "upload">,
  word: string
): { lead: string; body: string } {
  const number = "and put your quote number in the message. You get the number when you send this request.";

  const copy: Record<Exclude<ProofDelivery, "upload">, { lead: string; body: string }> = {
    email: {
      lead: "You'll email it.",
      body: `Send your ${word} or a link to ${SHOP.email}, ${number}`,
    },
    later: {
      lead: "You'll send it later.",
      body: `That's fine. When you have your ${word}, send it to ${SHOP.email}, ${number}`,
    },
    other: {
      lead: "You'll send it separately.",
      body: `That's fine. Send your ${word} in whatever file type or size you have to ${SHOP.email}, ${number}`,
    },
  };

  return copy[delivery];
}

export const NO_ART_COPY =
  "No artwork yet — that is fine. Add a file and it shows here with the lines drawn over it, or send the request and we will sort the file out together.";

export function noBackFileCopy(noun: string): string {
  return `No back art yet. The back of your ${noun} is shown empty.`;
}

export function readingCopy(): string {
  return "Reading your file…";
}

/** The strip over a file the preview cannot draw. Never names a price or a maker. */
export function receivedStripCopy(fileName: string): string {
  return `Received: ${fileName}`;
}

/** A screen-reader name for the drawing, built from what it shows. */
export function proofAriaLabel(input: {
  side: string;
  noun: string;
  geometry: ProofGeometry;
  hasArt: boolean;
  summary: string | null;
}): string {
  const { side, noun, geometry, hasArt, summary } = input;
  const size = describeInches(geometry.trim);

  return [
    `${hasArt ? `Your ${side} art` : `The ${side} of your ${noun}`} on a ${size} ${noun}, ${geometry.layout}.`,
    "Cut line solid, bleed edge dashed, safe area dotted.",
    summary ?? "",
  ]
    .filter(Boolean)
    .join(" ");
}

/**
 * The three rows of the artwork spec sheet that are about paper. The sheet
 * (components/upload/ArtworkGuidance.tsx) keeps its rows for every other flow
 * and swaps these in only where there is a proof: the die-cut line and
 * "stickers print on white vinyl" are true of stickers and wrong here.
 *
 * Gabe, 2026-12-16: customers send art WITH bleed and the shop does not
 * extend edges, so the sheet asks for it in so many words. The pixel count is
 * the sheet at 300 per inch, which is what "sharp" means above.
 */
export function paperGuidanceCopy(geometry: ProofGeometry): {
  good: string;
  bleed: string;
  safe: string;
} {
  const noun = paperProofNoun(geometry.productId);
  const bleed = `${inchFraction(geometry.bleed)} inch`;
  const pixels = (inches: number) => Math.round(inches * 300).toLocaleString("en-US");

  return {
    good: `PNG or JPG at 300 pixels per inch at the finished size, with the bleed. A ${describeInches(geometry.trim)} ${noun} with bleed is ${pixels(geometry.sheet.w)} × ${pixels(geometry.sheet.h)} pixels.`,
    bleed: `Extend your art ${bleed} past the cut line on every side. That extra is the bleed. We don't add it for you, so a white edge can show if it is missing.`,
    safe: `Keep text and logos ${inchFraction(geometry.safe)} inch inside the cut line so nothing gets trimmed. The preview draws the line for you.`,
  };
}

/**
 * The same three rows for a paper product with no measured guides (flyers,
 * folders, booklets and the rest). The die-cut line and "stickers print on
 * white vinyl" are wrong for every paper product, measured or not, so none of
 * them show sticker advice; but with no measured size there is no pixel count
 * to give, and the bleed is "usually" 1/16 inch rather than a number we
 * measured for that product.
 */
export function paperGuidanceGeneric(): { good: string; bleed: string; safe: string } {
  return {
    good: "PNG or JPG at 300 pixels per inch at the finished size, with the bleed.",
    bleed:
      "Extend your art past the cut line on every side. That extra is the bleed, usually 1/16 inch. We don't add it for you, so a white edge can show if it is missing.",
    safe: "Keep text and logos at least 1/16 inch inside the cut line so nothing gets trimmed.",
  };
}

/** The optional back-art box on the artwork step. */
export const BACK_UPLOAD_COPY = {
  heading: "Back artwork (optional)",
  body: "Your back is printed. If it has its own art, add it here. If not, tell us in the notes what goes on the back.",
  remove: "Remove back file",
} as const;

/* ── THE SHOP'S WORDS ────────────────────────────────────────────────────
 * The email the shop replies from, and the job's production note in
 * Printavo. Same codes, shop register: short, numbers first, nothing the
 * customer's browser typed. */

const SHOP_LAYOUT_BY: Record<ProofLayoutBy, string> = {
  art: "follows the shape of the art they sent",
  choice: "the customer chose it",
  // True with no art and with art too square to decide, so it claims neither.
  default: "this product's default, not chosen",
};

const SHOP_FIT_WORDS: Record<ProofFit, string> = {
  trim: "fitted to the cut size",
  bleed: "fitted to the size with bleed",
  either: "fitted to the cut size, bleed unclear",
  cover: "scaled to fill, edges cropped",
};

function shopCode(check: ProofCheck, side: ProofSideResult): string {
  // The figure, when there is one. A sanitized side that lost its number says
  // the verdict alone rather than "0 pixels per inch".
  const at = side.fit === "bleed" ? "bleed size" : "cut size";
  const figure = side.ppi ? `, ${side.ppi} pixels per inch at the ${at}` : "";

  const words: Record<ProofCode, string> = {
    sharp: `sharp${figure}`,
    soft: `a little soft${figure}`,
    small: `TOO SMALL${figure}`,
    "match-trim": "right shape",
    "match-bleed": "right shape, includes the bleed",
    mismatch: "different shape, fitted to fill",
    reaches: "runs past the cut line",
    "stops-at-cut": "stops at the cut line, no bleed",
    "white-edges": "white edges, no bleed needed",
    "cannot-tell": "bleed unclear",
    "no-back": "no back file added",
    "cannot-draw": `not drawn here (${(side.format ?? "other").toUpperCase()})`,
  };

  return words[check.code];
}

/** What the shop reads when a side has no file and the customer said how it is coming. */
const SHOP_DELIVERY: Record<Exclude<ProofDelivery, "upload">, string> = {
  email: "no file yet, customer will email it or send a link",
  later: "no file yet, customer will send it later",
  other: "no file yet, customer has a different file type or size and will send it separately",
};

function shopSide(side: ProofSideResult): string {
  // An empty side is "no file added" whatever the customer was told about it:
  // the "back not added" nudge is for the customer, and the shop reads facts.
  // When the customer said how it is coming, the shop is told that instead.
  if (side.kind === "none") {
    return side.delivery && side.delivery !== "upload" ? SHOP_DELIVERY[side.delivery] : "no file added";
  }
  if (side.kind === "reading") return "file received, still being read";

  if (side.checks.length) return side.checks.map((check) => shopCode(check, side)).join(", ");

  return side.kind === "received" ? "file received, not read here" : "read, nothing to report";
}

function sideLabel(side: ProofSideResult): string {
  return side.side === "front" ? "Front" : "Back";
}

/** What the browser read from a file, for the production note. */
function shopRead(side: ProofSideResult): string | null {
  if (side.kind !== "image" || !side.px) return null;

  return `${sideLabel(side).toLowerCase()} ${side.px.w}x${side.px.h} px${
    side.fit ? `, ${SHOP_FIT_WORDS[side.fit]}` : ""
  }${typeof side.ppi === "number" ? `, ${side.ppi} ppi` : ""}`;
}

function geometryOf(proof: PaperProofPayload, spec: Pick<PaperSpec, "productId" | "size">) {
  return paperProofGeometry(spec, proof.layout);
}

/** Shown beside the line that says whose eyes the proof was drawn for. */
export const SHOP_NOT_CHECKED =
  "Layout preview only. Fonts, color mode and text near the edge were not checked.";

/**
 * The lines the shop email carries under "Proof the customer saw":
 *
 *   Layout: Business card, 3.5 x 2 in, wide (the customer chose it)
 *   Front: sharp, 300 pixels per inch at the cut size, right shape, ...
 *   Back: no file added
 *   On screen: Yes. Layout preview only. ...
 */
export function shopProofLines(
  proof: PaperProofPayload,
  spec: Pick<PaperSpec, "productId" | "size">
): { label: string; value: string }[] {
  const geometry = geometryOf(proof, spec);
  if (!geometry) return [];

  const noun = paperProofNoun(geometry.productId);
  const label = noun.charAt(0).toUpperCase() + noun.slice(1);

  return [
    {
      label: "Layout",
      value: `${label}, ${describeInchesPlain(geometry.trim)}, ${proof.layout} (${SHOP_LAYOUT_BY[proof.layoutBy]})`,
    },
    ...proof.sides.map((side) => ({ label: sideLabel(side), value: shopSide(side) })),
    { label: "On screen", value: `Yes. ${SHOP_NOT_CHECKED}` },
  ];
}

/**
 * The block for the Printavo PRODUCTION note, which only the shop opens. ASCII
 * on purpose: the note goes through the same transliteration as the rest.
 */
export function shopProofNote(
  proof: PaperProofPayload,
  spec: Pick<PaperSpec, "productId" | "size">
): string[] {
  const geometry = geometryOf(proof, spec);
  if (!geometry) return [];

  const reads = proof.sides.map(shopRead).filter((entry): entry is string => Boolean(entry));

  return [
    "PAPER PROOF (shop only)",
    ...shopProofLines(proof, spec)
      .filter((entry) => entry.label !== "On screen")
      .map((entry) => `${entry.label}: ${entry.value}`),
    `Template: ${geometry.templateId}`,
    `Trim ${describeInchesPlain(geometry.trim)}, bleed ${formatInches(geometry.bleed)} in per side, safe area ${formatInches(geometry.safe)} in inside the trim`,
    ...(reads.length ? [`Browser read: ${reads.join("; ")}`] : []),
    SHOP_NOT_CHECKED,
  ];
}

/** Exposed so the language test can sweep every code against every product. */
export const ALL_PROOF_CODES = Object.keys(CODE_LEVEL) as ProofCode[];
