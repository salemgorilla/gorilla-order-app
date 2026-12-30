"use client";

import { SHOP_ADDRESS, usd, type PayInPerson } from "../lib/pay-less";

export type PayMethod = "online" | "in-person";

type Props = {
  /** What the pay page will ask for, tax included. */
  onlineTotal: number;
  /** The same order by check or cash. */
  inPerson: PayInPerson;
  value: PayMethod;
  onChange: (method: PayMethod) => void;
};

/**
 * HOW WOULD YOU LIKE TO PAY? — the last question before the order is sent.
 *
 * Gabe, 2026-12-29: tell them ACH, check or cash is less, and let somebody
 * who wants to pay at the shop submit now and settle up in person.
 *
 * Asked BEFORE submit rather than after it, because the answer decides what
 * the submit does: pay in person raises no payment link and sends no payment
 * email. Shown only on orders that would otherwise be billed online; anything
 * the shop still has to price has nothing to pay yet.
 *
 * Every figure is worded as what is saved. Never as a charge on a card
 * (lib/pay-in-person.ts). The server works all of them out again.
 */
export default function PayChoice({ onlineTotal, inPerson, value, onChange }: Props) {
  const { saving, deposit } = inPerson;

  const options: { method: PayMethod; title: string; amount: string; lines: string[] }[] = [
    {
      method: "online",
      title: "Pay online",
      amount: usd(deposit ? onlineTotal / 2 : onlineTotal),
      lines: [
        ...(deposit
          ? [`Half now. The rest of your ${usd(onlineTotal)} is due before your order leaves the shop.`]
          : []),
        saving > 0
          ? `Card or bank transfer (ACH). Pay by bank transfer and we refund ${usd(saving)} once ${
              deposit ? "your full payment" : "it"
            } clears.`
          : "Card or bank transfer (ACH).",
      ],
    },
    {
      method: "in-person",
      title: "Pay at the shop with cash or a check",
      amount: usd(inPerson.due),
      lines: [
        ...(deposit
          ? [`Half to start. The rest of your ${usd(inPerson.total)} is due before your order leaves the shop.`]
          : []),
        ...(saving > 0 ? [`You save ${usd(saving)}.`] : []),
        `Send your order now, then pay at ${SHOP_ADDRESS}. We start once it's paid.`,
      ],
    },
  ];

  return (
    <fieldset data-pay-choice className="border border-[var(--rule)] bg-white p-6">
      <legend className="sr-only">How would you like to pay?</legend>
      <p className="eyebrow" aria-hidden="true">
        How would you like to pay?
      </p>

      <div className="mt-4 grid gap-3">
        {options.map((option) => {
          const selected = value === option.method;

          return (
            <label
              key={option.method}
              className={[
                "flex min-h-[44px] cursor-pointer items-start gap-3 bg-[var(--paper)] p-4",
                // Weight as well as colour, so the choice survives greyscale.
                selected
                  ? "border-2 border-[var(--gorilla-green)]"
                  : "border border-[var(--rule)] hover:border-[var(--ink-black)]",
              ].join(" ")}
            >
              <input
                type="radio"
                name="pay-method"
                value={option.method}
                checked={selected}
                onChange={() => onChange(option.method)}
                className="mt-1 h-5 w-5 shrink-0 accent-[var(--gorilla-green)]"
              />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <span className="text-body font-bold text-[var(--ink-black)]">
                    {option.title}
                  </span>
                  <span
                    data-pay-amount={option.method}
                    className="text-body font-bold text-[var(--ink-black)]"
                  >
                    {option.amount}
                  </span>
                </span>
                {option.lines.map((line) => (
                  <span
                    key={line}
                    className="mt-1 block text-fine font-medium leading-6 text-[var(--ink-muted)]"
                  >
                    {line}
                  </span>
                ))}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
