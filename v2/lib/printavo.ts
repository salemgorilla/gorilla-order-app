import { isSweatshirt, isTee } from "./print-placements";
import { hasOversizeScreens, oversizeScreensLabel, sleeveCount } from "./apparel-pricing";
import { apparelPricingConfig } from "./apparel-pricing-config";
import {
  getSignsTotals,
  getStickerTotals,
  isTaxableFlow,
  SALES_TAX,
} from "./tax";
import {
  PRICE_BY_HAND_NOTE,
  handPriced,
  isGarmentCostMissing,
  workedOutWithoutGarment,
} from "./garment-cost";
import { garmentOrderLines, listedStyle } from "./garment-price-list";
import { readRequestedGarments } from "./garment-request";
import { garmentRequestShopLines } from "./garment-search";
import { sanmarStock } from "./sanmar-live";
import {
  SIGNS_FEE_KINDS,
  signsFeeTotal,
  type SignsPricingLine,
} from "./signs-pricing";
import { DEPOSIT_FRACTION } from "./auto-bill";
import {
  HOODIE_SPECIAL,
  hoodieSpecialInkRule,
  hoodieSpecialShopArtLine,
  isDirectCatalogStyle,
} from "./hoodie-special";
import { teeDealFor, teeDealNote } from "./tee-deal";
import { getTrackUrl } from "./order-status";
import {
  SKU,
  apparelLineSku,
  paperSku,
  apparelSku,
  decalSku,
  signFeeSku,
  signSku,
} from "./sku";
import { STICKER_ORDER_MINIMUM } from "./pricing";
import { isApparelProduct, isPaperProduct, isSignsProduct } from "./order-flow";
import { paperProductById, paperSpecFromProduct } from "./paper";
import { ART_PENDING_TAG, isArtPending } from "./paper-art-pending";
import { shopProofNote } from "./paper-proof-copy";
import { sanitizePaperProof } from "./paper-proof-payload";
import {
  describePaperSpecWithPrice,
  paperSellPrice,
  paperShippingLines,
} from "./paper-pricing";
import { paperShopCostLines } from "./paper-shop-costs";
import { needByLabel } from "./need-by";
import {
  PAY_AT_SHOP_LABEL,
  inPersonStaffSteps,
  payLessEmailText,
  payLessSaving,
  walkInDiscountNote,
} from "./pay-in-person";
import type { PayInPerson } from "./pay-less";
import { WINDOW_DAYS } from "./press-activity";
import {
  lineItemTitle,
  signsFallbackTitle,
  stickerFallbackTitle,
  titleFromFileName,
} from "./line-item-title";
import { dtfImagesLabel } from "./dtf";
import { embroideryShopNote } from "./embroidery";

// Pushes each submitted quote into Printavo as a DRAFT/UNCONFIRMED quote.
//
// Env vars (all optional — if any are missing, pushing is skipped safely):
//   PRINTAVO_EMAIL        - the Printavo account email (API v2 auth header)
//   PRINTAVO_TOKEN        - the Printavo API token
//   PRINTAVO_CUSTOMER_ID  - OPTIONAL catch-all customer, used only as a
//                           fallback when a quote's customer can't be resolved
//                           (falls back to PRINTAVO_TEST_CUSTOMER_ID)
//
// Design notes:
// - Best-effort: a Printavo failure never blocks the customer's confirmation.
// - Quotes are tagged #WebQuote / #Unconfirmed so they're obviously not
//   reviewed yet. A Printavo "quote" is already pre-order, not an invoice.
// - Customer identity: quotes attach to the REAL customer. We look them up by
//   email and create a Printavo customer + primary contact if they're new, so
//   repeat customers accumulate history on one record.

const PRINTAVO_API_URL = "https://www.printavo.com/api/v2";

export type PrintavoResult = {
  created: boolean;
  skipped?: boolean;
  error?: string;
  quoteId?: string;
  publicUrl?: string;
  /** True when a brand-new Printavo customer was created for this quote. */
  createdCustomer?: boolean;
  /** True when an existing Printavo customer was matched by email. */
  matchedExistingCustomer?: boolean;
};

type AnyRecord = Record<string, unknown>;

function str(value: unknown, fallback = "") {
  if (value === null || value === undefined) return fallback;
  const s = String(value);
  return s.trim() === "" ? fallback : s;
}

function num(value: unknown, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

/** "24 x $6.39": how the printing row's price was reached. */
function apparelPrintBasis(pricing: AnyRecord, quantity: number): string {
  const each = (value: unknown) => `$${num(value).toFixed(2)}`;
  const charged = num(pricing.printTierQuantity);
  const split = pricing.printSplit as
    | Record<"listed" | "others", AnyRecord | undefined>
    | undefined;

  // Two print prices on one run (lib/apparel-pricing.ts).
  if (split?.listed && split.others) {
    const lines = Array.isArray(pricing.lines) ? pricing.lines : [];
    const name = !lines.some(isSweatshirt)
      ? "tees"
      : lines.some(isTee)
      ? "tees and sweatshirts"
      : "sweatshirts";
    const parts = `${num(split.listed.quantity)} ${name} x ${each(split.listed.unitPrice)}, ${num(
      split.others.quantity
    )} other garments x ${each(split.others.unitPrice)}`;
    return charged > quantity ? `${parts}, at the ${charged}-piece rate and minimum` : parts;
  }

  // Just under a price break the print is charged at the next tier's minimum
  // (never-pay-more, lib/apparel-pricing.ts), and "23 x $6.00" would not
  // multiply to the line's price.
  return charged > quantity
    ? `${quantity} pcs at the ${charged}-piece rate, ${each(pricing.printUnitPrice)} each`
    : `${quantity} x ${each(pricing.printUnitPrice)}`;
}

/**
 * A cash amount, to the cent.
 *
 * Fee and shipping lines are totals sent at count 1, and they are built by
 * multiplying a per-piece rate by a quantity — which in binary floating point
 * produces values like 25.950000000000003. Printavo stores 4dp and rounds, so
 * this never moved money; it just meant a quarter of all apparel orders posted
 * a nonsense number to the API and showed it to anyone reading the raw quote.
 *
 * NOT applied to per-piece prices on the goods line: those are deliberately
 * 4dp, because a decal at $0.1725 each is a real price and $0.17 is not.
 */
function money(value: unknown, fallback = 0) {
  return Math.round(num(value, fallback) * 100) / 100;
}

const isApparel = isApparelProduct;

/**
 * From lib/order-flow, where the sticker bail below now lives beside the
 * other four predicates that must agree with it.
 *
 * WHY THE BAIL EXISTS: `type: "Custom Sticker Banners"` was BOTH a sticker
 * order and a signs order. isStickerOrder priced it against the sticker
 * table and auto-billed it; this then told buildPrintavoQuotePlan it was
 * signs, which empties `stickerItems` and skips the setup-fee and
 * order-minimum rows. Verified on 2026-09-25: the reference pack priced at
 * $99.00 and invoiced at $84.00 — the $15 setup silently gone. On a small
 * order the $45 minimum goes the same way, so one sticker bills $0.84
 * instead of $45.00. `serverTotal`, the ceiling gate and the log line all
 * still say $99; only `amountOutstanding` is short, and that is the number
 * the customer's card is charged.
 */
const isSigns = isSignsProduct;

/**
 * Printavo mangles non-ASCII in line-item text ("10 × $2" arrives as "10 � $2"),
 * so swap the typographic characters we use for plain ASCII before sending.
 */
/**
 * Exported because the NICKNAME goes through it, and the nickname is what
 * order tracking matches on. A test has to be able to check the string
 * Printavo actually stores, not the one we assembled before this ran.
 */
export function asciiSafe(value: string) {
  return value
    .replace(/[×✕✖]/g, "x")
    .replace(/[–—]/g, "-")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/…/g, "...")
    .replace(/″/g, '"')
    .replace(/′/g, "'")
    // Anything still outside ASCII would come through as a replacement char.
    .replace(/[^\x20-\x7E\n]/g, "");
}

export type PrintavoSizeCount = { size: string; count: number };

// Printavo's LineItemSize enum (lowercase snake_case), verified against
// https://www.printavo.com/docs/api/v2/enum/lineitemsize/
const SIZE_ENUM_BY_NAME: Record<string, string> = {
  XS: "size_xs",
  S: "size_s",
  M: "size_m",
  L: "size_l",
  XL: "size_xl",
  "2XL": "size_2xl",
  XXL: "size_2xl",
  "3XL": "size_3xl",
  XXXL: "size_3xl",
  "4XL": "size_4xl",
  "5XL": "size_5xl",
  "6XL": "size_6xl",
  // Youth
  YXS: "size_yxs",
  YS: "size_ys",
  YM: "size_ym",
  YL: "size_yl",
  YXL: "size_yxl",
};

export function toPrintavoSize(sizeName: string) {
  const key = sizeName.trim().toUpperCase().replace(/\s+/g, "");
  return SIZE_ENUM_BY_NAME[key] || "size_other";
}

/**
 * Turns the app's size-breakdown string ("S-4, M-8, L-8, XL-4") into Printavo
 * size/count pairs. Returns [] when nothing usable can be parsed, so callers
 * can fall back to a single size_other row.
 */
export function parseSizeBreakdown(sizeBreakdown: string): PrintavoSizeCount[] {
  if (!sizeBreakdown.trim()) return [];

  const counts = new Map<string, number>();

  for (const part of sizeBreakdown.split(",")) {
    // Last dash wins so names containing a dash still parse.
    const match = part.trim().match(/^(.+)-(\d+)$/);
    if (!match) continue;

    const count = Number(match[2]);
    if (!Number.isFinite(count) || count <= 0) continue;

    const size = toPrintavoSize(match[1]);
    // Unknown names all collapse to size_other, so merge their counts.
    counts.set(size, (counts.get(size) || 0) + count);
  }

  return Array.from(counts.entries()).map(([size, count]) => ({ size, count }));
}

export function getPrintavoConfig() {
  const email = process.env.PRINTAVO_EMAIL;
  const token = process.env.PRINTAVO_TOKEN;
  const customerId =
    process.env.PRINTAVO_CUSTOMER_ID || process.env.PRINTAVO_TEST_CUSTOMER_ID;

  return { email, token, customerId };
}

function isConfigured() {
  // customerId is only a fallback now — find-or-create resolves real customers.
  const { email, token } = getPrintavoConfig();
  return Boolean(email && token);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Printavo allows 10 requests per 5 seconds per account. Creating one quote
// costs 3 requests, so a couple of simultaneous submissions can trip the limit.
// Retry 429s (and 5xx) with exponential backoff instead of dropping the quote.
const MAX_RETRIES = 3;

async function printavoRequest<T = AnyRecord>(
  query: string,
  variables?: AnyRecord
): Promise<T> {
  const { email, token } = getPrintavoConfig();

  let lastError = "Printavo request failed.";

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    const response = await fetch(PRINTAVO_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        email: email as string,
        token: token as string,
      },
      body: JSON.stringify({ query, variables }),
    });

    const retryable = response.status === 429 || response.status >= 500;

    if (retryable && attempt < MAX_RETRIES) {
      // Honor Retry-After when Printavo sends it; otherwise back off 1s, 2s, 4s.
      const retryAfter = Number(response.headers.get("retry-after"));
      const waitMs = Number.isFinite(retryAfter) && retryAfter > 0
        ? retryAfter * 1000
        : 1000 * 2 ** attempt;

      lastError = `HTTP ${response.status}`;
      await sleep(waitMs);
      continue;
    }

    const data = await response.json().catch(() => null);

    if (!response.ok || data?.errors) {
      const detail =
        data?.errors?.[0]?.message || `HTTP ${response.status}`;
      throw new Error(`Printavo: ${detail}`);
    }

    return data.data as T;
  }

  throw new Error(`Printavo: ${lastError} after ${MAX_RETRIES} retries.`);
}

/**
 * WHAT THE API ACTUALLY OFFERS — schema only, never data.
 *
 * ── WHY THIS IS NOT THE THING PRINTAVO-PROBE.md REFUSED ───────────────────
 * That file draws a hard line, and it is the right one: *"the app exposes no
 * endpoint that runs arbitrary GraphQL … adding one would mean shipping an
 * arbitrary-GraphQL endpoint to production to answer a research question.
 * That trade is not worth making."*
 *
 * This is not that. It is a THIRD FIXED QUERY beside the two that already
 * exist, and the only thing it can return is the shape of the API:
 * introspection names. It cannot read an order, a customer, a price or a
 * payment, and it cannot mutate anything, because the query is a constant
 * here and the only thing a caller chooses is which TYPE NAME to ask about
 * — validated to an identifier before it is sent.
 *
 * ── WHY IT WAS WORTH BUILDING ─────────────────────────────────────────────
 * Four pieces of work are blocked on questions of the form "does the API
 * have X": can an order be created as an invoice rather than a quote, can a
 * status be set, can a file be attached, can a Power Scheduler type of work
 * be assigned. Printavo's docs and support site are both blocked by this
 * sandbox's egress proxy, so every one has been answered "unverified" and
 * routed around.
 *
 * Guessing at any of them means guessing at the path that takes money. One
 * admin-guarded, read-only, schema-only endpoint answers all four and every
 * one after them, from the live account rather than a search-result summary.
 */
/**
 * Identifiers only, ten at a time.
 *
 * A GraphQL type name cannot contain a brace, a quote, a space or a newline
 * — so anything that does is not a type name, it is someone trying to make
 * the probe's query mean something else. Rejected before it is sent, never
 * escaped on the way out, because escaping is a thing you can get wrong and
 * a whitelist is not.
 *
 * Exported so the rule can be tested directly rather than inferred from the
 * behaviour of a function that needs live credentials to run.
 */
export function safeSchemaTypeNames(typeNames: readonly unknown[]): string[] {
  return typeNames
    .map((name) => String(name ?? "").trim())
    .filter((name) => /^[A-Za-z_][A-Za-z0-9_]{0,80}$/.test(name))
    .slice(0, 10);
}

export async function describePrintavoSchema(typeNames: string[] = []): Promise<{
  ok: boolean;
  mutations?: string[];
  queries?: string[];
  types?: Record<string, string[] | null>;
  error?: string;
}> {
  if (!isConfigured()) {
    return { ok: false, error: "Printavo is not configured." };
  }

  const safe = safeSchemaTypeNames(typeNames);

  const names = (fields: unknown) =>
    Array.isArray(fields)
      ? (fields as AnyRecord[]).map((field) => str(field.name)).filter(Boolean).sort()
      : [];

  try {
    const data = await printavoRequest<AnyRecord>(
      `query GorillaSchemaProbe {
         __schema {
           mutationType { fields { name } }
           queryType { fields { name } }
         }
       }`
    );

    const schema = (data.__schema as AnyRecord) || {};
    const mutationType = (schema.mutationType as AnyRecord) || {};
    const queryType = (schema.queryType as AnyRecord) || {};

    // Input fields for the named types — the shape a caller needs once they
    // know a mutation exists. Still names only.
    const types: Record<string, string[] | null> = {};

    for (const name of safe) {
      try {
        const typeData = await printavoRequest<AnyRecord>(
          `query GorillaSchemaType($name: String!) {
             __type(name: $name) {
               name
               inputFields { name type { name kind ofType { name kind } } }
               fields { name }
             }
           }`,
          { name }
        );

        const type = typeData.__type as AnyRecord | null;

        if (!type) {
          types[name] = null;
          continue;
        }

        const describe = (field: AnyRecord) => {
          const fieldType = (field.type as AnyRecord) || {};
          const inner = (fieldType.ofType as AnyRecord) || {};
          const label = str(fieldType.name) || str(inner.name) || str(fieldType.kind);
          return `${str(field.name)}: ${label}`;
        };

        types[name] = Array.isArray(type.inputFields)
          ? (type.inputFields as AnyRecord[]).map(describe)
          : Array.isArray(type.fields)
          ? (type.fields as AnyRecord[]).map((field) => str(field.name))
          : [];
      } catch {
        types[name] = null;
      }
    }

    return {
      ok: true,
      mutations: names(mutationType.fields),
      queries: names(queryType.fields),
      types,
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Schema probe failed.",
    };
  }
}

/**
 * Verifies PRINTAVO_EMAIL / PRINTAVO_TOKEN by querying the account.
 * Handy for confirming credentials before relying on quote pushing.
 */
export async function testPrintavoConnection(): Promise<{
  ok: boolean;
  account?: AnyRecord;
  error?: string;
}> {
  const { email, token } = getPrintavoConfig();

  if (!email || !token) {
    return { ok: false, error: "Missing PRINTAVO_EMAIL or PRINTAVO_TOKEN." };
  }

  try {
    const data = await printavoRequest<{ account: AnyRecord }>(`
      query GorillaOrderAuthTest {
        account {
          id
          companyName
          companyEmail
        }
      }
    `);

    return { ok: true, account: data.account };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Unknown Printavo error.",
    };
  }
}

/**
 * Finds the Printavo contact for this customer by email, creating a new
 * customer + primary contact when they're new to the shop.
 *
 * Falls back to PRINTAVO_CUSTOMER_ID's primary contact if the customer gave no
 * email or if lookup/create fails, so a quote never gets lost.
 */
export async function findOrCreateContactId(customer: AnyRecord): Promise<{
  contactId: string | null;
  created: boolean;
  matchedExisting: boolean;
}> {
  const email = str(customer.email).trim();
  const name = str(customer.customerName).trim();

  // ---- 1. look for an existing contact with this email ----
  if (email) {
    try {
      const found = await printavoRequest<{
        contacts: { nodes: AnyRecord[] };
      }>(
        `query GorillaFindContact($q: String!) {
           contacts(query: $q, first: 10) { nodes { id fullName email } }
         }`,
        { q: email }
      );

      const wanted = email.toLowerCase();
      const matches = (found.contacts?.nodes || []).filter((n) =>
        // Printavo stores multiple addresses in one comma-separated string.
        str(n.email)
          .toLowerCase()
          .split(",")
          .map((e) => e.trim())
          .includes(wanted)
      );

      // Duplicates exist in real data — prefer the most complete record.
      const best =
        matches.find((m) => str(m.fullName).trim().length > 0) || matches[0];

      if (best?.id) {
        return {
          contactId: str(best.id),
          created: false,
          matchedExisting: true,
        };
      }
    } catch {
      // fall through to create / fallback
    }
  }

  // ---- 2. create a new customer + primary contact ----
  if (email) {
    try {
      const [firstName, ...rest] = name.split(/\s+/).filter(Boolean);

      const created = await printavoRequest<{ customerCreate: AnyRecord }>(
        `mutation GorillaCustomerCreate($input: CustomerCreateInput!) {
           customerCreate(input: $input) {
             id
             companyName
             primaryContact { id }
           }
         }`,
        {
          input: {
            // Company if they gave one, otherwise their name, otherwise email.
            companyName: str(customer.company) || name || email,
            primaryContact: {
              ...(firstName ? { firstName } : {}),
              ...(rest.length ? { lastName: rest.join(" ") } : {}),
              email: [email], // ContactInput.email is a list
              ...(str(customer.phone) ? { phone: str(customer.phone) } : {}),
            },
          },
        }
      );

      const contactId = (
        (created.customerCreate as AnyRecord)?.primaryContact as AnyRecord
      )?.id;

      if (contactId) {
        return { contactId: str(contactId), created: true, matchedExisting: false };
      }
    } catch {
      // fall through to fallback
    }
  }

  // ---- 3. fallback: the configured catch-all customer ----
  const { customerId } = getPrintavoConfig();
  if (!customerId) {
    return { contactId: null, created: false, matchedExisting: false };
  }

  try {
    const data = await printavoRequest<{ customer: AnyRecord }>(
      `query GorillaOrderCustomer($id: ID!) {
         customer(id: $id) { id primaryContact { id } }
       }`,
      { id: customerId }
    );

    const fallbackId = (
      (data.customer as AnyRecord)?.primaryContact as AnyRecord
    )?.id;

    return {
      contactId: fallbackId ? str(fallbackId) : null,
      created: false,
      matchedExisting: false,
    };
  } catch {
    return { contactId: null, created: false, matchedExisting: false };
  }
}

/**
 * ── THE PRO DESK'S PRICE CHECK AND INVOICE APPROVAL ───────────────────────
 * Gabe, 2026-12-07: "I need the end result to be an invoice they can pay,
 * not a quote. I will be approving the cost, so I won't proceed unless its
 * pricing is right."
 *
 * In Printavo a quote and an invoice are the SAME order; which list it sits
 * in is a property of its status (PRINTAVO-PROBE.md, answered 2026-09-17).
 * So "make it an invoice" is one statusUpdate to a status that is set up as
 * an invoice status. Nothing is emailed and no payment request is raised —
 * the counter register shows the order's own pay page instead.
 *
 * Two calls, both reached only through app/api/kiosk-invoice behind the
 * approver PIN:
 *
 *   readQuoteForApproval   READ ONLY. Printavo's own total, so the price is
 *                          checked against the invoice figure, never against
 *                          a number this app worked out.
 *   approveQuoteAsInvoice  Moves the order to PRINTAVO_INVOICE_STATUS_ID.
 *
 * The statusUpdate signature comes from the schema probe's mutation list,
 * not from a live run: the first real approval is its check.
 * ──────────────────────────────────────────────────────────────────────────
 */
export type QuoteForApproval = {
  ok: boolean;
  error?: string;
  quoteId?: string;
  visualId?: string;
  nickname?: string;
  total?: number;
  amountOutstanding?: number;
  status?: string;
};

type PrintavoRequester = <T = AnyRecord>(query: string, variables?: AnyRecord) => Promise<T>;

export async function readQuoteForApproval(
  quoteId: string,
  request: PrintavoRequester = printavoRequest
): Promise<QuoteForApproval> {
  if (request === printavoRequest && !isConfigured()) {
    return { ok: false, error: "Printavo is not configured." };
  }

  try {
    const data = await request<{ quote: AnyRecord | null }>(
      `query GorillaQuoteForApproval($id: ID!) {
         quote(id: $id) {
           id
           visualId
           nickname
           total
           amountOutstanding
           status { name }
         }
       }`,
      { id: quoteId }
    );

    const quote = data.quote;
    if (!quote?.id) {
      return { ok: false, error: `Printavo has no quote ${quoteId}.` };
    }

    return {
      ok: true,
      quoteId: str(quote.id),
      visualId: str(quote.visualId),
      nickname: str(quote.nickname),
      total: num(quote.total),
      amountOutstanding: num(quote.amountOutstanding, num(quote.total)),
      status: str((quote.status as AnyRecord | null)?.name),
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Unknown Printavo error.",
    };
  }
}

export async function approveQuoteAsInvoice(
  input: { quoteId: string; statusId: string },
  request: PrintavoRequester = printavoRequest
): Promise<{ ok: boolean; error?: string; status?: string }> {
  if (request === printavoRequest && !isConfigured()) {
    return { ok: false, error: "Printavo is not configured." };
  }
  if (!input.statusId) {
    return { ok: false, error: "No invoice status is set up." };
  }

  try {
    const data = await request<{ statusUpdate: AnyRecord | null }>(
      `mutation GorillaApproveAsInvoice($parentId: ID!, $statusId: ID!) {
         statusUpdate(parentId: $parentId, statusId: $statusId) {
           ... on Quote { id status { name } }
           ... on Invoice { id status { name } }
         }
       }`,
      { parentId: input.quoteId, statusId: input.statusId }
    );

    const order = data.statusUpdate;
    if (!order?.id) {
      return { ok: false, error: "Printavo did not confirm the status change." };
    }

    return { ok: true, status: str((order.status as AnyRecord | null)?.name) };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Unknown Printavo error.",
    };
  }
}

/**
 * The approved-invoice status, found by NAME.
 *
 * Gabe, 2026-12-07, asked which status means "approved invoice": "it's just
 * invoice." So rather than make him dig an id out of Printavo, the app looks
 * the status up by that name (PRINTAVO_INVOICE_STATUS, default "Invoice").
 * PRINTAVO_INVOICE_STATUS_ID, if set, wins and skips the lookup.
 *
 * Fails closed: no match, or more than one, is an error and nothing moves.
 * The `statuses` query shape is unproven against the live account; the first
 * approval is its check, and the error names the id variable as the way out.
 */
export async function findStatusIdByName(
  name: string,
  request: PrintavoRequester = printavoRequest
): Promise<{ ok: boolean; id?: string; name?: string; error?: string }> {
  if (request === printavoRequest && !isConfigured()) {
    return { ok: false, error: "Printavo is not configured." };
  }
  const wanted = name.trim().toLowerCase();
  if (!wanted) return { ok: false, error: "No status name to look up." };

  try {
    // Printavo caps a page at 25, so walk at most four pages.
    const nodes: AnyRecord[] = [];
    let after: string | null = null;
    for (let page = 0; page < 4; page += 1) {
      const data: {
        statuses: {
          nodes?: AnyRecord[];
          pageInfo?: { hasNextPage?: boolean; endCursor?: string | null };
        } | null;
      } = await request(
        `query GorillaStatuses($after: String) {
           statuses(first: 25, after: $after) {
             nodes { id name }
             pageInfo { hasNextPage endCursor }
           }
         }`,
        { after }
      );
      nodes.push(...(data.statuses?.nodes || []));
      if (!data.statuses?.pageInfo?.hasNextPage || !data.statuses.pageInfo.endCursor) break;
      after = data.statuses.pageInfo.endCursor;
    }
    const matches = nodes.filter(
      (node) => str(node?.name).trim().toLowerCase() === wanted
    );
    if (matches.length !== 1) {
      return {
        ok: false,
        error:
          matches.length === 0
            ? `Printavo has no status called "${name}". Set PRINTAVO_INVOICE_STATUS_ID in Vercel.`
            : `Printavo has ${matches.length} statuses called "${name}". Set PRINTAVO_INVOICE_STATUS_ID in Vercel.`,
      };
    }
    return { ok: true, id: str(matches[0].id), name: str(matches[0].name) };
  } catch (error) {
    return {
      ok: false,
      error: `Couldn't read Printavo's statuses (${
        error instanceof Error ? error.message : "unknown error"
      }). Set PRINTAVO_INVOICE_STATUS_ID in Vercel.`,
    };
  }
}

/**
 * ── HAS THE COUNTER CUSTOMER PAID? ────────────────────────────────────────
 * Gabe, 2026-12-07: "once the person pays, they can send a receipt to their
 * email, or I can print one out in the office? or they can get no receipt."
 *
 * The register cannot see the card go through: the payment happens on
 * Printavo's own page. So the kiosk asks Printavo, and Printavo's
 * `amountOutstanding` is the only authority. `total` and `amountOutstanding`
 * on `quote(id)` are proven (createPaymentRequest bills against them, and
 * says it takes a quote OR invoice id). Once the approver has moved an order
 * to an invoice status, `invoice(id)` is asked too if `quote(id)` comes back
 * empty; that fallback is unproven until a real approved order is paid.
 *
 * Reads only. The contact email is returned for the receipt email and is
 * never sent back to the browser in full.
 * ──────────────────────────────────────────────────────────────────────────
 */
export type OrderPayment = {
  ok: boolean;
  error?: string;
  quoteId?: string;
  visualId?: string;
  nickname?: string;
  total?: number;
  amountOutstanding?: number;
  amountPaid?: number;
  /** Nothing left to pay, on an order that had something to pay. */
  paidInFull?: boolean;
  /** Some, not all, of it paid: a deposit. */
  paidSome?: boolean;
  contactEmail?: string;
  contactName?: string;
};

const ORDER_PAYMENT_FIELDS = `id visualId nickname total amountOutstanding contact { fullName email }`;

export async function readOrderPayment(
  quoteId: string,
  request: PrintavoRequester = printavoRequest
): Promise<OrderPayment> {
  if (request === printavoRequest && !isConfigured()) {
    return { ok: false, error: "Printavo is not configured." };
  }

  let order: AnyRecord | null = null;
  let lastError = "";

  for (const kind of ["quote", "invoice"] as const) {
    try {
      const data = await request<Record<string, AnyRecord | null>>(
        `query GorillaOrderPayment($id: ID!) { ${kind}(id: $id) { ${ORDER_PAYMENT_FIELDS} } }`,
        { id: quoteId }
      );
      if (data?.[kind]?.id) {
        order = data[kind] as AnyRecord;
        break;
      }
    } catch (error) {
      lastError = error instanceof Error ? error.message : "Unknown Printavo error.";
    }
  }

  if (!order) {
    return { ok: false, error: lastError || `Printavo has no order ${quoteId}.` };
  }

  const total = num(order.total);
  const outstanding = Math.max(0, num(order.amountOutstanding, total));
  const paid = Math.round(Math.max(0, total - outstanding) * 100) / 100;
  const contact = (order.contact as AnyRecord | null) || {};

  return {
    ok: true,
    quoteId: str(order.id),
    visualId: str(order.visualId),
    nickname: str(order.nickname),
    total,
    amountOutstanding: outstanding,
    amountPaid: paid,
    paidInFull: total > 0 && outstanding < 0.005,
    paidSome: paid >= 0.005 && outstanding >= 0.005,
    contactEmail: str(contact.email),
    contactName: str(contact.fullName),
  };
}

export type PaymentRequestResult = {
  sent: boolean;
  error?: string;
  paymentRequestId?: string;
  visualId?: string;
  amount?: number;
  status?: string;
};

/**
 * Asks a customer to pay, against an existing Printavo quote/invoice.
 *
 * NOT automatic in general. Web submissions are unreviewed — artwork may be
 * unprintable, signs and apparel may still need hand pricing, and spam
 * happens. For those flows this stays reachable only through the guarded
 * /api/payment-request route.
 *
 * STICKERS ARE THE EXCEPTION, and the reason is narrow: getStickerPrice()
 * always returns a price from a fixed quantity table, so `quoteRequired` is
 * never true and there is nothing for the shop to price. The pricing
 * objection simply does not apply, so waiting on a human adds delay and no
 * safety. See createStickerCheckout below.
 *
 * The artwork and spam objections DO still apply to stickers — they are
 * handled by promising a proof and a refund at checkout, not by blocking.
 */
export async function createPaymentRequest(input: {
  /** Printavo quote or invoice id to bill against. */
  quoteId: string;
  /** Amount to request. Defaults to the quote's outstanding total. */
  amount?: number;
  /**
   * Ask for a FRACTION of what Printavo says is outstanding — 0.5 for
   * Gabe's 50% deposit on orders over the full-payment ceiling.
   *
   * Deliberately a fraction rather than a figure. The standing rule on this
   * function is that the app never passes a total it derived itself; the
   * authority stays Printavo's `amountOutstanding`, and this only says what
   * share of it to ask for. Half of the shop's own number is still the
   * shop's own number; half of a number this app computed would not be.
   */
  fraction?: number;
  /** Who to email. Defaults to the quote's contact. */
  to?: string[];
  subject?: string;
  body?: string;
}): Promise<PaymentRequestResult> {
  if (!isConfigured()) {
    return { sent: false, error: "Printavo is not configured." };
  }

  try {
    // Read the quote so we can default the amount and recipient, and so we
    // never request payment against something that doesn't exist.
    const quoteData = await printavoRequest<{ quote: AnyRecord }>(
      `query GorillaQuoteForPayment($id: ID!) {
         quote(id: $id) {
           id
           visualId
           nickname
           total
           amountOutstanding
           contact { id fullName email }
         }
       }`,
      { id: input.quoteId }
    );

    const quote = quoteData.quote as AnyRecord;
    if (!quote?.id) {
      return { sent: false, error: `Quote ${input.quoteId} was not found.` };
    }

    const outstanding = num(quote.amountOutstanding, num(quote.total));
    const requested =
      input.fraction !== undefined && input.fraction > 0 && input.fraction < 1
        ? // To the cent. Whatever the rounding leaves goes to the balance,
          // which Printavo computes itself as what is still outstanding —
          // so the two halves cannot add up to more than the invoice.
          Math.round(outstanding * input.fraction * 100) / 100
        : outstanding;
    const amount = input.amount !== undefined ? input.amount : requested;

    if (!(amount > 0)) {
      return {
        sent: false,
        error: "Nothing to request — the amount is zero. Price the quote first.",
      };
    }

    const contact = (quote.contact as AnyRecord) || {};
    const contactEmails = str(contact.email)
      .split(",")
      .map((e) => e.trim())
      .filter(Boolean);
    const to = input.to?.length ? input.to : contactEmails;

    if (!to.length) {
      return { sent: false, error: "No email address to send the request to." };
    }

    const label = str(quote.nickname, `Quote ${str(quote.visualId)}`);

    const data = await printavoRequest<{ paymentRequestCreate: AnyRecord }>(
      `mutation GorillaPaymentRequest($parentId: ID!, $input: PaymentRequestCreateInput!) {
         paymentRequestCreate(parentId: $parentId, input: $input) {
           id
           visualId
           amount
           status
         }
       }`,
      {
        parentId: input.quoteId,
        input: {
          amount,
          email: {
            to,
            subject:
              input.subject || `Gorilla Salem — payment request for ${label}`,
            body:
              input.body ||
              `Hi,\n\nYour quote is ready for payment. Use the link below to pay securely.\n\n${label}\nAmount due: $${amount.toFixed(
                2
              )}\n\nThanks,\nGorilla Salem`,
          },
        },
      }
    );

    const pr = data.paymentRequestCreate as AnyRecord;

    return {
      sent: true,
      paymentRequestId: str(pr.id),
      visualId: str(pr.visualId),
      amount: num(pr.amount, amount),
      status: str(pr.status),
    };
  } catch (error) {
    return {
      sent: false,
      error: error instanceof Error ? error.message : "Unknown Printavo error.",
    };
  }
}

export type CheckoutResult = {
  /** True when the customer can pay right now, unassisted. */
  ready: boolean;
  /** True when `amount` is a deposit and a balance follows. */
  deposit?: boolean;
  payUrl?: string;
  amount?: number;
  error?: string;
};

/**
 * Turns a freshly created sticker quote into something payable immediately.
 *
 * Fires the payment request automatically — the one flow where that is safe,
 * because sticker pricing is fully determined (see createPaymentRequest's
 * note) — and hands back the quote's public URL so the confirmation screen
 * can offer "Pay now" instead of "we'll be in touch".
 *
 * Best-effort by design: if this fails, the quote and the shop email have
 * already succeeded, so the customer still has a real order. They simply get
 * the old "we'll follow up" path instead of a pay button. Never throw from
 * here — a payment hiccup must not fail a submission.
 */
export async function createCheckout(input: {
  quoteId: string;
  publicUrl: string;
  customerEmail?: string;
  /**
   * Which pipeline is billing. Only the wording changes: a customer paying
   * for a banner should not be emailed about stickers, and a shipped signs
   * order has to be told that delivery is billed separately (lib/auto-bill.ts
   * says why that is safe). The AMOUNT is Printavo's in both cases.
   */
  flow?: "stickers" | "signs" | "deal";
  /** True when the customer chose shipping rather than pickup. */
  shipped?: boolean;
  /**
   * Ask for half rather than the whole amount — Gabe, 2026-09-07, on orders
   * over $4,999.99. The email has to say so plainly: somebody who pays what
   * looks like an invoice and then receives a second bill has been misled,
   * even when the second bill was always the deal.
   */
  deposit?: boolean;
  /**
   * The `GS-` number, so the payment email can carry a tracking link that
   * prefills it. lookupOrderStatus matches on this appearing in the Printavo
   * order's `nickname`, so it is the same string the customer must type.
   */
  quoteNumber?: string;
  /** What paying by ACH, check or cash would come to, for the email. */
  payLess?: PayInPerson | null;
}): Promise<CheckoutResult> {
  if (!input.quoteId || !input.publicUrl) {
    return { ready: false, error: "No Printavo quote to bill against." };
  }

  const signs = input.flow === "signs";
  const deal = input.flow === "deal";
  const what = signs || deal ? "order" : "sticker quote";
  const deposit = Boolean(input.deposit);

  try {
    const request = await createPaymentRequest({
      quoteId: input.quoteId,
      // No amount: bills the quote's amountOutstanding, which is the taxed
      // total Printavo computed. The app deliberately does not pass a figure
      // it derived itself.
      to: input.customerEmail ? [input.customerEmail] : undefined,
      fraction: deposit ? DEPOSIT_FRACTION : undefined,
      subject: deposit
        ? `Your Gorilla Salem ${what} — 50% deposit to get started`
        : `Your Gorilla Salem ${what} — ready to pay`,
      body:
        "Thanks for your order.\n\n" +
        `Your ${signs ? "signs are" : deal ? "deal is" : "stickers are"} priced and ready to pay ` +
        "using the link below. " +
        "Once you pay we'll send a proof before anything goes to print — if " +
        "we can't print your artwork, you get a full refund.\n\n" +
        // Said before anything else about money, because it changes what
        // the figure in this email means.
        (deposit
          ? "This is a 50% deposit to get your job started. The balance is " +
            "due before your order ships or is collected — we'll send it " +
            "once the work is ready.\n\n"
          : "") +
        // Said here as well as on screen. A customer who pays this link and
        // then receives a second bill they were never warned about is a
        // dispute; the shop's rule is that nothing ships until it is paid in
        // full (Gabe, 2026-09-07), so the second step has to be predictable.
        (signs && input.shipped
          ? "This covers your signs. Delivery is quoted separately — we'll " +
            "work out the shipping and send that before anything leaves the " +
            "shop.\n\n"
          : "") +
        payLessEmailText(input.payLess) +
        // For a sticker order that bills, this is the message that carries
        // the tracking link. Everything else now gets it from our own
        // confirmation email instead — see lib/order-confirmation.ts, which
        // suppresses itself when this one went out.
        //
        // The number is prefilled from the URL; the email deliberately is not.
        // Requiring it is what stops a guessed order number returning someone
        // else's status — see app/track/page.tsx.
        (input.quoteNumber
          ? `Want to check on it later? Track your order at ` +
            `${getTrackUrl(input.quoteNumber)} — you'll need this order ` +
            `number (${input.quoteNumber}) and this email address.\n\n`
          : "") +
        "Thanks,\nGorilla Salem",
    });

    if (!request.sent) {
      return { ready: false, error: request.error };
    }

    return {
      ready: true,
      deposit,
      payUrl: input.publicUrl,
      // What Printavo actually raised — half of ITS outstanding figure when
      // this is a deposit, never a number this app worked out.
      amount: request.amount,
    };
  } catch (error) {
    return {
      ready: false,
      error: error instanceof Error ? error.message : "Unknown Printavo error.",
    };
  }
}

/**
 * ── THE CASH OR CHECK DISCOUNT, ON THE PRINTAVO ORDER ITSELF ──────────────
 * For a customer paying at the shop (lib/pay-in-person.ts). Without it the
 * order would still ask for the card price, so recording the cash would leave
 * a balance: the order would never read as paid, and staff would have to work
 * out why.
 *
 * Its own call, AFTER the order exists, on purpose. `discount` and
 * `discountAsPercentage` on QuoteInput come from Printavo's published schema
 * and have not been run against the live account. Folding them into
 * quoteCreate would put a customer's whole order behind an unproven field; as
 * a separate step the worst case is a discount staff enter by hand, which the
 * production note tells them how to do.
 *
 * Returns Printavo's own balance afterwards (a proven read), or no figure
 * when it could not be asked. Never throws.
 */
export async function applyInPersonDiscount(
  input: { quoteId: string; discount: number },
  request: PrintavoRequester = printavoRequest
): Promise<{ applied: boolean; amountOutstanding?: number; error?: string }> {
  if (request === printavoRequest && !isConfigured()) {
    return { applied: false, error: "Printavo is not configured." };
  }

  let error: string | undefined;
  const wanted = input.discount > 0;

  if (wanted) {
    try {
      const data = await request<{ quoteUpdate: AnyRecord | null }>(
        `mutation GorillaInPersonDiscount($id: ID!, $input: QuoteInput!) {
           quoteUpdate(id: $id, input: $input) { id }
         }`,
        {
          id: input.quoteId,
          input: { discount: input.discount, discountAsPercentage: false },
        }
      );
      if (!data.quoteUpdate?.id) error = "Printavo did not confirm the discount.";
    } catch (cause) {
      error = cause instanceof Error ? cause.message : "Unknown Printavo error.";
    }
  }

  const held = await readQuoteForApproval(input.quoteId, request);

  return {
    applied: wanted && !error,
    ...(held.ok ? { amountOutstanding: held.amountOutstanding } : {}),
    ...(error ? { error } : {}),
  };
}

/*
 * signSku / skuPart moved to lib/sku.ts so the review screen can show the
 * same codes this file bills under. Nothing here changed shape.
 */

/**
 * One sticker spec, as production reads it.
 *
 * Takes any spec-shaped record so it serves both the synthesised `product`
 * (single design) and each item in a cart, rather than being written twice
 * and drifting.
 */
function describeStickerSpec(spec: AnyRecord, quantity: number) {
  return [
    `${quantity}x Custom Stickers`,
    // Real dimensions when entered — the shop cannot cut a "Custom size".
    `Size: ${
      num(spec.widthInches) > 0 && num(spec.heightInches) > 0
        ? `${num(spec.widthInches)}in x ${num(spec.heightInches)}in`
        : str(spec.size, "TBD")
    }`,
    `Shape: ${str(spec.shape, "TBD")}`,
    `Type: ${str(spec.material, "TBD")}`,
    `Art placement: ${str(spec.artScale, "80")}% size, ${str(
      spec.artMargin,
      "40"
    )}% ${str(spec.shape) === "Die Cut" ? "cut border" : "margin"}`,
    `Magenta cut line: ${
      spec.magentaCutLine ? "YES — art has a magenta cut path" : "no"
    }`,
    // The filename ties this row to a file in the shop email. Without it, two
    // designs ordered at the same size and material describe themselves
    // identically and the shop has no way to tell which row is which — the
    // other half of CART-PLAN bug 3.
    `Artwork file: ${str(spec.artworkFileName, "none uploaded")}`,
    // Only when we actually looked and found a solid background. Unknown
    // (vector files we cannot raster-inspect) says nothing rather than
    // guessing, and a clean transparent file needs no line at all.
    ...(spec.hasTransparentEdges === false && str(spec.shape) === "Die Cut"
      ? [
          "*** SOLID BACKGROUND - knock out before cutting, or the cut is a rectangle ***",
        ]
      : []),
    // Ours, automated, and unchecked by anyone. Prepress has to be told, or a
    // knocked-out file arrives looking like something the customer supplied.
    ...(spec.backgroundRemoved
      ? [
          `Background removed in-app at customer request (${str(
            spec.backgroundRemovedColor,
            "flat colour"
          )}) - CHECK the knockout; original file also attached to the quote email`,
        ]
      : []),
  ].join("\n");
}

/**
 * A permanent artwork link, one per design that went to blob storage.
 *
 * Designs whose file was ATTACHED to the email have none, deliberately —
 * "we mailed you the file" and "here is a link to the file" are different
 * promises and the note used to render them as one sentence.
 */
export type ArtworkLink = {
  design: number;
  name: string;
  url: string;
  /**
   * Which side of a garment the file is for ("Front art" / "Back art"), set
   * only on the 50 Hoodie Special's two-file order. Absent everywhere else,
   * where "Design n" is the heading.
   */
  side?: string;
};

export type PrintavoQuotePlan = {
  nickname: string;
  customerDueAt: string;
  dueAt: string;
  customerNote: string;
  productionNote: string;
  tags: string[];
  /**
   * The goods. One entry for signs and apparel; one PER DESIGN for a sticker
   * cart, because a cart has no single size, shape or material and a blended
   * unit price across three different stickers is not something a shop can
   * work from — or adjust one of.
   */
  lineItems: {
    description: string;
    itemNumber: string;
    price: number;
    quantity: number;
    sizes: PrintavoSizeCount[];
  }[];
  // Only present when the customer chose shipping over local pickup.
  shippingLineItem: {
    description: string;
    itemNumber: string;
    price: number;
  } | null;
  /**
   * Fees and add-ons broken out as their own Printavo lines (setup fee, custom
   * size fee, banner finishing). Sending these separately means the shop can
   * adjust one charge in Printavo without reverse-engineering a lumped total.
   */
  feeLineItems: {
    description: string;
    itemNumber: string;
    price: number;
    /**
     * REQUIRED, not defaulted. Every fee the shop states separately is
     * labour or service and therefore untaxed (Gabe, 2026-09-04) — but the
     * signs fee list also carries GOODS that happen to be billed as their
     * own line on a one-design quote (step stakes, sewn construction), and
     * those stay taxable. Making the flag mandatory means a new charge
     * cannot be added without someone deciding which it is; it was optional
     * for one day, and in that day rush was the only line that opted out.
     */
    taxed: boolean;
  }[];
  /**
   * Sales tax rate as a percentage, or null to leave the quote untaxed.
   * Only set on flows that take payment — see lib/tax.ts.
   */
  salesTaxRate: number | null;
};

/**
 * Pure mapping from a submitted Gorilla quote to the Printavo inputs.
 * Exported so it can be tested without hitting the API.
 */
export function buildPrintavoQuotePlan(input: {
  quoteNumber: string;
  order: AnyRecord;
  artworkAnalysis: AnyRecord | null;
  attachmentInfo?: string;
  artworkLinks?: ArtworkLink[];
  /** Set by the route when the customer will pay at the shop. */
  inPerson?: PayInPerson | null;
  /** SanMar's live count by the app's style key, for the staff note alone. */
  sanmarStock?: Map<string, Map<string, number>>;
}): PrintavoQuotePlan {
  /**
   * Set when the order was taken on the shop's own terminal. Read straight
   * off the order so this stays a pure mapping — the route decides what a
   * kiosk order MEANS (no payment link); this only reports it.
   */
  const kiosk = (input.order.kiosk as AnyRecord | null) || null;
  const { quoteNumber, order, artworkAnalysis, attachmentInfo } = input;
  const inPerson = input.inPerson ?? null;
  const artworkLinks = input.artworkLinks ?? [];

  const customer = (order.customer as AnyRecord) || {};
  const product = (order.product as AnyRecord) || {};
  const production = (order.production as AnyRecord) || {};
  const pricing = (order.pricing as AnyRecord) || {};
  const addOns = (Array.isArray(order.addOns)
    ? order.addOns
    : []) as AnyRecord[];
  const addOnsNote = str(order.addOnsNote);
  const apparel = isApparel(product);
  // Paper printing (4over). A third flow with no price: see lib/paper-pricing.ts.
  const paper = isPaperProduct(product);

  // asciiSafe() runs over the whole note before sending, so no transliteration
  // is needed here — but keep labels plain anyway (see lib/addons.ts).
  const addOnLines = [
    ...addOns
      .filter((a) => str(a.label))
      .map(
        (a) =>
          `- ${str(a.label)}: ${
            a.quoteRequired ? "QUOTE BY HAND" : `$${num(a.amount).toFixed(2)}`
          }`
      ),
    ...(addOnsNote ? [`- Also asked about: ${addOnsNote}`] : []),
  ];

  if (addOnLines.length > 0) {
    addOnLines.push("(Not included in the website estimate above.)");
  }

  const quantity = Math.max(1, num(product.quantity, 1));
  const total = num(pricing.total);
  // Paper is never priced here: the browser's numbers are not trusted, and the
  // shop quotes it by hand. The route also rewrites `pricing` for paper; this
  // is the second wall.
  const shippingPrice = paper ? 0 : num(pricing.shippingPrice);

  // " — net of code DIME" on the fee rows a percent code changed.
  const discountSuffix =
    num(pricing.discountPrice) > 0 && str(pricing.discountCode)
      ? ` — net of code ${str(pricing.discountCode)}`
      : "";
  const deliveryMethod = str(production.deliveryMethod, "Pickup");

  // Signs send an itemised breakdown (product line, setup fee, add-ons). Split
  // it so Printavo shows the same lines the customer saw, instead of one lump.
  /**
   * The signs cart. Same hazard as the sticker one below: `product` is a
   * synthesis of design 1 carrying the whole order's sign count, so a quote
   * built from it alone would state design 1's size and material as fact
   * about a banner and two yard signs.
   *
   * No `signs` guard, because it is declared further down and this is needed
   * up here — the key only exists on signs payloads, so the array is the
   * check.
   */
  const signsDesigns = (
    Array.isArray(order.signsDesigns) ? order.signsDesigns : []
  ) as AnyRecord[];

  const allSignsLines = Array.isArray(pricing.lines)
    ? (pricing.lines as AnyRecord[])
    : [];

  // Credits (the no-hem credit) are negative and would be dropped by the
  // positive-only filter below, which would make the Printavo total HIGHER
  // than the price the customer was shown. Net them into the product line
  // instead of sending a negative line item.
  const creditTotal = allSignsLines
    .filter((l) => num(l.amount) < 0)
    .reduce((sum, l) => sum + num(l.amount), 0);

  const signsLines = allSignsLines.filter((l) => num(l.amount) > 0);

  /**
   * On a ONE-design quote the first line is the product itself and everything
   * after is a fee or an add-on.
   *
   * On a cart that slicing is wrong — line 2 is design 2's product, not a fee
   * — and it would have invoiced every design after the first as a surcharge
   * on design 1. A cart's line items are built per design below, each
   * carrying that design's own product cost, so the ONLY thing left to charge
   * separately is the collapsed setup row. It is found by `kind`, not by
   * position and not by matching its wording.
   */
  const signsCart = signsDesigns.length > 1;

  /**
   * Which large-format pipeline this order came down. Carried on the payload
   * since the split; read off the type string for anything older. Decides
   * only NAMES — the nickname's noun and the note's heading — never which
   * branch handles the quote.
   */
  const signsFamily =
    str(product.family) === "banners" ||
    str(product.type).toLowerCase().includes("banner")
      ? "banners"
      : str(product.family) === "posters"
      ? "posters"
      : "signs";
  const signsProductLine = signsCart ? undefined : signsLines[0];

  /**
   * A cart's add-ons come from the DESIGNS, not from the flat line list.
   *
   * The flat list prefixes each label with its design number for the estimate
   * table, and those prefixed strings are the wrong thing to put on an
   * invoice line. Each design carries its own add-ons in the payload, already
   * separated from its product cost, so they are read from there and named
   * per design here.
   *
   * They used to be left inside the line item on a cart — not a double
   * charge, but it meant "Pole Pockets $30" was visible on a one-design
   * invoice and buried in a $177 unit price on a two-design one. Same work,
   * same money, two different invoices.
   */
  const signsCartAddOnLines = signsCart
    ? signsDesigns.flatMap((design, index) =>
        (Array.isArray(design.addOns) ? design.addOns : []).map(
          (addOn: AnyRecord) => ({
            label: `${str(design.label, `Design ${index + 1}`)}: ${str(
              addOn.label,
              "Finishing"
            )}`,
            amount: num(addOn.amount),
            code: str(addOn.code, ""),
            // Read back off when the tax flag is set below. A cart's add-ons
            // come from the DESIGNS rather than from the tagged line list,
            // so the tag has to be restated here or finishing would be
            // taxed on a cart and untaxed on a single design.
            kind: "addOn" as const,
          })
        )
      )
    : [];

  /**
   * Rush is billed from `pricing.rushFee` under GORILLA-RUSH, with
   * taxed:false — see the fee list below. It must therefore be kept OUT of
   * the signs fee sweep, or a one-design rushed quote bills it twice under
   * two different SKUs. Before it was tagged, `slice(1)` swept it up: the
   * charge landed as GORILLA-SIGN-RUSH-SCHEDULING and taxable, $5.12 above
   * the tax the customer was quoted on a $409.38 order.
   */
  /**
   * Is this signs line a FEE (untaxed) or GOODS? The kinds come from
   * lib/signs-pricing.ts so the estimate and the invoice cannot drift apart
   * about what a fee is — see signsFeeTotal, which sums exactly this set.
   */
  const isSignsFeeLine = (line: { kind?: string }) =>
    (SIGNS_FEE_KINDS as readonly string[]).includes(str(line.kind, ""));

  const signsFeeLines = signsCart
    ? [
        ...signsLines.filter((l) => l.kind === "setup"),
        ...signsCartAddOnLines,
        // The order-minimum top-up lives on the CART, not on any design, so
        // the per-design sweep above would never see it — the same gap that
        // dropped rush from a cart's invoice (#107). It is goods, so its
        // `taxed` flag below comes out true, matching the estimate.
        ...signsLines.filter((l) => l.kind === "minimum"),
      ]
    : signsLines.slice(1).filter((l) => l.kind !== "rush");

  // The decal unit price excludes shipping — shipping becomes its own line
  // item so the Printavo total matches the website total.
  const itemsSubtotal = paper
    ? 0
    : apparel
    ? // Garments only. Printing and screens are their own lines below, so
      // folding them in here would bill them twice.
      num(pricing.garmentTotal, total)
    : signsCart
    ? // Every design's product cost. Setup is the fee line above.
      signsDesigns.reduce((sum, design) => sum + num(design.lineTotal), 0)
    : signsProductLine
    ? // creditTotal is negative, so this subtracts.
      Math.max(0, num(signsProductLine.amount) + creditTotal)
    : num(pricing.stickerPrice, total);

  const unitPrice =
    // The supplier's marked-up garment price, exact to the cent — NOT
    // total/quantity, which does not divide evenly and drifts against the
    // quote once Printavo stores it at 4dp.
    apparel && pricing.garmentUnitPrice !== undefined
      ? num(pricing.garmentUnitPrice)
      : quantity > 0
      ? Number((itemsSubtotal / quantity).toFixed(4))
      : itemsSubtotal;

  // Printavo wants a date; default to two weeks out if none was given.
  const needBy = str(production.needBy);
  const customerDueAt =
    needBy ||
    new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const dueAt = `${customerDueAt}T17:00:00Z`;

  const supplier = (product.supplier as AnyRecord) || {};
  const garmentLabel = str(
    supplier.productName || product.garmentType,
    "Apparel"
  );

  const signs = isSigns(product);

  /**
   * The taxed figure, from the same helper every screen uses.
   *
   * Apparel is exempt and signs need their fee total taken out of the base,
   * which is exactly what getSignsTotals and getStickerTotals already
   * encode — so this asks them rather than restating the rule. A second
   * derivation of the taxable base is the bug this is fixing, one layer up.
   *
   * Null when the shape needed is not on the payload; the note then carries
   * the pre-tax line alone, as it always did.
   */
  const quoteTotals = (() => {
    if (apparel) return null;

    if (signs) {
      /**
       * THE FEE TOTAL, FROM THE LINES — NOT FROM A FIELD THAT NEVER EXISTED.
       *
       * This read `pricing.signsFeeTotal`, which NOTHING writes: the name
       * lives only as a React prop in app/page.tsx. So it resolved to
       * undefined, `num()` made it 0, and the whole signs total became the
       * taxable base — taxing the setup fee that the invoice sends with
       * `taxed: false`.
       *
       * Measured on a 25-yard-sign order: the note claimed $20.47 of tax on
       * a $327.50 base where the truth is $19.53 on $312.50. Ninety-four
       * cents overstated, and — because the reconciler now prefers the
       * note's tax-inclusive line — a fresh false MISMATCH on every signs
       * order. Shipped 2026-09-25 in the change that removed the previous
       * one; caught by pricing a real signs cart rather than by the suite.
       *
       * `signsFeeTotal(lines)` is the single definition of what a fee is,
       * and it is the same set `isSignsFeeLine` uses to mark those rows
       * untaxed on the invoice, so the estimate and the invoice cannot
       * disagree about the base.
       */
      const lines = Array.isArray(pricing.lines)
        ? (pricing.lines as SignsPricingLine[])
        : [];

      return getSignsTotals({ total, feeTotal: signsFeeTotal(lines) });
    }

    return getStickerTotals({
      stickerPrice: num(pricing.stickerPrice),
      setupPrice: num(pricing.setupPrice),
      total,
    });
  })();

  const signLabel = str(product.signType, "Signs");

  /**
   * The sticker cart, when the payload carries one.
   *
   * `product` is a synthesis — design 1's spec under the combined quantity —
   * so anything priced or described off it alone states design 1's size as
   * fact about the whole run.
   */
  /**
   * The APPAREL cart, when the payload carries one — several garment lines
   * in one quote (lib/apparel-cart.ts).
   *
   * Only ever more than one line once the cart UI exists; the live flow
   * prices a cart of one today. It is handled HERE rather than with that UI
   * because the failure it prevents is silent and this is where it lands:
   * the quote's `garmentUnitPrice` is a WEIGHTED AVERAGE across the lines,
   * and one Printavo row at an average times the combined count does not
   * come back to the garment total. On 7 tees at $5.49, 33 at $5.83 and 111
   * long sleeves at $9.12 the invoice came out $0.41 UNDER the $2,684.19
   * quoted, and the gap grows with the spread between garments.
   *
   * The same "average of things that do not average" the sticker cart and
   * the old blended apparel line were both already fixed for. One row per
   * garment line removes the division entirely.
   */
  const apparelCartLines =
    apparel && Array.isArray(pricing.lines)
      ? (pricing.lines as AnyRecord[]).filter(
          (line) => num(line.quantity) > 0 && num(line.garmentUnitPrice) > 0
        )
      : [];

  const stickerItems =
    !apparel && !signs && !paper && Array.isArray(order.items)
      ? (order.items as AnyRecord[])
      : [];


  // Flag anything the app couldn't price: unpriced signs, and apparel special
  // orders (a garment or placement outside the simple online menu).
  //
  // Two separate questions, deliberately not merged. `productNeedsHandPricing`
  // describes the PRIMARY item and is what labels the nickname and the
  // description — an unpriced add-on must never make a priced sign read as
  // "quoted by hand". `needsHandPricing` is the whole-quote triage signal and
  // only drives the #NeedsPricing tag.
  const productNeedsHandPricing = paper || Boolean(pricing.quoteRequired);
  const needsHandPricing =
    productNeedsHandPricing || addOns.some((a) => Boolean(a.quoteRequired));
  const isSpecialOrder = Boolean(product.specialOrder);
  // A garment on this quote has no price, so nothing on it is billed and
  // every place the shop reads says so (lib/garment-cost.ts).
  const garmentCostMissing = apparel && isGarmentCostMissing(pricing);
  // The shop prices it (lib/price-by-hand.ts): no total either.
  const byHand = apparel ? handPriced(pricing) : null;
  // A Black Friday tee deal (lib/tee-deal.ts), or null on every other quote.
  const teeDeal = teeDealFor(product.promo);

  /**
   * The nickname is what the shop scans in the Printavo list, so a counter
   * order has to be identifiable there and not just inside the note.
   *
   * ── IT IS ALSO WHERE ORDER TRACKING LOOKS ────────────────────────────────
   * `lookupOrderStatus()` finds a customer's order by checking that their
   * quote number appears in this string — Printavo's own visualId is assigned
   * by Printavo and the customer has never seen it, so the nickname is the
   * only field carrying a number they can type.
   *
   * Every branch below must therefore contain `quoteNumber` verbatim. Drop it
   * from one flow and tracking returns "we couldn't find that order" to a
   * customer holding a real receipt — no error, no log, and now the payment
   * email invites them to try.
   *
   * `nicknameMatchesQuoteNumber()` is the matcher, shared with the lookup so
   * the two cannot drift, and tests/tracking-nickname.test.ts runs it against
   * a real plan for every flow.
   * ─────────────────────────────────────────────────────────────────────────
   */
  const nicknamePrefix = kiosk ? "IN STORE" : "WEB QUOTE";

  const paperSpec = paper ? paperSpecFromProduct(product) : null;
  const paperLabel = paperProductById(paperSpec?.productId)?.label ?? "Paper Printing";
  // The layout and what the preview said about each side, for the shop. Built
  // from codes after a second sanitize (the first is in the route), and only
  // ever written to the PRODUCTION note below: never the customer note, which
  // the customer opens, and never a line description, which is the invoice.
  const paperProof = paperSpec ? sanitizePaperProof(order.paperProof, paperSpec) : null;
  const paperProofLines = paperProof && paperSpec ? shopProofNote(paperProof, paperSpec) : [];

  const nicknameBase = apparel
    ? `${nicknamePrefix} ${quoteNumber} - ${quantity} ${garmentLabel}${
        isSpecialOrder
          ? " (SPECIAL ORDER - NEEDS QUOTE)"
          : garmentCostMissing
          ? " (GARMENT COST MISSING - NEEDS PRICING)"
          : byHand
          ? byHand === "tees"
            ? " (2,000 OR MORE WITH TEES - NEEDS PRICING)"
            : " (EMBROIDERY NEEDS PRICING)"
          : ""
      }`
    : paper
    ? `${nicknamePrefix} ${quoteNumber} - ${quantity} ${paperLabel} (NEEDS PRICING)`
    : signs
    ? // A cart says "11 Signs / 2 designs", never "11 Vinyl Banner" — which
      // is design 1's product wearing the whole order's count, and reads in
      // the job list as eleven banners. The sticker branch below has said
      // "/ N designs" since carts existed; signs are the sibling that did not.
      `${nicknamePrefix} ${quoteNumber} - ${quantity} ${
        signsCart
          ? signsFamily === "banners"
            ? "Banners"
            : signsFamily === "posters"
            ? "Posters"
            : "Signs"
          : signLabel
      }${signsCart ? ` / ${signsDesigns.length} designs` : ""}${
        productNeedsHandPricing ? " (NEEDS PRICING)" : ""
      }`
    : `${nicknamePrefix} ${quoteNumber} - ${quantity} Stickers${
        stickerItems.length > 1 ? ` / ${stickerItems.length} designs` : ""
      }`;

  /**
   * The date the customer needs it, last in the string so the quote number
   * order tracking matches (nicknameMatchesQuoteNumber) stays where it was.
   * Without it the Printavo job list shows nothing about due dates until each
   * quote is opened. See lib/need-by.ts.
   */
  const dueLabel = needByLabel(production);
  // PAY AT SHOP sits before the date, so the job list says the order is not
  // paid online and a search for those words lists every one of them. It
  // names HOW it is paid, not whether, so it stays true afterwards.
  const nickname = [
    nicknameBase,
    ...(inPerson ? [PAY_AT_SHOP_LABEL] : []),
    ...(dueLabel ? [dueLabel] : []),
  ].join(" - ");

  /**
   * The template brief, when the customer personalised one of ours.
   *
   * A template REPLACES the upload — lib/validation.ts stops asking for a
   * file the moment one is chosen, because the template is the artwork. So
   * for these orders there is no attachment anywhere, and the words the
   * customer typed are the entire job.
   *
   * They were reaching the shop email and nothing else. The Printavo record
   * read "50x Yard Sign / Size / Material / Finishing" with no hint that a
   * brief existed, while its production note said "Artwork is attached to
   * the quote email" — which for a template order is not true, and sends
   * whoever reads it hunting for a file that was never created.
   *
   * Apparel already settled this argument for its own flow: a special order
   * appends the customer's notes to the description, because what they
   * actually asked for IS the job. A template sign is the same case.
   */
  const templateBrief = ((order.artwork as AnyRecord)?.template ||
    null) as AnyRecord | null;

  const templateLines = templateBrief
    ? (Array.isArray(templateBrief.text) ? templateBrief.text : [])
        .map((entry) => entry as AnyRecord)
        .map((entry) => `  ${str(entry.label, "Line")}: ${str(entry.value)}`)
        .filter((line) => line.trim().length > 0)
    : [];

  /**
   * One sign's spec, as production reads it.
   *
   * Takes any spec-shaped record so it serves both the synthesised `product`
   * (single design) and each entry in a cart — the same argument
   * describeStickerSpec makes, and the same reason: written twice, the two
   * drift, and the one nobody is looking at is the one that goes wrong.
   */
  const describeSignSpec = (spec: AnyRecord, count: number, label: string) => {
    const brief = (spec.template || null) as AnyRecord | null;
    const words = brief
      ? (Array.isArray(brief.text) ? brief.text : [])
          .map((entry) => entry as AnyRecord)
          .map((entry) => `  ${str(entry.label, "Line")}: ${str(entry.value)}`)
          .filter((entry) => entry.trim().length > 0)
      : [];

    return [
      `${count}x ${label}`,
      `Size: ${str(spec.size, "TBD")}`,
      `Material: ${str(spec.material, "TBD")}`,
      `Finishing: ${str(spec.finishing, "TBD")}`,
      `Sides: ${str(spec.sides, "Single-sided")}`,
      // Ties this row to a file in the shop email — the same job the sticker
      // spec's "Artwork file" line does, and for the same reason. Without it
      // a printer reading DESIGN 2 in Printavo has its size and its stock and
      // no idea which of the two attachments belongs to it. The block's own
      // "File:" line further down names ONE file, so on a cart it answers the
      // question for at most one design and looks like it answered it for all
      // of them.
      `Artwork file: ${str(spec.fileName, "none uploaded")}`,
      ...(brief
        ? [
            `*** TEMPLATE ARTWORK - NO FILE UPLOADED ***`,
            `Set these words into our "${str(
              brief.name,
              str(brief.id, "Unnamed")
            )}" master and send a proof:`,
            ...(words.length ? words : ["  (the customer left every line blank)"]),
          ]
        : []),
    ].join("\n");
  };

  /**
   * Who to buy each garment from. SanMar first, S&S next, and a line for each
   * one its price came from (lib/garment-price-list.ts), so a total priced
   * from both suppliers says so. Every garment in a cart, not only the first.
   */
  const garmentsToOrder: string[] = (() => {
    const inCart = Array.isArray(pricing.lines)
      ? (pricing.lines as AnyRecord[]).filter((line) => num(line.quantity) > 0)
      : [];
    const garments = inCart.length > 0 ? inCart : [{} as AnyRecord];

    return garments.flatMap((line) => {
      const style = str(line.catalogStyle, str(supplier.catalogStyle));
      const color = str(line.colorName, str(product.garmentColor, str(supplier.colorName)));
      const sizes = str(line.sizeBreakdown, garments.length === 1 ? str(product.sizeBreakdown) : "");

      // Bought direct (the Cutter & Buck hoodie, 2026-12-15).
      if (isDirectCatalogStyle(style)) {
        return [
          `Blank: ${HOODIE_SPECIAL.supplierProductName} (style ${style}), order from ${
            HOODIE_SPECIAL.supplier
          }: ${color || "no color chosen"}, ${sizes || "sizes not entered"}`,
        ];
      }
      if (!style || style === "Not selected") {
        // The quote-first path: each garment the customer named, and who has it.
        const asked = readRequestedGarments(product.requestedGarments);
        if (asked.length > 0) return garmentRequestShopLines(asked);
        return ["Blank: none chosen. SanMar first, S&S next."];
      }
      return (
        garmentOrderLines(style, color, sizes, undefined, input.sanmarStock?.get(style)) ?? [
          // Not on the price list, so only S&S's feed could have priced it.
          `S&S style: ${style} / SKU ${str(supplier.sku, "N/A")}`,
        ]
      );
    });
  })();

  /**
   * What the shop buys the blank off, and the deal's screen rule: shop-only.
   * The customer note and the row description are both printed on the quote
   * the customer opens to pay, so these ride in the production note instead
   * (Gabe's Nov 24 test-run fix 4: the customer saw the blank's cost).
   */
  const apparelShopLines: string[] = apparel
    ? [
        // A flat-rate offer names its own blank and where it comes from:
        // the 50 Hoodie Special's is ordered from Cutter & Buck.
        ...(str(product.promo) === HOODIE_SPECIAL.id
          ? [
              `Blank: ${str(supplier.supplierProductName, "N/A")}, order from ${str(
                supplier.source,
                "N/A"
              )}`,
            ]
          : [
              ...garmentsToOrder,
              ...(product.quoteFirst === true
                ? ["ESTIMATE FIRST: send the customer an estimate. Nothing is ordered or billed until they approve it."]
                : [
                    `Garment price: sample ${str(supplier.sampleSize, "N/A")} @ $${num(
                      supplier.markedUpGarmentPrice
                    ).toFixed(2)}`,
                  ]),
            ]),
        ...(str(product.printMethod) === "EMBROIDERY"
          ? [`*** EMBROIDERY, NOT PRINT ***`, embroideryShopNote(product)]
          : []),
        ...(str(product.printMethod) === "DTF"
          ? [
              "*** DTF TRANSFERS, NOT SCREEN PRINT: order by the sizes on the Print line ***",
              ...(product.dtfRepeatDesign
                ? ["*** Customer says this design was printed as DTF before: check, no setup was charged ***"]
                : [`DTF setup counts ${dtfImagesLabel(product)}: check against the art`]),
            ]
          : []),
        ...(str(product.whiteBase)
          ? [`WHITE BASE UNDER THE INK: ${str(product.whiteBase)}`]
          : []),
        ...(num(pricing.inkChangeTotal) > 0
          ? ["Ink changes on this run: check with the customer which shirts get which ink."]
          : []),
        ...(teeDeal ? [`*** ${teeDealNote(teeDeal)} ***`] : []),
        ...(str(product.promo) === HOODIE_SPECIAL.id
          ? [`*** ${hoodieSpecialInkRule()} ***`]
          : []),
        ...(str(product.promo) === HOODIE_SPECIAL.id &&
        Array.isArray(product.printLocations)
          ? (() => {
              const art = hoodieSpecialShopArtLine(
                product.printLocations.map(String),
                str(product.backArtworkFileName) || undefined
              );
              return art ? [`*** ${art} ***`] : [];
            })()
          : []),
      ]
    : [];

  const description = paper
    ? [
        ...(paperSpec ? describePaperSpecWithPrice(paperSpec) : [`${quantity}x ${paperLabel}`]),
        ...(paperSpec
          ? paperShippingLines(paperSpec, {
              deliveryMethod: str(production.deliveryMethod),
              shipZip: str(production.shipZip),
              needBy: str(production.needBy),
            })
          : []),
        paperSpec && paperSellPrice(paperSpec) !== null
          ? "INVOICE BY HAND at the listed price — no payment link was sent."
          : "PRICING NEEDED — paper is quoted by hand.",
      ].join("\n")
    : signsCart
    ? /**
       * A cart. The note has to say what the run actually IS.
       *
       * It used to print design 1's spec under the combined quantity, so a
       * quote for one 72x36 banner and ten yard signs reached Printavo as:
       *
       *     SIGNS
       *     11x Vinyl Banner
       *     Size: 72" x 36"
       *     Material: 13 oz Scrim Vinyl
       *
       * That is a job the shop could work — eleven big banners — and it is
       * not the order. The shop email and the line items were both taught
       * about the signs cart; this note, which is what a printer actually
       * reads off the Printavo job, was not.
       *
       * Same fix and same shape as the sticker cart directly below.
       */
      [
        `${quantity}x ${signsFamily} across ${signsDesigns.length} designs`,
        "",
        ...signsDesigns.flatMap((design, index) => [
          `DESIGN ${index + 1}`,
          describeSignSpec(
            design,
            Math.max(1, num(design.quantity, 1)),
            str(design.signType, "Sign")
          ),
          "",
        ]),
        ...(productNeedsHandPricing
          ? ["PRICING NEEDED — part of this quote is priced by hand."]
          : []),
      ]
        .join("\n")
        .trimEnd()
    : signs
    ? [
        `${quantity}x ${signLabel}`,
        `Size: ${str(product.size, "TBD")}`,
        `Material: ${str(product.material, "TBD")}`,
        `Finishing: ${str(product.finishing, "TBD")}`,
        `Sides: ${str(product.sides, "Single-sided")}`,
        ...(productNeedsHandPricing
          ? [`PRICING NEEDED — this sign is quoted by hand.`]
          : []),
        // What the customer actually asked for. No file exists for these.
        ...(templateBrief
          ? [
              "",
              `*** TEMPLATE ARTWORK - NO FILE UPLOADED ***`,
              `Set these words into our "${str(
                templateBrief.name,
                str(templateBrief.id, "Unnamed")
              )}" master and send a proof:`,
              ...(templateLines.length
                ? templateLines
                : ["  (the customer left every line blank)"]),
            ]
          : []),
      ].join("\n")
    : apparel
    ? [
        `${quantity}x ${garmentLabel}`,
        // The cart, when there is one: the line items carry each garment's
        // figure, this is the sentence that says the run is several garments.
        ...(str(product.garmentLines)
          ? [`GARMENTS: ${str(product.garmentLines)}`]
          : []),
        `Color: ${str(product.garmentColor || supplier.colorName, "TBD")}`,
        `Print locations: ${
          // An empty array is a request-mode payload saying "never asked" —
          // that's TBD, not a blank after the colon.
          Array.isArray(product.printLocations) && product.printLocations.length > 0
            ? (product.printLocations as string[]).join(", ")
            : str(product.printLocations, "TBD")
        }`,
        `${
          str(product.printMethod) === "DTF"
            ? "Print"
            : str(product.printMethod) === "EMBROIDERY"
            ? "Decoration"
            : "Ink"
        }: ${str(
          product.inkColors,
          "TBD"
        )}`,
        // A cart's sizes ride with each garment on the GARMENTS line above,
        // and each invoice ROW carries its own size counts. One "Sizes:"
        // here would be the first garment's, read as the whole order's.
        ...(str(product.garmentLines)
          ? []
          : [`Sizes: ${str(product.sizeBreakdown, "Not provided")}`]),
        // The blank-ordering details (S&S style, SKU, blank cost) and the
        // deal's screen rule go in the PRODUCTION note, not here. This text
        // is the customer note AND the row's description, and Printavo shows
        // both on the quote the customer opens to pay: the Nov 24 and Nov 28
        // test runs found "sample S @ $5.67" on the customer's page. See
        // apparelShopLines below.
        ...(teeDeal || str(product.promoName)
          ? [
              `*** ${str(product.promoName)}: flat $${num(
                pricing.unitPrice
              ).toFixed(2)} each, printing and setup included ***`,
            ]
          : []),
        // The whole point of a special order — what they actually asked for.
        ...(isSpecialOrder
          ? [
              "",
              "*** SPECIAL ORDER - NEEDS A HAND QUOTE ***",
              str(product.specialOrderNotes, "No details given"),
            ]
          : []),
        // The customer reads this one, on the quote's own page.
        ...(garmentCostMissing || byHand
          ? ["", "PRICE TO BE CONFIRMED - Gorilla Salem will reply with your full price."]
          : []),
      ].join("\n")
    : stickerItems.length > 1
    ? // A cart. The note has to say what the run actually is, not repeat
      // design 1's spec under the combined quantity.
      [
        `${quantity}x Custom Stickers across ${stickerItems.length} designs`,
        "",
        ...stickerItems.flatMap((item, index) => [
          `DESIGN ${index + 1}`,
          describeStickerSpec(item, num(item.quantity, 0)),
          "",
        ]),
      ]
        .join("\n")
        .trimEnd()
    : // One design. `product` is design 1's spec re-synthesised, but the item
      // is where anything ADDED to a design lands — the filename, whether the
      // background is solid, whether we knocked one out. Grafting named fields
      // one at a time is how the solid-background warning reached Printavo on
      // a cart and silently never on a single design, which is the common
      // case. Spread the whole item so a new field is carried by default.
      describeStickerSpec(
        { ...product, ...(stickerItems[0] ?? {}) },
        quantity
      );

  /** What ACH, check or cash takes off; zero when nothing is priced yet. */
  const saving = paper || needsHandPricing ? 0 : payLessSaving(order);

  const customerNote = [
    kiosk
      ? `GORILLA ORDER — TAKEN IN STORE — ${quoteNumber}`
      : `GORILLA ORDER WEB QUOTE — ${quoteNumber}`,
    "",
    kiosk
      ? str(kiosk.mode) === "staff"
        ? `Written up at the counter by ${str(kiosk.staffName, "a staff member")}. NOT yet reviewed or confirmed.`
        : "Customer used the in-store kiosk themselves. NOT yet reviewed or confirmed."
      : "Submitted from the Gorilla Order website. NOT yet reviewed or confirmed.",
    ...(kiosk
      ? [
          "",
          "*** NO PAYMENT LINK WAS SENT - TAKE PAYMENT AT THE COUNTER ***",
        ]
      : []),
    ...(inPerson
      ? ["", "*** PAYING IN PERSON BY CASH OR CHECK. WE START ONCE IT IS PAID. ***"]
      : []),
    "",
    "CUSTOMER",
    `Name: ${str(customer.customerName, "Not entered")}`,
    `Company: ${str(customer.company, "N/A")}`,
    `Email: ${str(customer.email, "Not entered")}`,
    `Phone: ${str(customer.phone, "N/A")}`,
    "",
    apparel
      ? "APPAREL"
      : paper
      ? "PAPER PRINTING"
      : signs
      ? signsFamily === "banners"
        ? "BANNERS"
        : signsFamily === "posters"
        ? "POSTERS"
        : "SIGNS"
      : "STICKERS",
    description,
    "",
    "TIMELINE",
    `Needed in hand: ${needBy || "Not entered"}`,
    `Deadline type: ${str(production.deadlineType, "N/A")}`,
    `Delivery: ${
      deliveryMethod === "Ship" ? "SHIP to customer" : "LOCAL PICKUP in Salem"
    }`,
    ...(deliveryMethod === "Ship" && str(production.shipZip)
      ? [`Ship to ZIP: ${str(production.shipZip)}`]
      : []),
    "",
    "WEBSITE ESTIMATE",
    garmentCostMissing || byHand
      ? "To be confirmed. No price was shown on the website."
      : `Total: $${total.toFixed(2)}`,
    /**
     * THE FIGURE THE CUSTOMER ACTUALLY AGREED TO.
     *
     * `Total:` above is PRE-TAX — it is `pricing.total`, and tax is
     * Printavo's to compute. But the customer was never shown that number.
     * Every customer-facing surface renders `estimatedTotal` from
     * lib/tax.ts: the reference pack reads $104.25 on screen, not $99.00.
     *
     * So the note recorded a figure nobody had agreed to, and
     * `npm run reconcile` — which AGENTS.md makes the merge gate for any
     * change to a billed figure — compared that pre-tax line against
     * Printavo's tax-inclusive total and reported a MISMATCH of exactly the
     * sales tax on EVERY taxable order. A gate that cries wolf on healthy
     * orders is a gate that gets ignored, and being ignored is the state in
     * which a real mismatch ships unnoticed.
     *
     * Derived by the SAME helper the screen uses, never a second formula —
     * that is what lib/tax.ts is for. Omitted entirely on an exempt flow so
     * apparel does not print a $0.00 tax line it never charges.
     */
    ...(quoteTotals && quoteTotals.taxed
      ? [
          `Tax (${SALES_TAX.ratePercent}% on $${quoteTotals.taxableSubtotal.toFixed(2)}): $${quoteTotals.estimatedTax.toFixed(2)}`,
          `Total incl. tax: $${quoteTotals.estimatedTotal.toFixed(2)}`,
        ]
      : []),
    /**
     * THE 3% (Gabe, 2026-11-11): the figures above are retail, and a customer
     * who pays by bank transfer (ACH) is refunded the 3% in them afterwards.
     * Written onto the quote so whoever issues the refund has the figure and
     * never works it out; tax is on the retail price and is not refunded.
     * Omitted when nothing is priced (paper, hand quotes).
     */
    ...(inPerson
      ? inPerson.saving > 0
        ? [
            `Cash or check discount: -$${inPerson.saving.toFixed(2)}`,
            // lib/reconcile.ts reads this line: it is the figure Printavo
            // should hold once the discount is on the order.
            `Cash or check total: $${inPerson.total.toFixed(2)}`,
          ]
        : []
      : saving > 0
      ? [
          `Pay by bank transfer (ACH) and save $${saving.toFixed(2)}: refund the 3% after payment clears.`,
          `Check or cash at the shop saves the same $${saving.toFixed(2)}.`,
        ]
      : []),
    // One "each" across three different stickers is a blended average of
    // things that do not average — it read as a real per-sticker price the
    // shop could quote from. Each design's own unit price is on its own line
    // item, which is where it belongs.
    ...(stickerItems.length > 1
      ? [`Setup: $${num(pricing.setupPrice).toFixed(2)} (see the line items for per-design pricing)`]
      : signsCart
      ? // One "each" across a banner and two yard signs is an average of
        // things that do not average. Each design's own price is on its own
        // line item, which is where it belongs.
        ["Per design: see the line items"]
      : garmentCostMissing || byHand
      ? []
      : [`Each: $${unitPrice.toFixed(2)}`]),
    ...(shippingPrice > 0
      ? [
          `Shipping: $${shippingPrice.toFixed(2)}${
            str(pricing.shippingNote) ? ` — ${str(pricing.shippingNote)}` : ""
          }`,
        ]
      : deliveryMethod === "Ship" && str(pricing.shippingNote)
      ? [`Shipping: $0.00 — ${str(pricing.shippingNote)}`]
      : ["Shipping: Free (local pickup)"]),
    // The code, and what it did. A percent code is ALREADY in the sticker
    // unit prices, the setup row and the minimum row below — do not take
    // it off again.
    ...(str(pricing.discountCode)
      ? [
          `Discount code ${str(pricing.discountCode)}: ${
            num(pricing.discountPrice) > 0
              ? `-$${num(pricing.discountPrice).toFixed(2)} off the order (not shipping), already in the unit prices, setup and minimum rows`
              : "free shipping"
          }`,
        ]
      : []),
    "",
    // Add-ons live in the note, NOT in the line items. Two reasons: the line
    // item builder below filters out anything with amount <= 0, which would
    // silently drop every "quote by hand" add-on; and every web quote already
    // lands #Unconfirmed for hand review, so a line in a note the shop is
    // already reading loses nothing.
    ...(addOnLines.length
      ? ["", "ADD-ONS THE CUSTOMER ASKED FOR", ...addOnLines]
      : []),
    "",
    "ARTWORK",
    `File: ${str(artworkAnalysis?.fileName, "No file uploaded")}`,
    `Estimated colors: ${str(artworkAnalysis?.estimatedColorCount, "N/A")}`,
    /**
     * The links, under a heading that says what they are.
     *
     * These URLs have always been in this note. They sat inside the
     * `Emailed to shop:` sentence, mid-line, after a file size — so anyone
     * scanning the note read "emailed" and never registered a link was
     * there. A previous reader of this codebase concluded from that heading
     * that the URL never reached Printavo at all. It always had; the label
     * was the bug.
     *
     * Every past order therefore already carries its artwork link. Nothing
     * needs backfilling — only relabelling from here on.
     */
    ...(artworkLinks.length
      ? [
          "",
          "ARTWORK FILES - OPEN THESE",
          ...artworkLinks.flatMap((link) => [
            `${link.side ?? `Design ${link.design}`}: ${link.name}`,
            `  ${link.url}`,
          ]),
          // One line, parseable, for the reorder flow to read a past order's
          // artwork back without unpicking the prose above it.
          `ARTWORK_LINKS_JSON: ${JSON.stringify(artworkLinks)}`,
          "",
        ]
      : []),
    `Delivery: ${str(attachmentInfo, "N/A")}`,
    "",
    `Customer notes: ${str(customer.notes, "None")}`,
  ].join("\n");

  const productionNote = [
    ...(inPerson ? [...inPersonStaffSteps(inPerson), ""] : []),
    "Auto-created by Gorilla Order from a website quote request.",
    "STATUS: UNCONFIRMED — review pricing, artwork, sizes and stock before quoting the customer.",
    "Website pricing is an estimate only.",
    // First thing under the status: a $0 or part-filled total must not be
    // approved as the price. Figures are listed, never summed.
    ...(garmentCostMissing
      ? (() => {
          const { printing, setup, rush } = workedOutWithoutGarment(pricing);
          return [
            "",
            "*** GARMENT COST MISSING - DO NOT APPROVE THIS TOTAL ***",
            "The garment price did not load, so the customer was shown no total and nothing is priced on this quote.",
            "Add the garment cost, then these, which were worked out without it:",
            `  Printing: $${printing.toFixed(2)}`,
            `  Screens / setup: $${setup.toFixed(2)}`,
            ...(rush
              ? ["  Rush: this date needs it. Work it out on the full price."]
              : []),
            "",
          ];
        })()
      : []),
    ...(byHand
      ? (() => {
          const { garments, printing, setup, rush } = workedOutWithoutGarment(pricing);
          const tees = byHand === "tees";
          return [
            "",
            `*** ${tees ? "PRICE THIS ORDER BY HAND" : "EMBROIDERY NEEDS A PRICE"} - DO NOT APPROVE THIS TOTAL ***`,
            PRICE_BY_HAND_NOTE[byHand],
            tees
              ? "Nothing is priced on this quote. To start from, the website's last price row comes to:"
              : "Nothing is priced on this quote. Add the embroidery, then these, which were worked out without it:",
            `  Garments: $${garments.toFixed(2)}`,
            ...(tees ? [`  Printing: $${printing.toFixed(2)}`] : []),
            `  ${tees ? "Setup" : "Digitizing"}: $${setup.toFixed(2)}`,
            ...(rush
              ? ["  Rush: this date needs it. Work it out on the full price."]
              : []),
            "",
          ];
        })()
      : []),
    ...(inPerson ? [] : walkInDiscountNote(saving)),
    /**
     * This line said "Artwork is attached to the quote email, not uploaded to
     * Printavo" for every order. It was false twice over: a template order has
     * no file at all, and an uploaded order's permanent link is two fields
     * away in the customer note. Saying otherwise sent whoever read it to the
     * wrong place — or, worse, told them the record they were looking at was
     * not the record.
     */
    templateBrief
      ? "No artwork file — this is a template order. The words to set are on the line item above, and in the quote email."
      : artworkLinks.length
      ? "Artwork links are in the customer note, under ARTWORK FILES. They are permanent — open them from here, no need to find the email."
      : "Artwork came in as an email attachment; there is no link to open. See the quote email.",
    ...(apparelShopLines.length
      ? ["", "BLANK AND DEAL (shop only)", ...apparelShopLines]
      : []),
    // Paper cost and margin (Gabe, 2026-12-15: "use margins for our backend
    // info"). Production note only: the customer note is on the page the
    // customer opens, so cost never goes there.
    ...(paperSpec && paperShopCostLines(paperSpec).length
      ? ["", "PAPER COST AND MARGIN (shop only)", ...paperShopCostLines(paperSpec)]
      : []),
    ...(paperProofLines.length ? ["", ...paperProofLines] : []),
  ].join("\n");

  /**
   * Taxability follows the GOODS, not whether the flow checks out online.
   * Stickers and signs are ordinary tangible goods; Massachusetts exempts
   * clothing, so apparel carries no tax. See lib/tax.ts.
   *
   * Read twice below — once as the quote's rate, once to decide the flag on
   * signs lines that are goods rather than fees — so it is derived once.
   */
  const salesTaxRate = isTaxableFlow(
    apparel ? "apparel" : signs ? "signs" : paper ? "paper" : "stickers"
  )
    ? SALES_TAX.ratePercent
    : null;

  return {
    nickname,
    customerDueAt,
    dueAt,
    customerNote,
    productionNote,
    // Tags are sent raw, not through asciiSafe() — keep them ASCII.
    tags: [
      "#GorillaOrder",
      /**
       * WHICH PRODUCT THIS IS — the tag Printavo needs to tell them apart.
       *
       * Gabe, 2026-09-17, on automating "paid in full" into Lab Order Placed:
       * *"For all but the apparel products."* Nothing on a Printavo order
       * said which pipeline it came from, so an account-wide automation had
       * no way to skip apparel — and apparel is the one flow this app never
       * bills, so its payments are the hand-invoiced ones that should not be
       * swept into the lab workflow.
       *
       * Exactly one of the three, always present, so a filter can be written
       * as "is #Apparel" or "is not #Apparel" without a missing-tag case in
       * the middle. Same flow test the line items and the note already use,
       * so the tag cannot disagree with the invoice it is on.
       */
      apparel ? "#Apparel" : signs ? "#Signs" : paper ? "#Paper" : "#Stickers",
      // Two different jobs to work, so two different tags to filter on.
      ...(kiosk ? ["#InStore", "#PayAtCounter"] : ["#WebQuote"]),
      ...(inPerson ? ["#PayInPerson"] : []),
      "#Unconfirmed",
      ...(needsHandPricing ? ["#NeedsPricing"] : []),
      // A paper side whose art the customer said is still to come. From the
      // same function as the shop email's subject (lib/paper-art-pending.ts),
      // over the SANITISED proof, so the two cannot disagree. A tag only: the
      // nickname, the customer note and every line description are untouched.
      ...(isArtPending(paperProof) ? [ART_PENDING_TAG] : []),
      ...(addOnLines.length ? ["#Upsell"] : []),
    ],
    lineItems:
      apparelCartLines.length > 1
        ? // One row per garment, each at its OWN exact supplier price. See
          // apparelCartLines above for the 41 cents this is not losing.
          apparelCartLines.map((line, index) => {
            const lineQuantity = Math.max(1, num(line.quantity, 1));

            return {
              description: `${str(line.garmentLabel, "Apparel")}${
                str(line.colorName) ? ` / ${str(line.colorName)}` : ""
              }\n${lineQuantity} x $${num(line.garmentUnitPrice).toFixed(2)}`,
              // Named by the garment, the way signs rows are named by the
              // product: the description carries the story, the item number
              // names the thing and holds still. `catalogStyle` when the
              // line knows its S&S style, the garment label otherwise.
              itemNumber: apparelLineSku(
                {
                  catalogStyle: str(line.catalogStyle, ""),
                  garmentLabel: str(line.garmentLabel, ""),
                },
                index
              ),
              // Exact to the cent, never total/quantity.
              price: money(num(line.garmentUnitPrice)),
              quantity: lineQuantity,
              /**
               * THIS line's sizes, mapped onto Printavo's enums.
               *
               * Until 8 Sep every row in a cart was one `size_other` bucket,
               * because only the first garment had a size grid and its
               * breakdown lived on `product.sizeBreakdown` — a whole-quote
               * field the per-line branch cannot use without spreading one
               * garment's sizes across all of them. So a customer who typed
               * S/M/L/XL for their tees and then added hoodies watched the
               * S/M/L/XL rows disappear from the invoice.
               *
               * Now each line carries its own, and the same rule the single
               * -line branch has always used applies per line: trust the
               * breakdown only when it accounts for that line exactly.
               */
              sizes: (() => {
                const parsed = parseSizeBreakdown(str(line.sizeBreakdown));
                const parsedTotal = parsed.reduce((sum, s) => sum + s.count, 0);

                return parsed.length > 0 && parsedTotal === lineQuantity
                  ? parsed
                  : [{ size: "size_other", count: lineQuantity }];
              })(),
            };
          })
        : signsDesigns.length > 1
        ? // One row per sign. Each carries its own spec and the price the
          // engine put on that design — never the cart total split evenly,
          // which would invoice three different signs at one blended rate.
          signsDesigns.map((design, index) => {
            const designQuantity = Math.max(1, num(design.quantity, 1));
            const lineTotal = num(design.lineTotal);

            return {
              // The customer's file name where there is one, so the shop
              // reads "storefront-banner-final" rather than "Design 2".
              // The design number stays, after it: a signs itemNumber is the
              // PRODUCT, so two banners in one cart share a number and this
              // line is the only thing telling them apart.
              description: `${lineItemTitle({
                fileName: design.fileName,
                fallback: signsFallbackTitle(design),
                position: index + 1,
                total: signsDesigns.length,
              })}\n${[
                str(design.signType, "Sign"),
                str(design.size, "size not specified"),
                str(design.material, "material not specified"),
                str(design.finishing, "finishing not specified"),
                str(design.sides, "Single-sided"),
              ].join(" / ")}`,
              // The PRODUCT, not the cart position. A one-design quote has
              // always filed a banner under GORILLA-SIGN-VINYL-BANNER, so
              // GORILLA-SIGN-1 meant the same banner landed under a
              // different SKU purely because a second design was in the
              // quote — and "how many yard signs did we sell" had no answer
              // across carts. Exactly the shape the setup and add-on SKUs
              // were fixed for: the description carries the story, the item
              // number names the thing and holds still.
              //
              // Two designs of the same product share a number, which is
              // fine here and was not for stickers: every signs row leads
              // with "Design N", so no two rows are byte-identical.
              itemNumber: signSku(str(design.signType, "NA")),
              price: Number((lineTotal / designQuantity).toFixed(4)),
              quantity: designQuantity,
              sizes: [{ size: "size_other", count: designQuantity }],
            };
          })
        : stickerItems.length > 1
        ? // One row per design. Each carries its own spec, its own count and
          // the price the SERVER put on it (item.linePrice, written by
          // repriceStickers) — never a blended average, and never a figure
          // recomputed here that could drift from what was charged.
          stickerItems.map((item, index) => {
            const itemQuantity = Math.max(1, num(item.quantity, 1));
            const linePrice = num(item.linePrice);
            // The four-decimal unit the server priced the design at, which is
            // exactly what Printavo stores. Older payloads carry only the
            // rounded line total, so those still divide.
            const unitPrice = num(item.lineUnitPrice, Number.NaN);

            return {
              description: `${lineItemTitle({
                designName: item.designName,
                fileName: item.artworkFileName,
                fallback: stickerFallbackTitle(item),
                position: index + 1,
                total: stickerItems.length,
              })}\n${describeStickerSpec(item, itemQuantity)}`,
              // Numbered, not the bare "GORILLA-DECAL" every row used to
              // carry: two identical designs produced byte-identical rows the
              // shop could not tell apart (CART-PLAN bug 3). The number is the
              // design's cart position — the same number the shop email's
              // block and the design-N-*.png attachment use.
              itemNumber: decalSku(index, stickerItems.length),
              price: Number.isFinite(unitPrice)
                ? unitPrice
                : Number((linePrice / itemQuantity).toFixed(4)),
              quantity: itemQuantity,
              sizes: [{ size: "size_other", count: itemQuantity }],
            };
          })
        : [
            {
              /**
               * ONE design, so the spec note IS the row — with the
               * customer's file name on top of it.
               *
               * Prepended rather than substituted: the note below is what a
               * printer works from, and no line of it is redundant. This
               * only answers "which job is this" before they read it.
               *
               * Apparel is left alone. Its rows are named by the garment
               * already ("24x Basic Tee"), the flow uploads no artwork at
               * the point of quoting, and apparel does not auto-bill.
               */
              description: apparel
                ? description
                : (() => {
                    /**
                     * titleFromFileName, NOT lineItemTitle: this is the one
                     * place that wants "the file name or nothing".
                     * lineItemTitle is total by design — it falls back to
                     * "Design 1" so a cart row is never nameless — and using
                     * it here would stamp "Design 1" on top of every
                     * single-design note that came in without a file, which
                     * is the string this whole change exists to remove.
                     */
                    const title = titleFromFileName(
                      (order.artwork as AnyRecord | undefined)?.fileName ??
                        product.artworkFileName
                    );

                    // No file: the note already opens with "100x Custom
                    // Stickers" / "1x Vinyl Banner", which IS a descriptor.
                    // Nothing to improve on, so nothing is added.
                    return title ? `${title}\n${description}` : description;
                  })(),
              itemNumber: signs
                ? signSku(str(product.signType, "NA"))
                : apparel
                ? apparelSku(str(supplier.catalogStyle, ""))
                : paper
                ? paperSku(paperSpec?.productId)
                : decalSku(0, 1),
              price: unitPrice,
              quantity,
              // Apparel: map the real size breakdown onto Printavo's size enums
              // so the shop sees S/M/L/XL counts. Stickers (and unparseable
              // breakdowns) fall back to a single size_other row carrying the
              // full count.
              sizes: (() => {
                if (!apparel) return [{ size: "size_other", count: quantity }];

                const parsed = parseSizeBreakdown(str(product.sizeBreakdown));
                const parsedTotal = parsed.reduce((sum, s) => sum + s.count, 0);

                // Only trust the breakdown if it actually accounts for the order.
                return parsed.length > 0 && parsedTotal === quantity
                  ? parsed
                  : [{ size: "size_other", count: quantity }];
              })(),
            },
          ],
    shippingLineItem:
      shippingPrice > 0
        ? {
            description: "Shipping",
            itemNumber: SKU.SHIPPING,
            price: money(shippingPrice),
          }
        : null,
    feeLineItems: [
      /**
       * Apparel: printing and screens, broken out of the garment price.
       *
       * Apparel used to go to Printavo as ONE line at a blended unit price
       * covering garments, printing and setup together — the same
       * "average of things that do not average" the sticker cart was fixed
       * for. Two consequences, and the second is the one that costs money:
       *
       *   The shop could not adjust screens without unpicking a blend, even
       *   though the quote email had always broken the three out.
       *
       *   total/quantity is an infinite-repeating decimal on most orders, and
       *   Printavo stores a 4dp unit price and multiplies. Swept across 56,000
       *   quantity/garment/colour/location combinations, the invoice came out
       *   up to $0.02 ABOVE the quote, growing with quantity. Splitting the
       *   three removes every division: the garment line carries an exact 2dp
       *   supplier price, and printing and screens are flat amounts.
       *
       * Skipped for a special order, which has no breakdown to split.
       */
      ...(apparel && !isSpecialOrder && num(pricing.printTotal) > 0
        ? [
            {
              description: `${
                str(product.printMethod) === "EMBROIDERY" ? "Embroidery" : "Printing"
              } (${
                Array.isArray(product.printLocations)
                  ? (product.printLocations as string[]).length
                  : 1
              } location(s), ${str(product.inkColors, "ink TBD")}) - ${
                apparelPrintBasis(pricing, quantity)
              }${
                num(pricing.sleeveExtraUnit) > 0
                  ? `, plus ${
                      Array.isArray(product.printLocations) &&
                      sleeveCount(product.printLocations.map(String)) > 1
                        ? "both sleeves"
                        : "sleeve"
                    } ${quantity} x $${num(pricing.sleeveExtraUnit).toFixed(2)}`
                  : ""
              }`,
              itemNumber: SKU.APPAREL_PRINT,
              price: money(pricing.printTotal),
              // Printing is service, and apparel is exempt besides.
              taxed: false,
            },
          ]
        : []),
      ...(apparel && !isSpecialOrder && num(pricing.setupTotal) > 0
        ? [
            {
              description:
                str(product.printMethod) === "DTF"
                  ? `DTF setup (first run, ${dtfImagesLabel(product)})`
                  : str(product.printMethod) === "EMBROIDERY"
                  ? "Digitizing (one time, new design)"
                  : Array.isArray(product.printLocations) &&
                    hasOversizeScreens(product.printLocations.map(String))
                  ? `Screens / setup (${oversizeScreensLabel(product.printLocations.map(String))})`
                  : "Screens / setup",
              itemNumber: SKU.APPAREL_SETUP,
              price: money(pricing.setupTotal),
              taxed: false,
            },
          ]
        : []),
      // Its own row, so the shop can drop it if the job turns out not to need it.
      ...(apparel && !isSpecialOrder && num(pricing.inkChangeTotal) > 0
        ? [
            {
              description: `Ink changes (${Math.round(
                num(pricing.inkChangeTotal) / apparelPricingConfig.inkChangeFee
              )} x $${apparelPricingConfig.inkChangeFee.toFixed(2)})`,
              itemNumber: SKU.APPAREL_INK_CHANGE,
              price: money(pricing.inkChangeTotal),
              taxed: false,
            },
          ]
        : []),
      /**
       * Rush scheduling — its own SKU on both hand-quoted flows.
       *
       * Never folded into a product line: the shop has to be able to drop
       * the rush charge (or the whole rush) when the schedule turns out to
       * allow it, and "how much rush did we sell this quarter" has to have
       * an answer. Same reason setup is its own row.
       */
      ...(!paper && num(pricing.rushFee) > 0
        ? [
            {
              description: `Rush scheduling - in hand by ${str(
                production.needBy,
                "the agreed date"
              )}`,
              itemNumber: SKU.RUSH,
              price: money(pricing.rushFee),
              // Labour, not goods: MA does not tax separately stated
              // labour, and the estimate excludes it from the taxable base
              // too (lib/tax.ts). Gabe's call, 2026-09-04.
              taxed: false,
            },
          ]
        : []),
      /**
       * Sticker setup, as its own line.
       *
       * THIS WAS BEING LOST. getStickerPrice() used to bake setup into the
       * price the browser sent as `stickerPrice`, so the single decal line
       * carried it. Splitting material from setup for the cart left
       * `stickerPrice` material-only and nothing ever sent `setupPrice` — so
       * the Printavo quote came to $25 less than the website total on a single
       * design, and $50 less on three. Stickers self-check-out against the
       * quote's amountOutstanding with no human in the loop, so that shortfall
       * was money the shop simply did not collect.
       */
      ...(!apparel && !signs && !paper && num(pricing.setupPrice) > 0
        ? [
            {
              description:
                (stickerItems.length > 1
                  ? `Setup and artwork prep (${stickerItems.length} designs)`
                  : "Setup and artwork prep") + discountSuffix,
              itemNumber: SKU.DECAL_SETUP,
              price: money(pricing.setupPrice),
              /**
               * Untaxed as of 2026-09-04 — all fees are (Gabe). This one
               * changes what a customer is CHARGED: stickers auto-bill
               * against the quote's amountOutstanding, so the invoice
               * follows this flag with nobody in the loop. getStickerTotals
               * takes setup out of the estimate's base in the same change,
               * so the two still agree to the cent. On the reference
               * two-design order that is $4.54 of tax becoming $2.20.
               */
              taxed: false,
            },
          ]
        : []),
      /**
       * The $45 sticker order minimum, as its own row — Gabe, 2026-09-12.
       *
       * A row, not a nudged unit price, for the same reason setup is: the
       * customer and the shop both read the invoice, and "Minimum order
       * $19.96" is a policy where "$4.29 each" is a mystery. Untaxed like
       * setup — a charge for the size of the job, not for the vinyl — and
       * getStickerTotals already leaves it out of the taxable base, so the
       * estimate and this invoice agree to the cent.
       */
      ...(!apparel && !signs && !paper && num(pricing.minimumPrice) > 0
        ? [
            {
              description: `Minimum order ($${STICKER_ORDER_MINIMUM} for stickers)${discountSuffix}`,
              itemNumber: SKU.DECAL_MINIMUM,
              price: money(pricing.minimumPrice),
              taxed: false,
            },
          ]
        : []),
      /**
       * The DESCRIPTION carries the story; the ITEM NUMBER is the SKU and has
       * to hold still. That is already how the sticker setup fee above works —
       * "Setup and artwork prep (3 designs)" filed under a fixed
       * GORILLA-DECAL-SETUP — and signs were the odd one out.
       *
       * They derived the item number from the label text, so the SKU moved
       * whenever the wording did:
       *
       *   1 design    GORILLA-FEE-SETUP-FEE-PER-DESIGN
       *   2 designs   GORILLA-FEE-SETUP-2-DESIGNS-15
       *   3 designs   GORILLA-FEE-SETUP-3-DESIGNS-15
       *   pole pockets on 2   GORILLA-FEE-POLE-POCKETS-2-15
       *
       * Every order filed the same charge under a different SKU, so "how much
       * setup did we bill this quarter" had no answer. `code` comes from
       * lib/signs-pricing.ts and names the CHARGE, not its wording.
       */
      ...signsFeeLines.map((l) => ({
        description: str(l.label, "Fee"),
        itemNumber: signFeeSku(
          str(l.code, "") ||
            // Only reached by a line that predates `code` — kept so an old
            // payload still produces something rather than a bare prefix.
            str(l.label, "FEE")
              .toUpperCase()
              .replace(/[^A-Z0-9]+/g, "-")
              .slice(0, 24)
              .replace(/-$/, "")
        ),
        price: money(l.amount),
        /**
         * On a ONE-design quote this list is `lines.slice(1)`, which is
         * every row after the product — and that includes GOODS billed on
         * their own line, step stakes and sewn construction among them.
         * Only the tagged kinds are actually fees, so only those are
         * untaxed; the estimate takes exactly the same set out of its
         * taxable base (signsFeeTotal in lib/signs-pricing.ts).
         */
        taxed: isSignsFeeLine(l) ? false : salesTaxRate !== null,
      })),
      /**
       * THE ADD-ONS, AS REAL ROWS — AT ZERO, AND THAT IS THE WHOLE POINT.
       *
       * Gabe, 2026-09-25, after a test order: "I checked to add a banner but
       * when I completed the quote, neither the banner nor the cost was
       * added to the bill." Both halves were true, and only one was a
       * defect. The request DID arrive — it was written into the customer
       * note — but a note is not something you can see on an invoice at a
       * glance, and the shop had no row to work from.
       *
       * ── WHY THE PRICE IS $0 AND MUST STAY $0 ──────────────────────────
       * createPaymentRequest sends no amount, so Printavo bills its OWN
       * `amountOutstanding` — the sum of these rows. Stickers, signs and
       * banners auto-bill with no human in the loop. So a priced row here
       * is not "showing the banner on the quote", it is CHARGING A CARD
       * $177 for a banner with no artwork, no confirmed size and no proof,
       * scoped by one checkbox on a checkout page.
       *
       * At zero the row is visible, itemised and filterable, the customer
       * is charged exactly what they were quoted, and the shop puts the
       * real price on it when they have the spec. The figure they need is
       * right there in the description.
       *
       * If these ever need to bill, the change is NOT to price this row.
       * It is to decide, deliberately, that an unspecced item may be
       * auto-charged — and that is a decision about lib/auto-bill.ts, with
       * a Printavo reconciliation behind it.
       */
      ...addOns
        .filter((a) => str(a.label))
        .map((a) => ({
          description: `REQUESTED - ${str(a.label)}\n${
            a.quoteRequired
              ? "To be priced by the shop."
              : `Website figure $${num(a.amount).toFixed(2)} - confirm the spec, then price this row.`
          }`,
          itemNumber: SKU.ADD_ON_REQUEST,
          // NOT a price. See above.
          price: money(0),
          // Nothing to tax on a zero row, and taxing it would imply it is
          // part of what was sold.
          taxed: false,
        })),
    ],
    salesTaxRate,
  };
}

/** What SanMar has of each style in the order. Empty until it is switched on. */
async function stockForOrder(order: AnyRecord): Promise<Map<string, Map<string, number>>> {
  const lines = (order.pricing as AnyRecord | undefined)?.lines;
  const supplier = (order.product as AnyRecord | undefined)?.supplier as AnyRecord | undefined;
  const keys = [supplier, ...(Array.isArray(lines) ? (lines as AnyRecord[]) : [])].map((from) =>
    str(from?.catalogStyle)
  );
  const found = await Promise.all(
    [...new Set(keys)].map(async (key) => {
      const style = listedStyle(key);
      return [key, style ? await sanmarStock(style.sanmarStyle) : null] as const;
    })
  );
  return new Map(found.flatMap(([key, stock]) => (stock ? [[key, stock] as const] : [])));
}

/**
 * Creates the draft/unconfirmed quote in Printavo.
 * Returns { created:false, skipped:true } when credentials aren't configured.
 */
export async function createPrintavoQuote(input: {
  quoteNumber: string;
  order: AnyRecord;
  artworkAnalysis: AnyRecord | null;
  attachmentInfo?: string;
  artworkLinks?: ArtworkLink[];
  inPerson?: PayInPerson | null;
}): Promise<PrintavoResult> {
  if (!isConfigured()) {
    return { created: false, skipped: true };
  }

  const plan = buildPrintavoQuotePlan({
    ...input,
    sanmarStock: await stockForOrder(input.order),
  });

  try {
    // 1. Attach the quote to the real customer — reuse their Printavo record
    //    if they already exist, otherwise create one from what they entered.
    const customerRecord = (input.order.customer as AnyRecord) || {};
    const { contactId, created: createdCustomer, matchedExisting } =
      await findOrCreateContactId(customerRecord);

    if (!contactId) {
      return {
        created: false,
        error:
          "Could not resolve a Printavo contact for this customer (and no PRINTAVO_CUSTOMER_ID fallback is configured).",
      };
    }

    // 2. Create the quote shell.
    const quoteData = await printavoRequest<{ quoteCreate: AnyRecord }>(
      `
        mutation GorillaOrderQuoteCreate($input: QuoteCreateInput!) {
          quoteCreate(input: $input) {
            id
            nickname
            publicUrl
          }
        }
      `,
      {
        input: {
          contact: { id: contactId },
          nickname: asciiSafe(plan.nickname),
          customerDueAt: plan.customerDueAt,
          dueAt: plan.dueAt,
          customerNote: asciiSafe(plan.customerNote),
          productionNote: asciiSafe(plan.productionNote),
          tags: plan.tags,
          // Taxability follows the GOODS, not whether the flow takes money —
          // keying it off checkout was right for apparel by accident and
          // wrong for signs. See lib/tax.ts. Printavo computes salesTaxAmount
          // from this rate and the per-line `taxed` flags, so the app never
          // derives a figure that could drift from the invoice the customer
          // pays.
          //
          // NOTE: omitted entirely on an exempt flow. Whether Printavo then
          // applies an ACCOUNT-level default rate is unverified — it is the
          // tax question in PRINTAVO-PROBE.md, and it decides whether apparel
          // is really invoiced tax-free.
          ...(plan.salesTaxRate ? { salesTax: plan.salesTaxRate } : {}),
        },
      }
    );

    const quote = quoteData.quoteCreate as AnyRecord;

    // 3. Add the priced line item.
    await printavoRequest(
      `
        mutation GorillaOrderLineItemGroupCreate($parentId: ID!, $input: LineItemGroupCreateInput!) {
          lineItemGroupCreate(parentId: $parentId, input: $input) {
            id
          }
        }
      `,
      {
        parentId: quote.id,
        input: {
          position: 1,
          // lineItems is [LineItemCreateInput!] — a FLAT list. (The published
          // docs render it as [[...]], but live schema introspection against
          // the account confirms a flat list; the live schema wins.)
          lineItems: [
            // The goods — one row for signs and apparel, one per design for a
            // sticker cart.
            ...plan.lineItems.map((item, index) => ({
              description: asciiSafe(item.description),
              itemNumber: item.itemNumber,
              position: index + 1,
              price: item.price,
              sizes: item.sizes,
              // Follows the plan so apparel does not read as "taxable" in
              // Printavo's UI. Harmless while the rate is null, but it would
              // be misleading to anyone looking at the quote.
              taxed: plan.salesTaxRate !== null,
            })),
            // Setup fee, banner add-ons — each its own line so the shop can
            // adjust one charge without unpicking a lumped total.
            ...plan.feeLineItems.map((fee, index) => ({
              description: asciiSafe(fee.description),
              itemNumber: fee.itemNumber,
              position: plan.lineItems.length + index + 1,
              price: fee.price,
              sizes: [{ size: "size_other", count: 1 }],
              // Stated by the plan, never inferred here. See feeLineItems.
              taxed: fee.taxed,
            })),
            ...(plan.shippingLineItem
              ? [
                  {
                    description: asciiSafe(plan.shippingLineItem.description),
                    itemNumber: plan.shippingLineItem.itemNumber,
                    position:
                      plan.lineItems.length + plan.feeLineItems.length + 1,
                    price: plan.shippingLineItem.price,
                    sizes: [{ size: "size_other", count: 1 }],
                    taxed: false,
                  },
                ]
              : []),
          ],
        },
      }
    );

    return {
      created: true,
      quoteId: str(quote.id),
      publicUrl: str(quote.publicUrl),
      createdCustomer,
      matchedExistingCustomer: matchedExisting,
    };
  } catch (error) {
    return {
      created: false,
      error: error instanceof Error ? error.message : "Unknown Printavo error.",
    };
  }
}

export type OrderLookupResult =
  | { found: true; status: string; visualId: string; quoteNumber: string }
  /**
   * One shape for "no such order" AND "that is not the email on it".
   *
   * Deliberately indistinguishable. Quote numbers are short and dated, so a
   * lookup that answered "right number, wrong email" would confirm an order
   * exists and let someone probe addresses against it. The customer loses
   * nothing: either way the honest instruction is check the number and the
   * address on their confirmation.
   */
  | { found: false; reason: "no-match" }
  /** Printavo is unreachable or unconfigured — NOT the same as no such order. */
  | { found: false; reason: "unavailable"; error?: string };

/**
 * Look up one order's production status, for the customer-facing tracker.
 *
 * Matched on the quote number the app generated, which lives in the Printavo
 * NICKNAME ("WEB QUOTE GS-20260812-AB12C - ..."), not in visualId — Printavo
 * assigns that itself and the customer has never seen it.
 *
 * ── VERIFIED LIVE, WITH ONE THING STILL UNKNOWN ──────────────────────────
 * This shipped marked UNVERIFIED because it was written from the published
 * schema with no credentials to run it against. It has since been run: on
 * 17 Aug 2026 a real order was looked up against the live account (23070)
 * through the customer tracker and returned a real status, so the
 * `orders(query:)` connection and the `status { name }` shape are correct.
 * Corrected here because the old warning would send a future session to
 * "fix" working code — and the published schema has been wrong for this
 * integration before (lineItems is documented nested and is flat live).
 *
 * What is still unknown is how FUZZY `query:` is. One lookup on a quiet day
 * does not establish how the search ranks when many nicknames share the same
 * `GS-` date prefix. If it is loose, the real order could fall outside the
 * first page and a customer holding a receipt would be told no such order
 * exists. `first: 10` is deliberately left alone rather than raised on a
 * guess — an unsupported page size would error the whole query and take
 * tracking down for everyone, which is far worse than the risk it hedges.
 * Instead the full-page case is logged below, so if it ever happens the shop
 * finds out from a log rather than from a customer.
 *
 * Everything here fails to `unavailable`, never to `no-match`, so a broken
 * query shows "we couldn't reach our system" rather than telling a customer
 * with a real order that it does not exist.
 * ──────────────────────────────────────────────────────────────────────────
 */
/**
 * Does this Printavo nickname belong to this quote number?
 *
 * The one place that question is answered. `buildPrintavoQuotePlan` writes the
 * nickname and `lookupOrderStatus` reads it back, which is two pieces of code
 * that must agree about a string format with a customer's order status resting
 * on it. Sharing the predicate means a test can assert the writer's output
 * against the reader's rule rather than against a copy of it.
 *
 * Substring, not equality: the nickname carries a prefix, a quantity and a
 * product label around the number, and the shop edits these by hand.
 */
export function nicknameMatchesQuoteNumber(
  nickname: string,
  quoteNumber: string
) {
  const wanted = quoteNumber.trim().toUpperCase();
  if (!wanted) return false;

  return String(nickname || "")
    .toUpperCase()
    .includes(wanted);
}

/**
 * How many search hits we inspect. Not raised without being able to run it —
 * see the note on lookupOrderStatus.
 */
const ORDER_SEARCH_PAGE_SIZE = 10;

/**
 * One order, with everything the reconciliation harness compares.
 *
 * ── WHAT IS PROVEN AND WHAT IS NOT ────────────────────────────────────────
 * `orders(query:)` with the Quote/Invoice inline fragments is proven —
 * lookupOrderStatus has run it against the live account since /track
 * shipped. `total` and `amountOutstanding` are proven: createPaymentRequest
 * bills against them on every sticker order that has ever been paid.
 *
 * `customerNote` and the line-item shape on a READ are NOT proven. The app
 * writes line items through lineItemGroupCreate and has never read them
 * back (fetchRecentInvoicesForPress carries the same caveat, and its shape
 * is still unconfirmed). So this asks for them in the shape the app writes,
 * NEVER throws on a shape it does not recognise, and returns the raw
 * response so one run settles it instead of one deploy per guess.
 *
 * A harness that cried wolf about its own query would be worse than none:
 * the one thing it must never do is make a correct invoice look wrong.
 */
export type ReconcileQuoteResult = {
  found: boolean;
  error?: string;
  quoteNumber: string;
  visualId?: string;
  id?: string;
  total?: number;
  amountOutstanding?: number;
  customerNote?: string;
  lineItems?: Array<{
    description?: string;
    itemNumber?: string;
    price?: number;
    quantity?: number;
    sizes?: Array<{ size?: string; count?: number }>;
  }>;
  /** Everything Printavo sent, for settling the shape. */
  raw?: unknown;
};

/**
 * Has this quote number already been created in Printavo?
 *
 * The idempotency check. lib/idempotency.ts derives a STABLE quote number
 * from the browser's submission key, so a retried submit asks about the
 * number the first attempt already created — and Printavo, the system of
 * record, is the shared store this app otherwise has nowhere to keep.
 *
 * ── THE RETURN SHAPE IS THE POINT ─────────────────────────────────────────
 * `searched` is separate from `found` because the caller must be able to
 * tell "Printavo says no such order" from "Printavo could not be asked".
 * Collapsing them into one boolean would make a network blip look like a
 * clean miss — and the caller's response to a miss is to CREATE AND BILL.
 *
 * ── PROVEN QUERY FIRST, UNPROVEN SECOND ───────────────────────────────────
 * Step one is the `orders(query:)` search this repo has actually run against
 * the live account, confirmed by the nickname carrying the GS- number, and
 * its shape is not touched. `publicUrl` is asked for SEPARATELY, and is
 * allowed to fail: a shape error there still leaves the answer that matters
 * — this order exists, do not create another — in hand. Same structure and
 * same reason as fetchQuoteForReconciliation below.
 */
export async function findExistingQuote(quoteNumber: string): Promise<{
  /** False means Printavo could not be asked. The caller must fail OPEN. */
  searched: boolean;
  found: boolean;
  id?: string;
  visualId?: string;
  /** The pay link, when the second request could get it. */
  publicUrl?: string;
  /** The first attempt chose to pay at the shop, so there is no pay link. */
  payAtShop?: boolean;
  error?: string;
}> {
  const wanted = quoteNumber.trim().toUpperCase();

  if (!isConfigured()) {
    return { searched: false, found: false, error: "Printavo is not configured." };
  }

  if (!wanted) {
    return { searched: false, found: false, error: "No quote number given." };
  }

  let match: AnyRecord | undefined;

  try {
    const search = await printavoRequest<{ orders: { nodes: AnyRecord[] } }>(
      `query GorillaIdempotencySearch($q: String!, $first: Int!) {
         orders(query: $q, first: $first) {
           nodes {
             ... on Quote    { id visualId nickname }
             ... on Invoice  { id visualId nickname }
           }
         }
       }`,
      { q: wanted, first: ORDER_SEARCH_PAGE_SIZE }
    );

    // Printavo's search is fuzzy. Confirm the number really is in the
    // nickname rather than trusting whatever it decided was close — the
    // same guard lookupOrderStatus and the reconciler both apply, and here
    // a false positive would REFUSE a customer's order.
    match = (search.orders?.nodes || []).find((node) =>
      nicknameMatchesQuoteNumber(str(node.nickname), wanted)
    );
  } catch (error) {
    return {
      searched: false,
      found: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }

  if (!match?.id) return { searched: true, found: false };

  const result = {
    searched: true,
    found: true,
    id: str(match.id),
    visualId: str(match.visualId),
    payAtShop: str(match.nickname).includes(PAY_AT_SHOP_LABEL),
  };

  try {
    const detail = await printavoRequest<{ quote?: AnyRecord }>(
      `query GorillaIdempotencyPayLink($id: ID!) {
         quote(id: $id) { id publicUrl }
       }`,
      { id: result.id }
    );

    const publicUrl = str(detail.quote?.publicUrl);
    return publicUrl ? { ...result, publicUrl } : result;
  } catch {
    // The order exists; that is the answer the caller needs. Without the
    // link the customer is told to check their email, which is where the
    // first attempt already sent it.
    return result;
  }
}

/**
 * HOW MANY PIECES A LINE IS FOR — and why it is not `quantity`.
 *
 * ── WHAT THE 1 OCTOBER RUN SETTLED ────────────────────────────────────────
 * The health check hit /api/press in production and explainPrintavoFieldError
 * printed the answer it was built to print:
 *
 *   Field 'quantity' doesn't exist on type 'LineItem' — 'LineItem' has:
 *   category, color, description, id, itemNumber, items, lineItemGroup,
 *   markupPercentage, merch, mockups, personalizations, poLineItem,
 *   position, price, priceReceipt, product, productStatus, sizes, taxed,
 *   timestamps.
 *
 * There is no `quantity` on a read LineItem. The count lives in `sizes`,
 * which is also what this app WRITES — every goods row it sends carries
 * `sizes: [{ size, count }]`, so summing the counts gives back exactly the
 * quantity it billed.
 *
 * TWO queries asked for the missing field, not one, and both failed quietly:
 *   - the press query, which is why the hero line has never shown a number;
 *   - fetchQuoteForReconciliation's detail query, which is why the
 *     reconciler's "Line items add up" check has only ever said `unknown`.
 * The second is the one that matters: it is the tool the Reconciled table
 * is built from.
 *
 * ── WHY THE SHAPE IS TRIED RATHER THAN ASSUMED ────────────────────────────
 * The error names the FIELD. It does not say whether `sizes` is a plain
 * list or a Relay connection, and that is a second guess — the same kind of
 * guess that cost this file the `sortOn` enum (see tests/press-sort). The
 * live schema is unreachable from CI and the sandbox, so guessing here
 * would buy another round of "one deploy per attempt", which is precisely
 * what explainPrintavoFieldError exists to end.
 *
 * So both shapes are tried, in one call, most-likely first. The winner is
 * remembered for the life of the instance, so the cost of being wrong is
 * one extra request once rather than a week of a blank hero. If BOTH miss,
 * the thrown error still goes through explainPrintavoFieldError and the log
 * carries the real fields of whatever type `sizes` turns out to be.
 */
export const LINE_ITEM_SIZE_SHAPES = [
  "sizes { size count }",
  "sizes(first: 25) { nodes { size count } }",
] as const;

/**
 * Only a complaint about SHAPE is worth another attempt. A 401, a rate
 * limit or a dropped connection will fail the same way on the next shape,
 * and retrying it doubles the load on Printavo to learn nothing.
 */
const SHAPE_COMPLAINT =
  /doesn't exist on type|doesn't accept argument|is not defined by|selection of subfields|has no subfields|must not have a selection/i;

export function isShapeComplaint(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return SHAPE_COMPLAINT.test(message);
}

/**
 * The pieces on one line, from either shape of `sizes`.
 *
 * Floors at zero per entry rather than trusting a negative: a credit note
 * must not quietly subtract from what the shop printed, and the same rule
 * already governs lib/press-activity. A line with no readable sizes is 0,
 * which both callers treat as "nothing to count" rather than an error.
 */
export function lineItemPieces(row: unknown): number {
  const sizes = (row as AnyRecord)?.sizes;
  const entries: unknown[] = Array.isArray(sizes)
    ? sizes
    : Array.isArray((sizes as AnyRecord)?.nodes)
    ? ((sizes as AnyRecord).nodes as unknown[])
    : [];

  let total = 0;

  for (const entry of entries) {
    const count = Number((entry as AnyRecord)?.count);
    if (!Number.isFinite(count) || count <= 0) continue;
    total += Math.floor(count);
  }

  return total;
}

/** The sizes entries on one line, from either shape, normalised. */
export function lineItemSizes(
  row: unknown
): Array<{ size: string; count: number }> | undefined {
  const sizes = (row as AnyRecord)?.sizes;
  const entries = Array.isArray(sizes)
    ? sizes
    : Array.isArray((sizes as AnyRecord)?.nodes)
    ? ((sizes as AnyRecord).nodes as unknown[])
    : null;

  if (!entries) return undefined;

  return entries.map((entry) => ({
    size: str((entry as AnyRecord)?.size),
    count: num((entry as AnyRecord)?.count),
  }));
}

/**
 * The shape the live account answered to, once one has. Module scope, so it
 * is per serverless instance rather than global — imprecise and completely
 * sufficient, the same bargain the press cache makes.
 */
let provenSizeShape: string | null = null;

/** Test seam: forget what was learned, so a case starts from cold. */
export function resetProvenSizeShape(): void {
  provenSizeShape = null;
}

/**
 * Exported for tests: the `request` seam is how the retry ladder is driven
 * without a network, the same way explainPrintavoFieldError takes `describe`.
 */
export async function requestTryingSizeShapes<T>(
  build: (sizesSelection: string) => string,
  variables?: AnyRecord,
  request: <R>(query: string, variables?: AnyRecord) => Promise<R> = printavoRequest
): Promise<T> {
  const ordered = provenSizeShape
    ? [provenSizeShape, ...LINE_ITEM_SIZE_SHAPES.filter((s) => s !== provenSizeShape)]
    : [...LINE_ITEM_SIZE_SHAPES];

  let lastError: unknown = new Error("Printavo: no size shape was tried.");

  for (const shape of ordered) {
    try {
      const data = await request<T>(build(shape), variables);
      provenSizeShape = shape;
      return data;
    } catch (error) {
      lastError = error;
      if (!isShapeComplaint(error)) break;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error(String(lastError ?? "Printavo: unknown error."));
}

export async function fetchQuoteForReconciliation(
  quoteNumber: string
): Promise<ReconcileQuoteResult> {
  const wanted = quoteNumber.trim().toUpperCase();

  if (!isConfigured()) {
    return {
      found: false,
      quoteNumber: wanted,
      error:
        "Printavo is not configured. Set PRINTAVO_EMAIL and PRINTAVO_TOKEN.",
    };
  }

  if (!wanted) {
    return { found: false, quoteNumber: wanted, error: "No quote number given." };
  }

  try {
    // Step one, the proven query: find the order by its GS- number.
    const search = await printavoRequest<{ orders: { nodes: AnyRecord[] } }>(
      `query GorillaReconcileSearch($q: String!, $first: Int!) {
         orders(query: $q, first: $first) {
           nodes {
             ... on Quote    { id visualId nickname }
             ... on Invoice  { id visualId nickname }
           }
         }
       }`,
      { q: wanted, first: ORDER_SEARCH_PAGE_SIZE }
    );

    // Printavo's search is fuzzy — confirm the number really is in the
    // nickname rather than trusting whatever it decided was close. Same
    // guard as lookupOrderStatus, and for the same reason.
    const match = (search.orders?.nodes || []).find((node) =>
      nicknameMatchesQuoteNumber(str(node.nickname), wanted)
    );

    if (!match?.id) {
      return {
        found: false,
        quoteNumber: wanted,
        error: `No Printavo order carries ${wanted} in its nickname.`,
        raw: search,
      };
    }

    /**
     * Step two, the unproven one. Asked as its own request so a shape
     * failure here still leaves the id and visual id in hand — enough for
     * a human to open the record and finish by eye.
     */
    let detail: AnyRecord | null = null;
    let detailError: string | undefined;

    try {
      const data = await requestTryingSizeShapes<{ quote?: AnyRecord }>(
        (sizes) =>
          `query GorillaReconcileDetail($id: ID!) {
           quote(id: $id) {
             id
             visualId
             total
             amountOutstanding
             customerNote
             lineItemGroups(first: 10) {
               nodes {
                 lineItems(first: 25) {
                   nodes {
                     description
                     itemNumber
                     price
                     ${sizes}
                   }
                 }
               }
             }
           }
         }`,
        { id: str(match.id) }
      );

      detail = (data.quote as AnyRecord) || null;
    } catch (error) {
      // The shape, not the order. Report it and keep going with what the
      // search already proved.
      detailError =
        error instanceof Error ? error.message : "Unknown Printavo error.";
    }

    const groups =
      ((detail?.lineItemGroups as AnyRecord)?.nodes as AnyRecord[]) || null;

    const lineItems = groups
      ? groups.flatMap((group) => {
          const rows = ((group?.lineItems as AnyRecord)?.nodes as AnyRecord[]) || [];

          return rows.map((row) => ({
            description: str(row.description),
            itemNumber: str(row.itemNumber),
            price: num(row.price),
            // Summed from sizes, because a read LineItem has no `quantity`.
            // This is the figure "Line items add up" multiplies by price, so
            // it is the whole reason that check could never run.
            quantity: lineItemPieces(row),
            sizes: lineItemSizes(row),
          }));
        })
      : undefined;

    return {
      found: true,
      quoteNumber: wanted,
      id: str(match.id),
      visualId: str(match.visualId),
      total: detail?.total !== undefined ? num(detail.total) : undefined,
      amountOutstanding:
        detail?.amountOutstanding !== undefined
          ? num(detail.amountOutstanding)
          : undefined,
      customerNote: detail?.customerNote ? str(detail.customerNote) : undefined,
      lineItems,
      error: detailError,
      raw: { search, detail },
    };
  } catch (error) {
    return {
      found: false,
      quoteNumber: wanted,
      error: error instanceof Error ? error.message : "Unknown Printavo error.",
    };
  }
}

export async function lookupOrderStatus(input: {
  quoteNumber: string;
  email: string;
}): Promise<OrderLookupResult> {
  if (!isConfigured()) {
    return { found: false, reason: "unavailable", error: "Printavo is not configured." };
  }

  const quoteNumber = input.quoteNumber.trim().toUpperCase();
  const email = input.email.trim().toLowerCase();

  if (!quoteNumber || !email) return { found: false, reason: "no-match" };

  try {
    const data = await printavoRequest<{ orders: { nodes: AnyRecord[] } }>(
      `query GorillaOrderStatus($q: String!, $first: Int!) {
         orders(query: $q, first: $first) {
           nodes {
             ... on Quote    { id visualId nickname status { name } contact { email } }
             ... on Invoice  { id visualId nickname status { name } contact { email } }
           }
         }
       }`,
      { q: quoteNumber, first: ORDER_SEARCH_PAGE_SIZE }
    );

    const nodes = data.orders?.nodes || [];

    // Printavo's search is fuzzy, so confirm the quote number really is in the
    // nickname rather than trusting whatever the search decided was close.
    const match = nodes.find((node) =>
      nicknameMatchesQuoteNumber(str(node.nickname), quoteNumber)
    );

    if (!match) {
      // A full page with no match is the one case where "no such order" might
      // be a lie — the match could be on page two. Nothing changes for the
      // customer, who is told the same thing either way; this is so the shop
      // can see it happening instead of guessing.
      if (nodes.length >= ORDER_SEARCH_PAGE_SIZE) {
        console.warn(
          `ORDER STATUS SEARCH FILLED A PAGE without matching ${quoteNumber}. ` +
            `Printavo returned ${nodes.length} orders and none carried that ` +
            `number in its nickname — the search may be too fuzzy for a single page.`
        );
      }

      return { found: false, reason: "no-match" };
    }

    const contact = (match.contact as AnyRecord) || {};
    // Printavo keeps several addresses in one comma-separated string.
    const addresses = str(contact.email)
      .toLowerCase()
      .split(",")
      .map((entry) => entry.trim())
      .filter(Boolean);

    if (!addresses.includes(email)) return { found: false, reason: "no-match" };

    return {
      found: true,
      status: str((match.status as AnyRecord)?.name),
      visualId: str(match.visualId),
      quoteNumber,
    };
  } catch (error) {
    // A thrown request is a broken pipe, not a missing order. Saying "no such
    // order" here would tell a customer holding a real receipt that we have
    // never heard of them.
    return {
      found: false,
      reason: "unavailable",
      error: error instanceof Error ? error.message : "Unknown Printavo error.",
    };
  }
}


/**
 * Recent invoiced work, for the hero's "on the press this week" line.
 *
 * ── WHAT THIS READS, AND WHAT IT DOES NOT ─────────────────────────────────
 * Invoices only. A quote is a conversation; counting it would put jobs on the
 * hero that never happened. Returns raw nodes — lib/press-activity.ts does
 * every judgement about what counts, so the honesty rules live in one place
 * with their tests rather than half here.
 *
 * ── THE SHAPE IS THE ONE THE APP WRITES ───────────────────────────────────
 * `lineItemGroups { lineItems }` is not a guess: createPrintavoQuote writes
 * through lineItemGroupCreate, and the note above `lookupOrderStatus` records
 * that the published schema has been wrong for this integration before while
 * the live one was right. The `orders(query:)` connection and the Quote /
 * Invoice inline fragments are already proven against the live account.
 *
 * What is NOT proven is `createdAt` and the line-item field names on a READ.
 * So this never throws and never half-succeeds: any shape it does not
 * recognise comes back as an error string, the hero renders exactly as it
 * does without it, and /api/press?secret= returns the raw response so the
 * shape can be settled in one look instead of a deploy each time.
 *
 * ── NO `sortOn`, AND WHY NOT A DIFFERENT ONE ──────────────────────────────
 * This asked for `sortOn: CREATED_AT_DESC` and production answered, on
 * every single call:
 *
 *   Printavo: Argument 'sortOn' on Field 'invoices' has an invalid value
 *   (CREATED_AT_DESC). Expected type 'OrderSortField'.
 *
 * So the feature had never worked — the hero line has been silently absent
 * since it shipped. The argument is gone rather than replaced, because the
 * valid members of `OrderSortField` are not known here and guessing one is
 * how this failed the first time. Ordering is done below, on `createdAt`,
 * by code whose behaviour is testable.
 *
 * That leaves ONE thing unproven: whether `invoices(first:)` returns newest
 * or oldest first. If it is oldest, the window filter in press-activity
 * drops everything and the hero renders exactly as it does today — no
 * worse than the error it replaces. `/api/press?secret=` returns the raw
 * response, so one look settles it, which is the whole reason that probe
 * exists.
 */
/**
 * Newest first, decided here rather than asked of the API.
 *
 * The `sortOn` argument that used to do this was rejected on every call
 * (see below), and its valid values are not known from this side. Sorting
 * locally is a behaviour with a test instead of an enum with a guess.
 *
 * Anything without a parseable `createdAt` sorts last rather than being
 * dropped: press-activity already treats an unparseable date as outside
 * the window, and silently discarding rows here would hide a shape change
 * that the raw probe exists to reveal.
 */
function sortNewestFirst(nodes: AnyRecord[] | undefined): AnyRecord[] | undefined {
  if (!Array.isArray(nodes)) return nodes;

  const at = (node: AnyRecord) => {
    const raw = node?.createdAt;
    if (typeof raw !== "string") return Number.NEGATIVE_INFINITY;
    const parsed = Date.parse(raw);
    return Number.isNaN(parsed) ? Number.NEGATIVE_INFINITY : parsed;
  };

  return [...nodes].sort((a, b) => at(b) - at(a));
}

/**
 * "Field 'quantity' doesn't exist on type 'LineItem'" — so what DOES?
 *
 * ── WHY THIS EXISTS ───────────────────────────────────────────────────────
 * The press query is the one place this app READS a shape it never wrote,
 * and the published schema has been wrong for this integration before. So
 * it is discovered a field at a time, and each round costs a deploy:
 *
 *   21 Sep   Argument 'sortOn' has an invalid value (CREATED_AT_DESC)
 *   25 Sep   Field 'quantity' doesn't exist on type 'LineItem'
 *
 * Both were in the logs, and both said exactly which thing was wrong and
 * nothing about what to use instead. describePrintavoSchema already answers
 * that — it is what /api/printavo-schema serves — but reaching it needs
 * ADMIN_SECRET and a person, so the loop stayed manual.
 *
 * When the error names a type, this asks the live schema for that type's
 * fields and puts them in the same log line. The next failure carries its
 * own answer.
 *
 * READ-ONLY and best effort: it runs only on a failure, only when the error
 * matches the shape below, and any problem resolving it is swallowed. A
 * diagnostic that can turn a degraded hero line into a thrown request has
 * made things worse.
 */
const FIELD_ERROR = /Field '([^']+)' doesn't exist on type '([^']+)'/;

export async function explainPrintavoFieldError(
  error: string,
  describe: typeof describePrintavoSchema = describePrintavoSchema
): Promise<string> {
  const match = FIELD_ERROR.exec(error);
  if (!match) return error;

  const [, field, typeName] = match;

  try {
    const schema = await describe([typeName]);
    const fields = schema.types?.[typeName];

    if (!Array.isArray(fields) || fields.length === 0) {
      return `${error} (could not read the fields of ${typeName})`;
    }

    return `${error} — '${typeName}' has: ${fields.join(", ")}. Pick the one that carries '${field}'.`;
  } catch {
    // The probe is a nicety; the original sentence is the finding.
    return error;
  }
}

/**
 * WHAT THE PRESS QUERY IS ALLOWED TO COST.
 *
 * ── THE SECOND ERROR, AND WHAT IT SETTLED ─────────────────────────────────
 * Once #206 replaced the missing `LineItem.quantity`, the first production
 * call answered with a different error:
 *
 *   Printavo: Query has complexity of 40962, which exceeds max complexity of 25000
 *
 * Two things follow. The field problem is FIXED, and so is the open question
 * about `sizes`: Printavo checks a query's shape before its cost, and
 * requestTryingSizeShapes only moves past the first shape on a shape
 * complaint — so this error came from `sizes { size count }`, which therefore
 * passed validation. Read-side `sizes` is a plain list.
 *
 * And the query was simply too big. Printavo charges each connection's
 * children once per item it might return, so the cost multiplies down the
 * tree. Fitted exactly to the 40962 Printavo reported:
 *
 *   lineItem       = itemNumber 1 + sizes (1 + size 1 + count 1) = 4
 *   lineItems(L)   = L x 4 + 2
 *   groups(G)      = G x lineItems + 2
 *   invoice        = id 1 + createdAt 1 + groups
 *   total(N)       = N x invoice + 2
 *
 *   40 invoices x 10 groups x 25 lines = 40 x 1024 + 2 = 40962   (Printavo: 40962)
 *
 * ── WHY GROUPS CAME DOWN, NOT INVOICES ────────────────────────────────────
 * The hero counts a WEEK of work, so the number of invoices is what decides
 * whether the figure is complete. Ten line-item groups per invoice was
 * generous; five still covers every order this app writes (one group per
 * order) with room for the shop's own. An invoice with more is undercounted,
 * which is the safe direction — lib/press-activity already prefers a smaller
 * true number to a larger doubtful one.
 *
 * The cost is COMPUTED from the page sizes rather than asserted beside them,
 * and the invoice page is clamped to what fits, so raising any of these
 * numbers cannot quietly reproduce the error above.
 */
export const PRINTAVO_MAX_COMPLEXITY = 25000;

/**
 * THE LARGEST `first:` PRINTAVO WILL ACCEPT ON ANY CONNECTION — AND THE
 * ERROR THE COMPLEXITY FIX WAS HIDING.
 *
 * With the complexity fixed (#207), the first production call answered with
 * the next thing in line:
 *
 *   Printavo: 'first' must not be greater than 25
 *
 * The press query asked for 40 invoices. The complexity cap and the page cap
 * are two different limits, and the first only showed itself because the
 * second was never reached. The number was in the repo the whole time:
 * the morning-brief routine's own prompt says "Max page size is 25
 * (`first: 25`)". Nobody had put the two together, and a cost model fitted to
 * a complexity figure said nothing about it — it happily priced 40 invoices.
 *
 * One constant now, and a test over the whole file that fails on any
 * `first:` above it, because this is the third place it was wrong (the
 * press invoices, the reconciler's line items, and the `sizes` fallback).
 */
export const PRINTAVO_MAX_PAGE = 25;

export const PRESS_PAGE = {
  invoices: PRINTAVO_MAX_PAGE,
  lineItemGroups: 5,
  lineItems: 25,
} as const;

/** Printavo's complexity for the press query at these page sizes (plain-list `sizes`). */
export function pressQueryComplexity(page: {
  invoices: number;
  lineItemGroups: number;
  lineItems: number;
}): number {
  const lineItem = 1 + (1 + 1 + 1);
  const lineItems = page.lineItems * lineItem + 2;
  const groups = page.lineItemGroups * lineItems + 2;
  const invoice = 1 + 1 + groups;
  return page.invoices * invoice + 2;
}

/** The most invoices one press query can ask for and stay under the cap. */
export function maxPressInvoices(
  page: { lineItemGroups: number; lineItems: number } = PRESS_PAGE
): number {
  const perInvoice = pressQueryComplexity({ ...page, invoices: 1 }) - 2;
  const byComplexity = Math.max(1, Math.floor((PRINTAVO_MAX_COMPLEXITY - 2) / perInvoice));
  // Two independent limits; the smaller one is the ceiling.
  return Math.min(PRINTAVO_MAX_PAGE, byComplexity);
}

/**
 * The most pages the press line will walk through.
 *
 * Four pages of 25 is 100 invoices, which is weeks of this shop's volume, and
 * each page is a Printavo call against a limit of 10 per 5 seconds. The walk
 * stops sooner than this whenever a page reaches past the 7-day window.
 */
export const PRESS_MAX_PAGES = 4;

export type InvoiceOrdering =
  /**
   * `proxy` is true when the sort is not by creation date but by something
   * that grows with it (the order's visual ID). The caller then checks the
   * page really is newest-first before trusting it.
   */
  | { ok: true; clause: string; label: string; proxy: boolean }
  | { ok: false; reason: string };

let provenOrdering: InvoiceOrdering | null = null;

/** Test seam: forget what was learned, so a case starts from cold. */
export function resetProvenInvoiceOrdering(): void {
  provenOrdering = null;
}

/** Enum member names are inlined into a query, so only identifiers pass. */
const ENUM_MEMBER = /^[A-Za-z_][A-Za-z0-9_]{0,60}$/;

/**
 * HOW TO ASK FOR THE NEWEST INVOICES FIRST — read from the live schema.
 *
 * ── WHY THIS IS DISCOVERED AND NOT WRITTEN DOWN ───────────────────────────
 * Printavo's `invoices` connection is oldest-first by default (confirmed
 * 2026-10-20: the first 25 were July-August 2021). Two attempts to get the
 * other end failed in production:
 *
 *   sortOn: CREATED_AT_DESC  ->  "invalid value (CREATED_AT_DESC). Expected type 'OrderSortField'."
 *   invoices(last: 25)       ->  "'last' is only supported when used with the 'before' parameter"
 *
 * The second one cannot work without a cursor to start from, and there is no
 * way to get one that points at the end. So the answer has to be a sort, and
 * the members of that enum are not known from this side. This asks the live
 * schema for them (names only, the same introspection /api/printavo-schema
 * serves), picks the creation-date member, and builds the ordering clause
 * from what it found. If nothing usable is there, the REASON carries the
 * real argument names and enum members into the log, so the next round
 * starts from facts instead of a guess.
 *
 * Cached per serverless instance only on success; a failure is retried on
 * the next uncached fetch (at most four an hour).
 */
export async function discoverInvoiceOrdering(
  request: <R>(query: string, variables?: AnyRecord) => Promise<R> = printavoRequest
): Promise<InvoiceOrdering> {
  if (provenOrdering) return provenOrdering;

  try {
    const schema = await request<AnyRecord>(
      `query GorillaInvoiceArgs {
         __schema {
           queryType {
             fields { name args { name type { name kind ofType { name kind ofType { name kind } } } } }
           }
         }
       }`
    );

    const fields = ((schema.__schema as AnyRecord)?.queryType as AnyRecord)?.fields;
    const invoices = (Array.isArray(fields) ? (fields as AnyRecord[]) : []).find(
      (field) => field?.name === "invoices"
    );

    if (!invoices) return { ok: false, reason: "the schema has no top-level 'invoices' field" };

    const args = Array.isArray(invoices.args) ? (invoices.args as AnyRecord[]) : [];
    const argNames = args.map((arg) => str(arg.name)).filter(Boolean);
    const sortArg = args.find((arg) => arg.name === "sortOn");
    const hasDescending = argNames.includes("sortDescending");

    if (!sortArg) {
      return { ok: false, reason: `invoices has no sortOn argument; its arguments are: ${argNames.join(", ")}` };
    }

    // Unwrap NON_NULL / LIST wrappers to the named enum type.
    let named = sortArg.type as AnyRecord | undefined;
    while (named && !named.name && named.ofType) named = named.ofType as AnyRecord;
    const enumName = str(named?.name);

    if (!/^[A-Za-z_][A-Za-z0-9_]{0,80}$/.test(enumName)) {
      return { ok: false, reason: `invoices.sortOn has no readable type; arguments: ${argNames.join(", ")}` };
    }

    const typeData = await request<AnyRecord>(
      `query GorillaSortEnum($name: String!) { __type(name: $name) { enumValues { name } } }`,
      { name: enumName }
    );

    const members = (
      ((typeData.__type as AnyRecord)?.enumValues as AnyRecord[] | undefined) || []
    )
      .map((value) => str(value?.name))
      .filter((name) => ENUM_MEMBER.test(name));

    const summary = `invoices arguments: ${argNames.join(", ")}; ${enumName} members: ${members.join(", ") || "(none)"}`;

    const created = members.filter((name) => /CREATED|CREATE_DATE|DATE_CREATED/i.test(name));
    const combined = created.find((name) => /DESC/i.test(name));

    if (combined) {
      return (provenOrdering = {
        ok: true,
        clause: `, sortOn: ${combined}`,
        label: combined,
        proxy: false,
      });
    }

    const plain = created
      .filter((name) => !/ASC/i.test(name))
      .sort((a, b) => a.length - b.length)[0];

    if (plain && hasDescending) {
      return (provenOrdering = {
        ok: true,
        clause: `, sortOn: ${plain}, sortDescending: true`,
        label: `${plain} descending`,
        proxy: false,
      });
    }

    // 2026-10-21: the live OrderSortField has NO creation-date member
    // (CUSTOMER_DUE_AT, CUSTOMER_NAME, STATUS, OWNER, TOTAL, VISUAL_ID). The
    // visual ID is the order number, which is handed out in creation order, so
    // sorting it descending is the nearest thing to newest-first. It is a
    // PROXY, so the fetch verifies the page's dates before trusting it.
    const visual = members.find((name) => /^(VISUAL_ID|ORDER_NUMBER)$/.test(name));

    if (visual && hasDescending) {
      return (provenOrdering = {
        ok: true,
        clause: `, sortOn: ${visual}, sortDescending: true`,
        label: `${visual} descending (proxy for creation order)`,
        proxy: true,
      });
    }

    return {
      ok: false,
      reason: `no creation-date sort that runs newest-first was found. ${summary}`,
    };
  } catch (error) {
    return {
      ok: false,
      reason: `could not read the schema: ${error instanceof Error ? error.message : "unknown error"}`,
    };
  }
}

/**
 * DID THIS PAGE COME BACK NEWEST-FIRST, ALLOWING FOR A FEW STRAGGLERS?
 *
 * 2026-10-23, from production: sorted by order number descending, the page's
 * dates were
 *
 *   2025-07-21 2025-12-10 2025-07-23 2025-07-22 2025-07-21 2025-07-21
 *   2025-06-12 2024-09-16 | 2026-10-22 2026-10-22 2026-10-20 2026-10-14
 *   2026-10-07 2026-10-05 2026-10-05 2026-09-29 ... 2026-09-16 2026-09-16
 *
 * Eight OLD orders carry higher order numbers than anything current (hand-
 * numbered or imported ones), and after them the page descends cleanly all
 * the way down. The first version of this check compared the first row with
 * the last and refused it, which threw away exactly the page it was written
 * to find. What matters is the trend: here 22 of 24 steps do not go up.
 *
 * So the page passes when at least three quarters of its dated steps are not
 * ascending. A page sorted the wrong way round fails by a wide margin (none
 * of its steps descend), so the tolerance costs nothing it was guarding.
 */
export function pageTrendsNewestFirst(nodes: AnyRecord[]): boolean {
  const stamps = nodes
    .map((node) => (typeof node?.createdAt === "string" ? Date.parse(node.createdAt) : NaN))
    .filter((at) => !Number.isNaN(at));

  if (stamps.length < 2) return true;

  let notAscending = 0;
  for (let i = 1; i < stamps.length; i += 1) {
    if (stamps[i] <= stamps[i - 1]) notAscending += 1;
  }

  return notAscending / (stamps.length - 1) >= 0.75;
}

/**
 * WHAT THE NEXT ROUND NEEDS WHEN THE ORDER NUMBER IS NOT CREATION ORDER.
 *
 * 2026-10-22: invoices sorted by VISUAL_ID descending came back with the first
 * row dated 2025-07-21 and the last 2026-09-15, so the order number is not a
 * proxy for creation date here (or the sort is not numeric). Rather than
 * guess again, the error carries the evidence: every row's date in the order
 * Printavo returned them, the fields an Invoice really has, and the types of
 * the `inProduction*` filters (a window on production is arguably the better
 * definition of "on the press this week" anyway). Names, dates and type names
 * only; best effort, and a failure here never hides the original error.
 */
export async function describeOrderingFailure(
  nodes: AnyRecord[],
  request: <R>(query: string, variables?: AnyRecord) => Promise<R> = printavoRequest
): Promise<string> {
  const days = nodes.map((node) => {
    const at = typeof node?.createdAt === "string" ? Date.parse(node.createdAt) : NaN;
    return Number.isNaN(at) ? "?" : new Date(at).toISOString().slice(0, 10);
  });

  const parts = [`Row dates in the order returned: ${days.join(" ")}.`];

  try {
    const typeData = await request<AnyRecord>(
      `query GorillaInvoiceFields($name: String!) { __type(name: $name) { fields { name } } }`,
      { name: "Invoice" }
    );
    const fields = (((typeData.__type as AnyRecord)?.fields as AnyRecord[]) || [])
      .map((field) => str(field?.name))
      .filter((name) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(name));

    if (fields.length) parts.push(`Invoice fields: ${fields.join(", ")}.`);
  } catch {
    parts.push("Invoice fields could not be read.");
  }

  try {
    const schema = await request<AnyRecord>(
      `query GorillaInvoiceFilterTypes {
         __schema { queryType { fields { name args { name type { name kind ofType { name kind } } } } } }
       }`
    );
    const fields = (((schema.__schema as AnyRecord)?.queryType as AnyRecord)?.fields as AnyRecord[]) || [];
    const invoices = fields.find((field) => field?.name === "invoices");
    const filters = ((invoices?.args as AnyRecord[]) || [])
      .filter((arg) => /^(inProduction|paymentStatus|query)/.test(str(arg?.name)))
      .map((arg) => {
        const type = (arg.type as AnyRecord) || {};
        const inner = (type.ofType as AnyRecord) || {};
        return `${str(arg.name)}: ${str(type.name) || str(inner.name) || str(type.kind)}`;
      });

    if (filters.length) parts.push(`Filter argument types: ${filters.join(", ")}.`);
  } catch {
    parts.push("Filter argument types could not be read.");
  }

  return parts.join(" ");
}

/**
 * THE NEWEST INVOICES, NEWEST FIRST, PAGED FORWARD UNTIL THE WINDOW IS COVERED.
 *
 * Printavo returns invoices oldest-first unless told otherwise (see
 * discoverInvoiceOrdering for the two ways of telling it that failed). With
 * a descending sort the newest 25 are page one and `after: endCursor` steps
 * toward older ones, so the walk stops as soon as a page reaches past the
 * 7-day window. UNVERIFIED against the live account at the time of writing:
 * the `PRESS ACTIVITY page:` log line says whether the page is now recent.
 */
export async function fetchRecentInvoicesForPress(
  input: { pageSize?: number; maxPages?: number } = {},
  deps: { request?: typeof printavoRequest; now?: Date } = {}
): Promise<{
  orders: AnyRecord[];
  error?: string;
  /** Why the walk ended before covering the window, when it did. */
  stoppedEarly?: string;
  /** How many pages were fetched. */
  pages: number;
  /** The raw first response, for the admin probe only. Never served publicly. */
  raw?: unknown;
}> {
  if (!isConfigured()) {
    return { orders: [], error: "Printavo is not configured.", pages: 0 };
  }

  const request = (deps.request ?? printavoRequest) as <R>(
    query: string,
    variables?: AnyRecord
  ) => Promise<R>;
  const pageSize = Math.min(
    maxPressInvoices(),
    Math.max(1, input.pageSize ?? PRESS_PAGE.invoices)
  );
  const maxPages = Math.max(1, input.maxPages ?? PRESS_MAX_PAGES);
  const windowStart = (deps.now ?? new Date()).getTime() - WINDOW_DAYS * 24 * 60 * 60 * 1000;

  const ordering = await discoverInvoiceOrdering(request);

  if (!ordering.ok) {
    // Not queried with the default order: that is the page of 2021 invoices,
    // which reads as a quiet week and is worse than saying nothing.
    return {
      orders: [],
      error: `Printavo: cannot order invoices newest-first - ${ordering.reason}`,
      pages: 0,
    };
  }

  type Page = {
    invoices?: {
      pageInfo?: { hasNextPage?: boolean; endCursor?: string | null };
      nodes?: AnyRecord[];
    };
  };

  const collected: AnyRecord[] = [];
  let after: string | null = null;
  let pages = 0;
  let raw: unknown;
  let stoppedEarly: string | undefined;

  while (pages < maxPages) {
    let data: Page;

    try {
      data = await requestTryingSizeShapes<Page>(
        (sizes) =>
          `query GorillaPressActivity($first: Int!, $after: String) {
         invoices(first: $first, after: $after${ordering.clause}) {
           pageInfo { hasNextPage endCursor }
           nodes {
             id
             createdAt
             lineItemGroups(first: ${PRESS_PAGE.lineItemGroups}) {
               nodes {
                 lineItems(first: ${PRESS_PAGE.lineItems}) {
                   nodes { itemNumber ${sizes} }
                 }
               }
             }
           }
         }
       }`,
        { first: pageSize, after },
        request
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown Printavo error.";

      // The first page failing is a failure. A later page failing is not: the
      // pages already read are still the newest invoices, and discarding them
      // would turn a rate-limit on page three into a missing hero line.
      if (pages === 0) return { orders: [], error: message, pages };

      stoppedEarly = `page ${pages + 1} failed: ${message}`;
      break;
    }

    const nodes = data.invoices?.nodes;

    if (!Array.isArray(nodes)) {
      if (pages === 0) {
        return {
          orders: [],
          error: "Printavo answered without an invoices.nodes list.",
          pages,
          raw: data,
        };
      }

      stoppedEarly = `page ${pages + 1} had no invoices.nodes list`;
      break;
    }

    // A proxy sort is only worth anything if it really put the newest first.
    // Judged on the first page, by the TREND of the dates and not by its two
    // ends: see pageTrendsNewestFirst for why a strict first-versus-last test
    // refused a perfectly good page.
    if (pages === 0 && ordering.proxy && nodes.length > 1 && !pageTrendsNewestFirst(nodes)) {
      const day = (node: AnyRecord | undefined) => {
        const at = typeof node?.createdAt === "string" ? Date.parse(node.createdAt) : NaN;
        return Number.isNaN(at) ? "?" : new Date(at).toISOString().slice(0, 10);
      };

      return {
        orders: [],
        error: `Printavo: sorting invoices by ${ordering.label} did not return newest-first (first row ${day(nodes[0])}, last row ${day(nodes[nodes.length - 1])}). ${await describeOrderingFailure(nodes, request)}`,
        pages,
        raw: data,
      };
    }

    pages += 1;
    if (pages === 1) raw = data;
    collected.push(...nodes);

    // Reached back past the window: everything older is irrelevant. With a
    // proxy sort this is judged by the LAST row (the lowest order number),
    // because a handful of old orders can sit at the top of the page (see
    // pageTrendsNewestFirst) and would otherwise look like "already past it".
    const stampOf = (node: AnyRecord | undefined) =>
      typeof node?.createdAt === "string" ? Date.parse(node.createdAt) : NaN;
    const tailAt = stampOf(nodes[nodes.length - 1]);
    const oldest = nodes.reduce((least, node) => {
      const at = stampOf(node);
      return Number.isNaN(at) ? least : Math.min(least, at);
    }, Number.POSITIVE_INFINITY);
    const reach = ordering.proxy && !Number.isNaN(tailAt) ? tailAt : oldest;

    if (reach < windowStart) break;

    const info = data.invoices?.pageInfo;
    const cursor = info?.endCursor;

    // Nothing older to read.
    if (!info?.hasNextPage || !cursor) break;

    if (pages >= maxPages) {
      stoppedEarly = `read ${maxPages} page${maxPages === 1 ? "" : "s"} and the ${WINDOW_DAYS}-day window may reach further back`;
      break;
    }

    after = cursor;
  }

  // Flatten the two connections into the shape press-activity expects. A
  // node missing either connection contributes nothing rather than throwing.
  //
  // `quantity` is SYNTHESISED here, from the sizes the shop itself wrote,
  // because a read LineItem has no such field. Doing it at this seam keeps
  // lib/press-activity — which is where the honesty rules live and where
  // they are tested — reading exactly the field it always has.
  const orders = (sortNewestFirst(collected) ?? []).map((node) => ({
    createdAt: node.createdAt,
    lineItems: (((node.lineItemGroups as AnyRecord)?.nodes as AnyRecord[]) || [])
      .flatMap((group) => ((group?.lineItems as AnyRecord)?.nodes as AnyRecord[]) || [])
      .map((row) => ({
        itemNumber: row?.itemNumber,
        quantity: lineItemPieces(row),
      })),
  }));

  return { orders, pages, ...(stoppedEarly ? { stoppedEarly } : {}), raw };
}
