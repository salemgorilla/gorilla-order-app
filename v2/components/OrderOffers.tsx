"use client";

import { useState } from "react";

import type { OfferRow } from "../lib/order-offers";

/** "+$45.97", "-$34.85", or words when nothing moves. */
export function offerDelta(row: Pick<OfferRow, "delta" | "approximate">): string {
  if (Math.abs(row.delta) < 0.005) return "No extra cost";
  const sign = row.delta > 0 ? "+" : "−";
  return `${row.approximate ? "about " : ""}${sign}$${Math.abs(row.delta).toFixed(2)}`;
}

/**
 * Under the builder on the details step: what is worth adding to this order,
 * and, folded away, what would bring its price down (lib/order-offers.ts has
 * the rules and the arithmetic).
 *
 * A plain list on the page. Nothing pops up, nothing is ticked in advance,
 * and scrolling past it is a complete answer. "No thanks" is there for
 * somebody who would rather not see it again on this order.
 */
export default function OrderOffers({
  rows,
  taxIncluded,
  onTake,
}: {
  rows: OfferRow[];
  /** The bar's figure carries MA sales tax on this product. */
  taxIncluded: boolean;
  onTake: (row: OfferRow) => void;
}) {
  const [hidden, setHidden] = useState(false);
  const [taken, setTaken] = useState<string | null>(null);

  const more = rows.filter((row) => row.kind === "more");
  const less = rows.filter((row) => row.kind === "less");
  if (more.length === 0 && less.length === 0) return null;

  function take(row: OfferRow) {
    setTaken(row.title);
    onTake(row);
  }

  const list = (items: OfferRow[]) => (
    <ul className="divide-y divide-[var(--rule-faint)] border-t border-[var(--rule-faint)]">
      {items.map((row) => (
        <li
          key={row.id}
          data-testid={`offer-${row.id}`}
          className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-3 py-4 sm:grid-cols-[1fr_auto_9.5rem]"
        >
          <div>
            <p className="text-body font-bold leading-6 text-[var(--ink-black)]">{row.title}</p>
            <p className="mt-0.5 text-fine font-medium leading-5 text-[var(--ink-muted)]">
              {row.detail}
            </p>
          </div>
          <p
            data-testid="offer-delta"
            className="spec whitespace-nowrap text-right text-fine font-bold text-[var(--ink-black)]"
          >
            {offerDelta(row)}
          </p>
          {row.action && (
            <button
              type="button"
              onClick={() => take(row)}
              className="col-span-2 min-h-[44px] w-full cursor-pointer border border-[var(--ink-black)] bg-[var(--paper)] px-3 text-fine font-bold text-[var(--ink-black)] transition-colors duration-[120ms] ease-linear hover:bg-[var(--ink-black)] hover:text-[var(--paper)] active:translate-x-[2px] active:translate-y-[2px] sm:col-span-1"
            >
              {row.action}
            </button>
          )}
        </li>
      ))}
    </ul>
  );

  return (
    <section
      aria-label="Ways to change this order"
      data-testid="order-offers"
      className="border border-[var(--rule)] bg-[var(--shirt-blank)] p-5"
    >
      {/* Announced, and always in the document so that it is. */}
      <p role="status" className="sr-only">
        {taken ? `Order changed: ${taken}` : ""}
      </p>

      {more.length > 0 && !hidden && (
        <>
          <div className="mb-3 flex items-center justify-between gap-4">
            <h3 className="text-lede font-bold">Worth adding?</h3>
            <button
              type="button"
              onClick={() => setHidden(true)}
              className="min-h-[44px] shrink-0 cursor-pointer text-fine font-medium text-[var(--ink-muted)] underline underline-offset-4 transition-colors duration-[120ms] ease-linear hover:text-[var(--ink-black)]"
            >
              No thanks
            </button>
          </div>
          {list(more)}
        </>
      )}

      {less.length > 0 && (
        <details className={more.length > 0 && !hidden ? "border-t border-[var(--rule)]" : ""}>
          <summary className="flex min-h-[44px] cursor-pointer items-center py-3 text-fine font-bold text-[var(--ink-black)] underline decoration-1 underline-offset-4 transition-colors duration-[120ms] ease-linear hover:text-[var(--gorilla-green)]">
            Over budget? {less.length === 1 ? "One way" : `${less.length} ways`} to spend less
          </summary>
          {list(less)}
        </details>
      )}

      {(!hidden || less.length > 0) && (
        <p className="pt-3 text-fine font-medium text-[var(--ink-muted)]">
          {taxIncluded
            ? "Added and saved amounts include the estimated sales tax."
            : "Amounts are the change to your estimate."}
        </p>
      )}
    </section>
  );
}
