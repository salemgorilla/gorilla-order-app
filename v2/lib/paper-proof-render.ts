/**
 * PAPER PROOF PNG — the picture the shop receives, drawn from the same
 * description as the one the customer looked at.
 *
 * Browser-only (canvas), and it returns null instead of throwing, the contract
 * lib/sticker-proof.ts keeps: the proof is a courtesy, and losing it must never
 * cost the order. The shop still has the customer's file and the written
 * spec; the PNG only shows where the cut line, the bleed edge and the safe
 * area fell on THEIR art.
 *
 * The on-screen drawing is SVG and this is canvas, on purpose: an SVG drawn
 * through an <img> does not draw a blob: URL it references (tested in
 * Chromium), so the on-screen SVG cannot simply be serialised. What they
 * share is lib/paper-proof-layout.ts, which says where every rectangle sits,
 * and lib/paper-proof-layout.ts's `coverRect`, which crops the art the way
 * the SVG's `slice` does. The inks are read from the page's own tokens, so no
 * colour is written down a second time.
 *
 * It is a layout preview and its caption says so. Never "approved", never
 * "print-ready".
 */

import type { ProofFit } from "./paper-proof-checks";
import type { ProofGeometry } from "./paper-proof-geometry";
import { paperProofNoun } from "./paper-proof-geometry";
import { coverRect, GUIDE_STYLE, proofDrawing, type Rect } from "./paper-proof-layout";

/** The longer side of the drawn sheet, in pixels. Big enough to see 1/16 inch; small enough to attach. */
const SHEET_LONG_SIDE = 900;
const PAD = 28;
const CAPTION_HEIGHT = 56;
/** Canvas pixels per screen pixel for line weights: the sheet is drawn about 2.5x larger than on a phone. */
const LINE_SCALE = 2.2;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

/** A `var(--token)` as the page paints it right now. Empty means the token is not there. */
function ink(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function tokenOf(reference: string): string {
  return ink(reference.replace(/^var\((--[^)]+)\)$/, "$1"));
}

export async function renderPaperProofPng(input: {
  geometry: ProofGeometry;
  fit: ProofFit | null;
  /** The customer's picture, an object URL. Null draws the empty template. */
  artUrl: string | null;
  /** "front" or "back", for the caption. */
  side: string;
}): Promise<Blob | null> {
  if (typeof document === "undefined") return null;

  try {
    const { geometry, fit, artUrl, side } = input;
    const art = artUrl ? await loadImage(artUrl) : null;
    // A picture we were given and could not load is no proof at all.
    if (artUrl && !art) return null;

    const paper = ink("--paper");
    const muted = ink("--ink-muted");
    const rule = ink("--rule");
    if (!paper || !rule) return null;

    const drawing = proofDrawing(geometry, art ? fit : null);
    const k = SHEET_LONG_SIDE / Math.max(drawing.sheet.w, drawing.sheet.h);

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(drawing.sheet.w * k + 2 * PAD);
    canvas.height = Math.round(drawing.sheet.h * k + 2 * PAD + CAPTION_HEIGHT);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const X = (inches: number) => PAD + inches * k;
    const px = (rect: Rect): Rect => ({ x: X(rect.x), y: X(rect.y), w: rect.w * k, h: rect.h * k });

    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // The picture, scaled to fill its rectangle and clipped to it.
    if (art && drawing.art) {
      const box = px(drawing.art);
      const placed = coverRect({ w: art.naturalWidth, h: art.naturalHeight }, box);

      ctx.save();
      ctx.beginPath();
      ctx.rect(box.x, box.y, box.w, box.h);
      ctx.clip();
      ctx.drawImage(art, placed.x, placed.y, placed.w, placed.h);
      ctx.restore();
    }

    // The band, in canvas pixels: the sheet with the cut rectangle cut out.
    const sheet = px(drawing.sheet);
    const trim = px(drawing.trim);
    const band = new Path2D();
    band.rect(sheet.x, sheet.y, sheet.w, sheet.h);
    band.rect(trim.x, trim.y, trim.w, trim.h);

    if (drawing.hatch) {
      ctx.save();
      ctx.clip(band, "evenodd");
      ctx.strokeStyle = rule;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let at = -sheet.h; at < sheet.w + sheet.h; at += 14) {
        ctx.moveTo(sheet.x + at, sheet.y);
        ctx.lineTo(sheet.x + at - sheet.h, sheet.y + sheet.h);
      }
      ctx.stroke();
      ctx.restore();
    }

    // The wash: the part that is cut off, paler than the rest.
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = paper;
    ctx.fill(band, "evenodd");
    ctx.restore();

    // The three lines, each drawn twice: a paper halo, then the ink.
    const stroke = (rect: Rect, line: (typeof GUIDE_STYLE)[keyof typeof GUIDE_STYLE]) => {
      ctx.setLineDash([]);
      ctx.strokeStyle = paper;
      ctx.lineWidth = (line.width + 2.5) * LINE_SCALE;
      ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);

      ctx.strokeStyle = tokenOf(line.ink) || muted;
      ctx.lineWidth = line.width * LINE_SCALE;
      ctx.setLineDash(line.dash ? line.dash.split(" ").map((part) => Number(part) * LINE_SCALE) : []);
      ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
    };

    stroke(sheet, GUIDE_STYLE.bleed);
    stroke(trim, GUIDE_STYLE.cut);
    stroke(px(drawing.safe), GUIDE_STYLE.safe);
    ctx.setLineDash([]);

    // The caption: which side, which card, and what this is.
    ctx.fillStyle = tokenOf("var(--ink-black)") || muted;
    ctx.font = "600 17px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textBaseline = "top";
    const captionTop = sheet.y + sheet.h + 18;
    ctx.fillText(
      `${side.toUpperCase()} · ${paperProofNoun(geometry.productId)} ${geometry.trim.w} x ${geometry.trim.h} in · ${geometry.layout}`,
      PAD,
      captionTop
    );
    ctx.fillStyle = muted || rule;
    ctx.font = "15px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText("Layout preview only. Cut line solid, bleed edge dashed, safe area dotted.", PAD, captionTop + 24);

    return await new Promise<Blob | null>((resolve) => canvas.toBlob((blob) => resolve(blob), "image/png"));
  } catch {
    // Any failure is a proof we did not make, never a failed order.
    return null;
  }
}
