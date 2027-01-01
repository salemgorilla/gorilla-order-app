import type { Metadata } from "next";

import Header from "../../components/Header";
import DealsList from "../../components/DealsList";
import { DEAL_PAYMENT_TERMS } from "../../lib/deal-payment";

export const metadata: Metadata = {
  title: "Print deals | Gorilla Printing, Salem MA",
  description: "Gorilla Printing's current print deals.",
};

/**
 * The deals page (Gabe, 2026-11-23). What it lists lives in lib/deals.ts;
 * this page only lays it out, in whatever seasonal colours are on.
 */
export default function DealsPage() {
  return (
    <main className="min-h-screen bg-[var(--shirt-blank)]">
      <Header />
      <div className="mx-auto max-w-5xl px-4 pb-14 sm:px-8">
        <div className="loud-field py-10 sm:py-14">
          <h1 className="text-hero tracking-display">Deals</h1>
          <p className="mt-3 max-w-2xl text-lede">
            Printed on Canal Street, for less than our regular price.
          </p>
          {/* Gabe, 2026-11-23: say up top that these are all fixed. */}
          <p className="mt-4 max-w-2xl text-body font-bold">
            Every deal is a set quantity at a set price. Just add your art and sizes.{" "}
            {DEAL_PAYMENT_TERMS}
          </p>
        </div>
        <DealsList />
      </div>
    </main>
  );
}
