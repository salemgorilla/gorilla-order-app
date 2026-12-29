/**
 * The committed catalogue capture (25 Aug 2026) as the server prices it NOW.
 *
 * It was captured when a blank sold at cost x 2.5 / 2.4 / 2.3. Since
 * 2026-12-29 those are x 1.5 / 1.4 / 1.3 (Gabe: "Match Printavo, x 1.5"; see
 * lib/apparel-pricing-config.ts). The file is left as captured, so the cost is
 * worked back out of it, to the cent S&S prices in, and marked up again.
 * Before the 3% retail uplift, as the capture is.
 */
type Size = { markedUpPrice: number; priceByMarkup?: Record<string, number> };

export function repriceCapture<T>(raw: T): T {
  const catalog = raw as unknown as {
    products: { colors: { sizes: Size[] }[] }[];
  };
  const cents = (n: number) => Math.round(n * 100 + 1e-6) / 100;

  for (const product of catalog.products) {
    for (const color of product.colors) {
      for (const size of color.sizes) {
        const cost = cents(size.markedUpPrice / 2.5);
        size.markedUpPrice = cents(cost * 1.5);
        size.priceByMarkup = {
          "150": cents(cost * 1.5),
          "140": cents(cost * 1.4),
          "130": cents(cost * 1.3),
        };
      }
    }
  }

  return raw;
}
