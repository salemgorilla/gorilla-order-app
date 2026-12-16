/**
 * WHICH PROOFS FIT IN THE REQUEST, IN THE ORDER THEY WERE MADE.
 *
 * The proof PNGs ride in the same request body as the customer's artwork, and
 * the ceiling being shared is the platform's: a body over it is killed at the
 * edge before the route runs, and the whole ORDER is lost, not a picture (see
 * lib/upload-limits.ts). Artwork claims its room first, because the customer's
 * file cannot be made again; proofs take what is left.
 *
 * Stops at the first proof that does not fit rather than skipping it for a
 * smaller one later, exactly as the sticker proofs do: "the front's proof is
 * missing and the back's is here" would read as a choice, and it is not one.
 * What is left out is named to the shop (`proofsDropped`), so a missing picture
 * is never mistaken for a missing proof.
 */
export function planProofAttachments<T extends { size: number }>(
  proofs: readonly T[],
  budgetBytes: number
): { attached: T[]; leftOut: boolean; bytes: number } {
  const attached: T[] = [];
  let bytes = 0;

  for (const proof of proofs) {
    // Written as "does not fit" so a budget that is not a number (NaN) leaves
    // everything out instead of letting everything through.
    if (!(proof.size >= 0) || !(bytes + proof.size <= budgetBytes)) {
      return { attached, leftOut: true, bytes };
    }

    attached.push(proof);
    bytes += proof.size;
  }

  return { attached, leftOut: false, bytes };
}
