import { useId } from "react";

import type { ProofFit } from "../../lib/paper-proof-checks";
import type { ProofGeometry } from "../../lib/paper-proof-geometry";
import {
  cornerView,
  GUIDE_STYLE,
  proofDrawing,
  viewBoxOf,
  type Corner,
  type Rect,
} from "../../lib/paper-proof-layout";

type Props = {
  geometry: ProofGeometry;
  /** How the art sits, or null when there is no picture to draw. */
  fit: ProofFit | null;
  /** The customer's picture, an object URL. Only ever the `href` of an <image>. */
  artUrl: string | null;
  /** Crop to one corner (the same drawing, closer), or null for the whole sheet. */
  corner: Corner | null;
  /** The drawing's name for a screen reader, built from what it shows. */
  label: string;
  testId?: string;
};

/**
 * Order Desk — the paper proof drawing.
 *
 * Layers, bottom to top, so it reads on dark art and light art alike:
 *
 *   the sheet (cut size plus bleed), then the customer's art, then hatching
 *   wherever no art reaches the bleed band, then a pale wash over the whole
 *   band (the part that is cut off), then the three lines, each drawn TWICE:
 *   a paper halo underneath, the ink on top.
 *
 * Colour is never the only signal. Each line has its own dash and the legend
 * repeats it: cut is solid, bleed is dashed, the safe area is dotted.
 *
 * `vector-effect: non-scaling-stroke` keeps the line weight and the dash
 * length the same at every size, including the zoomed corner, where the
 * drawing is scaled up eight times and a scaling stroke would swell with it.
 *
 * The customer's file is only ever an image source here. Nothing it contains
 * is parsed into markup, which is the reason SVG files are "received" and not
 * drawn (lib/paper-proof-read.ts).
 */
export default function PaperProofSheet({ geometry, fit, artUrl, corner, label, testId }: Props) {
  // Two copies of this drawing can be on the page at once (the phone one under
  // the upload box, the desktop one in the aside, one of them display:none).
  // A pattern defined inside a hidden svg does not paint for the visible one,
  // so every drawing owns its own pattern id.
  const hatchId = `proof-hatch-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const drawing = proofDrawing(geometry, artUrl ? fit : null);
  const view = corner ? cornerView(geometry, corner) : drawing.view;

  const halo = (rect: Rect) => (
    <rect
      x={rect.x}
      y={rect.y}
      width={rect.w}
      height={rect.h}
      fill="none"
      strokeWidth={4}
      vectorEffect="non-scaling-stroke"
      style={{ stroke: "var(--paper)" }}
    />
  );

  const ink = (rect: Rect, line: { ink: string; dash?: string; width: number }) => (
    <rect
      x={rect.x}
      y={rect.y}
      width={rect.w}
      height={rect.h}
      fill="none"
      strokeWidth={line.width}
      strokeDasharray={line.dash}
      vectorEffect="non-scaling-stroke"
      style={{ stroke: line.ink }}
    />
  );

  return (
    <svg
      viewBox={viewBoxOf(view)}
      role="img"
      aria-label={label}
      data-testid={testId}
      data-corner={corner ?? undefined}
      className="mx-auto block h-auto w-full max-h-[28rem]"
    >
      <defs>
        <pattern
          id={hatchId}
          width="0.06"
          height="0.06"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <line x1="0" y1="0" x2="0" y2="0.06" strokeWidth="0.012" style={{ stroke: "var(--ink-muted)" }} />
        </pattern>
      </defs>

      <rect
        x={drawing.sheet.x}
        y={drawing.sheet.y}
        width={drawing.sheet.w}
        height={drawing.sheet.h}
        style={{ fill: "var(--paper)" }}
      />

      {artUrl && drawing.art && (
        <image
          href={artUrl}
          x={drawing.art.x}
          y={drawing.art.y}
          width={drawing.art.w}
          height={drawing.art.h}
          // Scaled to fill and centred. A file within a hair of the right shape
          // loses a sliver to this; a file that is not is the "different shape"
          // check's business, and it is shown filling the card, cropped.
          preserveAspectRatio="xMidYMid slice"
        />
      )}

      {drawing.hatch && (
        <path d={drawing.band} fillRule="evenodd" style={{ fill: `url(#${hatchId})` }} />
      )}

      <path
        d={drawing.band}
        fillRule="evenodd"
        fillOpacity={0.55}
        style={{ fill: "var(--paper)" }}
      />

      {halo(drawing.sheet)}
      {halo(drawing.trim)}
      {halo(drawing.safe)}

      {ink(drawing.sheet, GUIDE_STYLE.bleed)}
      {ink(drawing.trim, GUIDE_STYLE.cut)}
      {ink(drawing.safe, GUIDE_STYLE.safe)}
    </svg>
  );
}
