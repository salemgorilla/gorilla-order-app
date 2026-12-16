/**
 * PAPER PROOF READER — what the browser can learn from a file, and nothing it
 * cannot.
 *
 * Browser-only (it decodes an image and reads pixels), and it never throws:
 * a file that will not decode is a file that was received, not an error. The
 * quote goes out either way.
 *
 * ── WHAT IS DRAWN, WHAT IS NOT ────────────────────────────────────────────
 * PNG and JPG are drawn, because an <img> and a canvas need no dependency.
 * PDF, AI, EPS and SVG are RECEIVED: the preview shows the empty template
 * and a "received" strip, and the shop checks the real file by hand. Reading
 * a PDF needs a PDF engine (a new dependency), and an SVG is only ever an
 * image source to a browser: serialising a customer's markup into the page
 * is the kind of thing this reader must never do.
 *
 * ── THE OUTER RING ────────────────────────────────────────────────────────
 * To tell "the art reaches the edge" from "the edge is white", the picture is
 * drawn once into a canvas no larger than EDGE_READ_SIZE on its long side and
 * only the outermost ring of pixels is counted. Above MAX_READ_PIXELS the
 * edge is not read at all (a 100-megapixel decode is the existing reader's
 * risk, not one to repeat for a nicety), and the bleed check says so.
 */

import { edgeInkShare, type ProofFormat, type ProofSideRead } from "./paper-proof-checks";

/** The long side of the copy the outer ring is read from. */
export const EDGE_READ_SIZE = 480;

/** Pictures past this many pixels are measured but their edge is not read. */
export const MAX_READ_PIXELS = 64_000_000;

/**
 * Is this picture too large to decode again for a nicety? One rule, asked by
 * the reader (the outer ring) and by the proof picture (a second decode), so
 * the two cannot disagree about what "too large" means.
 */
export function exceedsReadLimit(w: number, h: number): boolean {
  return w * h > MAX_READ_PIXELS;
}

function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot < 0 ? "" : name.slice(dot + 1).toLowerCase();
}

/** A PNG or JPG, by what the browser says it is or by what it is called. */
export function isDrawableImage(file: Pick<File, "name" | "type">): boolean {
  if (file.type === "image/png" || file.type === "image/jpeg") return true;
  // Windows reports "" for some types, and a type is only a claim.
  return !file.type && ["png", "jpg", "jpeg"].includes(extensionOf(file.name));
}

/** What a file we will not draw is, for the word on the strip. */
export function proofFormatOf(file: Pick<File, "name" | "type">): ProofFormat {
  const extension = extensionOf(file.name);

  if (extension === "pdf" || file.type === "application/pdf") return "pdf";
  if (extension === "ai") return "ai";
  if (extension === "eps") return "eps";
  if (extension === "svg" || file.type === "image/svg+xml") return "svg";
  return "other";
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

function readEdge(image: HTMLImageElement, w: number, h: number): number | null {
  if (typeof document === "undefined" || exceedsReadLimit(w, h)) return null;

  try {
    const scale = Math.min(1, EDGE_READ_SIZE / Math.max(w, h));
    const width = Math.max(1, Math.round(w * scale));
    const height = Math.max(1, Math.round(h * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return null;

    context.drawImage(image, 0, 0, width, height);
    return edgeInkShare(context.getImageData(0, 0, width, height).data, width, height);
  } catch {
    // A canvas the browser will not read is "we couldn't tell", never a failure.
    return null;
  }
}

/**
 * Read one file. `url` is an object URL for this very file; the caller owns it
 * (and revokes it), so the picture drawn and the numbers read can never come
 * from different files.
 */
export async function readProofFile(
  file: File,
  url: string
): Promise<Exclude<ProofSideRead, { kind: "none" } | { kind: "reading" }>> {
  if (!isDrawableImage(file)) return { kind: "received", format: proofFormatOf(file) };

  const image = await loadImage(url);
  const w = image?.naturalWidth ?? 0;
  const h = image?.naturalHeight ?? 0;

  // A file that claims to be a PNG and is not one is received, not drawn.
  if (!image || w < 1 || h < 1) return { kind: "received", format: "other" };

  return { kind: "image", w, h, edgeInk: readEdge(image, w, h) };
}
