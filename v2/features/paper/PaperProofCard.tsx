"use client";

import { useId } from "react";

import PaperProofSheet from "../../components/preview/PaperProofSheet";
import Chip from "../../components/ui/Chip";
import { PROOF_DELIVERIES, sideAddressed, type ProofLevel } from "../../lib/paper-proof-checks";
import {
  checkCopy,
  DELIVERY_LABEL,
  deliveryCopy,
  deliveryHeading,
  deliverySideWord,
  legendCopy,
  LAYOUT_FROM_ART,
  LAYOUT_LABEL,
  LAYOUT_SAME_PRICE,
  NO_ART_COPY,
  noBackFileCopy,
  PROOF_CAPTION,
  PROOF_EYEBROW,
  proofAriaLabel,
  proofCopyContext,
  proofHeading,
  proofSpecRow,
  readingCopy,
  receivedStripCopy,
  summaryCopy,
} from "../../lib/paper-proof-copy";
import { paperProofNoun, PROOF_LAYOUTS } from "../../lib/paper-proof-geometry";
import { CORNERS, GUIDE_STYLE } from "../../lib/paper-proof-layout";
import { SHOP } from "../../lib/shop";
import type { PaperProofModel } from "./usePaperProof";

/**
 * Order Desk — the paper proof card.
 *
 * Where the plain "your request" preview used to be, for the products that
 * have measured guides. Hairline frame, radius 0, no shadow, one eyebrow.
 * Presentational only: the hook (usePaperProof) holds every choice and every
 * read, so two copies of this card on one page (one for a phone under the
 * upload box, one in the aside) always agree.
 *
 * It is a LAYOUT preview and says so. It never says "approved" or
 * "print-ready", and the caption lists what it did not look at.
 */
type Props = {
  model: PaperProofModel;
  /** Test hook and anchor. Two cards can be on the page; one is hidden. */
  testId?: string;
  /**
   * The review step's card. The customer has been through the drawing by now
   * and the next thing on a phone is the send button, so the three-line key
   * folds into a disclosure instead of standing open. Nothing is removed: the
   * rows, the layout and the caption stay.
   */
  compact?: boolean;
};

/** Level to treatment. The words carry the meaning; the rule and tint repeat it. */
const LEVEL_STYLE: Record<ProofLevel, string> = {
  pass: "border-l-[var(--gorilla-green)] bg-[var(--surface-ok)] text-[var(--gorilla-green-dark)]",
  warn: "border-l-[var(--ink-warn)] bg-[var(--surface-warn)] text-[var(--ink-warn)]",
  fail: "border-l-[var(--rush-red)] bg-[var(--surface-rush)] text-[var(--rush-red)]",
  note: "border-l-[var(--rule)] bg-[var(--shirt-blank)] text-[var(--ink-muted)]",
};

const notice =
  "border border-[var(--rule)] border-l-4 border-l-[var(--rule)] bg-[var(--shirt-blank)] p-4 text-fine font-medium text-[var(--ink-muted)]";

const secondaryButton = [
  "min-h-[44px] cursor-pointer border border-[var(--rule)] bg-[var(--paper)] px-4 py-2",
  "text-fine font-bold text-[var(--ink-black)]",
  "transition-colors duration-[120ms] ease-linear",
  "hover:border-[var(--ink-black)] hover:bg-[var(--ink-black)] hover:text-[var(--paper)]",
  "active:translate-x-[2px] active:translate-y-[2px]",
].join(" ");

/** A sentence with the shop's address in it, the address made a mailto link (as the footer does). */
function WithShopEmail({ text }: { text: string }) {
  const at = text.indexOf(SHOP.email);
  if (at < 0) return <>{text}</>;

  return (
    <>
      {text.slice(0, at)}
      <a className="underline decoration-1 underline-offset-2" href={`mailto:${SHOP.email}`}>
        {SHOP.email}
      </a>
      {text.slice(at + SHOP.email.length)}
    </>
  );
}

function Swatch({ line }: { line: keyof typeof GUIDE_STYLE }) {
  const { ink, dash, width } = GUIDE_STYLE[line];

  return (
    <svg width="32" height="10" viewBox="0 0 32 10" aria-hidden="true" className="shrink-0">
      <line
        x1="1"
        y1="5"
        x2="31"
        y2="5"
        strokeWidth={width + 0.5}
        strokeDasharray={dash}
        style={{ stroke: ink }}
      />
    </svg>
  );
}

export default function PaperProofCard({ model, testId = "paper-proof", compact = false }: Props) {
  const ids = useId();
  const { geometry } = model;

  if (!model.supported || !geometry) return null;

  const noun = paperProofNoun(geometry.productId);
  const active = model.sides[model.side];
  const result = active?.result;
  // Every side's rows are listed together, whichever side the drawing is
  // showing: a note about the back must not hide behind a tab the customer
  // never taps.
  const shown = [model.sides.front, model.sides.back].flatMap((entry) => (entry ? [entry] : []));
  const summary = summaryCopy(shown.map((entry) => entry.result));

  // What each side has to say, and whether it asks how its art is coming. A side
  // with no file asks; the back asks once the front has been dealt with (a file
  // on it, or an answer of its own) or when the customer has opened the back,
  // so a card with nothing on it yet is not met with two lists of four buttons.
  const frontResult = model.sides.front?.result;
  const blocks = shown
    .map((entry) => {
      const side = entry.result.side;
      const delivery = entry.result.delivery ?? "upload";
      const noFile = entry.result.kind === "none";
      const asks =
        noFile &&
        (side === "front" || (frontResult ? sideAddressed(frontResult) : false) || model.side === "back");

      return {
        entry,
        side,
        word: deliverySideWord(side, model.printsBack),
        delivery,
        said: noFile && delivery !== "upload" ? delivery : null,
        asks,
      };
    })
    .filter((block) => block.entry.result.checks.length > 0 || block.said || block.asks);

  const hasArt = Boolean(active?.url);
  const fit = result?.fit ?? null;

  const legend = (
    <dl className="space-y-3">
      {legendCopy(proofCopyContext(geometry)).map((line) => (
        <div key={line.id}>
          <dt className="flex items-center gap-2 text-fine font-bold text-[var(--ink-black)]">
            <Swatch line={line.id} />
            {line.name}
          </dt>
          <dd className="mt-1 text-fine text-[var(--ink-muted)]">{line.says}</dd>
        </div>
      ))}
    </dl>
  );

  return (
    <section
      data-testid={testId}
      aria-labelledby={`${ids}-heading`}
      className="border border-[var(--rule)] bg-[var(--paper)] p-4 sm:p-6"
    >
      <p className="eyebrow">{PROOF_EYEBROW}</p>

      <h3 id={`${ids}-heading`} className="mt-2 text-head font-bold tracking-display">
        {proofHeading(noun)}
      </h3>

      <p className="spec mt-2 text-spec text-[var(--ink-muted)]" data-testid="paper-proof-spec">
        {proofSpecRow(geometry)}
      </p>

      <div className="mt-5" role="group" aria-labelledby={`${ids}-layout`}>
        <p id={`${ids}-layout`} className="text-fine font-semibold text-[var(--ink-black)]">
          Layout
        </p>

        <div className="mt-2 grid grid-cols-2 gap-3">
          {PROOF_LAYOUTS.map((layout) => (
            <Chip
              key={layout}
              label={LAYOUT_LABEL[layout]}
              selected={model.layout === layout}
              onSelect={() => model.setLayout(layout)}
            />
          ))}
        </div>

        <p className="mt-2 text-fine font-medium text-[var(--ink-muted)]">{LAYOUT_SAME_PRICE}</p>

        {model.layoutBy === "art" && (
          <p className="mt-1 text-fine font-medium text-[var(--ink-muted)]">{LAYOUT_FROM_ART}</p>
        )}
      </div>

      {model.printsBack && (
        <div className="mt-5" role="group" aria-labelledby={`${ids}-side`}>
          <p id={`${ids}-side`} className="text-fine font-semibold text-[var(--ink-black)]">
            Side
          </p>

          <div className="mt-2 grid grid-cols-2 gap-3">
            <Chip
              label="Front"
              selected={model.side === "front"}
              onSelect={() => model.setSide("front")}
            />
            <Chip
              label="Back"
              selected={model.side === "back"}
              onSelect={() => model.setSide("back")}
            />
          </div>
        </div>
      )}

      <div className="mt-5 space-y-3">
        {result?.kind === "received" && active?.fileName && (
          <p
            className="spec break-all border border-[var(--rule)] border-l-4 border-l-[var(--gorilla-green)] bg-[var(--surface-ok)] p-3 text-spec font-bold text-[var(--ink-black)]"
            data-testid="paper-proof-received"
          >
            {receivedStripCopy(active.fileName)}
          </p>
        )}

        {result?.kind === "reading" && <p className={notice}>{readingCopy()}</p>}

        {result?.kind === "none" && model.side === "front" && <p className={notice}>{NO_ART_COPY}</p>}

        {result?.kind === "none" && model.side === "back" && (
          <p className={notice}>{noBackFileCopy(noun)}</p>
        )}

        <PaperProofSheet
          geometry={geometry}
          fit={fit}
          artUrl={active?.url ?? null}
          corner={model.corner}
          label={proofAriaLabel({
            side: model.side,
            noun,
            geometry,
            hasArt,
            summary,
          })}
          testId="paper-proof-sheet"
        />

        <div>
          <button
            type="button"
            aria-pressed={model.corner !== null}
            onClick={() => model.setCorner(model.corner ? null : "top-left")}
            className={secondaryButton}
          >
            {model.corner ? `Show the whole ${noun}` : "Zoom in on a corner"}
          </button>
        </div>

        {model.corner && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" role="group" aria-label="Corner">
            {CORNERS.map((corner) => (
              <Chip
                key={corner.id}
                label={corner.label}
                selected={model.corner === corner.id}
                onSelect={() => model.setCorner(corner.id)}
              />
            ))}
          </div>
        )}
      </div>

      {blocks.length > 0 && (
        <div className="mt-5" data-testid="paper-proof-checks">
          {summary && (
            <p aria-live="polite" className="text-fine font-bold text-[var(--ink-black)]">
              {summary}
            </p>
          )}

          {blocks.map(({ entry, side, word, delivery, said, asks }) => (
            <div key={side} className="mt-3" data-side={side}>
              {model.printsBack && (
                <p className="spec text-spec font-bold uppercase tracking-eyebrow text-[var(--ink-muted)]">
                  {side === "front" ? "Front" : "Back"}
                </p>
              )}

              {(entry.result.checks.length > 0 || said) && (
                <ul aria-live="polite" className="mt-2 space-y-2">
                  {entry.result.checks.map((check) => {
                    const copy = checkCopy(check, proofCopyContext(geometry, entry.result));

                    return (
                      <li
                        key={check.id}
                        data-check={check.code}
                        className={`border border-[var(--rule)] border-l-4 p-3 text-fine ${LEVEL_STYLE[copy.level]}`}
                      >
                        <span className="font-bold">{copy.lead}</span>{" "}
                        <span className="font-medium">{copy.body}</span>
                      </li>
                    );
                  })}

                  {said && (
                    <li
                      data-delivery={said}
                      className={`border border-[var(--rule)] border-l-4 p-3 text-fine ${LEVEL_STYLE.note}`}
                    >
                      <span className="font-bold">{deliveryCopy(said, word).lead}</span>{" "}
                      <span className="font-medium">
                        <WithShopEmail text={deliveryCopy(said, word).body} />
                      </span>
                    </li>
                  )}
                </ul>
              )}

              {asks && (
                <div className="mt-3" role="group" aria-labelledby={`${ids}-delivery-${side}`}>
                  <p id={`${ids}-delivery-${side}`} className="text-fine font-semibold text-[var(--ink-black)]">
                    {deliveryHeading(word)}
                  </p>

                  <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {PROOF_DELIVERIES.map((choice) => (
                      <Chip
                        key={choice}
                        label={DELIVERY_LABEL[choice]}
                        selected={delivery === choice}
                        onSelect={() => model.setDelivery(side, choice)}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {compact ? (
        <details className="mt-5 border-t border-[var(--rule-faint)] pt-2" data-testid="paper-proof-key">
          <summary className="flex min-h-[44px] cursor-pointer items-center text-fine font-bold text-[var(--ink-black)]">
            What the three lines mean
          </summary>
          {legend}
        </details>
      ) : (
        <div className="mt-5 border-t border-[var(--rule-faint)] pt-4" data-testid="paper-proof-key">
          {legend}
        </div>
      )}

      <p className="mt-5 text-fine font-medium text-[var(--ink-muted)]">{PROOF_CAPTION}</p>
    </section>
  );
}
