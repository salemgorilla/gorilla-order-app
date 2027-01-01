import { apparelCatalogItems } from "./apparel-catalog";
import type { RequestedGarment } from "./garment-request";
import { SANMAR_STYLES, SS_STYLES } from "./garment-search-data";

/**
 * ONE SEARCH ACROSS BOTH SUPPLIERS.
 *
 * SERVER ONLY. Gabe, 2026-12-30: "I don't want the client to choose from the
 * catalog. I want it to be a unified search. And the search will determine
 * which catalog it pulls from." SanMar first, S&S next, as for every garment
 * (Gabe, 2026-12-29): a style both sell is listed once and is SanMar's.
 *
 * What it returns names the garment and nothing else. Who sells it is written
 * on the shop's production note (garmentRequestShopLines), never on the page.
 */
type Supplier = "SanMar" | "S&S Activewear";
type Entry = RequestedGarment & {
  supplier: Supplier;
  /** The supplier's own number, where it adds a prefix to the maker's. */
  code: string;
  words: string[];
  brandKey: string;
  styleKey: string;
};

/** SanMar puts its own letters in front of some makers' style numbers. */
const SANMAR_PREFIX: Record<string, RegExp> = {
  "BELLA + CANVAS": /^BC(?=\d)/,
  "Next Level": /^NL(?=\d)/,
  Gildan: /^G(?=\d)/,
  Carhartt: /^CT(?=[A-Z]*\d)/,
};

const plain = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f'’]/g, "")
    .toLowerCase();
const key = (text: string) => plain(text).replace(/[^a-z0-9]/g, "");
const words = (text: string) =>
  plain(text)
    .replace(/\bt[- ]?shirts?\b/g, "tshirt")
    .replace(/\bv[- ]?neck\b/g, "vneck")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

function readStyles(styles: Record<string, string>, supplier: Supplier): Entry[] {
  return Object.entries(styles).flatMap(([brand, list]) =>
    list.split("|").map((item) => {
      const at = item.indexOf("~");
      const code = item.slice(0, at);
      const name = item.slice(at + 1);
      const prefix = supplier === "SanMar" ? SANMAR_PREFIX[brand] : undefined;
      const style = prefix ? code.replace(prefix, "") : code;
      return {
        brand,
        style,
        name,
        supplier,
        code,
        words: [...words(brand), ...words(name)],
        brandKey: key(brand),
        styleKey: key(style),
      };
    })
  );
}

let index: Entry[] | null = null;

function entries(): Entry[] {
  if (index) return index;
  const seen = new Set<string>();
  index = [
    ...readStyles(SANMAR_STYLES, "SanMar"),
    ...readStyles(SS_STYLES, "S&S Activewear"),
  ].filter((entry) => {
    const id = `${entry.brandKey}|${entry.styleKey}`;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  return index;
}

/** The words people type, and the ones the makers use for the same thing. */
const SAME_THING: readonly (readonly string[])[] = [
  ["hoodie", "hoody", "hoodies", "hooded"],
  ["tee", "tees", "tshirt", "shirt", "shirts"],
  ["sweatshirt", "sweatshirts", "crewneck", "crew"],
  ["hat", "hats", "cap", "caps"],
  ["beanie", "beanies"],
  ["zip", "zipper", "zipup", "fullzip"],
  ["bag", "bags", "tote", "backpack", "duffel"],
  ["women", "womens", "ladies", "lady"],
  ["men", "mens"],
  ["youth", "kids", "kid", "childrens"],
  ["jacket", "jackets", "jac", "coat"],
  ["pants", "pant", "joggers", "jogger", "sweatpants"],
  ["grey", "gray"],
  // The cotton blend the heathers are made in: makers name a tee by it.
  ["heather", "heathers", "heathered", "cvc"],
];

const meanings = (word: string): string[] => [
  word,
  ...SAME_THING.filter((group) => group.includes(word)).flat(),
];

/** The shop's own short lists come up first among equals. */
const SHORT_LIST = new Set(
  apparelCatalogItems.map(
    (item) => `${key(item.brand)}|${key(item.styleName)}`
  )
);

/**
 * Things brands sell that nobody wears. "Carhartt" opened on a tote and a
 * can cooler; someone searching a brand here wants clothing, so these follow
 * it unless the search asked for one.
 */
const NOT_WORN = new Set([
  "bag", "bags", "tote", "backpack", "duffel", "cooler", "sling", "pack", "briefcase",
  "messenger", "case", "bottle", "tumbler", "blanket", "towel", "umbrella", "cinch",
]);

export const GARMENT_SEARCH_LIMIT = 24;
export const GARMENT_SEARCH_MIN = 2;

export type GarmentSearchResult = {
  results: RequestedGarment[];
  /** True when there are more than were sent. */
  more: boolean;
};

export function searchGarments(
  query: string,
  limit: number = GARMENT_SEARCH_LIMIT
): GarmentSearchResult {
  const whole = key(query).slice(0, 60);
  const asked = words(query.slice(0, 80)).slice(0, 8);
  if (whole.length < GARMENT_SEARCH_MIN || asked.length === 0) return { results: [], more: false };

  const wanted = asked.map((word) => ({ word, any: meanings(word) }));
  const askedForGear = asked.some((word) => NOT_WORN.has(word));
  const found: Array<{ entry: Entry; rank: number }> = [];

  for (const entry of entries()) {
    const hit = ({ word, any }: (typeof wanted)[number]) =>
      entry.styleKey.startsWith(word) ||
      key(entry.code).startsWith(word) ||
      any.some((meaning) =>
        entry.words.some((own) =>
          // The word itself may be half typed; its other names are whole.
          meaning === word ? own.startsWith(word) : own === meaning
        )
      );

    // "bella canvas" and "north face" typed as one word, or with the brand's
    // own punctuation, are still the brand.
    const isBrand =
      whole.length >= 3 &&
      (entry.brandKey.startsWith(whole) || entry.brandKey.startsWith(`the${whole}`));
    if (!isBrand && !wanted.every(hit)) continue;

    const exact = entry.styleKey === whole || asked.includes(entry.styleKey);
    const inBrand = isBrand || asked.some((word) => entry.brandKey.startsWith(word));
    const ours = SHORT_LIST.has(`${entry.brandKey}|${entry.styleKey}`);
    const gear = !exact && !askedForGear && entry.words.some((word) => NOT_WORN.has(word));
    found.push({
      entry,
      rank: (exact ? 0 : inBrand ? 2 : 4) + (ours ? 0 : 1) + (gear ? 10 : 0),
    });
  }

  // Stable, so SanMar's stay ahead of S&S's inside each rank.
  found.sort((a, b) => a.rank - b.rank);

  return {
    results: found
      .slice(0, limit)
      .map(({ entry }) => ({ brand: entry.brand, style: entry.style, name: entry.name })),
    more: found.length > limit,
  };
}

/** For the production note only: who the shop buys each picked garment from. */
export function garmentRequestShopLines(garments: readonly RequestedGarment[]): string[] {
  return garments.map((garment) => {
    const title = `Blank to quote: ${garment.brand} ${garment.style}`;
    const entry = entries().find(
      (item) => item.brandKey === key(garment.brand) && item.styleKey === key(garment.style)
    );
    if (!entry) return `${title}: not on the search list. SanMar first, S&S next.`;
    return `${title}, from ${entry.supplier}, style ${entry.code}.${
      entry.supplier === "SanMar" ? " If SanMar is out, S&S is next." : ""
    }`;
  });
}
