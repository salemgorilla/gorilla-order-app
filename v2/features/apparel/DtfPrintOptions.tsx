"use client";

import Chip from "../../components/ui/Chip";
import NumberField from "../../components/ui/NumberField";
import {
  DTF_MAX_SIDE_INCHES,
  dtfBandIndex,
  dtfSizeFor,
  dtfSizeProblem,
  type DtfSize,
  type PrintMethod,
} from "../../lib/dtf";
import { dtfPricingConfig, dtfSizeBands } from "../../lib/dtf-pricing-config";

/**
 * The two DTF questions on the apparel builder (lib/dtf.ts), shared by the
 * website, the counter kiosk and the Pro Desk: how it is printed, then, for
 * DTF, how big each print is. The size takes the place of the ink question,
 * because the size is what the price reads.
 */
export function PrintMethodPicker({
  method,
  onSelect,
}: {
  method: PrintMethod;
  onSelect: (method: PrintMethod) => void;
}) {
  return (
    <div data-testid="print-method">
      <p className="eyebrow">Print Method</p>
      <p className="mb-3 mt-1 text-fine font-medium text-[var(--ink-muted)]">
        Screen printing is priced by ink colors. DTF is a full-color transfer
        pressed onto the garment, priced by print size, from one piece up.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Chip
          label="Screen printing"
          selected={method === "screen"}
          onSelect={() => onSelect("screen")}
        />
        <Chip
          label="DTF transfer"
          selected={method === "dtf"}
          onSelect={() => onSelect("dtf")}
        />
      </div>
    </div>
  );
}

const keep = (value: number) => value;

export function DtfSizeFields({
  printLocations,
  sizes,
  images,
  repeatDesign,
  onSetSize,
  onSetImages,
  onSetRepeatDesign,
}: {
  printLocations: string[];
  sizes: Record<string, DtfSize>;
  /** Different pieces of art, 1 to the number of placements. */
  images: number;
  repeatDesign: boolean;
  onSetSize: (location: string, size: DtfSize) => void;
  /** null when it is one per placement, so a new placement counts too. */
  onSetImages: (images: number | null) => void;
  onSetRepeatDesign: (repeat: boolean) => void;
}) {
  return (
    <div
      data-testid="dtf-sizes"
      className="border border-[var(--rule)] bg-[var(--shirt-blank)] p-5"
    >
      <p className="eyebrow">DTF Print Sizes</p>
      <p className="mt-1 text-fine font-medium leading-5 text-[var(--ink-muted)]">
        {printLocations.length > 0
          ? "Width and height of each print. We start you at the usual size and confirm yours on the proof. Any number of colors is the same price."
          : "Choose a print location above and its size shows here."}
      </p>

      {printLocations.map((location) => {
        const size = dtfSizeFor(location, sizes);
        const band = dtfBandIndex(size);
        const problem = dtfSizeProblem(location, size);
        const id = `dtf-${location.toLowerCase().replace(/[^a-z]+/g, "-")}`;

        return (
          <div key={location} className="mt-4 border-t border-[var(--rule-faint)] pt-4">
            <p className="text-fine font-bold text-[var(--ink-black)]">{location}</p>
            <div className="mt-2 grid grid-cols-2 gap-3">
              <NumberField
                id={`${id}-width`}
                label="Width"
                value={size.width}
                min={0.5}
                max={DTF_MAX_SIDE_INCHES}
                step="any"
                unit="in"
                snap={keep}
                onChange={(width) => onSetSize(location, { ...size, width })}
              />
              <NumberField
                id={`${id}-height`}
                label="Height"
                value={size.height}
                min={0.5}
                max={DTF_MAX_SIDE_INCHES}
                step="any"
                unit="in"
                snap={keep}
                onChange={(height) => onSetSize(location, { ...size, height })}
              />
            </div>
            {problem ? (
              <p className="mt-2 text-fine font-bold text-[var(--rush-red)]">{problem}</p>
            ) : (
              band !== null && (
                <p className="mt-2 text-fine font-medium text-[var(--ink-muted)]">
                  Priced as {dtfSizeBands[band].label.toLowerCase()}.
                </p>
              )
            )}
          </div>
        );
      })}

      {dtfPricingConfig.setupFeePerImage > 0 && printLocations.length > 1 && !repeatDesign && (
        <div className="mt-5 border-t border-[var(--rule-faint)] pt-4" data-testid="dtf-images">
          <p className="text-fine font-bold text-[var(--ink-black)]">
            How many different images are we printing?
          </p>
          <p className="mb-3 mt-1 text-fine font-medium leading-5 text-[var(--ink-muted)]">
            The same art in two spots counts as one image.
          </p>
          <div className="grid grid-cols-4 gap-3">
            {printLocations.map((location, index) => (
              <Chip
                key={location}
                label={String(index + 1)}
                selected={images === index + 1}
                onSelect={() =>
                  onSetImages(index + 1 === printLocations.length ? null : index + 1)
                }
              />
            ))}
          </div>
        </div>
      )}

      {dtfPricingConfig.setupFeePerImage > 0 && (
        <label className="mt-5 flex min-h-[44px] cursor-pointer items-start gap-3 border-t border-[var(--rule-faint)] pt-4">
          <input
            type="checkbox"
            checked={repeatDesign}
            onChange={(event) => onSetRepeatDesign(event.target.checked)}
            className="mt-1 h-5 w-5 shrink-0 accent-[var(--gorilla-green)]"
          />
          <span>
            <span className="block text-fine font-bold text-[var(--ink-black)]">
              Gorilla has printed this exact design as DTF before
            </span>
            <span className="mt-1 block text-fine font-medium leading-5 text-[var(--ink-muted)]">
              A new design has a ${dtfPricingConfig.setupFeePerImage.toFixed(2)}{" "}
              setup per image. Repeats have none; we check before confirming.
            </span>
          </span>
        </label>
      )}
    </div>
  );
}
