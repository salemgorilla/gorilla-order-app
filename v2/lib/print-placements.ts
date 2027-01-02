/**
 * The print placements a customer can pick, and how big each one prints.
 *
 * ── WHERE THESE COME FROM ─────────────────────────────────────────────────
 * Gabe, 2026-11-21, sharing a placement chart: "Use this for tee printing"
 * and "adapt similar solutions for other garments". The names and size
 * ranges are that chart's (left chest 2.5-5" wide, full front 10-12", full
 * back 10-14" …). One change since: a full back stops at 12", where the
 * oversize back starts (Gabe, 2027-01-01: "Over 12 inches", then "Yes, add it"
 * for hoodies, zips and polos). The 50 Hoodie Special keeps the chart's back. Where each one SITS on the garment follows the Stahls'
 * design-placement guide he sent with it: front 3-3.5" below the collar,
 * left chest 4-6" off centre, hoodie back clear of the hood.
 *
 * ── "Front" AND "Back" KEEP THEIR NAMES ───────────────────────────────────
 * They are the chart's full front and full back. Every saved quote, reorder
 * link, Printavo description and committed price total says "Front" and
 * "Back", so the new placements are added beside them rather than renaming
 * them.
 *
 * ── ONE PER AREA ──────────────────────────────────────────────────────────
 * Placements in the same `area` overlap on the garment (a left chest sits
 * inside a full front), so picking one replaces the other. Collar back and
 * the two sleeves overlap nothing and combine with anything, each other
 * included (Gabe, 2027-01-01: "Add both sleeves"). Left and right are the
 * wearer's. A quote from before that says just "Sleeve".
 *
 * Pricing reads two things here: which garments take the tee print prices
 * (hasTeePrintPrices) and which side a print is on, because on those the second
 * side has its own price (teePrintRates in lib/apparel-pricing.ts). On everything else a placement is
 * one more print location, priced by its ink colours.
 */

export type PlacementSide = "front" | "back";

export type GarmentFamily =
  | "tee"
  | "longSleeve"
  | "crewneck"
  | "hoodie"
  // The zip runs through a full front, so the front is a chest print.
  | "zipHoodie"
  // The placket does the same on a polo.
  | "polo"
  // The chart's sizes are for adult shirts. A youth or toddler print is sized
  // to the shirt, and the proof says what that came to.
  | "youthTee"
  // Hats and beanies: embroidered, on the front (lib/embroidery.ts).
  | "headwear";

export type PrintPlacement = {
  /** Stored on the quote, shown to the shop. Never rename one. */
  id: string;
  side: PlacementSide;
  /** Placements sharing an area replace each other. */
  area: "front" | "back" | null;
  /** The chart's size, per garment family. Absent = not offered on it. */
  sizes: Partial<Record<GarmentFamily, string>>;
};

const SIZED_TO_SHIRT = "Sized to fit the shirt";

const TEE_AND_CREW = (size: string) => ({
  tee: size,
  longSleeve: size,
  crewneck: size,
});

// Long sleeves print down the arm (Stahls: 2" x 11.5").
const SLEEVE = (arm: "left" | "right") => {
  const short = `1–4", wearer's ${arm}`;
  const long = `Down the wearer's ${arm} sleeve, up to 2" x 11.5"`;
  return {
    tee: short,
    longSleeve: long,
    crewneck: long,
    hoodie: long,
    zipHoodie: long,
    polo: short,
  };
};

export const printPlacements: PrintPlacement[] = [
  {
    id: "Left Chest",
    side: "front",
    area: "front",
    sizes: {
      ...TEE_AND_CREW('2.5–5" wide'),
      hoodie: '2.5–5" wide',
      zipHoodie: '2.5–5" wide',
      polo: '2.5–5" wide',
      youthTee: SIZED_TO_SHIRT,
    },
  },
  {
    id: "Center Chest",
    side: "front",
    area: "front",
    sizes: { ...TEE_AND_CREW('6–10" wide, 6–8" tall'), hoodie: '6–10" wide, 6–8" tall' },
  },
  {
    id: "Front",
    side: "front",
    area: "front",
    // Hoodie: the pouch pocket caps the height.
    sizes: {
      ...TEE_AND_CREW('Full front, 10–12" wide'),
      hoodie: 'Full front, 10–12" wide, above the pocket',
      youthTee: SIZED_TO_SHIRT,
      headwear: "Centered on the front",
    },
  },
  {
    id: "Oversize Front",
    side: "front",
    area: "front",
    // Not on a pullover hoodie: at this size the print runs over the pocket.
    sizes: TEE_AND_CREW('12–15" wide, 14–16" tall'),
  },
  {
    id: "Collar Back",
    side: "back",
    area: null,
    // Not on a hoodie: the hood covers it.
    sizes: TEE_AND_CREW('1–3", just below the collar'),
  },
  {
    id: "Upper Back",
    side: "back",
    area: "back",
    sizes: {
      ...TEE_AND_CREW('10–14" wide, 1–6" tall'),
      // The chart's height, said here too now that a full oversize back exists.
      hoodie: '10–14" wide, 1–6" tall, below the hood',
      zipHoodie: '10–14" wide, 1–6" tall, below the hood',
      polo: '10–14" wide, 1–6" tall',
    },
  },
  {
    id: "Back",
    side: "back",
    area: "back",
    sizes: {
      // Stops where the oversize back starts, as the full front does.
      ...TEE_AND_CREW('Full back, 10–12" wide'),
      hoodie: 'Full back, 10–12" wide, below the hood',
      zipHoodie: 'Full back, 10–12" wide, below the hood',
      polo: 'Full back, 10–12" wide',
      youthTee: SIZED_TO_SHIRT,
    },
  },
  {
    id: "Oversize Back",
    side: "back",
    area: "back",
    // Starts at the oversize front's width (Gabe, 2027-01-01: "Yes, $50 for
    // backs too", then "Over 12 inches"). On every adult shirt: a back has no
    // pocket, zip or placket in the way, as the front does.
    sizes: {
      ...TEE_AND_CREW('Over 12" wide, up to 16" tall'),
      hoodie: 'Over 12" wide, below the hood',
      zipHoodie: 'Over 12" wide, below the hood',
      polo: 'Over 12" wide, up to 16" tall',
    },
  },
  { id: "Left Sleeve", side: "front", area: null, sizes: SLEEVE("left") },
  { id: "Right Sleeve", side: "front", area: null, sizes: SLEEVE("right") },
];

const byId = new Map(printPlacements.map((placement) => [placement.id, placement]));

export function getPrintPlacement(id: string): PrintPlacement | undefined {
  return byId.get(id);
}

/**
 * Which family a garment prints like. Keyed off the S&S style when there is
 * one (lib/apparel-catalog.ts), else the garment's name — a hoodie that
 * reached us by name still loses the placements its hood and pocket cover.
 */
const STYLE_FAMILY: Record<string, GarmentFamily> = {
  "39": "tee",
  // Gildan 5000 Heavy Cotton: the 24-tee Black Friday deals' blank.
  "16": "tee",
  "7584": "tee",
  "10628": "tee",
  "135": "longSleeve",
  "372": "crewneck",
  "395": "hoodie",
  // Cutter & Buck's Clique Stockholm Pullover Hoodie: the 50 Hoodie
  // Special's only blank (lib/hoodie-special.ts). Not an S&S style.
  MQK00107: "hoodie",
  NL3600: "tee",
  NL6210: "tee",
  BC3001: "tee",
  CC1717: "tee",
  PRM4500: "hoodie",
  SS4500: "hoodie",
  S101: "hoodie",
  G18600: "zipHoodie",
  SS4500Z: "zipHoodie",
  NL9007: "crewneck",
  G8800: "polo",
  G5000B: "youthTee",
  G2000B: "youthTee",
  G5100P: "youthTee",
  VC300A: "headwear",
  LP101: "headwear",
  "6089M": "headwear",
  SP12: "headwear",
};

/** Embroidered, one size, and never on the same quote as a printed garment. */
export const isHeadwear = (catalogStyle: string | null | undefined): boolean =>
  Boolean(catalogStyle) && STYLE_FAMILY[catalogStyle!] === "headwear";

export function garmentFamily(input: {
  catalogStyle?: string | null;
  garmentType?: string | null;
}): GarmentFamily {
  const fromStyle = input.catalogStyle ? STYLE_FAMILY[input.catalogStyle] : undefined;
  if (fromStyle) return fromStyle;

  const name = (input.garmentType || "").toLowerCase();
  if (/zip/.test(name)) return "zipHoodie";
  if (/polo/.test(name)) return "polo";
  if (/youth|toddler/.test(name)) return "youthTee";
  if (/hood/.test(name)) return "hoodie";
  if (/crew|sweat/.test(name)) return "crewneck";
  if (/long/.test(name)) return "longSleeve";
  return "tee";
}

const TEE_FAMILIES: ReadonlySet<GarmentFamily> = new Set(["tee", "longSleeve", "youthTee"]);

const SWEATSHIRT_FAMILIES: ReadonlySet<GarmentFamily> = new Set([
  "hoodie",
  "zipHoodie",
  "crewneck",
]);

type GarmentName = { catalogStyle?: string | null; garmentLabel?: string | null };

/**
 * T-shirts, long sleeve tees and tanks, youth and toddler tees with them.
 *
 * Not garmentFamily() alone: that calls anything it does not know a tee, which
 * is right for where a print goes and wrong for a price. Without a style we
 * list, the name has to say so.
 */
export function isTee(input: GarmentName): boolean {
  const known = input.catalogStyle ? STYLE_FAMILY[input.catalogStyle] : undefined;
  if (known) return TEE_FAMILIES.has(known);
  return /\b(tees?|t-?shirts?|tanks?|long sleeves?)\b/i.test(input.garmentLabel || "");
}

/** Pullover hoodies, zip hoodies and crewnecks, read the same way. */
export function isSweatshirt(input: GarmentName): boolean {
  const known = input.catalogStyle ? STYLE_FAMILY[input.catalogStyle] : undefined;
  if (known) return SWEATSHIRT_FAMILIES.has(known);
  return (
    !isTee(input) &&
    /\b(hoodies?|hooded|sweatshirts?|crewnecks?)\b/i.test(input.garmentLabel || "")
  );
}

/**
 * Does this garment take the tee print prices (lib/apparel-pricing-config.ts)?
 * Tees do, and hoodies, zips and crewnecks since 2027-01-02 (Gabe: "Use them").
 * Polos do not.
 */
export function hasTeePrintPrices(input: GarmentName): boolean {
  return isTee(input) || isSweatshirt(input);
}

/** The placements offered on a garment family, in chart order. */
export function placementsFor(family: GarmentFamily): PrintPlacement[] {
  return printPlacements.filter((placement) => placement.sizes[family]);
}

/**
 * The location list after the customer taps one placement: toggled off if it
 * was on; otherwise added, replacing whatever already holds its area.
 */
export function togglePlacement(current: string[], id: string): string[] {
  if (current.includes(id)) return current.filter((item) => item !== id);

  const area = getPrintPlacement(id)?.area;
  const kept = area
    ? current.filter((item) => getPrintPlacement(item)?.area !== area)
    : current;

  return [...kept, id];
}

/**
 * Drop the placements a garment does not offer — switching a tee with an
 * oversize front to a hoodie must not carry a print the hoodie cannot take.
 * Unknown strings (an old payload's free text) are kept: they are the
 * shop's to read, not ours to delete.
 */
export function keepOfferedPlacements(
  current: string[],
  family: GarmentFamily
): string[] {
  // A hat's one place is not a choice (EMBROIDERY_LOCATIONS), so the shirt
  // placements wait, untouched, for the customer to come back to a shirt.
  if (family === "headwear") return current;

  const kept = current.filter((id) => {
    const placement = getPrintPlacement(id);
    return !placement || Boolean(placement.sizes[family]);
  });

  // An oversize front on a tee becomes a full front on a hoodie, not
  // nothing: the customer still wants the front printed.
  const lostFront = current.some(
    (id) => getPrintPlacement(id)?.area === "front" && !kept.includes(id)
  );
  const hasFront = kept.some((id) => getPrintPlacement(id)?.area === "front");

  // The same for an oversize back. Every garment that loses it has a full back.
  const withBack =
    current.includes("Oversize Back") && !kept.includes("Oversize Back")
      ? [...kept, "Back"]
      : kept;

  if (!lostFront || hasFront) return withBack;
  // A zip hoodie or a polo has no full front: its front print is a chest one.
  const front = placementsFor(family).some((placement) => placement.id === "Front")
    ? "Front"
    : "Left Chest";
  return [front, ...withBack];
}
