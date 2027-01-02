import Chip from "../../components/ui/Chip";
import { apparelPricingConfig } from "../../lib/apparel-pricing-config";
import { MAX_INK_CHANGES, inkChangeLabel } from "../../lib/ink-changes";

type Props = {
  count: number;
  onSelect: (count: number) => void;
};

/** Screen printing only: how many ink colors get swapped mid-run. */
export default function InkChanges({ count, onSelect }: Props) {
  return (
    <div data-testid="ink-changes">
      <h3 className="text-value font-bold">Ink changes</h3>
      <p className="mb-3 mt-1 text-fine font-medium leading-5 text-[var(--ink-muted)]">
        Want the same design in a different ink on some of the shirts? It&rsquo;s $
        {apparelPricingConfig.inkChangeFee.toFixed(2)} for each ink color we swap. Tell us which
        shirts get which ink in the notes.
      </p>

      <div className="grid grid-cols-2 gap-3">
        {Array.from({ length: MAX_INK_CHANGES + 1 }, (_, option) => (
          <Chip
            key={option}
            label={option === 0 ? "None" : inkChangeLabel(option)}
            selected={count === option}
            onSelect={() => onSelect(option)}
          />
        ))}
      </div>
    </div>
  );
}
