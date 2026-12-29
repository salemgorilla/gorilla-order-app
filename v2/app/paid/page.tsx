import type { Metadata } from "next";

import Header from "../../components/Header";
import { isStripeConfigured, stripeClient } from "../../lib/stripe-checkout";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Payment · Gorilla Salem",
  robots: { index: false, follow: false },
};

/**
 * Where Stripe sends a customer back to, for the few payment methods that
 * leave the page (cards finish on the confirmation screen itself). Reads the
 * session on the server; nothing on the URL is trusted beyond its id.
 */
export default async function PaidPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string }>;
}) {
  const { session_id: sessionId } = await searchParams;
  let state: "paid" | "open" | "unknown" = "unknown";
  let orderId = "";

  if (isStripeConfigured() && typeof sessionId === "string" && /^cs_[A-Za-z0-9_]+$/.test(sessionId)) {
    try {
      const session = await stripeClient().checkout.sessions.retrieve(sessionId);
      orderId = session.client_reference_id ?? "";
      state =
        session.payment_status === "paid" ? "paid" : session.status === "open" ? "open" : "unknown";
    } catch {
      state = "unknown";
    }
  }

  const heading =
    state === "paid"
      ? "Paid. Thank you!"
      : state === "open"
      ? "Payment not finished"
      : "We couldn't confirm your payment";

  const body =
    state === "paid"
      ? `Your order${orderId ? ` ${orderId}` : ""} is paid. Your receipt is on its way by email, and we'll send a proof before anything goes to print.`
      : state === "open"
      ? "Your payment didn't go through, and nothing was charged. Please start your order again, or call the shop."
      : "If you were charged, your receipt will arrive by email. Otherwise please call the shop and we'll sort it out.";

  return (
    <main className="min-h-screen bg-[var(--shirt-blank)]">
      <Header />
      <div className="mx-auto max-w-2xl px-4 py-16">
        <div className="border border-[var(--rule)] bg-white p-8 text-center">
          <h1 className="text-hero font-bold text-[var(--ink-black)]">{heading}</h1>
          <p className="mt-4 text-lede text-[var(--ink-muted)]">{body}</p>
        </div>
      </div>
    </main>
  );
}
