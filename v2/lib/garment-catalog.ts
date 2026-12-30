import { apparelPricingConfig } from "./apparel-pricing-config";
import { GARMENT_MARKUP } from "./garment-markup";
import { cutterBuckHoodieProduct } from "./cutter-buck-catalog";
import { sortColorsByPopularity } from "./garment-color-ranking";
import {
  garmentCost,
  garmentCosts,
  listedStyle,
  supplierCost,
  type GarmentCosts,
  type ListedStyle,
} from "./garment-price-list";
import { isDirectCatalogStyle } from "./hoodie-special";
import {
  fetchSanmarLive,
  liveCostIsPlausible,
  liveFor,
  sanmarCredentials,
  sanmarMode,
  type SanmarLive,
} from "./sanmar-live";
import {
  catalogSizePrices,
  fetchSsActivewearCatalog,
  type GorillaCatalogProduct,
  type GorillaCatalogResponse,
  type GorillaCatalogSize,
} from "./ss-activewear";

/**
 * THE GARMENT CATALOGUE: SanMar's price first, S&S's next.
 *
 * SERVER ONLY: it reads the shop's cost. What it returns has no cost and no
 * supplier in it, because /api/ss-catalog (the route kept its old name) is
 * public. The shop reads the supplier off the production note
 * (garmentOrderLines in lib/garment-price-list.ts).
 *
 * Same product shape as before, so the order page, the kiosk, Pro Desk, the
 * estimate and the mockup read it with no new code path, and the markups are
 * the matrix's own (lib/apparel-pricing-config.ts). Only where the cost comes
 * from changed.
 *
 *   has a cost           GARMENT_COSTS, SanMar then S&S, size by size.
 *                        SanMar's live service replaces its own figures once
 *                        it is on.
 *   Cutter & Buck        bought direct, unchanged.
 *   no cost on file      S&S's feed is asked by its own number, as it always
 *                        was. A garment nobody priced is offered as a quote.
 */
const IMAGES = "https://www.ssactivewear.com/Images";

export function listedProduct(
  style: ListedStyle,
  costs: GarmentCosts | null,
  live: SanmarLive | null = null
): GorillaCatalogProduct {
  const colors = style.colors.map((color) => {
    const sizes = color.sizes.flatMap((sizeName): GorillaCatalogSize[] => {
      const listed = garmentCost(costs, style, color, sizeName);
      if (!listed) return [];

      let cost = listed.cost;
      let isAvailable = true;
      if (listed.supplier === "sanmar" && live) {
        const now = liveFor(live.costs, color, sizeName);
        if (now !== undefined && liveCostIsPlausible(now, listed.cost)) cost = now;
        // Out at SanMar is not out: S&S is next, and the shop confirms every
        // garment before it invoices. Only a size S&S has no price for
        // either is sold out.
        const pieces = liveFor(live.stock, color, sizeName);
        isAvailable = pieces !== 0 || Boolean(supplierCost(costs, "ss", style, color, sizeName));
      }

      return [
        {
          sku: `${style.styleName}-${color.name}-${sizeName}`,
          sizeName,
          ...catalogSizePrices(cost),
          isAvailable,
          outOfStock: !isAvailable,
        },
      ];
    });

    const isAvailable = sizes.some((size) => size.isAvailable);
    return {
      colorName: color.name,
      colorHex: color.hex,
      swatchImage: color.swatch ? `${IMAGES}/ColorSwatch/${color.swatch}_fl.jpg` : null,
      frontImage: color.photo ? `${IMAGES}/Color/${color.photo}_f_fl.jpg` : null,
      backImage: color.photo ? `${IMAGES}/Color/${color.photo}_b_fl.jpg` : null,
      sideImage: null,
      isAvailable,
      outOfStock: !isAvailable,
      sizes,
    };
  });

  const offered = colors.filter((color) => color.sizes.length > 0);
  offered.sort((a, b) => a.colorName.localeCompare(b.colorName));

  return {
    id: `${style.brandName}-${style.styleName}-${style.catalogStyle}`,
    brandName: style.brandName,
    styleName: style.styleName,
    displayName: `${style.brandName} ${style.styleName}`,
    catalogStyle: style.catalogStyle,
    colors: sortColorsByPopularity(offered),
  };
}

/**
 * How SanMar's answer compares with the costs on file, for the log: counts
 * and percentages, never a price. This is what gets read before SANMAR_LIVE
 * is set to on, and what shows a price that moved afterwards.
 */
export function sanmarComparison(
  style: ListedStyle,
  costs: GarmentCosts | null,
  live: SanmarLive
): string {
  const seen = { same: 0, up: 0, down: 0, notBelieved: 0, noPrice: 0, stockKnown: 0, out: 0 };
  let widest = 0;
  for (const color of style.colors) {
    for (const size of color.sizes) {
      const listed = supplierCost(costs, "sanmar", style, color, size);
      if (!listed) continue;
      const pieces = liveFor(live.stock, color, size);
      if (pieces !== undefined) seen.stockKnown += 1;
      if (pieces === 0) seen.out += 1;

      const now = liveFor(live.costs, color, size);
      if (now === undefined) seen.noPrice += 1;
      else if (!liveCostIsPlausible(now, listed)) seen.notBelieved += 1;
      else {
        const change = (now - listed) / listed;
        if (Math.abs(change) > Math.abs(widest)) widest = change;
        seen[Math.abs(now - listed) < 0.005 ? "same" : change > 0 ? "up" : "down"] += 1;
      }
    }
  }
  return (
    `SANMAR LIVE ${style.sanmarStyle}: ${seen.same} prices the same as on file, ${seen.up} higher, ` +
    `${seen.down} lower (widest ${(widest * 100).toFixed(1)}%), ${seen.notBelieved} not believed, ` +
    `${seen.noPrice} not answered; stock known for ${seen.stockKnown}, ${seen.out} out`
  );
}

async function readSanmar(
  style: ListedStyle,
  costs: GarmentCosts | null
): Promise<SanmarLive | null> {
  const credentials = sanmarCredentials();
  if (!credentials) return null;
  try {
    const live = await fetchSanmarLive(style.sanmarStyle, credentials);
    console.info(sanmarComparison(style, costs, live));
    return live;
  } catch (error) {
    // The page still prices, from the dated list. Logged, never sent to the
    // browser.
    console.error(
      `SANMAR LIVE PRICES NOT READ for ${style.sanmarStyle}, using GARMENT_COSTS:`,
      error instanceof Error ? error.message : String(error)
    );
    return null;
  }
}

/**
 * SanMar set up but not switched on: ask it anyway, for the log alone. The
 * route runs this after the page has its answer.
 */
export async function checkSanmar(styles: string[]): Promise<void> {
  if (sanmarMode() !== "checking") return;
  const costs = garmentCosts();
  for (const key of new Set(styles)) {
    const style = listedStyle(key);
    if (style && costs?.styles[key] && style.colors.some((color) => color.sanmar)) {
      await readSanmar(style, costs);
    }
  }
}

export async function fetchGarmentCatalog(styles: string[]): Promise<GorillaCatalogResponse> {
  const wanted = Array.from(new Set(styles.map((style) => style.trim()).filter(Boolean)));
  if (wanted.length === 0) throw new Error("At least one garment style is required.");

  const costs = garmentCosts();
  const warnings: string[] = [];
  const found = await Promise.all(
    wanted.map(async (key): Promise<GorillaCatalogProduct[]> => {
      if (isDirectCatalogStyle(key)) return [cutterBuckHoodieProduct()];

      const style = listedStyle(key);
      if (style && costs?.styles[key]) {
        // SanMar is only asked about what it sells.
        const live =
          sanmarMode() === "on" && style.colors.some((color) => color.sanmar)
            ? await readSanmar(style, costs)
            : null;
        const product = listedProduct(style, costs, live);
        if (product.colors.length > 0) return [product];
      }

      // The app's own key, not an S&S number: its feed would answer 404. With
      // no cost on file the page offers the garment as a quote instead
      // (quoteFirstCards in lib/apparel-catalog.ts).
      if (style && !/^\d+$/.test(key)) return [];

      try {
        return (await fetchSsActivewearCatalog([key])).products;
      } catch (error) {
        warnings.push(error instanceof Error ? error.message : `Style ${key} could not be loaded.`);
        return [];
      }
    })
  );

  const products = found.flat();
  if (products.length === 0) throw new Error(warnings[0] ?? "No garments found.");

  return {
    source: "garment-catalog",
    generatedAt: new Date().toISOString(),
    markupRate: GARMENT_MARKUP[apparelPricingConfig.baseGarmentRow],
    products: products.sort((a, b) => a.displayName.localeCompare(b.displayName)),
    ...(warnings.length > 0 ? { warnings } : {}),
  };
}
