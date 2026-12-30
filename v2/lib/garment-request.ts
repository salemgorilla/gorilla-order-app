/**
 * "IS THERE SOMETHING YOU DIDN'T SEE?": the quote-first path.
 *
 * Gabe, 2026-12-30: "that will be the type of a job that isn't run in an
 * immediate fashion where they choose get a proof and then pay. It'll be some
 * sort of like, get a quote estimate first". So the customer names garments
 * from the search, or describes them, and the shop answers with an estimate.
 *
 * It rides the special-order path that already does that: total 0,
 * quoteRequired, no payment link. The garments they picked are written into
 * `specialOrderNotes`, so the shop email, the Printavo quote, the review card
 * and the customer's own copy all carry them with no new field to learn.
 *
 * Read by the browser and the server: no supplier in here, and no price.
 */
export type RequestedGarment = { brand: string; style: string; name: string };

export const MAX_REQUESTED_GARMENTS = 12;

export const requestedGarmentTitle = (garment: RequestedGarment) =>
  `${garment.brand} ${garment.style}`.trim();

export const sameGarment = (a: RequestedGarment, b: RequestedGarment) =>
  a.brand === b.brand && a.style === b.style;

/** What the order is called: in the estimate bar, the subject line, Printavo. */
export function garmentRequestLabel(garments: readonly RequestedGarment[]): string {
  if (garments.length === 0) return "Custom garments";
  const [first, ...rest] = garments;
  const title = requestedGarmentTitle(first);
  return rest.length > 0 ? `${title} + ${rest.length} more` : title;
}

/** The whole request as one note: the garments picked, then their own words. */
export function garmentRequestNotes(
  garments: readonly RequestedGarment[],
  notes: string
): string {
  return [
    ...(garments.length > 0
      ? [
          "Garments picked:",
          ...garments.map((garment) => `- ${requestedGarmentTitle(garment)}, ${garment.name}`),
        ]
      : []),
    ...(garments.length > 0 && notes.trim() ? [""] : []),
    ...(notes.trim() ? [notes.trim()] : []),
  ].join("\n");
}

/** Off the public quote route, so nothing in it is trusted to be tidy. */
export function readRequestedGarments(value: unknown): RequestedGarment[] {
  if (!Array.isArray(value)) return [];
  const text = (field: unknown, max: number) =>
    typeof field === "string" ? field.replace(/\s+/g, " ").trim().slice(0, max) : "";
  return value.slice(0, MAX_REQUESTED_GARMENTS).flatMap((entry) => {
    const item = (entry ?? {}) as Record<string, unknown>;
    const garment = {
      brand: text(item.brand, 40),
      style: text(item.style, 30),
      name: text(item.name, 120),
    };
    return garment.brand && garment.style ? [garment] : [];
  });
}
