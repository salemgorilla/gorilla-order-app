import type { PrintMethod } from "./dtf";

/**
 * INK CHANGES: the same design in a different ink on part of the order, like
 * white ink on the black shirts and gold on the navy ones. The screens stay and
 * the press stops to swap the ink, which is the shop's $30 "Custom Ink Change
 * Fee" for each color swapped (apparelPricingConfig.inkChangeFee).
 *
 * The app cannot work this out from the garments: three shirt colors usually
 * print in one ink. So it asks, and starts at none.
 */

/** The most the page offers. Past this the shop should see the job first. */
export const MAX_INK_CHANGES = 3;

/** How many this quote is charged for. None on transfers, thread or a deal. */
export function inkChangeCount(quote: {
  inkChanges?: number;
  printMethod?: PrintMethod;
  promo?: string;
}): number {
  if (quote.promo || (quote.printMethod ?? "screen") !== "screen") return 0;

  const count = Math.floor(Number(quote.inkChanges) || 0);
  return Math.min(MAX_INK_CHANGES, Math.max(0, count));
}

/** "1 ink change", "2 ink changes"; empty for none. */
export function inkChangeLabel(count: number): string {
  if (!(count > 0)) return "";
  return `${count} ink change${count === 1 ? "" : "s"}`;
}
