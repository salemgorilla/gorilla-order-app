import { NextResponse } from "next/server";

import {
  approveQuoteAsInvoice,
  findStatusIdByName,
  readQuoteForApproval,
} from "../../../lib/printavo";
import {
  clearFailures,
  clientAddress,
  constantTimeEquals,
  rateLimit,
  recordFailure,
} from "../kiosk-auth/route";

/**
 * POST /api/kiosk-invoice — the Pro Desk's price check and approval.
 *
 * Gabe, 2026-12-07: "I need the end result to be an invoice they can pay, not
 * a quote. I will be approving the cost, so I won't proceed unless its
 * pricing is right."
 *
 *   { action: "read",    quoteId, pin }  Printavo's own total. Reads only.
 *   { action: "approve", quoteId, pin }  Moves the order to the invoice
 *                                         status, so the pay code can show.
 *
 * ── WHY A SEPARATE PIN ────────────────────────────────────────────────────
 * The staff PIN (KIOSK_PIN) is a lock on an internal door and was built on
 * the promise that staff mode takes no money (app/api/kiosk-auth). Turning a
 * quote into a payable invoice is the money decision, and Gabe said it is his.
 * So it has its own secret, KIOSK_APPROVER_PIN, checked on the server on
 * every call, behind the same per-address guess limit as the staff PIN.
 *
 * Where it moves to: the status named "Invoice" (Gabe, 2026-12-07: "it's
 * just invoice"), looked up by name, or PRINTAVO_INVOICE_STATUS_ID if set.
 *
 * Fails closed: with KIOSK_APPROVER_PIN unset the route answers 503; with no
 * single status of that name, approval answers 502 and nothing moves. Nothing
 * is emailed and no payment request is raised either way.
 */

const QUOTE_ID = /^[A-Za-z0-9_-]{1,40}$/;

export async function POST(request: Request) {
  const expected = (process.env.KIOSK_APPROVER_PIN || "").trim();

  if (!expected) {
    return NextResponse.json(
      {
        ok: false,
        reason: "not-configured",
        message: "Invoice approval is not set up yet. Missing in Vercel: KIOSK_APPROVER_PIN.",
      },
      { status: 503 }
    );
  }

  // Counted apart from the staff door, so a mistyped approval PIN never
  // locks staff out of the Pro Desk itself.
  const client = `approve:${clientAddress(request)}`;
  const now = Date.now();
  const limit = rateLimit(client, now);

  if (!limit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        reason: "too-many-attempts",
        message: `Too many tries. Wait ${limit.retryAfterSeconds} seconds and try again.`,
      },
      { status: 429, headers: { "retry-after": String(limit.retryAfterSeconds) } }
    );
  }

  let body: Record<string, unknown> = {};
  try {
    body = await request.json();
  } catch {
    // Treated as an empty body: no PIN, so a failed attempt below.
  }

  const pin = String(body.pin ?? "");
  const action = body.action === "approve" ? "approve" : "read";
  const quoteId = String(body.quoteId ?? "");

  await new Promise((resolve) => setTimeout(resolve, 400));

  if (!constantTimeEquals(pin, expected)) {
    recordFailure(client, now);
    return NextResponse.json(
      { ok: false, reason: "wrong-pin", message: "That approval PIN didn't work." },
      { status: 401 }
    );
  }

  clearFailures(client);

  if (!QUOTE_ID.test(quoteId)) {
    return NextResponse.json(
      { ok: false, reason: "bad-quote", message: "No Printavo quote to approve." },
      { status: 400 }
    );
  }

  const statusName = (process.env.PRINTAVO_INVOICE_STATUS || "Invoice").trim();
  const resolveStatus = async (): Promise<{
    ok: boolean;
    id?: string;
    name?: string;
    error?: string;
  }> => {
    const id = (process.env.PRINTAVO_INVOICE_STATUS_ID || "").trim();
    return id ? { ok: true, id, name: statusName } : findStatusIdByName(statusName);
  };

  if (action === "read") {
    const quote = await readQuoteForApproval(quoteId);
    return NextResponse.json(
      quote.ok ? { ...quote, invoiceStatus: statusName } : { ...quote, message: quote.error },
      { status: quote.ok ? 200 : 502 }
    );
  }

  const status = await resolveStatus();
  if (!status.ok || !status.id) {
    console.log(`KIOSK INVOICE APPROVAL FAILED for Printavo quote ${quoteId}: ${status.error}`);
    return NextResponse.json(
      { ok: false, reason: "no-status", message: status.error },
      { status: 502 }
    );
  }

  const result = await approveQuoteAsInvoice({ quoteId, statusId: status.id });

  console.log(
    result.ok
      ? `KIOSK INVOICE APPROVED for Printavo quote ${quoteId}: now ${result.status || status.name}.`
      : `KIOSK INVOICE APPROVAL FAILED for Printavo quote ${quoteId}: ${result.error}`
  );

  return NextResponse.json(
    result.ok ? result : { ...result, message: result.error },
    { status: result.ok ? 200 : 502 }
  );
}
