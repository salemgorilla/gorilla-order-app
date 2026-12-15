/**
 * SHOP ORDERS — the shop's own record of a non-garment order.
 *
 * Gabe, 2026-12-15: "switch things to stripe, and then just have a production
 * page for me to check and access print files and pdf invoices that sync with
 * quickbooks", then "all orders besides garment ... can go to stripe or
 * quickbooks payments". Garments stay on Printavo.
 *
 * This file is the record those orders are kept as: who ordered, what, the
 * lines and totals an invoice is printed from, the print files, and where the
 * job stands. It is PURE — no storage, no network — so every figure on the
 * production page and the PDF invoice can be tested against a literal.
 *
 * ── THE LINES COME FROM THE PRINTAVO PLAN, ON PURPOSE ─────────────────────
 * buildPrintavoQuotePlan() is the one mapping from a submitted order to
 * billable lines (goods, fees, shipping, tax rate) and it is reconciled
 * against real Printavo invoices to the cent. A second mapping written here
 * would drift from it the first time a fee was added. So the record is built
 * FROM a plan, and an invoice printed from this record shows the same lines
 * and the same total Printavo bills today.
 *
 * ── PAYMENT IS NOT DECIDED HERE ───────────────────────────────────────────
 * Which processor takes the money (QuickBooks Payments or Stripe) is Gabe's
 * call and still open. `payment` records what happened, whoever did it; until
 * a checkout exists on this app, orders are billed by the Printavo link and
 * the record says so rather than claiming "unpaid".
 */

import type { ArtworkLink, PrintavoQuotePlan } from "./printavo";

/** Flows that leave Printavo. Apparel is not one of them. */
export const SHOP_ORDER_FLOWS = [
  "paper",
  "stickers",
  "signs",
  "banners",
  "posters",
] as const;

export type ShopOrderFlow = (typeof SHOP_ORDER_FLOWS)[number];

export function isShopOrderFlow(flow: string): flow is ShopOrderFlow {
  return (SHOP_ORDER_FLOWS as readonly string[]).includes(flow);
}

/**
 * Where the job is. Moved by hand on the production page; the first two are
 * also set by payment.
 */
export const SHOP_ORDER_STATUSES = [
  { id: "awaiting-payment", label: "Awaiting payment" },
  { id: "paid", label: "Paid" },
  { id: "ordered-from-supplier", label: "Ordered from 4over" },
  { id: "in-production", label: "In production" },
  { id: "ready", label: "Ready for pickup" },
  { id: "shipped", label: "Shipped" },
  { id: "done", label: "Done" },
] as const;

export type ShopOrderStatus = (typeof SHOP_ORDER_STATUSES)[number]["id"];

export function isShopOrderStatus(value: unknown): value is ShopOrderStatus {
  return SHOP_ORDER_STATUSES.some((status) => status.id === value);
}

export function statusLabel(status: ShopOrderStatus): string {
  return SHOP_ORDER_STATUSES.find((entry) => entry.id === status)?.label ?? status;
}

export type ShopOrderLine = {
  /** First line is the title; any further lines are the spec. */
  description: string;
  itemNumber: string;
  quantity: number;
  /** Per unit for goods, the whole charge for fees and shipping. */
  unitPrice: number;
  /** quantity x unitPrice, rounded to the cent. What the invoice adds up. */
  amount: number;
  taxed: boolean;
  kind: "goods" | "fee" | "shipping";
};

export type ShopOrderFile = {
  design: number;
  label: string;
  name: string;
  url: string;
};

export type ShopOrderPayment = {
  provider: "printavo" | "quickbooks" | "stripe";
  /** The processor's id for the charge or invoice. Never a card number. */
  reference: string;
  /** A page the shop can open to see it, when the processor has one. */
  url: string;
  /** Null when this app cannot see whether it was paid (Printavo links). */
  paidAt: string | null;
  amount: number | null;
};

export type ShopOrderRecord = {
  version: 1;
  /** The quote number the customer was given (GS-...). */
  id: string;
  createdAt: string;
  flow: ShopOrderFlow;
  status: ShopOrderStatus;
  statusChangedAt: string;
  source: string;
  customer: {
    name: string;
    company: string;
    email: string;
    phone: string;
  };
  delivery: {
    method: "Pickup" | "Ship";
    zip: string;
    /** Paper only: ground / 2day / nextday. */
    shipMethod: string;
    needBy: string;
  };
  lines: ShopOrderLine[];
  totals: {
    subtotal: number;
    taxableSubtotal: number;
    taxRatePercent: number | null;
    tax: number;
    total: number;
  };
  files: ShopOrderFile[];
  /** What to order from the trade supplier (4over), for paper. */
  supplierSpec: string;
  customerNotes: string;
  payment: ShopOrderPayment | null;
};

const round2 = (value: number) => Math.round(value * 100) / 100;

const text = (value: unknown, max = 500) =>
  (typeof value === "string" ? value : value == null ? "" : String(value))
    .trim()
    .slice(0, max);

/**
 * The invoice lines, in the order an invoice reads: goods, fees, shipping.
 *
 * Tax follows the plan: goods are taxed when the quote is (MA 6.25% on
 * everything but apparel), fees carry their own flag (labour is untaxed, Gabe
 * 2026-09-04), and separately stated shipping never is.
 */
export function linesFromPlan(plan: PrintavoQuotePlan): ShopOrderLine[] {
  const taxedQuote = plan.salesTaxRate !== null;

  const goods: ShopOrderLine[] = plan.lineItems.map((line) => ({
    description: line.description,
    itemNumber: line.itemNumber,
    quantity: line.quantity,
    unitPrice: line.price,
    amount: round2(line.price * line.quantity),
    taxed: taxedQuote,
    kind: "goods",
  }));

  const fees: ShopOrderLine[] = plan.feeLineItems
    .filter((fee) => fee.price !== 0)
    .map((fee) => ({
      description: fee.description,
      itemNumber: fee.itemNumber,
      quantity: 1,
      unitPrice: fee.price,
      amount: round2(fee.price),
      taxed: fee.taxed && taxedQuote,
      kind: "fee",
    }));

  const shipping: ShopOrderLine[] = plan.shippingLineItem
    ? [
        {
          description: plan.shippingLineItem.description,
          itemNumber: plan.shippingLineItem.itemNumber,
          quantity: 1,
          unitPrice: plan.shippingLineItem.price,
          amount: round2(plan.shippingLineItem.price),
          taxed: false,
          kind: "shipping",
        },
      ]
    : [];

  return [...goods, ...fees, ...shipping];
}

export function totalsFor(
  lines: ShopOrderLine[],
  taxRatePercent: number | null
): ShopOrderRecord["totals"] {
  const subtotal = round2(lines.reduce((sum, line) => sum + line.amount, 0));
  const taxableSubtotal = round2(
    lines.filter((line) => line.taxed).reduce((sum, line) => sum + line.amount, 0)
  );
  const tax =
    taxRatePercent === null ? 0 : round2(taxableSubtotal * (taxRatePercent / 100));

  return {
    subtotal,
    taxableSubtotal,
    taxRatePercent,
    tax,
    total: round2(subtotal + tax),
  };
}

export function buildShopOrderRecord(input: {
  quoteNumber: string;
  receivedAt: string;
  flow: ShopOrderFlow;
  order: Record<string, unknown>;
  plan: PrintavoQuotePlan;
  artworkLinks: ArtworkLink[];
  source: string;
  supplierSpec?: string;
  payment?: ShopOrderPayment | null;
}): ShopOrderRecord {
  const customer = (input.order.customer ?? {}) as Record<string, unknown>;
  const production = (input.order.production ?? {}) as Record<string, unknown>;
  const product = (input.order.product ?? {}) as Record<string, unknown>;
  const lines = linesFromPlan(input.plan);
  const shipped = text(production.deliveryMethod) === "Ship";

  return {
    version: 1,
    id: input.quoteNumber,
    createdAt: input.receivedAt,
    flow: input.flow,
    status: "awaiting-payment",
    statusChangedAt: input.receivedAt,
    source: text(input.source, 200),
    customer: {
      name: text(customer.customerName, 200),
      company: text(customer.company, 200),
      email: text(customer.email, 320),
      phone: text(customer.phone, 60),
    },
    delivery: {
      method: shipped ? "Ship" : "Pickup",
      zip: shipped ? text(production.shipZip, 10) : "",
      shipMethod: shipped ? text(product.shipMethod ?? production.shipMethod, 20) : "",
      needBy: text(production.needBy, 20),
    },
    lines,
    totals: totalsFor(lines, input.plan.salesTaxRate),
    files: input.artworkLinks.map((link) => ({
      design: link.design,
      label: link.side ?? (input.artworkLinks.length > 1 ? `Design ${link.design}` : "Print file"),
      name: text(link.name, 200) || "artwork",
      url: link.url,
    })),
    supplierSpec: text(input.supplierSpec, 1000),
    customerNotes: text(customer.notes, 4000),
    payment: input.payment ?? null,
  };
}

/** A status change, stamped. Returns a new record; the old one is untouched. */
export function withStatus(
  record: ShopOrderRecord,
  status: ShopOrderStatus,
  at: string
): ShopOrderRecord {
  return { ...record, status, statusChangedAt: at };
}

/** Newest first: what the production page lists. */
export function sortNewestFirst(records: ShopOrderRecord[]): ShopOrderRecord[] {
  return [...records].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Parses a stored record, refusing anything that is not one. */
export function parseShopOrderRecord(raw: string): ShopOrderRecord | null {
  try {
    const value = JSON.parse(raw) as Partial<ShopOrderRecord>;
    if (
      value &&
      value.version === 1 &&
      typeof value.id === "string" &&
      Array.isArray(value.lines) &&
      value.totals &&
      isShopOrderStatus(value.status)
    ) {
      return value as ShopOrderRecord;
    }
  } catch {
    // Not JSON: not a record.
  }
  return null;
}

/** Quote numbers only: GS-YYYYMMDD-XXXXXXXX. Anything else is not a path. */
export function isOrderId(value: unknown): value is string {
  return typeof value === "string" && /^GS-\d{8}-[A-Z0-9]{4,12}$/.test(value);
}

export const formatMoney = (value: number) =>
  `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
