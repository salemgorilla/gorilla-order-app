import { SHOP } from "../lib/shop";
import { NewYearBall } from "./NewYearBall";
import { SpringSnowman } from "./SpringSnowman";
import { DecorCorner, DecorHeader, ThanksgivingBanner } from "./SeasonDecor";

export default function Header() {
  return (
    <>
    {/* Thanksgiving only (SeasonDecor): a slim greeting above the header. */}
    <ThanksgivingBanner />
    <header className="site-header border-b-4 border-[var(--ink-black)] bg-[var(--shirt-blank)] py-6">
      {/* `site-header` carries the seasonal stripe along the top edge
          (lib/theme-calendar.ts). Outside a season it does nothing. */}
      {/* Wraps rather than overflows: padding steps down on mobile.
          The wordmark sits at --text-wordmark, not --text-display. It used to
          share the headline's step, so the logo and the page's one <h1> were
          the same size and the eye had nothing to enter on. A wordmark is
          persistent chrome; the headline is the thing that changes. */}
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 sm:px-8">
        {/* The wordmark links home. A customer can land here cold from an ad
            or a link and had no way to check who Gorilla Salem is without
            reading to the footer — on a tool that asks for a card number
            downstream, that is a trust problem, not a navigation one. */}
        {/* A <p>, not an <h1>. The hero headline is the page's one top-level
            heading; a second <h1> wrapping the wordmark leaves the document
            with no single outline root, which is both an a11y defect and an
            SEO one on a page whose job is local custom-print search. */}
        <p className="flex items-center gap-2 text-wordmark font-bold tracking-display">
          <a
            href="https://gorillasalem.com"
            className="transition-colors duration-[120ms] ease-linear hover:text-[var(--gorilla-green)]"
          >
            <span>GORILLA</span>
            {/* GORILLA GREEN, not RUSH RED. The system has one owned ink and
                one alarm ink, and the rule on the alarm ink is "never
                decorative" — this was the last place it was. A wordmark half
                set in the colour that means "late" on every other screen
                taught the customer the palette wrong before the first
                control. The owned hue, applied everywhere, is the whole
                identity move. */}
            <span className="text-[var(--gorilla-green)]">LABS</span>
          </a>
          {/* Theme decor (SeasonDecor): Christmas bells and the like. */}
          <DecorHeader className="h-[1.3em] w-[1.7em] -mt-1" />
        </p>

        {/* New Year's only: the ball drop and countdown. */}
        <NewYearBall />
        {/* Snow Day only: the snowman and the days to spring. */}
        <SpringSnowman />

        {/* Spec furniture, not a label. "Quote Builder" named the tool; this
            names the institution — where the desk is and what it does — in
            the mono register the rest of the app reserves for real values.
            The address is the shop's, from lib/shop.ts, the same string the
            pickup notice uses. */}
        <div className="quote-desk spec relative border border-[var(--rule)] bg-[var(--paper)] px-4 py-2 text-spec text-[var(--ink-muted)]">
          {/* Theme decor (SeasonDecor): Christmas holly and the like. */}
          <DecorCorner className="absolute -right-7 -top-7 h-12 w-16 rotate-12" />
          <p className="font-bold uppercase tracking-eyebrow text-[var(--ink-black)]">
            Quote desk
          </p>
          <p className="mt-1">
            {SHOP.street} · {SHOP.city}, {SHOP.stateCode}
          </p>
        </div>
      </div>
    </header>
    </>
  );
}
