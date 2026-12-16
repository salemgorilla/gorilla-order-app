/**
 * PAPER PROOF DRAWING — where everything sits, in inches.
 *
 * One description, two renderers: the on-screen SVG
 * (components/preview/PaperProofSheet.tsx) and the PNG the shop receives
 * (lib/paper-proof-render.ts) both read this, so the picture in the shop's
 * inbox cannot differ from the one the customer looked at.
 *
 * The sheet's top-left corner is (0, 0). The bleed edge is the sheet's own
 * border, the cut line is the sheet inset by one bleed, and the safe line is
 * the cut line inset by one safe margin.
 */

import type { ProofFit } from "./paper-proof-checks";
import type { ProofGeometry } from "./paper-proof-geometry";

export type Rect = { x: number; y: number; w: number; h: number };

export type ProofDrawing = {
  /** The whole sheet plus a margin, so a stroke on the edge is not clipped. */
  view: Rect;
  sheet: Rect;
  trim: Rect;
  safe: Rect;
  /**
   * Where the customer's picture goes, scaled to fill it and centred. Null
   * when there is no picture. For a picture that stops at the cut line this
   * is the cut rectangle, so the bleed band is visibly empty.
   */
  art: Rect | null;
  /** True when no art reaches the bleed band, so the band is hatched. */
  hatch: boolean;
  /** The bleed band as an even-odd path: the sheet with the cut rectangle cut out. */
  band: string;
};

/** Room kept around the sheet inside the viewBox, in inches. */
export const VIEW_MARGIN = 0.05;

function rectPath(rect: Rect): string {
  const right = rect.x + rect.w;
  const bottom = rect.y + rect.h;
  return `M${rect.x} ${rect.y}H${right}V${bottom}H${rect.x}Z`;
}

/** Inches, rounded the way an SVG attribute wants them: no float dust. */
const round = (value: number) => Number(value.toFixed(5));

export function proofDrawing(geometry: ProofGeometry, fit: ProofFit | null): ProofDrawing {
  const { bleed, safe } = geometry;

  const sheet: Rect = { x: 0, y: 0, w: round(geometry.sheet.w), h: round(geometry.sheet.h) };
  const trim: Rect = { x: bleed, y: bleed, w: round(geometry.trim.w), h: round(geometry.trim.h) };
  const safeRect: Rect = {
    x: round(bleed + safe),
    y: round(bleed + safe),
    w: round(geometry.trim.w - 2 * safe),
    h: round(geometry.trim.h - 2 * safe),
  };

  // Art that stops at the cut line (or cannot be told from it) is laid on the
  // cut rectangle; art that reaches the bleed, or has been scaled to fill the
  // sheet, is laid on the whole sheet.
  const art =
    fit === null ? null : fit === "trim" || fit === "either" ? trim : sheet;

  return {
    view: {
      x: -VIEW_MARGIN,
      y: -VIEW_MARGIN,
      w: round(sheet.w + 2 * VIEW_MARGIN),
      h: round(sheet.h + 2 * VIEW_MARGIN),
    },
    sheet,
    trim,
    safe: safeRect,
    art,
    hatch: art === null || art === trim,
    band: `${rectPath(sheet)}${rectPath(trim)}`,
  };
}

export type Corner = "top-left" | "top-right" | "bottom-left" | "bottom-right";

export const CORNERS: readonly { id: Corner; label: string }[] = [
  { id: "top-left", label: "Top left" },
  { id: "top-right", label: "Top right" },
  { id: "bottom-left", label: "Bottom left" },
  { id: "bottom-right", label: "Bottom right" },
];

/**
 * How much of the sheet a corner zoom shows, in inches along each side. At
 * 0.8 inch the 1/16-inch bands are a tenth of the picture, which is wide
 * enough to tell the three lines apart on a phone.
 */
export const ZOOM_SPAN = 0.8;

/** The same drawing, cropped to one corner of the sheet. */
export function cornerView(geometry: ProofGeometry, corner: Corner): Rect {
  const span = Math.min(ZOOM_SPAN, geometry.sheet.w, geometry.sheet.h);
  const left = corner.endsWith("left") ? -VIEW_MARGIN : geometry.sheet.w - span + VIEW_MARGIN;
  const top = corner.startsWith("top") ? -VIEW_MARGIN : geometry.sheet.h - span + VIEW_MARGIN;

  return { x: round(left), y: round(top), w: round(span), h: round(span) };
}

export function viewBoxOf(rect: Rect): string {
  return `${rect.x} ${rect.y} ${rect.w} ${rect.h}`;
}

/**
 * Where a picture of `image` pixels lands when it is scaled to FILL `box` and
 * centred: the rectangle to draw it into, which spills past the box on one
 * axis unless the shapes match. It is what the SVG's `slice` does, written out
 * so the PNG the shop receives crops the art exactly as the screen did.
 */
export function coverRect(image: { w: number; h: number }, box: Rect): Rect {
  if (!(image.w > 0 && image.h > 0)) return box;

  const scale = Math.max(box.w / image.w, box.h / image.h);
  const w = image.w * scale;
  const h = image.h * scale;

  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h };
}

/**
 * How each line is drawn, by CSS custom property so the inks live in
 * globals.css and nowhere else. The dash is the second signal: colour alone
 * never says which line is which, so the drawing and its legend both read it
 * from here.
 */
export const GUIDE_STYLE = {
  bleed: { ink: "var(--proof-bleed)", dash: "7 4", width: 1.5 },
  cut: { ink: "var(--ink-black)", dash: undefined, width: 1.5 },
  // Dotted lines read thinner than solid ones of the same weight, and this one
  // sits 1/16 inch from the cut line on a drawing a few hundred pixels wide, so
  // it is drawn a half-step heavier with square dots wide enough to show their
  // colour past the paper halo underneath.
  safe: { ink: "var(--proof-safe)", dash: "2 3.5", width: 2 },
} as const;
