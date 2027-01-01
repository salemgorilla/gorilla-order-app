import { SHOP, SHOP_TEL } from "../lib/shop";
import BrandLockup from "./BrandLockup";
import { NewYearBall } from "./NewYearBall";
import { SpringSnowman } from "./SpringSnowman";
import { DecorCorner, DecorHeader, ThanksgivingBanner } from "./SeasonDecor";

/**
 * The black bar on every customer page: the face, the shop's name, "Order",
 * and the shop's phone. The same bar the website, Apeparel and Quotes get
 * (the brand sheet: "The same header on every site").
 *
 * `site-header` carries a season's stripe along the top edge and its icicles
 * along the bottom (lib/theme-calendar.ts). The bar itself never changes.
 */
export default function Header() {
  return (
    <>
      {/* Thanksgiving only (SeasonDecor): a slim greeting above the header. */}
      <ThanksgivingBanner />
      <header className="site-header on-black bg-[var(--ink-black)] py-3 text-[var(--paper)]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 sm:px-8">
          {/* Links to the shop's own site. A customer can land here cold from
              an ad, and on a page that leads to a card number they need a way
              to check who we are. A <p>, not an <h1>: the page's headline is
              its one top-level heading. */}
          <div className="flex items-center gap-2">
            <p>
              <BrandLockup href="https://gorillasalem.com" />
            </p>
            {/* Theme decor (SeasonDecor): Christmas bells and the like. */}
            <DecorHeader className="h-8 w-10 max-sm:!hidden" />
          </div>

          {/* New Year's only: the ball drop and countdown. */}
          <NewYearBall />
          {/* Snow Day only: the snowman and the days to spring. */}
          <SpringSnowman />

          {/* The shop's line, from lib/shop.ts. Never anyone's cell. */}
          <div className="relative order-2 sm:order-3">
            {/* On a phone the number is one tap away and would push the bar to
                two rows, so the button says what it does; the number itself
                is in the footer and on tracking. */}
            <a
              href={SHOP_TEL}
              aria-label={`Call ${SHOP.phone}`}
              className="btn whitespace-nowrap !px-4 text-fine sm:!px-6"
            >
              <span>
                Call<span className="hidden sm:inline"> {SHOP.phone}</span>
              </span>
            </a>
            {/* Theme decor (SeasonDecor): Christmas holly and the like. */}
            <DecorCorner className="absolute -right-6 -top-5 h-10 w-14 rotate-12" />
          </div>
        </div>
      </header>
    </>
  );
}
