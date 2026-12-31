/**
 * The size name of a garment that comes in one: every hat and beanie. The
 * builder asks it for a count and no sizes.
 */
export const ONE_SIZE = "One size";

export function isOneSize(
  color: { sizes: ReadonlyArray<{ sizeName: string }> } | null | undefined
): boolean {
  return color?.sizes.length === 1 && color.sizes[0].sizeName === ONE_SIZE;
}
