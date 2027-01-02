import { getInkColorCount, whiteBaseAt } from "./apparel-pricing";
import { isDtfQuote, type PrintMethod } from "./dtf";
import { isEmbroideryQuote } from "./embroidery";
import { isLightGarment } from "./light-garments";
import { hasTeePrintPrices } from "./print-placements";

/**
 * THE WHITE BASE IS A CHOICE FOR ONE INK COLOUR ON A DARK TEE.
 *
 * Gabe, 2027-01-02: "not all 1 color images on a dark tee need an underbase.
 * That should be optional". It starts on, and each print (front, back, a
 * sleeve) is turned off by itself. Off, that print is one colour: one screen,
 * the 1-colour price and the 12 minimum.
 *
 * Tees only, every kind the tee prices cover. One design prints on every
 * garment in the order, so a dark garment that is not a tee keeps the base on.
 */
export const WHITE_BASE_COPY = {
  title: "White base under the ink",
  body: "Keeps colors bright on a dark shirt. Dark or muted ink can go without it.",
  on: "White base",
  off: "No white base",
} as const;

type WhiteBaseQuote = {
  printLocations: string[];
  inkColors: string;
  inkColorsByLocation?: Record<string, string>;
  whiteBaseOff?: string[];
  printMethod?: PrintMethod;
  promo?: string;
  specialOrder?: boolean;
};

/** The placements that get the choice. None when there is nothing to choose. */
export function whiteBaseChoices(
  quote: WhiteBaseQuote,
  garments: Array<{
    colorName: string;
    catalogStyle?: string | null;
    garmentLabel?: string | null;
  }>
): string[] {
  if (quote.promo || quote.specialOrder || isDtfQuote(quote) || isEmbroideryQuote(quote)) {
    return [];
  }

  const dark = garments.filter((garment) => garment.colorName && !isLightGarment(garment.colorName));
  if (dark.length === 0 || !dark.every(hasTeePrintPrices)) return [];

  return quote.printLocations.filter(
    (location) =>
      getInkColorCount(quote.inkColorsByLocation?.[location] || quote.inkColors) === 1
  );
}

/**
 * The quote with only the picks that still apply, so the price, the minimum,
 * the summary and the shop's copy all read one list. The same object when
 * nothing changes.
 */
export function withWhiteBaseChoices<Quote extends { whiteBaseOff: string[] }>(
  quote: Quote,
  choices: string[]
): Quote {
  const whiteBaseOff = quote.whiteBaseOff.filter((location) => choices.includes(location));
  return whiteBaseOff.length === quote.whiteBaseOff.length ? quote : { ...quote, whiteBaseOff };
}

/** For the shop, so the right screens are made: "Front: yes · Back: NO". */
export function describeWhiteBase(
  quote: Pick<
    WhiteBaseQuote,
    "printLocations" | "inkColors" | "inkColorsByLocation" | "whiteBaseOff"
  >
): string {
  const base = whiteBaseAt({ ...quote, hasUnderbase: true });
  return quote.printLocations
    .map((location, index) => `${location}: ${base[index] ? "yes" : "NO"}`)
    .join(" · ");
}
