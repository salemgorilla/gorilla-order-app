import { GARMENT_COLOR_RANKING } from "./garment-color-ranking";
import { isLightGarment } from "./light-garments";

/**
 * The customer's shirt colour, found again on a different garment.
 *
 * A set-price deal sits on its own blank, so taking one from the offers list
 * moves the order to another style (lib/tee-deal.ts). That used to put every
 * order on White, and someone who had built black shirts could order white
 * ones without noticing.
 *
 *   same    this garment has the colour by the same name
 *   close   it goes by another name here: "Solid Black Blend" is "Black" on
 *           a Gildan. Read from the slots in lib/garment-color-ranking.ts.
 *   none    it does not come in it. Black for a dark shirt, White for a
 *           light one, so the underbase and the ink rules stay as they were.
 *
 * Never crosses from light to dark: that would change which inks fit. Only
 * "same" may pass without a word. The other two go with garmentColorNote(),
 * and after "none" the customer has to pick a colour before sending.
 */
export type GarmentColorMatch<T> = { color: T; how: "same" | "close" | "none" };

type Color = { colorName: string; isAvailable: boolean };

const key = (name: string) => name.trim().toLowerCase();

export function matchGarmentColor<T extends Color>(
  wanted: string,
  colors: readonly T[]
): GarmentColorMatch<T> | null {
  const light = isLightGarment(wanted);
  const open = colors.filter(
    (color) => color.isAvailable && isLightGarment(color.colorName) === light
  );
  const named = (name: string) => open.find((color) => key(color.colorName) === key(name));

  const same = named(wanted);
  if (same) return { color: same, how: "same" };

  const slot = GARMENT_COLOR_RANKING.find((names) =>
    names.some((name) => key(name) === key(wanted))
  );
  for (const name of slot ?? []) {
    const close = named(name);
    if (close) return { color: close, how: "close" };
  }

  const stand = named(light ? "White" : "Black") ?? open[0];
  return stand ? { color: stand, how: "none" } : null;
}

/**
 * What to tell the customer when the colour is not the one they had. With
 * `mustPick` the quote cannot be sent until they choose one: a shirt set to
 * Black because Heather Peach does not exist here is nobody's answer yet.
 */
export type GarmentColorNote = { text: string; mustPick: boolean };

export function garmentColorNote(
  wanted: string,
  match: GarmentColorMatch<Color>,
  garment: string
): GarmentColorNote | null {
  const now = match.color.colorName;
  if (match.how === "same") return null;
  if (match.how === "close") {
    return {
      text: `Your shirt color is now ${now}, the closest the ${garment} has to ${wanted}. Change it below if you like.`,
      mustPick: false,
    };
  }
  return {
    text: `Pick your shirt color. The ${garment} doesn't come in ${wanted}, so it's on ${now} for now.`,
    mustPick: true,
  };
}
