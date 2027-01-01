import { SALES_TAX, getStickerTotals } from "../../lib/tax";
import type { Order } from "../../types/order";

interface Props {
  /**
   * Typed. This was `any`, which is why it went on compiling against
   * `order.product` after that field stopped existing — it would have failed
   * at runtime instead, in front of a customer.
   */
  order: Order;
}

export default function OrderSummary({ order }: Props) {
  const designs = order.items.length;
  const totalStickers = order.items.reduce(
    (sum, item) => sum + Math.max(0, item.quantity),
    0
  );
  // Several designs rarely share one size, so the row names the cart rather
  // than picking one design's size and presenting it as the order's.
  const sizeLabel =
    designs > 1 ? `${designs} designs` : order.items[0].size;

  const uploadedCount = order.items.filter((item) => item.artwork.file).length;

  /**
   * Estimated tax and the tax-inclusive total, from the one derivation in
   * lib/tax. Four surfaces show this figure — the sticky bar, the review card,
   * this summary and the confirmation screen — and they must not be able to
   * disagree, which is why none of them does the arithmetic itself.
   */
  const { estimatedTax, estimatedTotal } = getStickerTotals(order.pricing);

  return (
    <div className=" border-2 border-[var(--ink-black)] bg-[var(--paper)] p-8">
      <p className="eyebrow">
        Review
      </p>

      <h2 className="mt-2 text-head font-bold tracking-display">
        Quote summary
      </h2>

      <div className="mt-8 space-y-4">

        <SummaryRow label="Product" value={order.items[0].type} />

        <SummaryRow
          label="Quantity"
          value={totalStickers.toLocaleString()}
        />

        <SummaryRow
          label="Size"
          value={sizeLabel}
        />

        <SummaryRow
          label="Material"
          value={order.items[0].material}
        />

        <SummaryRow
          label="Finish"
          value={order.items[0].finish}
        />

        <SummaryRow
          label="Need by"
          value={order.production.needBy || "Not entered"}
        />

        <SummaryRow
          label="Delivery"
          value={
            order.production.deliveryMethod === "Ship"
              ? `Ship${order.production.shipZip ? ` to ${order.production.shipZip}` : ""}`
              : "Local pickup"
          }
        />

        {/* Plain text, no emoji. Order Desk is hairlines and Republic type;
            there is no emoji anywhere else in the system, and a tick is not a
            legible substitute for a count on a multi-design order. */}
        <SummaryRow
          label="Artwork"
          value={
            designs > 1
              ? `${uploadedCount} of ${designs} uploaded`
              : uploadedCount === 1
              ? "Uploaded"
              : "Not uploaded"
          }
        />

      </div>

      {/**
        * Every design's own spec.
        *
        * The Size row above deliberately says "3 designs" rather than passing
        * one design's size off as the order's — but that left the individual
        * sizes appearing NOWHERE. Review is the customer's last chance to catch
        * their own mistake before a payable link is issued, and a two-design
        * order read "Quantity 150 · Size 2 designs" and nothing else.
        *
        * Keyed by design id, never index: ids are what submit keys its form
        * parts on, and an index would renumber every later design the moment
        * one is removed.
        */}
      {designs > 1 && (
        <div className="mt-6 border-t border-[var(--hair)] pt-6">
          <p className="text-fine font-bold text-[var(--ink-muted)]">
            Designs in this order
          </p>

          <ul className="mt-3 space-y-2">
            {order.items.map((item, index) => (
              <li
                key={item.id}
                className="flex items-baseline gap-3 text-fine leading-6"
              >
                <span className="spec shrink-0 text-spec text-[var(--ink-muted)]">
                  {String(index + 1).padStart(2, "0")}
                </span>

                <span className="text-[var(--ink-black)]">
                  <span className="font-bold">{item.size}</span>
                  {" · "}
                  {item.material}
                  {" · "}
                  {Math.max(0, item.quantity).toLocaleString()}
                  {/* Named, so the shop and the customer can both tell which
                      design is the one still missing a file. */}
                  {item.artwork.file ? (
                    <span className="text-[var(--ink-muted)]">
                      {" · "}
                      {item.artwork.file.name}
                    </span>
                  ) : (
                    <span className="text-[var(--rush-red)]">
                      {" · "}no artwork yet
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="my-8 border-t border-[var(--hair)]" />

      <div className="space-y-3">
        {/* The goods at LIST, then the code as a real subtraction — the
            way a receipt reads. pricing.stickerPrice etc. are the NET
            figures (tax and Printavo run on those); the list figures are
            beside them for exactly this row. */}
        <SummaryRow
          label="Stickers"
          value={`$${(order.pricing.stickerListPrice ?? order.pricing.stickerPrice).toFixed(2)}`}
        />

        <SummaryRow
          label={
            designs > 1
              ? `Setup (${designs} designs)`
              : "Setup"
          }
          value={`$${(order.pricing.setupListPrice ?? order.pricing.setupPrice).toFixed(2)}`}
        />

        {/* The $45 minimum, when it applies. Its own row so a customer
            paying $45 for seven stickers sees a policy, not a unit price
            that does not multiply. */}
        {(order.pricing.minimumListPrice ?? order.pricing.minimumPrice ?? 0) > 0 && (
          <SummaryRow
            label="Minimum order"
            value={`$${(order.pricing.minimumListPrice ?? order.pricing.minimumPrice ?? 0).toFixed(2)}`}
          />
        )}

        {(order.pricing.discountPrice ?? 0) > 0 && (
          <SummaryRow
            label={`Discount (${order.pricing.discountCode || "code"}${
              order.discount?.kind === "percent" ? `, ${order.discount.percent}% off` : ""
            })`}
            value={`−$${(order.pricing.discountPrice ?? 0).toFixed(2)}`}
          />
        )}

        <SummaryRow
          label="Shipping"
          value={
            order.pricing.shippingPrice > 0
              ? `$${order.pricing.shippingPrice.toFixed(2)}`
              : order.production.deliveryMethod === "Ship" && order.discount?.kind === "shipping"
              ? `Free (code ${order.discount.code})`
              : "Free (pickup)"
          }
        />

        {estimatedTax > 0 && (
          <SummaryRow
            label={`Estimated ${SALES_TAX.label}`}
            value={`$${estimatedTax.toFixed(2)}`}
          />
        )}
      </div>

      <div className="my-6 border-t border-[var(--hair)] " />

      {/* Tax-inclusive, because showing the tax as a row and then a total that
          excludes it is how the customer meets the real number on the payment
          page instead of here. "Estimated" is the honest word: Printavo
          computes what is actually charged. */}
      <div className="flex justify-between text-lede font-bold">
        <span>{estimatedTax > 0 ? "Estimated total" : "Total"}</span>
        <span>${estimatedTotal.toFixed(2)}</span>
      </div>

      {estimatedTax > 0 && (
        <p className="mt-2 text-fine leading-5 text-[var(--ink-muted)]">
          Tax is estimated at {SALES_TAX.ratePercent}% on the stickers.
          Setup and shipping are not taxable in Massachusetts. Gorilla
          Printing&rsquo;s invoice is the final figure.
        </p>
      )}
    </div>
  );
}

function SummaryRow({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[var(--ink-muted)]">
        {label}
      </span>

      <span className="font-bold text-right">
        {value}
      </span>
    </div>
  );
}