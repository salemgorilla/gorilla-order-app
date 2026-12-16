/**
 * "More options" — the Pro Desk's way of keeping rarely-used entry spots
 * off the screen without taking them away.
 *
 * Gabe, 2026-12-15: "I also want less options present. There are some entry
 * spots that are convoluting things." He picked which on 2026-12-16. A
 * native <details>, so it opens with a tap or the keyboard and needs no
 * state; what is inside keeps its value whether it is open or shut.
 */
export default function MoreOptions({
  children,
  label = "More options",
  className = "",
}: {
  children: React.ReactNode;
  label?: string;
  className?: string;
}) {
  return (
    <details data-more-options className={`border border-[var(--rule)] bg-[var(--paper)] ${className}`}>
      <summary className="min-h-[44px] cursor-pointer px-4 py-3 text-fine font-bold text-[var(--ink-black)]">
        {label}
      </summary>
      <div className="space-y-4 px-4 pb-4">{children}</div>
    </details>
  );
}
