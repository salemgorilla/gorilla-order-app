"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";

import Header from "../../components/Header";
import { SHOP, SHOP_TEL } from "../../lib/shop";
import { STEP_LABELS } from "../../lib/order-status";

type Status = {
  quoteNumber: string;
  label: string;
  detail: string;
  stage: string;
  step: number | null;
  totalSteps: number;
  complete: boolean;
};

/**
 * Order Desk — "where is my order?"
 *
 * The whole page answers one question, so it asks for exactly what it needs
 * to answer it and shows exactly one thing back. Anything else here — a
 * price, a reprint button, an artwork thumbnail — would be a second feature
 * standing in front of the answer somebody opened the page for.
 */
/**
 * The page proper, wrapped below.
 *
 * useSearchParams needs a Suspense boundary in the App Router — without one
 * the whole route opts out of static rendering and Next fails the build. The
 * boundary is the export; this is the component that reads the URL.
 */
function TrackForm() {
  const params = useSearchParams();

  /**
   * `?order=GS-…` prefills the order number, so a customer tapping the link in
   * their payment email does not have to retype seventeen characters on a
   * phone. Uppercased and trimmed to match what the API does.
   *
   * THE EMAIL IS DELIBERATELY NOT PREFILLED, and stays required. It is the
   * only thing standing between a guessed order number and someone else's
   * order status — lookupOrderStatus gives the same answer for a wrong number
   * and a wrong email precisely so the page cannot be used to enumerate
   * orders. Seeding the email from a URL would hand that away, and a shared or
   * forwarded link would carry it.
   *
   * A junk value needs no error state: it lands in the field, the customer
   * corrects it, and the lookup fails the same way a typo would.
   */
  const prefilledOrder = (params.get("order") || "").trim().toUpperCase();

  const [quoteNumber, setQuoteNumber] = useState(prefilledOrder);
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function check(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setStatus(null);

    try {
      const response = await fetch("/api/order-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quoteNumber, email }),
      });

      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.ok) {
        setError(result?.message || "Something went wrong. Try again shortly.");
        return;
      }

      setStatus(result);
    } catch {
      setError(
        "Couldn't reach us just now — check your connection and try again."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-[var(--shirt-blank)]">
      <Header />

      <div className="mx-auto max-w-2xl px-4 pb-16 sm:px-8">
        <div className="loud-field py-10 sm:py-14">
          <h1 className="text-hero tracking-display">Where&rsquo;s my order?</h1>
          <p className="mt-3 text-lede">
            Enter your order number and the email your confirmation went to.
          </p>
        </div>

        <form
          onSubmit={check}
          className="mt-8 border-2 border-[var(--ink-black)] bg-[var(--paper)] p-6"
        >
          <label
            htmlFor="track-number"
            className="block text-fine font-semibold text-[var(--ink-black)]"
          >
            Order number
          </label>
          <input
            id="track-number"
            value={quoteNumber}
            onChange={(event) => setQuoteNumber(event.target.value)}
            placeholder="GS-20260812-AB12C"
            autoComplete="off"
            // Uppercase on the way in: the number is printed uppercase on the
            // confirmation, and nobody should fail a lookup over shift key.
            onBlur={(event) => setQuoteNumber(event.target.value.toUpperCase())}
            className="spec mt-1 w-full border-2 border-[var(--ink-black)] bg-[var(--paper)] p-3 text-[var(--ink-black)] transition-colors duration-[120ms] ease-linear"
          />

          <label
            htmlFor="track-email"
            className="mt-4 block text-fine font-semibold text-[var(--ink-black)]"
          >
            Email on the order
          </label>
          <input
            id="track-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            className="mt-1 w-full border-2 border-[var(--ink-black)] bg-[var(--paper)] p-3 text-[var(--ink-black)] transition-colors duration-[120ms] ease-linear"
          />

          <button
            type="submit"
            disabled={busy}
            className="btn btn-main mt-5 w-full text-body"
          >
            {busy ? "Checking…" : "Check my order"}
          </button>

          {error && (
            <p
              role="alert"
              className="mt-4 border-4 border-[var(--rush-red)] p-3 text-fine font-semibold leading-5 text-[var(--rush-red)]"
            >
              {error}
            </p>
          )}
        </form>

        {status && <StatusCard status={status} />}

        <p className="mt-8 text-fine text-[var(--ink-muted)]">
          Can&rsquo;t find your number? It&rsquo;s at the top of your
          confirmation email. Reply to that email and we&rsquo;ll look it up, or
          call the shop at{" "}
          <a className="link whitespace-nowrap" href={SHOP_TEL}>
            {SHOP.phone}
          </a>
          .
        </p>
      </div>
    </main>
  );
}

function StatusCard({ status }: { status: Status }) {
  return (
    <section
      // Announced, because the answer arrives without the page moving and a
      // screen-reader user would otherwise not know it had.
      aria-live="polite"
      className="mt-6 border-2 border-[var(--ink-black)] bg-[var(--paper)] p-6"
    >
      <p className="spec text-fine text-[var(--ink-muted)]">
        {status.quoteNumber}
      </p>

      <h2 className="mt-2 text-lede font-bold text-[var(--ink-black)]">
        {status.label}
      </h2>
      <p className="mt-2 text-fine leading-6 text-[var(--ink-muted)]">
        {status.detail}
      </p>

      {/* Only drawn when we know where in the run this order is. An order on
          hold, or one whose status we do not recognise, gets no bar at all —
          a progress display guessing at a position is a confident lie, and
          this is the screen someone opens when they are already unsure. */}
      {status.step !== null && (
        <ol className="mt-6 grid gap-2 sm:grid-cols-4 sm:gap-1">
          {STEP_LABELS.map((label, index) => {
            const position = index + 1;
            const done = status.step !== null && position <= status.step;

            return (
              <li
                key={label}
                // Stacked on a phone: four across cut "Received" short.
                className="flex min-w-0 items-center gap-3 sm:block"
              >
                <div
                  className={`h-2 w-10 shrink-0 sm:w-auto ${
                    done ? "bg-[var(--go-green)]" : "bg-[var(--hair)]"
                  }`}
                />
                {/* The tick is not decoration — colour alone must never be
                    the only signal that a step is done. */}
                <p
                  className={`text-fine font-bold sm:mt-2 ${
                    done
                      ? "text-[var(--ink-black)]"
                      : "text-[var(--ink-muted)]"
                  }`}
                >
                  {done ? "✓ " : ""}
                  {label}
                </p>
              </li>
            );
          })}
        </ol>
      )}

      {status.complete && (
        <p className="mt-6 border-t border-[var(--hair)] pt-4 text-fine font-bold text-[var(--ink-black)]">
          This order is finished. Need the same again? Start a new quote and
          mention the order number — we keep your artwork on file.
        </p>
      )}
    </section>
  );
}

export default function TrackPage() {
  // Suspense boundary for useSearchParams. The fallback is the page's own
  // empty state rather than a spinner — the form is usable the moment it
  // paints, and a customer arriving without ?order= should see no difference.
  return (
    <Suspense fallback={null}>
      <TrackForm />
    </Suspense>
  );
}
