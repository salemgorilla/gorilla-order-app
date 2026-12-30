"use client";

import { useSyncExternalStore } from "react";

import { DEALS, type DealStart } from "../lib/deals";
import { featuredDeals } from "../lib/featured-deals";
import { shopTodayIso } from "../lib/hoodie-special";

const money = (n: number) => `$${n.toFixed(2)}`;
const noSubscription = () => () => {};

/**
 * Today on the shop's clock. The page is static, so on the server this is the
 * empty string, which every date is after: all the deals show, exactly as
 * DealsList does, and an ended one drops off in the browser.
 */
export function useShopToday(): string {
  return useSyncExternalStore(noSubscription, () => shopTodayIso(), () => "");
}

/**
 * The deals, on the first screen of the order page (Gabe, 2026-12-30: "can we
 * better display the offers?"). One compact ticket per deal: what it is, the
 * price, and the regular price struck through beside it (Gabe, 2026-11-23).
 * Pressing one opens the builder with the deal set up.
 *
 * Two up on a phone so all four take less than a screen: this sits between a
 * customer and the product list, and has to be quick to pass.
 */
export default function DealStrip({
  onStart,
  showAllLink,
}: {
  onStart: (start: DealStart) => void;
  /** Off at the kiosk, where /deals would leave the kiosk's own page. */
  showAllLink: boolean;
}) {
  const today = useShopToday();
  const deals = featuredDeals(today, DEALS);
  if (deals.length === 0) return null;

  return (
    <section aria-labelledby="deal-strip-heading" className="mb-10" data-testid="deal-strip">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <h2
            id="deal-strip-heading"
            className="text-lede font-bold tracking-display text-[var(--ink-black)]"
          >
            Set-price deals
          </h2>
          <p className="mt-1 text-fine font-medium text-[var(--ink-muted)]">
            One quantity, one price, setup included. Just add your art.
          </p>
        </div>
        {showAllLink && (
          <a
            href="/deals"
            className="inline-flex min-h-[44px] items-center text-fine font-bold text-[var(--ink-black)] underline decoration-1 underline-offset-4 transition-colors duration-[120ms] ease-linear hover:text-[var(--gorilla-green)]"
          >
            What each deal includes
          </a>
        )}
      </div>

      <ul className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {deals.map((deal) => (
          <li key={deal.id} className="flex">
            <button
              type="button"
              data-testid={`deal-strip-${deal.id}`}
              onClick={() => deal.start && onStart(deal.start)}
              className="group flex w-full cursor-pointer flex-col border border-[var(--rule)] border-t-4 border-t-[var(--gorilla-green)] bg-[var(--paper)] p-4 text-left transition-colors duration-[120ms] ease-linear hover:border-[var(--ink-black)] active:translate-x-[2px] active:translate-y-[2px]"
            >
              <span className="text-fine font-bold leading-5 text-[var(--ink-black)]">
                {deal.title}
              </span>
              {deal.limit && (
                <span className="mt-1 text-fine font-medium leading-5 text-[var(--ink-muted)]">
                  {deal.limit}
                </span>
              )}
              <span className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-3">
                <span className="text-head font-bold tracking-display text-[var(--gorilla-green)]">
                  {money(deal.price)}
                </span>
                <span className="text-fine font-medium text-[var(--ink-muted)]">
                  <span className="sr-only">Regular price </span>
                  <s>{money(deal.regularPrice)}</s>
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
