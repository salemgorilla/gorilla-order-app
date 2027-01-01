import { Order } from "../../types/order";
import { getOrderValidationErrors } from "../../lib/validation";

interface Props {
  order: Order;
}

/**
 * Order Desk — validation panel.
 *
 * Customer-facing form, so the accessibility override governs: sentence-case
 * labels, 4.5:1 contrast, and colour is never the only signal — each state
 * carries a left rule, a text label, and (for errors) an explicit count.
 */
export default function OrderValidation({ order }: Props) {
  const errors = getOrderValidationErrors(order);

  if (errors.length === 0) {
    return (
      <div className="on-ash bg-[var(--ash)] p-5">
        <p className="font-bold text-[var(--ink-black)]">
          Ready to submit
        </p>

        <p className="mt-2 text-fine text-[var(--ink-black)]">
          Everything required has been completed.
        </p>
      </div>
    );
  }

  return (
    <div className="on-ash bg-[var(--ash)] p-5">
      <p className="font-bold text-[var(--ink-black)]">
        Missing information
      </p>

      <p className="spec mt-1 text-spec text-[var(--ink-black)]">
        {errors.length} item{errors.length === 1 ? "" : "s"} left
      </p>

      <ul className="mt-3 list-disc space-y-1 pl-5 text-fine text-[var(--ink-black)]">
        {errors.map((error) => (
          <li key={error}>{error}</li>
        ))}
      </ul>
    </div>
  );
}
