import { NextResponse } from "next/server";

import { hasProductionSession } from "../../../../../../lib/production-guard";
import { productionStore } from "../../../../../../lib/production-store";
import { isOrderId, isShopOrderStatus, withStatus } from "../../../../../../lib/shop-orders";

export const dynamic = "force-dynamic";

/**
 * Move an order along (Ordered from 4over, In production, Shipped...).
 *
 * "Paid" can be set by hand here because, until a checkout exists on this
 * app, payment happens on a Printavo link this app cannot see. It moves a
 * label on the shop's own list; it charges and refunds nothing.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await hasProductionSession())) {
    return NextResponse.json({ ok: false, message: "Sign in first." }, { status: 401 });
  }

  const { id } = await context.params;
  let status: unknown;
  try {
    status = ((await request.json()) as { status?: unknown }).status;
  } catch {
    status = undefined;
  }

  if (!isOrderId(id) || !isShopOrderStatus(status)) {
    return NextResponse.json({ ok: false, message: "Bad order or status." }, { status: 400 });
  }

  const source = productionStore();
  if (!source) {
    return NextResponse.json({ ok: false, message: "No order store is set up." }, { status: 503 });
  }

  const store = source.store;
  const record = await store.read(id);
  if (!record) {
    return NextResponse.json({ ok: false, message: "No such order." }, { status: 404 });
  }

  await store.save(withStatus(record, status, new Date().toISOString()));
  return NextResponse.json({ ok: true });
}
