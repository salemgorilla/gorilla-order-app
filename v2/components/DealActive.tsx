/**
 * The strip that says a set-price deal is on (lib/deals.ts): its name, its
 * terms, why the quote does not fit it yet when it does not, and a way back
 * to a regular quote. Shared by the sticker deal and the tee deals; the 50
 * Hoodie Special keeps its own (features/apparel/HoodieSpecial.tsx).
 */
export function DealActive({
  name,
  terms,
  problem,
  onLeave,
  testId,
}: {
  name: string;
  terms: string;
  /** Why the quote is not on the deal yet, or null when it fits. */
  problem: string | null;
  onLeave: () => void;
  testId: string;
}) {
  return (
    <div
      data-testid={testId}
      className="flex flex-col gap-3 border-2 border-[var(--ink-black)] bg-[var(--paper)] p-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="eyebrow text-[var(--ink-black)]">Deal · {name}</p>
          <p className="mt-1 text-fine font-medium leading-5 text-[var(--ink-black)]">{terms}</p>
        </div>

        <button
          type="button"
          data-testid={`${testId}-leave`}
          onClick={onLeave}
          className="btn shrink-0 text-fine"
        >
          Switch to a regular quote
        </button>
      </div>

      {problem && (
        <p
          role="status"
          data-testid={`${testId}-problem`}
          className="on-ash border border-[var(--ink-black)] bg-[var(--ash)] px-3 py-2 text-fine font-medium leading-5 text-[var(--ink-black)]"
        >
          {problem}
        </p>
      )}
    </div>
  );
}
