"use client";

import { useMemo, useState } from "react";
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from "@stripe/react-stripe-js";
import { loadStripe, type Stripe } from "@stripe/stripe-js";

/**
 * Stripe's checkout, embedded on the confirmation screen so the customer pays
 * without leaving the page (Gabe, 2026-12-15: a seamless checkout, not an
 * invoice they have to follow up on). The card goes straight to Stripe in its
 * own frame; this app never sees it.
 *
 * Stripe.js is loaded from js.stripe.com, as Stripe requires, and only when
 * this component renders, so the rest of the site never loads it.
 */
let stripePromise: Promise<Stripe | null> | null = null;

function getStripe() {
  const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
  if (!key) return null;
  stripePromise ??= loadStripe(key);
  return stripePromise;
}

export default function StripeEmbeddedPay({ clientSecret }: { clientSecret: string }) {
  const [paid, setPaid] = useState(false);
  const stripe = useMemo(() => getStripe(), []);

  if (!stripe) {
    return (
      <p className="text-fine font-bold text-[var(--ink-warn)]">
        Card payment isn&apos;t available right now. We&apos;ll send you an invoice instead.
      </p>
    );
  }

  if (paid) {
    return (
      <div data-stripe-paid="true" className="p-4 text-center">
        <p className="text-lede font-bold text-[var(--ink-black)]">Paid. Thank you!</p>
        <p className="mt-2 text-fine text-[var(--ink-muted)]">
          Your receipt is on its way by email. We&apos;ll send a proof before anything goes to print.
        </p>
      </div>
    );
  }

  return (
    <div id="stripe-checkout" className="text-left">
      <EmbeddedCheckoutProvider
        stripe={stripe}
        options={{ clientSecret, onComplete: () => setPaid(true) }}
      >
        <EmbeddedCheckout />
      </EmbeddedCheckoutProvider>
    </div>
  );
}
