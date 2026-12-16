/**
 * ART PENDING — an order whose art is still to come, flagged where the shop
 * looks first.
 *
 * Gabe, 2026-12-16: a customer may say a side's art will come by email, later,
 * or as another file type or size (lib/paper-proof-checks.ts, ProofDelivery).
 * Those orders are not wrong, but the shop must not have to open each one to
 * find out it is waiting on a file. So an order with any such side carries
 * two flags, from this one function:
 *
 *   - the shop email's SUBJECT says ART PENDING, right after NEED TO QUOTE;
 *   - the Printavo quote carries the tag #ArtPending, beside #NeedsPricing.
 *
 * ONE function, asked by BOTH builders, so the email and Printavo cannot
 * disagree about which orders are waiting. It is derived from the SANITISED
 * proof only (lib/paper-proof-payload.ts), so it reads whitelisted codes and
 * nothing a customer typed, and the marker text below is ours.
 *
 * An order is flagged only for a PROMISE the customer made: a side with no file
 * on which they chose email, later or other. These are NOT flagged, because
 * nothing was promised:
 *   - every side has a file;
 *   - the sides are on "Upload it here" (the default);
 *   - there is no file and no choice at all (artwork is optional for paper).
 *
 * Advisory, like the rest of the proof: nothing here blocks an order, moves a
 * figure, or touches the nickname, the customer note or a line description.
 */

import { isProofDelivery, type PaperProofPayload } from "./paper-proof-checks";

/** In the shop email's subject: "NEED TO QUOTE — ART PENDING — GS-…". Ours, never request text. */
export const ART_PENDING_MARKER = "ART PENDING";

/**
 * The Printavo tag. ASCII, CamelCase and led by "#", like #NeedsPricing and
 * #Unconfirmed: tags are sent raw (not through asciiSafe) and are named in one
 * word so an automation or a filter can be written against them.
 */
export const ART_PENDING_TAG = "#ArtPending";

/**
 * Is any side of this proof waiting on art the customer said they will send?
 * Only ever asked of the result of sanitizePaperProof (or null).
 */
export function isArtPending(proof: Pick<PaperProofPayload, "sides"> | null | undefined): boolean {
  return Boolean(
    proof?.sides.some(
      // "No file" is part of the test, not an assumption: a choice means
      // nothing on a side that has one, and the sanitiser does not keep it
      // there, but this must not depend on that.
      (side) => side.kind === "none" && isProofDelivery(side.delivery) && side.delivery !== "upload"
    )
  );
}
