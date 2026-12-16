"use client";

import { getInkColorCount } from "../../lib/apparel-pricing";
import { apparelPricingConfig } from "../../lib/apparel-pricing-config";

/** 1 -> "1 color", 3 -> "3 colors". The label the engine reads back. */
export function inkLabel(count: number): string {
  return count === 1 ? "1 color" : `${count} colors`;
}

/**
 * The most ART colours one spot can take: the price sheet's widest column,
 * less the white underbase when the garment needs one (it is a screen too).
 */
export function maxArtColors(hasUnderbase: boolean): number {
  return apparelPricingConfig.maxColorsPerLocation - (hasUnderbase ? 1 : 0);
}

type Props = {
  /** The placement this sets, or null for the order-wide default. */
  location: string | null;
  /** The label in force for this spot ("2 colors"). */
  value: string;
  /** True when staff typed this spot's count; false when it follows the auto count. */
  manual: boolean;
  /** The auto count: what the art reader suggested, or the default. */
  autoValue: string;
  /** The art reader's own count, when a file has been read. */
  artCount: number | null;
  hasUnderbase: boolean;
  onSet: (inkColors: string) => void;
  /** Drop the typed count and follow the auto count again. */
  onUseAuto?: () => void;
};

/**
 * PRINT COLOURS, TYPED — the Pro Desk's ink control.
 *
 * Gabe, 2026-12-15: "I want the option to edit the print color count
 * manually." The website asks with five buttons that stop at "5+ / Full
 * color / Not sure" (priced as 5), and the count follows the art reader
 * until somebody picks. Staff know the job: this is a number box with − and +
 * from 1 to the price sheet's widest column.
 *
 * Auto stays the default. A spot nobody has typed follows the art reader's
 * count, as on the website; typing makes it this spot's own (the same
 * per-location entry the website's buttons write), and "Use auto" hands it
 * back. The art colours only: the white underbase is still added by the
 * engine from the garment colour (lib/light-garments.ts), so the price, the
 * colour minimum and the screen count all follow the number typed here.
 */
export default function InkCountStepper({
  location,
  value,
  manual,
  autoValue,
  artCount,
  hasUnderbase,
  onSet,
  onUseAuto,
}: Props) {
  const max = maxArtColors(hasUnderbase);
  const count = Math.min(getInkColorCount(value), max);
  const screens = count + (hasUnderbase ? 1 : 0);
  const id = `ink-count-${(location || "all").replace(/\W+/g, "-").toLowerCase()}`;
  const set = (next: number) => {
    if (!Number.isFinite(next)) return;
    onSet(inkLabel(Math.min(Math.max(1, Math.round(next)), max)));
  };
  const stepButton =
    "min-h-[44px] min-w-[44px] cursor-pointer border-2 border-[var(--rule)] bg-[var(--paper)] text-lede font-bold text-[var(--ink-black)] hover:border-[var(--ink-black)] disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <div data-ink-count={location || "all"} className="border border-[var(--rule)] bg-white p-3">
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor={id} className="text-fine font-bold text-[var(--ink-black)]">
          Print colors{location ? ` — ${location}` : ""}
        </label>

        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={`One fewer color${location ? ` on ${location}` : ""}`}
            className={stepButton}
            disabled={count <= 1}
            onClick={() => set(count - 1)}
          >
            −
          </button>
          <input
            id={id}
            type="number"
            inputMode="numeric"
            min={1}
            max={max}
            value={count}
            onChange={(event) => set(Number(event.target.value))}
            className="spec h-[44px] w-16 border-2 border-[var(--rule)] text-center text-value font-bold text-[var(--ink-black)]"
          />
          <button
            type="button"
            aria-label={`One more color${location ? ` on ${location}` : ""}`}
            className={stepButton}
            disabled={count >= max}
            onClick={() => set(count + 1)}
          >
            +
          </button>
        </div>

        <span className="spec text-spec text-[var(--ink-muted)]">
          {hasUnderbase
            ? `+1 white underbase = ${screens} screens`
            : `${screens} ${screens === 1 ? "screen" : "screens"} · no underbase`}
        </span>
      </div>

      <p className="mt-2 text-spec font-medium text-[var(--ink-muted)]">
        {manual ? (
          <>
            Set by hand.
            {onUseAuto && (
              <>
                {" "}
                <button
                  type="button"
                  onClick={onUseAuto}
                  className="cursor-pointer font-bold text-[var(--ink-black)] underline"
                >
                  Use auto ({getInkColorCount(autoValue)})
                </button>
              </>
            )}
          </>
        ) : artCount ? (
          `Auto: the art reads about ${artCount} ${artCount === 1 ? "color" : "colors"}. Change it if that's off.`
        ) : (
          "Auto: no art read yet. Set the count by hand."
        )}
      </p>
    </div>
  );
}
