import { NextResponse } from "next/server";

import { renderInvoicePdf } from "../../../../../../lib/invoice-pdf";
import { hasProductionSession } from "../../../../../../lib/production-guard";
import { productionStore } from "../../../../../../lib/production-store";
import { isOrderId } from "../../../../../../lib/shop-orders";

export const dynamic = "force-dynamic";

/** The order's PDF invoice, for staff only. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await hasProductionSession())) {
    return NextResponse.json({ ok: false, message: "Sign in first." }, { status: 401 });
  }

  const { id } = await context.params;
  if (!isOrderId(id)) {
    return NextResponse.json({ ok: false, message: "Not an order number." }, { status: 400 });
  }

  const source = productionStore();
  if (!source) {
    return NextResponse.json({ ok: false, message: "No order store is set up." }, { status: 503 });
  }

  const record = await source.store.read(id);
  if (!record) {
    return NextResponse.json({ ok: false, message: "No such order." }, { status: 404 });
  }

  const pdf = await renderInvoicePdf(record);

  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="Invoice-${record.id}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
