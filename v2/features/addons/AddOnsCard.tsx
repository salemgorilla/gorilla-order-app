import { AddOn } from "../../types/order";
import {
  AddOnOffer,
  getAddOnOffers,
  summariseAddOns,
} from "../../lib/addons";

type Props = {
  flow: string;
  addOns: AddOn[];
  note: string;
  onToggle: (offer: AddOnOffer, checked: boolean) => void;
  onNoteChange: (value: string) => void;
};

const money = (n: number) => `$${n.toFixed(2)}`;

/**
 * Order Desk — "Add to this quote".
 *
 * Sits after the customer has seen their estimate. Ticking a row adds the
 * item to the quote the shop sends back; it never changes the estimate on
 * screen, and it never blocks submission.
 *
 * The strip is intentionally subordinate to the priced cards around it —
 * SHIRT BLANK ground rather than PAPER, so it reads as a footnote to the
 * quote rather than a second checkout.
 */
export default function AddOnsCard({
  flow,
  addOns,
  note,
  onToggle,
  onNoteChange,
}: Props) {
  const offers = getAddOnOffers(flow);
  if (offers.length === 0) return null;

  const { priced, quoteCount } = summariseAddOns(addOns);
  const selectedIds = new Set(addOns.map((a) => a.id));

  return (
    <div className="border border-[var(--rule)] bg-[var(--shirt-blank)] p-6">
      <p className="eyebrow">
        Add to this quote
      </p>
      <p className="mt-1 text-fine font-medium text-[var(--ink-muted)]">
        Tick anything you want with it. Same artwork, one quote, one pickup.
      </p>

      <div className="mt-4 space-y-3">
        {offers.map((offer, index) => {
          const { amount, quoteRequired } = offer.price();
          const regular = offer.regularPrice?.() ?? null;
          // The lead offer: the first row, when it is a set-price deal.
          const isLead = index === 0 && regular !== null;
          const checked = selectedIds.has(offer.id);

          return (
            <label
              key={offer.id}
              className={`flex cursor-pointer items-start gap-3 border bg-[var(--paper)] p-4 transition-colors duration-[120ms] ease-linear hover:border-[var(--ink-black)] ${
                isLead
                  ? "border-[var(--gorilla-green)] border-t-4"
                  : "border-[var(--rule)]"
              }`}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={(event) => onToggle(offer, event.target.checked)}
                className="mt-1 h-5 w-5 shrink-0 accent-[var(--gorilla-green)]"
              />
              <span className="flex-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="block text-fine font-semibold text-[var(--ink-black)]">
                    {offer.label}
                  </span>
                  {/* Never a "from $X" — the app already distinguishes a real
                      price from one the shop has to work out. */}
                  {quoteRequired ? (
                    <span className="shrink-0 text-fine font-medium text-[var(--ink-muted)]">
                      We&apos;ll price this
                    </span>
                  ) : (
                    <span className="spec shrink-0 text-right text-fine font-bold text-[var(--gorilla-green)]">
                      {money(amount)}
                      {regular !== null && regular > amount && (
                        <span className="block font-medium text-[var(--ink-muted)]">
                          <span className="sr-only">Regular price </span>
                          <s>{money(regular)}</s>
                        </span>
                      )}
                    </span>
                  )}
                </span>
                <span className="mt-1 block text-fine font-medium leading-5 text-[var(--ink-muted)]">
                  {offer.detail}
                </span>
              </span>
            </label>
          );
        })}
      </div>

      <div className="mt-4">
        <label
          htmlFor="addons-note"
          className="block text-fine font-semibold text-[var(--ink-black)]"
        >
          Something else?{" "}
          <span className="font-normal text-[var(--ink-muted)]">(optional)</span>
        </label>
        <input
          id="addons-note"
          type="text"
          maxLength={120}
          value={note}
          onChange={(event) => onNoteChange(event.target.value)}
          placeholder="Hoodies, flyers, koozies..."
          className="mt-1 w-full border border-[var(--rule)] bg-[var(--paper)] p-3 text-[var(--ink-black)] transition-colors duration-[120ms] ease-linear placeholder:text-[var(--ink-muted)]/60 hover:border-[var(--ink-black)]"
        />
      </div>

      {(addOns.length > 0 || note.trim()) && (
        <p className="spec mt-4 border-t border-[var(--rule)] pt-3 text-spec font-bold text-[var(--ink-black)]">
          {/**
           * THE LOUDEST THING ON THE CARD HAS TO BE TRUE.
           *
           * This read "ADDED TO THIS QUOTE: $177.00" in bold spec mono,
           * above a muted grey caption explaining the estimate does not
           * change. Both were accurate; only one was legible. Gabe ticked
           * the banner on a test order and reported the cost missing from
           * the bill — and he built the shop. A customer has no chance.
           *
           * Mono is reserved for real values (DESIGN-SYSTEM.md: "a signal
           * that a number means something") and 700 is the answer, so
           * "ADDED" beside a mono figure said "this is on your bill" in the
           * two strongest signals the system has.
           *
           * The figures stay — they are real, and the shop needs them. The
           * label now carries the fact instead of contradicting it.
           */}
          REQUESTED, NOT CHARGED:{" "}
          {priced > 0 ? money(priced) : "0 priced items"}
          {/* Two figures, never merged — a single total would look like it
              covered the unpriced items too. */}
          {quoteCount > 0 &&
            ` + ${quoteCount} item${quoteCount === 1 ? "" : "s"} we'll price`}
          {note.trim() ? " + your note" : ""}
        </p>
      )}

      {/**
       * Promoted out of furniture. At text-spec / muted this was the
       * quietest element on the card while carrying the one fact a customer
       * most needs. Caption weight (500) is right per the register; the
       * caption COLOUR was not — this is load-bearing, not metadata.
       */}
      <p className="mt-3 text-fine font-medium leading-5 text-[var(--ink-black)]">
        Your estimate above does not change and nothing here is charged now.
        Gorilla Salem confirms the details and prices these on the quote they
        send back.
      </p>
    </div>
  );
}
