"use client";

import Chip from "../../components/ui/Chip";
import { digitizingNote, stitchBandFor, stitchBandLabel } from "../../lib/embroidery";
import { EMBROIDERY_MAX_STITCHES, EMBROIDERY_STITCH_BANDS } from "../../lib/embroidery-pricing-config";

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
  repeatDesign,
  onSetStitches,
  onSetRepeatDesign,
}: {
  stitches: number;
  repeatDesign: boolean;
  onSetStitches: (stitches: number) => void;
  onSetRepeatDesign: (repeatDesign: boolean) => void;
}) {
  const chosen = stitchBandFor(stitches);

  return (
    <div data-testid="embroidery-options">
      <p className="eyebrow">Embroidery</p>
      <p className="mt-1 text-fine font-medium leading-5 text-[var(--ink-muted)]">
        One design, stitched on the front. The price covers{" "}
        <span className="font-bold text-[var(--ink-black)]">
          {stitchBandLabel(EMBROIDERY_MAX_STITCHES).toLowerCase()}
        </span>
        . A bigger or more detailed design takes more, and
        we price it from your artwork.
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
      <label className="mt-5 flex min-h-[48px] cursor-pointer items-start gap-3 border-t border-[var(--hair)] pt-4">
        <input
          type="checkbox"
          checked={repeatDesign}
          onChange={(event) => onSetRepeatDesign(event.target.checked)}
          className="mt-1 h-5 w-5 shrink-0 accent-[var(--fur-purple)]"
        />
        <span>
          <span className="block text-fine font-bold text-[var(--ink-black)]">
            Gorilla has embroidered this exact design before
          </span>
          <span
            data-testid="digitizing-note"
            className="mt-1 block text-fine font-medium leading-5 text-[var(--ink-muted)]"
          >
            {digitizingNote({ embroideryRepeatDesign: repeatDesign })}
          </span>
        </span>
      </label>
    </div>
  );
}
