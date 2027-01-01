"use client";

import { hasOversizeScreens, sleeveCount } from "../../lib/apparel-pricing";
import { describePrint, isDtfQuote, nextDtfBreak } from "../../lib/dtf";
import { digitizingNote, isEmbroideryQuote, nextEmbroideryBreak } from "../../lib/embroidery";
import { isOneSize } from "../../lib/one-size";
import type { ApparelQuote } from "../../lib/apparel";
import { describeAssumedMix } from "../../lib/apparel-blend";
import type { ApparelPricingResult } from "../../lib/apparel-pricing";
import { apparelPricingConfig } from "../../lib/apparel-pricing-config";
import type { ArtworkAnalysis } from "../../lib/artwork";
import { shouldListGarments } from "../../lib/apparel-cart-lines";
import ApparelMoney from "./ApparelMoney";
import type { SsCatalogColor } from "../types";
import { DEAL_PAYMENT_TERMS } from "../../lib/deal-payment";
import type { ApparelLineEach } from "../../lib/apparel-per-line";
import type { UnpricedGarmentCopy } from "../../lib/garment-cost";

type Props = {
  /** The first garment's color, for what its sizes cost. */
  garmentColor?: SsCatalogColor | null;
  apparelQuote: ApparelQuote;
  apparelPricing: ApparelPricingResult;
  /**
   * Set when a garment in the quote has no price. The card then shows no
   * total, no each and no breakdown, and says this instead. See
   * lib/garment-cost.ts.
   */
  unpricedGarment?: UnpricedGarmentCopy | null;
  /**
   * What the figure stands on. "assumed": the blended garment price with
   * the stated size mix — shown WITH the assumption, on the same screen,
   * per the handoff. "exact": every size priced from its own SKU.
   */
  apparelEstimateBasis: "assumed" | "exact";
  artworkAnalysis: ArtworkAnalysis | null;
  /**
   * Every garment in the quote, line one first. One entry on an ordinary
   * order, and the card reads exactly as it always has; several, and the
   * Product/Quantity/Color rows give way to a list, because "Quantity 36"
   * over "Color White" would be describing a cart as one shirt.
   */
  /**
   * Each garment's own per-piece figure — apparelLineEach(). Handed down
   * rather than derived here: one derivation, read by three surfaces, so
   * they cannot disagree.
   */
  apparelEach?: ApparelLineEach[];
  garmentLines?: Array<{
    garmentLabel: string;
    colorName: string;
    quantity: number;
    garmentTotal: number;
    /** "M-12, L-6" — this garment's own sizes, when it has them. */
    sizeBreakdown?: string;
  }>;
  /**
   * A flat-rate offer (lib/hoodie-special.ts). Its price is one figure per
   * piece with printing and setup inside it, so the matrix breakdown —
   * garments, printing, screens, the tier levers, the assumed size mix —
   * describes nothing about it and gives way to the offer's own lines.
   */
  flatRate?: {
    name: string;
    unitPrice: number;
    sides: string;
    /** "hoodies" unless said: the 50 Hoodie Special came first. */
    unit?: string;
    /** The closing line. Defaults to the hoodie special's. */
    note?: string;
  };
  /**
   * The run prints a white underbase (apparelPrintSpec). The price already
   * charges it as one more colour and screen; this says so beside the ink,
   * so "1 color" over $50 of screens is not a puzzle. Never set for a
   * flat-rate offer, whose price covers it.
   */
  underbase?: boolean;
};

/**
 * The next quantity price break above the current count, so the card can
 * name the lever ("at 50 shirts the printing rate drops") instead of
 * leaving the customer to email three times hunting for it.
 */
function nextQuantityBreak(quantity: number): number | null {
  const above = apparelPricingConfig.tiers
    .map((tier) => tier.minQuantity)
    .filter((min) => min > quantity);

  return above.length > 0 ? Math.min(...above) : null;
}

export default function ApparelSummaryCard({
  garmentColor,
  apparelQuote,
  apparelPricing,
  unpricedGarment = null,
  apparelEstimateBasis,
  artworkAnalysis,
  apparelEach = [],
  garmentLines = [],
  flatRate,
  underbase = false,
}: Props) {
  // See shouldListGarments: not simply "more than one line" — a quote
  // whose only priced garment is an ADDED one has to list it, or the card
  // describes the configured garment nobody ordered.
  const isDtf = isDtfQuote(apparelQuote);
  const isEmbroidery = isEmbroideryQuote(apparelQuote);
  const isCart = shouldListGarments(garmentLines, apparelQuote.quantity);

  // The run: every garment on a cart, the configurator's count otherwise.
  // Also the divisor behind the per-piece figure in ApparelMoney below.
  const runQuantity = isCart
    ? garmentLines.reduce((sum, line) => sum + line.quantity, 0)
    : apparelQuote.quantity;

  const nextBreak = isEmbroidery
    ? nextEmbroideryBreak(runQuantity)
    : isDtf
    ? nextDtfBreak(runQuantity)
    : nextQuantityBreak(apparelQuote.quantity);

  return (
    <div className=" border-2 border-[var(--ink-black)] bg-[var(--paper)] p-6">
      <p className="eyebrow">
        Apparel summary
      </p>

      <div className="mt-5 space-y-3 text-fine font-medium text-[var(--ink-muted)]">
        {isCart ? (
          <div>
            <p className="text-spec font-bold text-[var(--ink-muted)]">
              Garments ·{" "}
              {garmentLines.reduce((sum, line) => sum + line.quantity, 0)} pieces
            </p>
            <ul className="mt-2 space-y-1">
              {garmentLines.map((line, index) => (
                <li
                  key={`${line.garmentLabel}-${line.colorName}-${index}`}
                  className="flex justify-between gap-4"
                >
                  <span className="text-[var(--ink-black)]">
                    <span className="spec font-bold">{line.quantity}</span> ×{" "}
                    {line.garmentLabel} / {line.colorName}
                    {/* This garment's own sizes. The Size Breakdown panel
                        below is the FIRST garment's and is hidden on a
                        cart, where every garment has its own. */}
                    {(line.sizeBreakdown || "").trim() && (
                      <span className="block text-fine font-medium text-[var(--ink-muted)]">
                        {line.sizeBreakdown}
                      </span>
                    )}
                  </span>
                  <span className="spec text-right font-bold text-[var(--ink-black)]">
                    {line.garmentTotal > 0
                      ? `$${line.garmentTotal.toFixed(2)}`
                      : "Not priced yet"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <>
            <div className="flex justify-between gap-4">
              <span>Product</span>
              <span className="text-right font-bold text-[var(--ink-black)]">{apparelQuote.garmentType}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span>Quantity</span>
              <span className="text-right font-bold text-[var(--ink-black)]">{apparelQuote.quantity}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span>Color</span>
              <span className="text-right font-bold text-[var(--ink-black)]">{apparelQuote.garmentColor}</span>
            </div>
          </>
        )}
        <div className="flex justify-between gap-4">
          <span>Locations</span>
          <span className="text-right font-bold text-[var(--ink-black)]">{apparelQuote.printLocations.join(", ")}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span>{isEmbroidery ? "Decoration" : isDtf ? "Print" : "Ink"}</span>
          <span className="text-right font-bold text-[var(--ink-black)]">{describePrint(apparelQuote)}
            {underbase && !flatRate ? " + white underbase" : ""}
          </span>
        </div>

        {!apparelQuote.specialOrder && !unpricedGarment && (
          <>
            <div className="flex justify-between gap-4">
              <span>Estimated each</span>
              <span className="text-right font-bold text-[var(--ink-black)]">
                ${apparelPricing.unitPrice.toFixed(2)}
              </span>
            </div>

            <div className="flex justify-between gap-4">
              <span>Estimated total</span>
              <span className="text-right font-bold text-[var(--ink-black)]">
                ${apparelPricing.total.toFixed(2)}
              </span>
            </div>
          </>
        )}

        {/* The special covers the underbase, so "+ underbase" here would
            read as a charge the customer is not paying. */}
        {artworkAnalysis?.estimatedColorCount && !flatRate && !isDtf && !isEmbroidery && (
          <div className="flex justify-between gap-4">
            <span>Auto count</span>
            <span className="text-right font-bold text-[var(--ink-black)]">
              {artworkAnalysis.estimatedColorCount}
              {underbase ? " + underbase" : ""}
            </span>
          </div>
        )}
      </div>

      {/* One garment: one panel. On a cart each garment carries its own
          sizes in the list above, and a single panel here would show the
          first garment's under a heading that reads as the whole order's. */}
      {!isCart && !isOneSize(garmentColor) && (
        <div className="on-ash bg-[var(--ash)] mt-5 p-4">
          <p className="text-spec font-bold text-[var(--ink-muted)]">
            Size breakdown
          </p>
          <p className="mt-2 text-fine font-bold text-[var(--ink-black)]">
            {apparelQuote.sizeBreakdown || "Not entered yet"}
          </p>
        </div>
      )}

      {/* A special order has no price to panel. The engine still returns a
          figure, but it is printing and screens over a garment the catalogue
          could not price — on the day this was caught, "$169.00" with
          Garments at $0.00, for a job the payload marks quoteRequired and
          the shop email files as SPECIAL ORDER - NEEDS A HAND QUOTE. Signs
          already show "Priced by hand" here; apparel was the sibling that
          did not. */}
      {flatRate ? (
        <div
          data-testid="hoodie-special-summary"
          className="on-ash mt-5 bg-[var(--ash)] p-4"
        >
          <p className="text-spec font-bold text-[var(--ink-black)]">
            {flatRate.name}
          </p>

          <div className="mt-4 space-y-2 text-fine font-medium text-[var(--ink-muted)]">
            <div className="flex justify-between gap-4">
              <span>
                {runQuantity} {flatRate.unit ?? "hoodies"} × ${flatRate.unitPrice.toFixed(2)}{" "}
                ({flatRate.sides})
              </span>
              <span className="text-right font-bold text-[var(--ink-black)]">
                ${apparelPricing.total.toFixed(2)}
              </span>
            </div>

            <div className="flex justify-between gap-4">
              <span>Printing and setup</span>
              <span className="text-right font-bold text-[var(--ink-black)]">
                Included
              </span>
            </div>

            <p className="mt-3 border-t border-[var(--hair)] pt-3 text-fine font-bold leading-5 text-[var(--ink-black)]">
              {flatRate.note ?? "Flat rate. Size, color and ink count don\u2019t change it."}
            </p>
          </div>
        </div>
      ) : apparelQuote.specialOrder ? (
        <div className="on-ash mt-5 bg-[var(--ash)] p-4">
          <p className="text-fine font-bold text-[var(--ink-black)]">
            Priced by hand
          </p>
          <p className="mt-2 text-fine font-medium leading-6 text-[var(--ink-muted)]">
            Special orders are quoted by Gorilla Printing — we reply with your
            price before anything is agreed.
          </p>
        </div>
      ) : unpricedGarment ? (
        <div
          data-testid="garment-unpriced"
          className="on-ash mt-5 bg-[var(--ash)] p-4"
        >
          <p className="text-fine font-bold text-[var(--ink-black)]">
            {unpricedGarment.title}
          </p>
          <p className="mt-2 text-fine font-medium leading-6 text-[var(--ink-muted)]">
            {unpricedGarment.body}
          </p>
        </div>
      ) : (
      <div className="on-ash mt-5 bg-[var(--ash)] p-4">
        <p className="text-spec font-bold text-[var(--ink-black)]">
          Estimated apparel pricing
        </p>

        <div className="mt-4 space-y-2 text-fine font-medium text-[var(--ink-muted)]">
          <div className="flex justify-between gap-4">
            <span>Garments</span>
            <span className="text-right font-bold text-[var(--ink-black)]">
              ${apparelPricing.garmentTotal.toFixed(2)}
            </span>
          </div>

          <div className="flex justify-between gap-4">
            <span>{isEmbroidery ? "Embroidery" : "Printing"}</span>
            <span className="text-right font-bold text-[var(--ink-black)]">
              ${apparelPricing.printTotal.toFixed(2)}
            </span>
          </div>

          {(apparelPricing.sleeveExtraUnit ?? 0) > 0 && (
            <p className="text-fine font-medium leading-5 text-[var(--ink-muted)]">
              Includes ${(apparelPricing.sleeveExtraUnit ?? 0).toFixed(2)} a shirt for{" "}
              {sleeveCount(apparelQuote.printLocations) > 1
                ? "the two sleeve prints"
                : "the sleeve print"}
              .
            </p>
          )}

          <div className="flex justify-between gap-4">
            <span>
              {isEmbroidery ? "Digitizing" : isDtf ? "DTF Setup" : "Setup / Screens"}
            </span>
            <span className="text-right font-bold text-[var(--ink-black)]">
              ${apparelPricing.setupTotal.toFixed(2)}
            </span>
          </div>
          {!isEmbroidery && !isDtf && hasOversizeScreens(apparelQuote.printLocations) && (
            <p className="text-fine font-medium leading-5 text-[var(--ink-muted)]">
              Oversize prints use oversize screens, $
              {apparelPricingConfig.setupFeePerOversizeColor.toFixed(2)} each.
            </p>
          )}
          {(apparelPricing.inkChangeTotal ?? 0) > 0 && (
            <div className="flex justify-between gap-4" data-testid="ink-change-row">
              <span>Ink Changes</span>
              <span className="text-right font-bold text-[var(--ink-black)]">
                ${(apparelPricing.inkChangeTotal ?? 0).toFixed(2)}
              </span>
            </div>
          )}
          {isEmbroidery && (
            <p className="text-fine font-medium leading-5 text-[var(--ink-muted)]">
              {digitizingNote(apparelQuote)}
            </p>
          )}

          {/* The two figures the order is about, as peers — see
              ApparelMoney. The each used to be a muted row a third the size
              of the total, on the product customers negotiate per piece. */}
          <div className="pt-1">
            <ApparelMoney
              compact
              total={apparelPricing.total}
              unitPrice={apparelPricing.unitPrice}
              lines={apparelEach}
              quantity={runQuantity}
            />
          </div>

          {/* The assumption lives ON THE SAME SCREEN as the number, and the
              asterisk promises the specific thing that removes it — not
              "this is an estimate", which every customer ignores. Once real
              sizes exist the assumption is gone and the line says so. */}
          {/* Was "First garment priced from your sizes; added garments use an
              assumed size mix" on every cart. True only while added garments
              had no size grid — #134 gave them one, and a note that states a
              rule the code no longer follows is worse than no note. */}
          {isOneSize(garmentColor) ? null : apparelEstimateBasis === "exact" ? (
            <p className="mt-3 border-t border-[var(--hair)] pt-3 text-fine font-bold leading-5 text-[var(--ink-black)]">
              Priced from your sizes.
            </p>
          ) : (
            <p className="mt-3 border-t border-[var(--hair)] pt-3 text-fine font-medium leading-5 text-[var(--ink-muted)]">
              * {describeAssumedMix(garmentColor)}{" "}
              <span className="font-bold text-[var(--ink-black)]">
                Enter your sizes and this becomes exact.
              </span>
            </p>
          )}

          {/* Stacey's levers: when the figure moves, this is what moved it.
              She cut count, colours and artwork size across three
              submissions hunting for a price the app never showed — name
              the levers so she can find her own. */}
          <p className="mt-2 text-fine font-medium leading-5 text-[var(--ink-muted)]">
            {apparelPricing.printTierQuantity > runQuantity ? (
              // Never-pay-more (lib/apparel-pricing.ts): said here so a
              // customer at 23 shirts is not told the rate drops at 24
              // when they are already getting it.
              <>
                {isEmbroidery ? "Embroidery" : "Printing"} is charged at the{" "}
                {apparelPricing.printTierQuantity}-piece rate, because that
                costs less than {runQuantity} at the smaller-run rate — you never
                pay more than you would for more{" "}
                {isEmbroidery ? "pieces" : "shirts"}.
              </>
            ) : (
              <>
                {isEmbroidery
                  ? "What moves this number: stitch count and run size"
                  : `What moves this number: ${
                      isDtf ? "print size" : "ink colors"
                    }, print locations, and run size`}
                {nextBreak === null
                  ? "."
                  : isEmbroidery
                  ? ` — at ${nextBreak} pieces the embroidery rate drops.`
                  : ` — at ${nextBreak} shirts the printing rate drops.`}
              </>
            )}
          </p>
        </div>
      </div>
      )}

      <div className="on-ash mt-5 bg-[var(--ash)] p-4">
        <p className="text-fine font-medium leading-6 text-[var(--ink-muted)]">
          {flatRate
            ? `A fixed deal price. ${DEAL_PAYMENT_TERMS} We send a proof before anything goes to print.`
            : unpricedGarment
            ? "Gorilla Printing will review garment availability, artwork, print method, and timeline before confirming the final price."
            : isEmbroidery
            ? "Apparel pricing is an estimate. Gorilla Printing will review garment availability, artwork, stitch count, and timeline before confirming the final price."
            : "Apparel pricing is an estimate. Gorilla Printing will review garment availability, artwork, print method, and timeline before confirming the final price."}
        </p>
      </div>
    </div>
  );
}
