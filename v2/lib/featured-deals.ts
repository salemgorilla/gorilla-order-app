/**
 * WHERE A CUSTOMER MEETS THE DEALS.
 *
 * Until 2026-12-30 the only link to /deals was a burst on the hoodie badge
 * that shows in Thanksgiving week (lib/season.ts THANKSGIVING_TAG), so from 1
 * December the deals were live and nobody could reach them. These three read
 * lib/deals.ts, so a deal that is edited, retired or past its `endsOn` day
 * changes here with no second list to remember:
 *
 *   featuredDeals()     the strip on the order page's first step
 *   productDealLine()   the line on the stickers and apparel product cards
 *   nextOrderOffers()   what the confirmation screen suggests next
 *
 * Only deals that can be ordered. A deal that says "ordering opens soon" is a
 * dead end anywhere but on the deals page itself.
 */

import { ADD_ON_CATALOG } from "./addons";
import { DEALS, dealHref, liveDeals, type Deal } from "./deals";
import { HOODIE_SPECIAL } from "./hoodie-special";
import { STICKER_DEAL } from "./sticker-deal";
import { openTeeDeals, teeDealTotal } from "./tee-deal";

const money = (n: number) => `$${n.toFixed(2)}`;

/** Orderable deals with a price, in the deals page's own order. */
export function featuredDeals(
  todayIso: string,
  deals: readonly Deal[] = DEALS
): Array<Deal & { price: number; regularPrice: number }> {
  return liveDeals(todayIso, deals).filter(
    (deal): deal is Deal & { price: number; regularPrice: number } =>
      deal.how === "order" &&
      deal.price !== null &&
      deal.regularPrice !== null &&
      deal.regularPrice > deal.price
  );
}

/** The offer line on a product card, or null when that product has none. */
export function productDealLine(
  productId: string,
  options: { todayIso: string; hoodieSpecialOpen: boolean }
): string | null {
  const running = new Set(featuredDeals(options.todayIso).map((deal) => deal.start));

  if (productId === "stickers" && running.has("stickers-deal")) {
    return `Deal: ${STICKER_DEAL.quantity} stickers for ${money(STICKER_DEAL.price)}`;
  }

  if (productId === "apparel") {
    const smallest = openTeeDeals().find((deal) => running.has(deal.id));
    const parts = [
      smallest ? `${smallest.quantity} tees for ${money(teeDealTotal(smallest))}` : null,
      options.hoodieSpecialOpen
        ? `${HOODIE_SPECIAL.minPieces} hoodies from ${money(HOODIE_SPECIAL.frontPrice)} each`
        : null,
    ].filter(Boolean);
    return parts.length > 0 ? `Deal${parts.length > 1 ? "s" : ""}: ${parts.join(" and ")}` : null;
  }

  return null;
}

export type NextOffer = {
  id: string;
  title: string;
  detail: string;
  price: number;
  /** Struck through beside the price. Null when the price is the regular one. */
  regularPrice: number | null;
  href: string;
};

/**
 * What to suggest once an order is in: something ELSE that takes the same
 * art, never more of what they just bought. Two at most.
 */
export function nextOrderOffers(
  flow: "stickers" | "apparel" | "signs" | "paper",
  todayIso: string
): NextOffer[] {
  const deals = featuredDeals(todayIso);
  const fromDeal = (start: Deal["start"], detail: string): NextOffer | null => {
    const deal = deals.find((candidate) => candidate.start === start);
    return deal
      ? {
          id: deal.id,
          title: deal.title,
          detail,
          price: deal.price,
          regularPrice: deal.regularPrice,
          href: dealHref(deal),
        }
      : null;
  };

  const stickers = () => fromDeal("stickers-deal", "Your art as a sticker, up to 3 inches. Setup included.");
  const tees = () => fromDeal("tees-12-1c", "Your art in one color on the front of a dozen tees. Any tee color.");
  const banner = (): NextOffer | null => {
    const offer = ADD_ON_CATALOG.find((entry) => entry.id === "banner-3x6");
    const price = offer?.price();
    return offer && price && !price.quoteRequired
      ? {
          id: offer.id,
          title: "3ft x 6ft Vinyl Banner",
          detail: "Your art for a storefront, a fence or a table front. Hemmed, with grommets.",
          price: price.amount,
          regularPrice: null,
          href: "/?start=banners",
        }
      : null;
  };

  const picks =
    flow === "stickers"
      ? [tees(), banner()]
      : flow === "apparel"
        ? [stickers(), banner()]
        : [stickers(), tees()];

  return picks.filter((offer): offer is NextOffer => offer !== null);
}
