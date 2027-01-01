/**
 * The shop's mark on every header: the gorilla's face, "Gorilla Printing",
 * then the plain name of the tool (the brand sheet, January 1, 2027).
 *
 * The name is set in type because the words in the gorilla's mouth blur
 * below 96px wide. Yellow sits on black only, so this always goes on a black
 * ground. Don't recolour, tilt, outline or redraw the face.
 */
export default function BrandLockup({
  tool = "Order",
  href,
}: {
  /** The tool's plain name: Order, Kiosk, Pro Desk. */
  tool?: string;
  /** Left out on the in-shop screens, which must not link away. */
  href?: string;
}) {
  const inside = (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- a 11 KB logo, already the size it is shown at on a sharp screen */}
      <img
        src="/brand/gorilla-face-small.png"
        alt=""
        width={128}
        height={133}
        className="h-auto w-11 shrink-0 sm:w-12"
      />
      <span className="heading text-wordmark tracking-display">
        <span className="whitespace-nowrap">Gorilla Printing</span>{" "}
        <span className="whitespace-nowrap text-[var(--eye-yellow)]">{tool}</span>
      </span>
    </>
  );

  return href ? (
    <a href={href} className="flex min-h-[48px] items-center gap-2.5 text-[var(--paper)]">
      {inside}
    </a>
  ) : (
    <span className="flex min-h-[48px] items-center gap-2.5 text-[var(--paper)]">{inside}</span>
  );
}
