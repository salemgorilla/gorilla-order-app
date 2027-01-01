import type { ListedColor } from "./garment-price-list";
import { isSalePrice } from "./supplier-sale";

/**
 * SANMAR'S OWN PRICE AND STOCK SERVICE.
 *
 * SERVER ONLY: what it answers with is the shop's cost.
 *
 * THREE STATES (sanmarMode), so the first real answers are looked at before a
 * customer is charged from them:
 *   off       any of SANMAR_CUSTOMER_NUMBER, SANMAR_USERNAME, SANMAR_PASSWORD
 *             (a sanmar.com web user) is empty. Nothing is asked.
 *   checking  all three are set. SanMar is asked after the page has been
 *             answered, and the log says how its prices compare with
 *             GARMENT_COSTS. No customer price and no staff note changes.
 *   on        SANMAR_LIVE=on as well. Its prices and stock are used.
 * Whenever a call fails, GARMENT_COSTS (lib/garment-price-list.ts) prices the
 * garment and the note says nothing about stock.
 *
 * Built from SanMar's Web Services Integration Guide 24.8 (December 2026):
 *   prices  SanMarPricingServicePort, getPricing. Style alone returns every
 *           colour and size; `myPrice` is the account's own price.
 *   stock   SanMarWebServicePort, getInventoryQtyForStyleColorSize. Style
 *           alone returns every colour and size, a quantity per warehouse
 *           (3,000 at most in each).
 * Both are SOAP on port 8080. The guide sets no hard limit, asks for few
 * calls, by style and not by SKU, and says prices move once or twice a year.
 * So prices are kept a day and stock an hour (KEEP_MS), and a call that fails
 * is not repeated straight away.
 *
 * It also has purchase orders. The shop has not asked for that: this file
 * only reads.
 *
 * NOT YET RUN AGAINST THE REAL SERVICE: the account had no access when this
 * was written (2026-12-29). The element names are the guide's. So a live
 * price is believed only when it is near GARMENT_COSTS (liveCostIsPlausible).
 */

const SERVICE = "https://ws.sanmar.com:8080/SanMarWebService";
const TIMEOUT_MS = 8000;
const MINUTE = 60_000;
const KEEP_MS = { prices: 24 * 60 * MINUTE, stock: 60 * MINUTE };
/** How long a failed call is left alone. */
const PAUSE_MS = 5 * MINUTE;
/** A refused sign-in stops every call for longer: repeating a wrong password
 *  can lock the shop's own sanmar.com login. */
const REFUSED_PAUSE_MS = 60 * MINUTE;
/** The guide: a longer password always fails. */
const LONGEST_PASSWORD = 28;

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

export type SanmarMode = "off" | "checking" | "on";

export function sanmarMode(env: NodeJS.ProcessEnv = process.env): SanmarMode {
  if (!sanmarCredentials(env)) return "off";
  return env.SANMAR_LIVE?.trim().toLowerCase() === "on" ? "on" : "checking";
}

export const sanmarPasswordTooLong = (env: NodeJS.ProcessEnv = process.env): boolean =>
  (env.SANMAR_PASSWORD?.trim().length ?? 0) > LONGEST_PASSWORD;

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

/** Every `<name ...>...</name>` body, whatever its namespace prefix. An empty
 *  `<name/>` is no body, and must not open one that a later element closes. */
function elements(xml: string, name: string): string[] {
  const pattern = new RegExp(`<(?:\\w+:)?${name}(?:\\s[^>]*)?(?<!/)>([\\s\\S]*?)</(?:\\w+:)?${name}>`, "g");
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

/**
 * One item's REGULAR price for this account, or nothing. Never a sale's.
 *
 * Gabe, 2027-01-01: "For sanmar, always use the default price, never the sale
 * price." `myPrice` is the account's own, and during a sale it can be the sale
 * price, as can the account's program price (incentivePrice). Then the
 * regular one stands in: the program price, else the case price. Never
 * piecePrice, which is the 5-or-fewer price.
 *
 * When the answer holds only the sale price, this says 0: the color and size
 * go unpriced here and the regular price in GARMENT_COSTS stands.
 */
function regularPrice(item: string): number {
  const figure = (name: string) => Number(text(item, name)) || 0;
  const casePrice = figure("casePrice");
  const regular = (price: number) =>
    isSalePrice(price, { salePrice: figure("salePrice"), casePrice }) ? 0 : price;
  const mine = regular(figure("myPrice"));
  if (mine) return mine;
  const usual = [regular(figure("incentivePrice")), casePrice].filter((price) => price > 0);
  return usual.length > 0 ? Math.min(...usual) : 0;
}

/** The account's price for every colour and size in a getPricing answer. */
export function parsePricing(xml: string): Map<string, number> {
  const problem = failure(xml);
  if (problem) throw new Error(problem);

  const costs = new Map<string, number>();
  for (const item of elements(xml, "listResponse")) {
    const cost = regularPrice(item);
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

async function askPrices(style: string, who: SanmarCredentials): Promise<Map<string, number>> {
  const prices = parsePricing(
    await call(
      "SanMarPricingServicePort",
      "http://impl.webservice.integration.sanmar.com/",
      `<s:getPricing><arg0><style>${escapeXml(style)}</style></arg0>` +
        `<arg1><sanMarCustomerNumber>${escapeXml(who.customerNumber)}</sanMarCustomerNumber>` +
        `<sanMarUserName>${escapeXml(who.username)}</sanMarUserName>` +
        `<sanMarUserPassword>${escapeXml(who.password)}</sanMarUserPassword></arg1></s:getPricing>`
    )
  );
  if (prices.size === 0) throw new Error("SanMar returned no prices");
  return prices;
}

async function askStock(style: string, who: SanmarCredentials): Promise<Map<string, number>> {
  const stock = parseInventory(
    await call(
      "SanMarWebServicePort",
      "http://webservice.integration.sanmar.com/",
      `<s:getInventoryQtyForStyleColorSize><arg0>${escapeXml(who.customerNumber)}</arg0>` +
        `<arg1>${escapeXml(who.username)}</arg1><arg2>${escapeXml(who.password)}</arg2>` +
        `<arg3>${escapeXml(style)}</arg3></s:getInventoryQtyForStyleColorSize>`
    )
  );
  // Nothing listed is an answer read wrongly, not a warehouse with nothing in it.
  if (stock.size === 0) throw new Error("SanMar returned no stock");
  return stock;
}

type Kept = { until: number; answer: Promise<Map<string, number>> };
const kept = new Map<string, Kept>();
let refusedUntil = 0;

/** For tests. A new deployment starts empty. */
export function forgetSanmar(): void {
  kept.clear();
  refusedUntil = 0;
}

/**
 * Asked once, then kept in this server's memory: two pages loading together
 * share one call, a success is kept for its time, and a failure is given back
 * without asking again until the pause is over.
 */
function ask(
  what: keyof typeof KEEP_MS,
  style: string,
  credentials: SanmarCredentials
): Promise<Map<string, number>> {
  const key = `${what}|${style}`;
  const found = kept.get(key);
  if (found && Date.now() < found.until) return found.answer;
  if (Date.now() < refusedUntil) {
    return Promise.reject(new Error("SanMar refused the sign-in, so it is not asked again yet"));
  }

  const answer = (what === "prices" ? askPrices : askStock)(style, credentials);
  const entry: Kept = { until: Date.now() + KEEP_MS[what], answer };
  kept.set(key, entry);
  answer.catch((error: unknown) => {
    entry.until = Date.now() + PAUSE_MS;
    if (/authenticat/i.test(String(error))) refusedUntil = Date.now() + REFUSED_PAUSE_MS;
  });
  return answer;
}

/** One style's live prices and stock. Stock alone failing does not lose the prices. */
export async function fetchSanmarLive(
  style: string,
  credentials: SanmarCredentials
): Promise<SanmarLive> {
  const [costs, stock] = await Promise.allSettled([
    ask("prices", style, credentials),
    ask("stock", style, credentials),
  ]);
  if (costs.status === "rejected") throw costs.reason;
  return { costs: costs.value, stock: stock.status === "fulfilled" ? stock.value : null };
}

/**
 * One style's stock for a staff note, or null: not switched on, down, or
 * slower than an order should wait for it.
 */
export async function sanmarStock(
  style: string,
  waitMs = 4000
): Promise<Map<string, number> | null> {
  const credentials = sanmarCredentials();
  if (!credentials || sanmarMode() !== "on") return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), waitMs);
  });
  try {
    return await Promise.race([ask("stock", style, credentials), late]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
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
