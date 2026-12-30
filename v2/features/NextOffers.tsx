"use client";

import { useShopToday } from "../components/DealStrip";
import { nextOrderOffers } from "../lib/featured-deals";

const money = (n: number) => `$${n.toFixed(2)}`;

/**
 * After an order: the same art on something else. At the very end of the
 * confirmation, under the pay button and the backup actions, and in a new
 * tab, so a customer who looks cannot lose the page they still have to pay
 * on. Real prices from lib/deals.ts, nothing with a clock on it.
 */
export default function NextOffers({
  flow,
}: {
  flow: "stickers" | "apparel" | "signs" | "paper";
}) {
  const offers = nextOrderOffers(flow, useShopToday());
  if (offers.length === 0) return null;

  return (
    <section
      aria-labelledby="next-offers-heading"
      data-testid="next-offers"
      className="mt-10 border-t border-[var(--rule)] pt-6"
    >
      <h2
        id="next-offers-heading"
        className="text-lede font-bold tracking-display text-[var(--ink-black)]"
      >
        The same art on something else
      </h2>
      <p className="mt-1 text-fine font-medium text-[var(--ink-muted)]">
        A separate order, whenever you like. Opens in a new tab.
      </p>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {offers.map((offer) => (
          <li key={offer.id} className="flex">
            <a
              href={offer.href}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full flex-col border border-[var(--rule)] bg-[var(--shirt-blank)] p-4 transition-colors duration-[120ms] ease-linear hover:border-[var(--ink-black)] hover:bg-[var(--paper)]"
            >
              <span className="text-body font-bold text-[var(--ink-black)]">{offer.title}</span>
              <span className="mt-1 text-fine font-medium leading-5 text-[var(--ink-muted)]">
                {offer.detail}
              </span>
              <span className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-3">
                <span className="text-value font-bold text-[var(--gorilla-green)]">
                  {money(offer.price)}
                </span>
                {offer.regularPrice !== null && (
                  <span className="text-fine font-medium text-[var(--ink-muted)]">
                    <span className="sr-only">Regular price </span>
                    <s>{money(offer.regularPrice)}</s>
                  </span>
                )}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
