/**
 * The receipt at the end of a kiosk order: on the counter kiosk and the Pro
 * Desk alike.
 *
 * Gabe, 2026-12-07: "once the person pays, they can send a receipt to their
 * email, or I can print one out in the office? or they can get no receipt."
 * And: "I would like both of these things to be implemented to the kiosk
 * version and the Pro Desk."
 *
 * ── HOW THE KIOSK KNOWS THEY PAID ─────────────────────────────────────────
 * It doesn't see the card. The payment happens on Printavo's own page, so the
 * register asks Printavo (readOrderPayment) every few seconds, and Printavo's
 * amount still owed is the only authority. A figure from this app never
 * decides that something was paid.
 *
 * ── WHERE THE EMAIL GOES ──────────────────────────────────────────────────
 * Only to the email on the Printavo order: the one the customer gave when
 * they wrote the order up. Never to an address typed at the counter, so this
 * public route cannot be used to mail anyone else. Only once per order (per
 * server instance), and only once Printavo shows money paid. The browser is
 * shown the address masked, never in full.
 * ──────────────────────────────────────────────────────────────────────────
 */

import type { OrderPayment } from "./printavo";
import type { QuoteEmailResult } from "./email";

export const RECEIPT_POLL_MS = 5_000;
/** How long the register keeps asking before it offers "check again". */
export const RECEIPT_POLL_FOR_MS = 20 * 60_000;

const QUOTE_ID = /^[A-Za-z0-9_-]{1,40}$/;

export function maskEmail(email: string) {
  const [user, domain] = String(email || "").split("@");
  if (!user || !domain) return "";
  return `${user[0]}${"*".repeat(Math.max(2, Math.min(6, user.length - 1)))}@${domain}`;
}

export function money(value: number | undefined) {
  return `$${(value ?? 0).toFixed(2)}`;
}

/** What the browser is told. No full email address, ever. */
export type ReceiptStatus = {
  ok: boolean;
  message?: string;
  paidInFull?: boolean;
  paidSome?: boolean;
  visualId?: string;
  nickname?: string;
  total?: number;
  amountPaid?: number;
  amountOutstanding?: number;
  /** Masked, for the "Email my receipt" button. Empty when the order has none. */
  emailHint?: string;
};

export function toReceiptStatus(order: OrderPayment): ReceiptStatus {
  if (!order.ok) return { ok: false, message: order.error };
  return {
    ok: true,
    paidInFull: Boolean(order.paidInFull),
    paidSome: Boolean(order.paidSome),
    visualId: order.visualId,
    nickname: order.nickname,
    total: order.total,
    amountPaid: order.amountPaid,
    amountOutstanding: order.amountOutstanding,
    emailHint: maskEmail(order.contactEmail || ""),
  };
}

export function buildReceiptEmail(order: OrderPayment, quoteNumber: string, date: Date) {
  const name = (order.contactName || "").split(" ")[0];
  const lines = [
    name ? `Hi ${name},` : "Hi,",
    "",
    "Thanks for your order at Gorilla Printing. Here's your receipt.",
    "",
    `Order: ${quoteNumber}${order.visualId ? ` (Printavo #${order.visualId})` : ""}`,
    ...(order.nickname ? [`Job: ${order.nickname}`] : []),
    `Date: ${date.toLocaleDateString("en-US", { timeZone: "America/New_York" })}`,
    `Total: ${money(order.total)}`,
    `Paid: ${money(order.amountPaid)}`,
    ...(order.amountOutstanding && order.amountOutstanding >= 0.005
      ? [`Balance due: ${money(order.amountOutstanding)}`]
      : []),
    "",
    "Gorilla Printing, 47 Canal Street, Salem, MA",
    "(978) 745-7755",
  ];
  const text = lines.join("\n");
  const html = lines
    .map((line) => (line ? `<p style="margin:0 0 6px">${escape(line)}</p>` : "<br>"))
    .join("");
  return { subject: `Your Gorilla Printing receipt, ${quoteNumber}`, text, html };
}

function escape(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export type ReceiptDeps = {
  readOrder: (quoteId: string) => Promise<OrderPayment>;
  send: (input: { to: string; subject: string; text: string; html: string }) => Promise<QuoteEmailResult>;
  now?: () => Date;
};

const emailed = new Set<string>();
const hits = new Map<string, { start: number; count: number }>();
const HITS_PER_MINUTE = 40;

export function resetReceiptStateForTests() {
  emailed.clear();
  hits.clear();
}

function allow(client: string, now: number) {
  const record = hits.get(client);
  if (!record || now - record.start > 60_000) {
    hits.set(client, { start: now, count: 1 });
    return true;
  }
  record.count += 1;
  return record.count <= HITS_PER_MINUTE;
}

/**
 * POST /api/kiosk-receipt body: { action: "status" | "email", quoteId, quoteNumber }.
 * Returns an HTTP status and a JSON body.
 */
export async function handleReceiptRequest(
  body: Record<string, unknown>,
  client: string,
  deps: ReceiptDeps
): Promise<{ status: number; body: ReceiptStatus & { sentTo?: string } }> {
  const now = deps.now?.() ?? new Date();
  if (!allow(client, now.getTime())) {
    return { status: 429, body: { ok: false, message: "Too many checks. Wait a minute." } };
  }

  const quoteId = String(body.quoteId ?? "");
  const quoteNumber = String(body.quoteNumber ?? "").slice(0, 40);
  if (!QUOTE_ID.test(quoteId)) {
    return { status: 400, body: { ok: false, message: "No order to check." } };
  }

  const order = await deps.readOrder(quoteId);
  const status = toReceiptStatus(order);
  if (!order.ok) return { status: 502, body: status };

  if (body.action !== "email") return { status: 200, body: status };

  if (!order.paidInFull && !order.paidSome) {
    return { status: 409, body: { ...status, ok: false, message: "Printavo doesn't show a payment yet." } };
  }
  if (!order.contactEmail) {
    return { status: 409, body: { ...status, ok: false, message: "There's no email on this order." } };
  }
  if (emailed.has(quoteId)) {
    return { status: 200, body: { ...status, sentTo: status.emailHint, message: "Already sent." } };
  }

  const mail = buildReceiptEmail(order, quoteNumber || `#${order.visualId || quoteId}`, now);
  const result = await deps.send({ to: order.contactEmail, ...mail });

  if (!result.sent) {
    return {
      status: 502,
      body: {
        ...status,
        ok: false,
        message: result.skipped
          ? "Email isn't set up for this app, so the receipt wasn't sent. Print one instead."
          : "The receipt email didn't send. Print one instead.",
      },
    };
  }

  emailed.add(quoteId);
  return { status: 200, body: { ...status, sentTo: status.emailHint } };
}
