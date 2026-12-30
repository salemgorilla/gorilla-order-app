import { SHOP } from "../lib/shop";
import { SHOP_ADDRESS, usd, type PayInPerson } from "../lib/pay-less";

/**
 * Under the pay button: the two ways to pay less (Gabe, 2026-12-29).
 *
 * This is the last page of ours before the payment page, which is Printavo's
 * and cannot be changed from here. So it is where the customer has to hear
 * it. The order is already in, so somebody who would rather bring cash has
 * nothing more to press.
 *
 * On a deal with no 3% in its price nothing is saved, and only the second
 * line shows: they can still pay at the shop.
 */
export function PayLessNote({ plan }: { plan: PayInPerson }) {
  const saves = plan.saving > 0;

  return (
    <div
      data-pay-less={plan.saving.toFixed(2)}
      className="mx-auto mt-6 max-w-xl border-t border-[var(--rule)] pt-5 text-left"
    >
      <p className="text-body font-bold text-[var(--ink-black)]">
        {saves ? `Two ways to pay ${usd(plan.saving)} less` : "Rather pay at the shop?"}
      </p>

      {saves && (
        <p className="mt-2 text-fine font-medium leading-6 text-[var(--ink-black)]">
          <strong>Bank transfer (ACH):</strong> choose it on the payment page.
          We refund {usd(plan.saving)} once{" "}
          {plan.deposit ? "your full payment" : "it"} clears.
        </p>
      )}

      <p className="mt-2 text-fine font-medium leading-6 text-[var(--ink-black)]">
        <strong>Check or cash:</strong> skip the button and bring{" "}
        {plan.deposit
          ? `at least half of ${usd(plan.total)}`
          : usd(plan.total)}{" "}
        to {SHOP_ADDRESS}. Your order is already in, and we start once
        it&rsquo;s paid.
      </p>
    </div>
  );
}

/**
 * The customer chose to pay at the shop: what to bring, and where.
 *
 * `due` is 0 only on a repeated submit whose order Printavo could not be
 * asked about. Then no figure is shown rather than a wrong one; the first
 * attempt's email has it.
 */
export function PayInPersonCard({ plan }: { plan: PayInPerson }) {
  return (
    <div
      data-pay-in-person
      className="mt-8 border-2 border-[var(--ink-black)] bg-[var(--surface-ok)] p-6 text-center"
    >
      <p className="text-fine font-bold text-[var(--ink-black)]">
        {plan.deposit ? "Bring at least half to start" : "Bring cash or a check"}
      </p>

      {plan.due > 0 && (
        <p
          data-money="in-person-due"
          className="mt-1 text-section font-bold tracking-display text-[var(--gorilla-green)]"
        >
          {usd(plan.due)}
        </p>
      )}

      {plan.saving > 0 && (
        <p className="mt-1 text-fine font-bold text-[var(--ink-black)]">
          {plan.deposit
            ? `${usd(plan.total)} in all by cash or check, ${usd(plan.saving)} less than by card.`
            : `That's ${usd(plan.saving)} less than paying by card.`}
        </p>
      )}

      <p className="mx-auto mt-4 max-w-xl text-fine font-medium leading-6 text-[var(--ink-black)]">
        {SHOP.name}, {SHOP_ADDRESS}. We&rsquo;re open weekdays. Call{" "}
        <a
          className="underline decoration-1 underline-offset-2"
          href={`tel:+1${SHOP.phone.replace(/\D/g, "")}`}
        >
          {SHOP.phone}
        </a>{" "}
        to check hours, and have your quote number ready.
      </p>

      <p className="mx-auto mt-3 max-w-xl text-fine font-medium leading-6 text-[var(--ink-muted)]">
        We start once it&rsquo;s paid, so the sooner you stop by, the easier it
        is to make your date.
        {plan.deposit
          ? " The rest is due before your order leaves the shop."
          : ""}{" "}
        Would you rather pay online? Email{" "}
        <a
          className="underline decoration-1 underline-offset-2"
          href={`mailto:${SHOP.email}`}
        >
          {SHOP.email}
        </a>{" "}
        and we&rsquo;ll send you a link.
      </p>
    </div>
  );
}
