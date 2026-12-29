import type { ListedColor } from "./garment-price-list";

/**
 * SANMAR'S OWN PRICE AND STOCK SERVICE.
 *
 * SERVER ONLY: what it answers with is the shop's cost.
 *
 * Off until SanMar has turned on web services for the account and three
 * settings are filled in on Vercel: SANMAR_CUSTOMER_NUMBER, SANMAR_USERNAME
 * and SANMAR_PASSWORD (a sanmar.com web user). Until then, and whenever a
 * call fails, the dated list in lib/garment-price-list.ts prices the garment.
 *
 * Built from SanMar's Web Services Integration Guide 24.6 (August 2026):
 *   prices  SanMarPricingServicePort, getPricing. Style alone returns every
 *           colour and size; `myPrice` is the account's own price.
 *   stock   SanMarWebServicePort, getInventoryQtyForStyleColorSize. Style
 *           alone returns every colour and size, a quantity per warehouse.
 * Both are SOAP on port 8080. The guide asks for calls by style rather than
 * by SKU and sets no hard limit; the catalogue route is cached for an hour.
 *
 * NOT YET RUN AGAINST THE REAL SERVICE: the account had no access when this
 * was written (2026-12-29). The element names are the guide's. So a live
 * price is believed only when it is near the dated list (liveCostIsPlausible)
 * and /api/health says which of the two is pricing.
 */

const SERVICE = "https://ws.sanmar.com:8080/SanMarWebService";
const TIMEOUT_MS = 8000;

export type SanmarCredentials = { customerNumber: string; username: string; password: string };

const SETTINGS = ["SANMAR_CUSTOMER_NUMBER", "SANMAR_USERNAME", "SANMAR_PASSWORD"] as const;

/** Trimmed, and all three or nothing: a pasted newline fails as a bad password. */
export function sanmarCredentials(env: NodeJS.ProcessEnv = process.env): SanmarCredentials | null {
  const [customerNumber, username, password] = SETTINGS.map((name) => env[name]?.trim() ?? "");
  return customerNumber && username && password ? { customerNumber, username, password } : null;
}

/** The settings still empty, for /api/health. */
export function missingSanmarSettings(env: NodeJS.ProcessEnv = process.env): string[] {
  return SETTINGS.filter((name) => !env[name]?.trim());
}

const escapeXml = (value: string) =>
  value.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

const unescapeXml = (value: string) =>
  value
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");

/** Every `<name ...>...</name>` body, whatever its namespace prefix. */
function elements(xml: string, name: string): string[] {
  const pattern = new RegExp(`<(?:\\w+:)?${name}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:\\w+:)?${name}>`, "g");
  return [...xml.matchAll(pattern)].map((match) => match[1]);
}

const text = (xml: string, name: string) => unescapeXml(elements(xml, name)[0] ?? "").trim();

/** Colour names compared without spaces, case or punctuation. */
export const colorKey = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");

export const skuKey = (color: string, size: string) => `${colorKey(color)}|${size.trim().toUpperCase()}`;

function failure(xml: string): string | null {
  const failed = /<(?:\w+:)?errorOcc?ur+ed>\s*true/i.test(xml) || /<(?:\w+:)?Fault[\s>]/.test(xml);
  return failed ? text(xml, "message") || text(xml, "faultstring") || "SanMar refused the request" : null;
}

/** The account's price for every colour and size in a getPricing answer. */
export function parsePricing(xml: string): Map<string, number> {
  const problem = failure(xml);
  if (problem) throw new Error(problem);

  const costs = new Map<string, number>();
  for (const item of elements(xml, "listResponse")) {
    // myPrice is the account's. casePrice is what everybody pays by the case;
    // never piecePrice, which is the 5-or-fewer price.
    const cost = Number(text(item, "myPrice")) || Number(text(item, "casePrice"));
    const color = text(item, "color");
    const size = text(item, "size");
    if (color && size && cost > 0) costs.set(skuKey(color, size), cost);
  }
  return costs;
}

/** Pieces on hand across every warehouse, by colour and size. */
export function parseInventory(xml: string): Map<string, number> {
  const problem = failure(xml);
  if (problem) throw new Error(problem);

  const stock = new Map<string, number>();
  for (const sku of elements(xml, "sku")) {
    const color = text(sku, "color");
    const size = text(sku, "size");
    if (!color || !size) continue;
    const pieces = elements(sku, "qty").reduce((sum, qty) => sum + (Number(qty) || 0), 0);
    stock.set(skuKey(color, size), pieces);
  }
  return stock;
}

async function call(port: string, namespace: string, body: string): Promise<string> {
  const response = await fetch(`${SERVICE}/${port}`, {
    method: "POST",
    headers: { "Content-Type": "text/xml; charset=utf-8", SOAPAction: '""' },
    body:
      `<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:s="${namespace}">` +
      `<soapenv:Header/><soapenv:Body>${body}</soapenv:Body></soapenv:Envelope>`,
    // The request carries the password, so it is never written to a cache.
    // The catalogue route's own answer is what is cached.
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const xml = await response.text();
  // A SOAP fault arrives as a 500 with the reason inside it.
  if (!response.ok) throw new Error(failure(xml) ?? `SanMar answered ${response.status}`);
  return xml;
}

export type SanmarLive = { costs: Map<string, number>; stock: Map<string, number> | null };

/** One style's live prices and stock. Stock alone failing does not lose the prices. */
export async function fetchSanmarLive(
  style: string,
  credentials: SanmarCredentials
): Promise<SanmarLive> {
  const { customerNumber, username, password } = credentials;
  const [who, user, pass, item] = [customerNumber, username, password, style].map(escapeXml);

  const [pricing, inventory] = await Promise.allSettled([
    call(
      "SanMarPricingServicePort",
      "http://impl.webservice.integration.sanmar.com/",
      `<s:getPricing><arg0><style>${item}</style></arg0>` +
        `<arg1><sanMarCustomerNumber>${who}</sanMarCustomerNumber>` +
        `<sanMarUserName>${user}</sanMarUserName>` +
        `<sanMarUserPassword>${pass}</sanMarUserPassword></arg1></s:getPricing>`
    ).then(parsePricing),
    call(
      "SanMarWebServicePort",
      "http://webservice.integration.sanmar.com/",
      `<s:getInventoryQtyForStyleColorSize><arg0>${who}</arg0><arg1>${user}</arg1>` +
        `<arg2>${pass}</arg2><arg3>${item}</arg3></s:getInventoryQtyForStyleColorSize>`
    ).then(parseInventory),
  ]);

  if (pricing.status === "rejected") throw pricing.reason;
  if (pricing.value.size === 0) throw new Error("SanMar returned no prices");

  return {
    costs: pricing.value,
    stock: inventory.status === "fulfilled" && inventory.value.size > 0 ? inventory.value : null,
  };
}

/**
 * Is a live price near enough to the one read off the account by hand? A
 * price a third away from it is more likely a field read wrongly than a new
 * price, and charging it would be a wrong quote. The list wins until somebody
 * looks and, if SanMar really moved, updates the list.
 */
export function liveCostIsPlausible(live: number, listed: number): boolean {
  return live > 0 && listed > 0 && Math.abs(live - listed) / listed <= 1 / 3;
}

/** The live figures for one colour, under SanMar's name or its catalogue code. */
export function liveFor<T>(
  figures: Map<string, T> | null | undefined,
  color: ListedColor,
  size: string
): T | undefined {
  if (!color.sanmar) return undefined;
  return (
    figures?.get(skuKey(color.sanmar.name, size)) ?? figures?.get(skuKey(color.sanmar.code, size))
  );
}
