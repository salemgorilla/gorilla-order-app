import { RETAIL_MULTIPLIER } from "./retail";
import { sortColorsByPopularity } from "./garment-color-ranking";
import { cutterBuckHoodieProduct } from "./cutter-buck-catalog";
import { isDirectCatalogStyle } from "./hoodie-special";
import { apparelPricingConfig, GARMENT_ROWS } from "./apparel-pricing-config";
import { GARMENT_MARKUP } from "./garment-markup";
import { isSalePrice } from "./supplier-sale";

type SsProduct = {
  sku?: string;
  styleID?: number;
  brandName?: string;
  styleName?: string;
  colorName?: string;
  color1?: string;
  color2?: string;
  colorSwatchImage?: string;
  colorFrontImage?: string;
  colorBackImage?: string;
  colorSideImage?: string;
  sizeName?: string;
  sizeOrder?: string;
  customerPrice?: number;
  casePrice?: number;
  salePrice?: number;
  qty?: number;
  // Injected by us (not from S&S): the style code this row was fetched under.
  catalogStyle?: string;
};

export type GorillaCatalogSize = {
  /** See features/types.ts SsCatalogSize.priceByRow. */
  priceByRow?: Record<string, number>;
  sku: string;
  sizeName: string;
  markedUpPrice: number;
  isAvailable: boolean;
  outOfStock: boolean;
  wholesalePrice?: number;
};

export type GorillaCatalogColor = {
  colorName: string;
  colorHex: string | null;
  swatchImage: string | null;
  frontImage: string | null;
  backImage: string | null;
  sideImage: string | null;
  isAvailable: boolean;
  outOfStock: boolean;
  sizes: GorillaCatalogSize[];
};

export type GorillaCatalogProduct = {
  id: string;
  brandName: string;
  styleName: string;
  displayName: string;
  catalogStyle: string;
  colors: GorillaCatalogColor[];
};

export type GorillaCatalogResponse = {
  /** Its own feed, or lib/garment-catalog.ts, which prices SanMar first. */
  source: "ss-activewear" | "garment-catalog";
  generatedAt: string;
  markupRate: number;
  products: GorillaCatalogProduct[];
  warnings?: string[];
};

/**
 * A credential, with the whitespace nobody typed on purpose removed.
 *
 * ── WHY TRIM ──────────────────────────────────────────────────────────────
 * These two values are concatenated into a Basic auth token —
 * base64(account:key) — so a single trailing newline on either one is sent to
 * S&S as part of the credential and comes back as:
 *
 *   Style 39 failed with 401: "Authorization has been denied for this request."
 *
 * which is byte-identical to the response for a genuinely wrong key. Trailing
 * whitespace is invisible in the Vercel UI and invisible in the error, so
 * nothing about the failure points at the cause, and the obvious next move —
 * re-paste the key — reproduces it exactly.
 *
 * Same fault as ADMIN_SECRET (see lib/admin-auth) and as LEAD_TO_EMAIL holding
 * an address with two "@" signs: a value that is obviously wrong once seen,
 * that nothing in the app was looking at. Trimming cannot make a wrong
 * credential right — it only stops whitespace being load-bearing.
 *
 * A whitespace-only value counts as MISSING rather than present-but-blank, so
 * a variable someone cleared by pasting over it fails with the honest
 * "Missing environment variable" instead of a mystifying 401.
 */
function getRequiredEnv(name: string) {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`Missing environment variable: ${name}`);
  }

  return value;
}

/**
 * The blank markup is the PRICING MATRIX's now, not an environment
 * variable. `SS_MARKUP_RATE` (0.4 by default, since the catalogue was
 * built) is no longer read: the matrix carries a markup per run-size tier
 * — cost × 1.5, 1.4, 1.3 — and the catalogue serves every size at each of them
 * (`priceByRow`), with the headline `markedUpPrice` at the base tier.
 * Gabe, 2026-09-06: the Printavo matrix is the source of the app's price.
 */
function getMarkupRate() {
  return GARMENT_MARKUP[apparelPricingConfig.baseGarmentRow];
}

function getBasicAuthHeader() {
  const accountNumber = getRequiredEnv("SS_ACCOUNT_NUMBER");
  const apiKey = getRequiredEnv("SS_API_KEY");

  const token = Buffer.from(`${accountNumber}:${apiKey}`).toString("base64");

  return `Basic ${token}`;
}

function getImageUrl(imagePath?: string) {
  if (!imagePath) {
    return null;
  }

  if (imagePath.startsWith("http")) {
    return imagePath;
  }

  const largeImagePath = imagePath.replace("_fm", "_fl");

  return `https://www.ssactivewear.com/${largeImagePath}`;
}

function roundCurrency(value: number) {
  return Math.round(value * 100) / 100;
}

/**
 * S&S's BASE price for one row, never its sale price.
 *
 * `customerPrice` is "your price", and during a sale it is the sale price:
 * S&S's own example answer (api.ssactivewear.com/V2/Products.aspx) shows the
 * two equal. Then the case price stands in. With no case price there is no
 * price, and the page says "We'll confirm your price".
 */
function basePrice(product: SsProduct): number {
  const mine = Number(product.customerPrice) || 0;
  const salePrice = Number(product.salePrice) || 0;
  const casePrice = Number(product.casePrice) || 0;
  return isSalePrice(mine, { salePrice, casePrice }) ? casePrice : mine;
}

function getMarkedUpPrice(customerPrice: number | undefined, markupRate: number) {
  if (!customerPrice) {
    return 0;
  }

  // RETAIL: the blank at its markup, plus 3% (lib/retail.ts).
  return roundCurrency(customerPrice * (1 + markupRate) * RETAIL_MULTIPLIER);
}

/** The size's price for every stretch of run sizes, from the UNROUNDED cost. */
function getPriceByRow(customerPrice: number | undefined): Record<string, number> {
  const prices: Record<string, number> = {};

  for (const row of GARMENT_ROWS) {
    prices[row] = getMarkedUpPrice(customerPrice, GARMENT_MARKUP[row]);
  }

  return prices;
}

/**
 * A blank's catalogue prices from its cost: the headline price at the base
 * markup and the price at every markup the matrix uses. The same arithmetic
 * an S&S row gets, for a blank bought elsewhere (lib/cutter-buck-catalog.ts).
 */
export function catalogSizePrices(cost: number): {
  markedUpPrice: number;
  priceByRow: Record<string, number>;
} {
  return {
    markedUpPrice: getMarkedUpPrice(cost, getMarkupRate()),
    priceByRow: getPriceByRow(cost),
  };
}

function sortSizes(a: GorillaCatalogSize, b: GorillaCatalogSize) {
  const sizeOrder = [
    "XS",
    "S",
    "M",
    "L",
    "XL",
    "2XL",
    "3XL",
    "4XL",
    "5XL",
    "6XL",
  ];

  const aIndex = sizeOrder.indexOf(a.sizeName);
  const bIndex = sizeOrder.indexOf(b.sizeName);

  if (aIndex === -1 && bIndex === -1) {
    return a.sizeName.localeCompare(b.sizeName);
  }

  if (aIndex === -1) {
    return 1;
  }

  if (bIndex === -1) {
    return -1;
  }

  return aIndex - bIndex;
}

function normalizeProducts(
  products: SsProduct[],
  options: {
    markupRate: number;
    exposeWholesale: boolean;
  }
): GorillaCatalogProduct[] {
  const productMap = new Map<string, GorillaCatalogProduct>();

  for (const product of products) {
    const styleID =
      product.styleID?.toString() || product.styleName || product.sku || "unknown";
    const brandName = product.brandName || "Unknown Brand";
    const styleName = product.styleName || "Unknown Style";
    const productKey = `${brandName}-${styleName}-${styleID}`;
    const colorName = product.colorName || "Unknown Color";

    if (!productMap.has(productKey)) {
      productMap.set(productKey, {
        id: productKey,
        brandName,
        styleName,
        displayName: `${brandName} ${styleName}`,
        catalogStyle: product.catalogStyle || "",
        colors: [],
      });
    }

    const normalizedProduct = productMap.get(productKey)!;

    let color = normalizedProduct.colors.find(
      (item) => item.colorName === colorName
    );

    if (!color) {
      color = {
        colorName,
        colorHex: product.color1 || null,
        swatchImage: getImageUrl(product.colorSwatchImage),
        frontImage: getImageUrl(product.colorFrontImage),
        backImage: getImageUrl(product.colorBackImage),
        sideImage: getImageUrl(product.colorSideImage),
        isAvailable: false,
        outOfStock: true,
        sizes: [],
      };

      normalizedProduct.colors.push(color);
    }

    const isAvailable = Number(product.qty || 0) > 0;
    const cost = basePrice(product);

    color.sizes.push({
      sku: product.sku || "",
      sizeName: product.sizeName || "Unknown Size",
      markedUpPrice: getMarkedUpPrice(cost, options.markupRate),
      priceByRow: getPriceByRow(cost),
      isAvailable,
      outOfStock: !isAvailable,
      ...(options.exposeWholesale
        ? { wholesalePrice: cost }
        : {}),
    });

    if (isAvailable) {
      color.isAvailable = true;
      color.outOfStock = false;
    }
  }

  const normalizedProducts = Array.from(productMap.values());

  for (const product of normalizedProducts) {
    for (const color of product.colors) {
      color.sizes.sort(sortSizes);
    }

    // Alphabetical first, so every colour the ranking doesn't name keeps its
    // old place; then the shop's most-ordered colours move to the top
    // (lib/garment-color-ranking.ts).
    product.colors.sort((a, b) => a.colorName.localeCompare(b.colorName));
    product.colors = sortColorsByPopularity(product.colors);
  }

  return normalizedProducts.sort((a, b) =>
    a.displayName.localeCompare(b.displayName)
  );
}

const productFields = [
  "Sku",
  "StyleID",
  "BrandName",
  "StyleName",
  "ColorName",
  "Color1",
  "Color2",
  "ColorSwatchImage",
  "ColorFrontImage",
  "ColorBackImage",
  "ColorSideImage",
  "SizeName",
  "SizeOrder",
  "CustomerPrice",
  "CasePrice",
  "SalePrice",
  "Qty",
].join(",");

async function fetchProductsForStyle(style: string) {
  const url = new URL("https://api.ssactivewear.com/v2/products/");
  url.searchParams.set("style", style);
  url.searchParams.set("fields", productFields);
  url.searchParams.set("mediatype", "json");

  const response = await fetch(url.toString(), {
    headers: {
      Authorization: getBasicAuthHeader(),
      Accept: "application/json",
    },
    next: {
      revalidate: 60 * 60,
    },
  });

  if (!response.ok) {
    const errorText = await response.text();

    throw new Error(
      `Style ${style} failed with ${response.status}: ${errorText}`
    );
  }

  return (await response.json()) as SsProduct[];
}

export async function fetchSsActivewearCatalog(styles: string[]) {
  const markupRate = getMarkupRate();
  const exposeWholesale = process.env.SS_EXPOSE_WHOLESALE === "true";

  const cleanStyles = Array.from(
    new Set(styles.map((style) => style.trim()).filter(Boolean))
  );

  if (cleanStyles.length === 0) {
    throw new Error("At least one S&S style or part number is required.");
  }

  // A blank bought direct (the Cutter & Buck hoodie) is built here, never
  // asked of S&S, which answers 404 for a style it does not carry.
  const directProducts = cleanStyles
    .filter(isDirectCatalogStyle)
    .map(() => cutterBuckHoodieProduct());
  const ssStyles = cleanStyles.filter((style) => !isDirectCatalogStyle(style));

  const settledResults = await Promise.allSettled(
    ssStyles.map((style) => fetchProductsForStyle(style))
  );

  const products: SsProduct[] = [];
  const warnings: string[] = [];

  settledResults.forEach((result, index) => {
    const style = ssStyles[index];

    if (result.status === "fulfilled") {
      for (const product of result.value) {
        products.push({ ...product, catalogStyle: style });
      }
      return;
    }

    warnings.push(
      result.reason instanceof Error
        ? result.reason.message
        : `Style ${style} could not be loaded.`
    );
  });

  // S&S asked and nothing came back is still a failure, as it always was:
  // the direct blank alone is not a catalogue.
  if (ssStyles.length > 0 && products.length === 0) {
    throw new Error(
      warnings[0] || "S&S catalog did not return any products."
    );
  }

  return {
    source: "ss-activewear",
    generatedAt: new Date().toISOString(),
    markupRate,
    products: [
      ...normalizeProducts(products, {
        markupRate,
        exposeWholesale,
      }),
      ...directProducts,
    ].sort((a, b) => a.displayName.localeCompare(b.displayName)),
    ...(warnings.length > 0 ? { warnings } : {}),
  } satisfies GorillaCatalogResponse;
}
