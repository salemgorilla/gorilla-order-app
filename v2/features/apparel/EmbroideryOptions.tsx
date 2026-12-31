"use client";

import Chip from "../../components/ui/Chip";
import { DIGITIZING_NOTE, stitchBandFor, stitchBandLabel } from "../../lib/embroidery";
import { EMBROIDERY_STITCH_BANDS } from "../../lib/embroidery-pricing-config";

/**
 * The one embroidery question on the apparel builder (lib/embroidery.ts),
 * shared by the website, the counter kiosk and the Pro Desk. It takes the
 * place of the print method, the placements and the ink colors.
 *
 * Almost nobody knows their stitch count, so the first band is already
 * chosen, and the words say what the price covers and who counts.
 */
export function EmbroideryOptions({
  stitches,
  onSetStitches,
}: {
  stitches: number;
  onSetStitches: (stitches: number) => void;
}) {
  const chosen = stitchBandFor(stitches);

  return (
    <div data-testid="embroidery-options">
      <p className="eyebrow">Embroidery</p>
      <p className="mt-1 text-fine font-medium leading-5 text-[var(--ink-muted)]">
        One design, stitched on the front. This price covers{" "}
        <span className="font-bold text-[var(--ink-black)]">
          {stitchBandLabel(chosen).toLowerCase()}
        </span>
        . Bigger or more detailed designs take more stitches and cost more.
      </p>
      <p className="mb-3 mt-2 text-fine font-medium leading-5 text-[var(--ink-muted)]">
        Not sure how many yours has? Leave it as it is. We count them from your
        artwork and confirm your price before you pay.
      </p>
      <div className="grid grid-cols-2 gap-3" role="group" aria-label="Stitch count">
        {EMBROIDERY_STITCH_BANDS.map((band) => (
          <Chip
            key={band}
            label={stitchBandLabel(band)}
            selected={band === chosen}
            onSelect={() => onSetStitches(band)}
          />
        ))}
      </div>
      <p
        data-testid="digitizing-note"
        className="mt-3 text-fine font-medium leading-5 text-[var(--ink-black)]"
      >
        {DIGITIZING_NOTE}
      </p>
    </div>
  );
}
