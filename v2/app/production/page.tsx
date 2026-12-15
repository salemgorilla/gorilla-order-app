import type { Metadata } from "next";

import ProductionLogin from "../../components/production/ProductionLogin";
import SignOut from "../../components/production/SignOut";
import StatusPicker from "../../components/production/StatusPicker";
import { hasProductionSession } from "../../lib/production-guard";
import { productionStore } from "../../lib/production-store";
import { formatMoney, type ShopOrderRecord } from "../../lib/shop-orders";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Production · Gorilla Salem",
  robots: { index: false, follow: false },
};

/**
 * THE PRODUCTION PAGE (Gabe, 2026-12-15): one staff-only screen for every
 * non-garment order — who ordered, what to print or order from 4over, the
 * print files, the PDF invoice, and where the job stands.
 *
 * Signed in with ADMIN_SECRET (lib/production-session.ts). Orders are read
 * from the private order store (lib/shop-order-store.ts); without it the page
 * says so instead of showing an empty list that looks like a quiet day.
 */
export default async function ProductionPage() {
  if (!(await hasProductionSession())) {
    return (
      <main className="min-h-screen bg-[var(--background)] p-4">
        <ProductionLogin />
      </main>
    );
  }

  const source = productionStore();
  const configured = source !== null;
  let orders: ShopOrderRecord[] = [];
  let loadError = "";

  if (source) {
    try {
      orders = await source.store.list(100);
    } catch (error) {
      loadError = error instanceof Error ? error.message : String(error);
    }
  }

  return (
    <main className="min-h-screen bg-[var(--background)] p-4 md:p-8">
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-4">
        <div>
          <p className="eyebrow">Staff only</p>
          <h1 className="text-lede font-bold text-[var(--ink-black)]">Production</h1>
          <p className="text-fine text-[var(--ink-muted)]">
            Paper, stickers, signs, banners and posters{source?.source === "stripe" ? ", paid by card" : ""}. Newest first.
          </p>
        </div>
        <SignOut />
      </header>

      <section className="mx-auto mt-6 max-w-5xl">
        {!configured ? (
          <p className="bg-[var(--surface-warn)] p-4 text-fine font-bold text-[var(--ink-warn)]">
            No orders can show here yet. Paid orders appear once the Stripe keys
            (STRIPE_SECRET_KEY and NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY) are set in Vercel.
          </p>
        ) : loadError ? (
          <p role="alert" className="bg-[var(--surface-warn)] p-4 text-fine font-bold text-[var(--ink-warn)]">
            Couldn&apos;t load orders: {loadError}
          </p>
        ) : orders.length === 0 ? (
          <p className="border border-[var(--rule)] bg-[var(--paper)] p-4 text-fine text-[var(--ink-muted)]">
            No orders yet.
          </p>
        ) : (
          <ul className="space-y-3">
            {orders.map((order) => (
              <OrderCard key={order.id} order={order} />
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

function OrderCard({ order }: { order: ShopOrderRecord }) {
  const who = [order.customer.name, order.customer.company].filter(Boolean).join(" · ");
  const firstLine = order.lines.find((line) => line.kind === "goods");
  const headline = firstLine
    ? `${firstLine.quantity} × ${firstLine.description.split("\n")[0]}`
    : order.flow;

  return (
    <li className="border border-[var(--rule)] bg-[var(--paper)]">
      <details>
        <summary className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 p-4">
          <span className="spec text-fine font-bold text-[var(--ink-black)]">{order.id}</span>
          <span className="text-body font-bold text-[var(--ink-black)]">{headline}</span>
          <span className="text-fine text-[var(--ink-muted)]">{who}</span>
          <span className="ml-auto text-body font-bold text-[var(--ink-black)]">
            {formatMoney(order.totals.total)}
          </span>
        </summary>

        <div className="grid gap-6 border-t border-[var(--rule)] p-4 md:grid-cols-2">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <StatusPicker id={order.id} status={order.status} />
              <a
                href={`/api/production/orders/${encodeURIComponent(order.id)}/invoice`}
                target="_blank"
                rel="noopener"
                className="border border-[var(--rule)] px-3 py-2 text-fine font-bold text-[var(--ink-black)] hover:border-[var(--ink-black)]"
              >
                PDF invoice
              </a>
            </div>

            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-fine">
              <dt className="font-semibold text-[var(--ink-muted)]">Received</dt>
              <dd>{order.createdAt.replace("T", " ").slice(0, 16)} UTC</dd>
              <dt className="font-semibold text-[var(--ink-muted)]">Customer</dt>
              <dd>{who || "—"}</dd>
              <dt className="font-semibold text-[var(--ink-muted)]">Email</dt>
              <dd>{order.customer.email ? <a href={`mailto:${order.customer.email}`}>{order.customer.email}</a> : "—"}</dd>
              <dt className="font-semibold text-[var(--ink-muted)]">Phone</dt>
              <dd>{order.customer.phone || "—"}</dd>
              <dt className="font-semibold text-[var(--ink-muted)]">Delivery</dt>
              <dd>
                {order.delivery.method === "Ship"
                  ? `Ship to ${order.delivery.zip}${order.delivery.shipMethod ? `, ${order.delivery.shipMethod}` : ""}`
                  : "Pickup in Salem"}
                {order.delivery.needBy ? ` · needed by ${order.delivery.needBy}` : ""}
              </dd>
              <dt className="font-semibold text-[var(--ink-muted)]">Payment</dt>
              <dd>{describePayment(order)}</dd>
              <dt className="font-semibold text-[var(--ink-muted)]">From</dt>
              <dd>{order.source}</dd>
            </dl>

            {order.supplierSpec ? (
              <div className="bg-[var(--surface-ok)] p-3 text-fine">
                <p className="font-bold text-[var(--ink-black)]">Order from 4over</p>
                <p className="mt-1">{order.supplierSpec}</p>
              </div>
            ) : null}

            {order.customerNotes ? (
              <div className="text-fine">
                <p className="font-semibold text-[var(--ink-muted)]">Customer notes</p>
                <p className="mt-1 whitespace-pre-wrap">{order.customerNotes}</p>
              </div>
            ) : null}
          </div>

          <div className="space-y-4">
            <div>
              <p className="text-fine font-semibold text-[var(--ink-muted)]">Print files</p>
              {order.files.length ? (
                <ul className="mt-1 space-y-1 text-fine">
                  {order.files.map((file) => (
                    <li key={`${file.design}-${file.url}`}>
                      <a href={file.url} download={file.name} target="_blank" rel="noopener" className="font-bold underline">
                        {file.label}: {file.name}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-fine text-[var(--ink-warn)]">
                  No stored file. Check the shop email for an attachment.
                </p>
              )}
            </div>

            <table className="w-full text-fine">
              <tbody>
                {order.lines.map((line, index) => (
                  <tr key={index} className="border-b border-[var(--rule-faint)] align-top">
                    <td className="py-1 pr-2 whitespace-pre-wrap">{line.description}</td>
                    <td className="py-1 pr-2 text-right">{line.quantity}</td>
                    <td className="py-1 text-right">{formatMoney(line.amount)}</td>
                  </tr>
                ))}
                {order.totals.taxRatePercent !== null ? (
                  <tr>
                    <td className="py-1 pr-2" colSpan={2}>MA sales tax ({order.totals.taxRatePercent}%)</td>
                    <td className="py-1 text-right">{formatMoney(order.totals.tax)}</td>
                  </tr>
                ) : null}
                <tr className="font-bold">
                  <td className="py-1 pr-2" colSpan={2}>Total</td>
                  <td className="py-1 text-right">{formatMoney(order.totals.total)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </details>
    </li>
  );
}

function describePayment(order: ShopOrderRecord) {
  const payment = order.payment;
  if (!payment) return "Not paid yet";

  const provider =
    payment.provider === "printavo" ? "Printavo link" : payment.provider === "quickbooks" ? "QuickBooks" : "Stripe";

  if (payment.paidAt) {
    return `Paid ${payment.amount !== null ? formatMoney(payment.amount) : ""} by ${provider} on ${payment.paidAt.slice(0, 10)}`;
  }

  return (
    <>
      Billed by {provider}; this page can&apos;t see whether it&apos;s paid.{" "}
      {payment.url ? (
        <a href={payment.url} target="_blank" rel="noopener" className="underline">
          Open it
        </a>
      ) : null}
    </>
  );
}
