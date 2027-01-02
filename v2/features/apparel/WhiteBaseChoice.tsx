import Chip from "../../components/ui/Chip";
import { WHITE_BASE_COPY } from "../../lib/white-base";

type Props = {
  location: string;
  on: boolean;
  onSelect: (on: boolean) => void;
};

/** One ink color on a dark tee: the white under it is the customer's call. */
export default function WhiteBaseChoice({ location, on, onSelect }: Props) {
  return (
    <div data-testid="white-base" data-placement={location}>
      <h3 className="text-value font-bold">
        {WHITE_BASE_COPY.title} — {location}
      </h3>
      <p className="mb-3 mt-1 text-fine font-medium leading-5 text-[var(--ink-muted)]">
        {WHITE_BASE_COPY.body}
      </p>

      <div className="grid grid-cols-2 gap-3">
        <Chip label={WHITE_BASE_COPY.on} selected={on} onSelect={() => onSelect(true)} />
        <Chip label={WHITE_BASE_COPY.off} selected={!on} onSelect={() => onSelect(false)} />
      </div>
    </div>
  );
}
