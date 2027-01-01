/**
 * A short choice, as a pill. OptionSelector chips are most of the form.
 *
 * Round because you press it (the brand sheet: "Round means press it").
 * White with a 2px black line until it is picked, then purple with white
 * words; hover goes black, like every other second button. The look lives in
 * .btn and .chip in app/globals.css.
 *
 * `aria-pressed` carries the picked state for a screen reader, and the filled
 * pill carries it in greyscale.
 */

type ChipProps = {
  label: string;
  selected: boolean;
  onSelect: () => void;
  /** Figures (quantities, sizes, codes) line up. */
  spec?: boolean;
};

export default function Chip({ label, selected, onSelect, spec }: ChipProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`btn chip w-full px-4 text-fine ${spec ? "spec" : ""}`}
    >
      {label}
    </button>
  );
}
