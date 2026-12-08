import { NextResponse } from "next/server";

import { readOrderPayment } from "../../../lib/printavo";
import { sendCustomerEmail } from "../../../lib/email";
import { handleReceiptRequest } from "../../../lib/kiosk-receipt";
import { clientAddress } from "../kiosk-auth/route";

/**
 * POST /api/kiosk-receipt: has the counter customer paid, and email their
 * receipt. lib/kiosk-receipt.ts holds the rules: Printavo decides "paid",
 * and the email only ever goes to the address on the Printavo order.
 */
export async function POST(request: Request) {
  let body: Record<string, unknown> = {};
  try {
    body = await request.json();
  } catch {
    // Empty body: answered as "no order to check".
  }

  const result = await handleReceiptRequest(body, `receipt:${clientAddress(request)}`, {
    readOrder: (quoteId) => readOrderPayment(quoteId),
    send: (mail) => sendCustomerEmail(mail),
  });

  if (body.action === "email") {
    console.log(
      result.body.sentTo
        ? `KIOSK RECEIPT EMAILED for Printavo order ${String(body.quoteId)} to ${result.body.sentTo}.`
        : `KIOSK RECEIPT NOT EMAILED for Printavo order ${String(body.quoteId)}: ${result.body.message}`
    );
  }

  return NextResponse.json(result.body, { status: result.status });
}
