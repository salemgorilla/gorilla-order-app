"use client";

import Chip from "../../components/ui/Chip";
import {
  paperProductById,
  paperSidesChoices,
  paperSidesSamePrice,
  paperProducts,
  type PaperProductId,
  type PaperSpec,
} from "../../lib/paper";
import { formatPaperPrice, paperSellPrice, paperShippingQuote } from "../../lib/paper-pricing";
import { estimateSalesTax, SALES_TAX } from "../../lib/tax";
import { PAPER_SHIP_METHODS } from "../../lib/paper-shipping";
import { stateFromZip } from "../../lib/us-zip-state";
import type { FieldErrors } from "../../lib/validation";

type Props = {
  spec: PaperSpec;
  fieldErrors?: FieldErrors;
  onSelectProduct: (productId: PaperProductId) => void;
  onUpdate: (updates: Partial<PaperSpec>) => void;
  /** Order-level delivery ("Pickup" or "Ship") and the ZIP it ships to. */
  deliveryMethod?: string;
  shipZip?: string;
  shipZipError?: string;
  onSelectDeliveryMethod?: (deliveryMethod: "Pickup" | "Ship") => void;
  onShipZipChange?: (shipZip: string) => void;
};

/**
 * Order Desk — paper printing, as a quote request.
 *
 * Business cards, rack cards, postcards, brochures, letterhead and menus,
 * printed through the shop's trade partner. Every choice here is one the
 * catalogue (lib/paper.ts) actually sells, so there is no free-text stock or
 * size to misread, and a spec that passes this form passes the server.
 *
 * No price is shown anywhere in this flow, and the closing note says so. Prices
 * come from the shop's own cost plus its markup (lib/paper-pricing.ts), and
 * until those numbers are real a figure on this screen would be one nobody has
 * stood behind.
 */
export default function PaperRequestBuilder({
  spec,
  fieldErrors,
  onSelectProduct,
  onUpdate,
  deliveryMethod = "Pickup",
  shipZip = "",
  shipZipError,
  onSelectDeliveryMethod,
  onShipZipChange,
}: Props) {
  const product = paperProductById(spec.productId) ?? paperProducts[0];
  // Business cards (Gabe, 2026-12-15) have one size and one stock, so there
  // is nothing to pick there: the spec is stated, not offered.
  const fixedSpec = product.sizes.length === 1 && product.stocks.length === 1;
  // A retail price Gabe set for this exact option, or null (hand quote).
  const listed = paperSellPrice(spec);
  const listedFor = (quantity: number) => paperSellPrice({ ...spec, quantity });
  const sidesChoices = paperSidesChoices(product.id);
  const sidesLabel =
    sidesChoices.find((choice) => choice.sides === spec.sides)?.label ?? spec.sides;
  // Shipping at 4over cost (Gabe, 2026-12-15), an estimate read by state.
  const shipping = paperShippingQuote(spec, { deliveryMethod, shipZip });
  const shippingFor = (shipMethod: string) =>
    paperShippingQuote({ ...spec, shipMethod }, { deliveryMethod, shipZip });

  return (
    <div className="space-y-8">
      <div className="border border-[var(--rule)] bg-[var(--shirt-blank)] p-6">
        <h3 className="text-lede font-bold">What are we printing?</h3>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {paperProducts.map((item) => (
            <Chip
              key={item.id}
              label={item.label}
              selected={spec.productId === item.id}
              onSelect={() => onSelectProduct(item.id)}
            />
          ))}
        </div>

        <p className="mt-4 text-fine text-[var(--ink-muted)]">{product.blurb}</p>

        {fixedSpec && (
          <p className="spec mt-3 text-spec font-bold text-[var(--ink-black)]">
            {product.sizes[0].label} · {product.stocks[0]}
          </p>
        )}
      </div>

      {product.sizes.length > 1 && (
        <div className="border border-[var(--rule)] bg-[var(--shirt-blank)] p-6">
          <h3 className="text-lede font-bold">Size</h3>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {product.sizes.map((size) => (
              <Chip
                key={size.label}
                label={size.label}
                spec
                selected={spec.size === size.label}
                onSelect={() => onUpdate({ size: size.label })}
              />
            ))}
          </div>
        </div>
      )}

      {product.stocks.length > 1 && (
        <div className="border border-[var(--rule)] bg-[var(--shirt-blank)] p-6">
          <h3 className="text-lede font-bold">Paper stock</h3>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {product.stocks.map((stock) => (
              <Chip
                key={stock}
                label={stock}
                selected={spec.stock === stock}
                onSelect={() => onUpdate({ stock })}
              />
            ))}
          </div>
        </div>
      )}

      <div className="border border-[var(--rule)] bg-[var(--shirt-blank)] p-6">
        <h3 className="text-lede font-bold">How many?</h3>

        <div
          className={
            listed === null
              ? "mt-5 grid grid-cols-3 gap-3 sm:grid-cols-4"
              : "mt-5 grid grid-cols-2 gap-3"
          }
        >
          {product.quantities.map((quantity) => {
            const price = listedFor(quantity);

            return (
              <Chip
                key={quantity}
                label={
                  price === null
                    ? quantity.toLocaleString("en-US")
                    : `${quantity.toLocaleString("en-US")} · ${formatPaperPrice(price)}`
                }
                spec
                selected={spec.quantity === quantity}
                onSelect={() => onUpdate({ quantity })}
              />
            );
          })}
        </div>

        {listed !== null && (
          <p className="mt-4 text-lede font-bold text-[var(--ink-black)]">
            Your price: {formatPaperPrice(listed)} for{" "}
            {spec.quantity.toLocaleString("en-US")}
            {product.sidesFixed ? "" : `, ${sidesLabel.toLowerCase()}`}
          </p>
        )}

        <p className="mt-4 text-fine text-[var(--ink-muted)]">
          Need a different amount? Pick the closest and say so in the notes.
        </p>
      </div>

      <div className="border border-[var(--rule)] bg-[var(--shirt-blank)] p-6">
        <h3 className="text-lede font-bold">Printing</h3>

        {product.sidesFixed ? (
          <p className="spec mt-3 text-spec font-bold text-[var(--ink-black)]">
            {product.sidesFixed}
          </p>
        ) : (
          <div className="mt-5 grid grid-cols-2 gap-3">
            {sidesChoices.map(({ sides, label }) => (
              <Chip
                key={sides}
                label={label}
                selected={spec.sides === sides}
                onSelect={() => onUpdate({ sides })}
              />
            ))}
          </div>
        )}

        {listed !== null && paperSidesSamePrice(spec.productId) && (
          <p className="mt-4 text-fine text-[var(--ink-muted)]">
            Same price either way.
          </p>
        )}

        {product.finishing.length > 0 && (
          <div className="mt-6">
            <p className="text-fine font-semibold text-[var(--ink-black)]">Finishing</p>

            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {product.finishing.map((item) => {
                const on = spec.finishing.includes(item);

                return (
                  <Chip
                    key={item}
                    label={item}
                    selected={on}
                    onSelect={() =>
                      onUpdate({
                        finishing: on
                          ? spec.finishing.filter((entry) => entry !== item)
                          : [...spec.finishing, item],
                      })
                    }
                  />
                );
              })}
            </div>
          </div>
        )}
      </div>

      {listed !== null && onSelectDeliveryMethod && (
        <div className="border border-[var(--rule)] bg-[var(--shirt-blank)] p-6">
          <h3 className="text-lede font-bold">Pickup or shipping?</h3>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <Chip
              label="Pick up in Salem"
              selected={deliveryMethod !== "Ship"}
              onSelect={() => onSelectDeliveryMethod("Pickup")}
            />
            <Chip
              label="Ship it (US only)"
              selected={deliveryMethod === "Ship"}
              onSelect={() => onSelectDeliveryMethod("Ship")}
            />
          </div>

          {deliveryMethod === "Ship" && (
            <div className="mt-5" data-invalid={shipZipError ? "true" : undefined}>
              <label htmlFor="paper-ship-zip" className="block text-fine font-semibold text-[var(--ink-black)]">
                ZIP code it ships to
              </label>
              <input
                id="paper-ship-zip"
                inputMode="numeric"
                autoComplete="postal-code"
                maxLength={10}
                value={shipZip}
                aria-invalid={shipZipError ? true : undefined}
                onChange={(event) => onShipZipChange?.(event.target.value)}
                className="mt-2 w-40 border border-[var(--rule)] bg-[var(--paper)] px-4 py-3 font-bold text-[var(--ink-black)]"
              />
              {shipZipError && (
                <p role="alert" className="mt-2 text-fine font-bold text-[var(--rush-red)]">
                  {shipZipError}
                </p>
              )}

              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {PAPER_SHIP_METHODS.filter(
                  // With a ZIP in, offer only the speeds 4over quotes there
                  // (Alaska and Hawaii have no next day by 5pm).
                  (method) => !stateFromZip(shipZip) || shippingFor(method.id).ok
                ).map((method) => {
                  const quote = shippingFor(method.id);
                  return (
                    <Chip
                      key={method.id}
                      label={quote.ok ? `${method.label} · ${formatPaperPrice(quote.price)}` : method.label}
                      spec
                      selected={(spec.shipMethod ?? "ground") === method.id}
                      onSelect={() => onUpdate({ shipMethod: method.id })}
                    />
                  );
                })}
              </div>
            </div>
          )}

          <p className="mt-4 text-lede font-bold text-[var(--ink-black)]">
            {shipping.ok
              ? `Shipping: ${formatPaperPrice(shipping.price)} · Total ${formatPaperPrice(
                  Math.round((listed + shipping.price + estimateSalesTax(listed)) * 100) / 100
                )} with tax`
              : deliveryMethod === "Ship" && stateFromZip(shipZip)
              ? "Shipping: pick a shipping speed"
              : deliveryMethod === "Ship"
              ? "Shipping: enter your ZIP to see it (US only)"
              : "Shipping: added at our cost"}
          </p>
          <p className="mt-2 text-fine text-[var(--ink-muted)]">
            {deliveryMethod === "Ship"
              ? `Shipped straight from our print partner, charged at our cost. ${SALES_TAX.label} is on the printing, not on shipping.`
              : `Printed by our print partner and shipped to the shop in Salem, charged at our cost. We let you know when it's ready. ${SALES_TAX.label} is on the printing, not on shipping.`}
          </p>
        </div>
      )}

      <div className="border border-[var(--rule)] bg-[var(--shirt-blank)] p-6">
        <label htmlFor="paper-request-notes" className="block">
          <span className="text-lede font-semibold text-[var(--ink-black)]">
            Anything else we should know?
          </span>
        </label>

        <p className="mt-2 text-fine text-[var(--ink-muted)]">
          Optional. Special folds, a deadline, a different quantity, a reprint
          of something you already have.
        </p>

        <textarea
          id="paper-request-notes"
          value={spec.notes}
          onChange={(event) => onUpdate({ notes: event.target.value })}
          rows={4}
          maxLength={2000}
          className="mt-4 w-full border border-[var(--rule)] bg-[var(--paper)] px-4 py-3 font-bold text-[var(--ink-black)] transition-colors duration-[120ms] ease-linear hover:border-[var(--ink-black)]"
        />
      </div>

      {fieldErrors?.paperSpec && (
        <p role="alert" className="text-fine font-bold text-[var(--rush-red)]">
          {fieldErrors.paperSpec}
        </p>
      )}

      {/* Said plainly and up front: a customer who expected a number needs to
          know there isn't one yet, and that is the intent, not a failure. */}
      {listed === null ? (
        <p className="border border-[var(--rule)] border-l-4 border-l-[var(--ink-warn)] bg-[var(--surface-warn)] p-4 text-fine font-bold text-[var(--ink-warn)]">
          Paper printing is quoted by hand — there is no instant price on this one
          yet. Send it over and Gorilla Salem will reply with a price. Nothing is
          charged until you agree to it.
        </p>
      ) : (
        <p className="border border-[var(--rule)] border-l-4 border-l-[var(--gorilla-green)] p-4 text-fine font-bold text-[var(--ink-black)]">
          {shipping.ok
            ? `Send it over with your art. Gorilla Salem checks it and sends the invoice for ${formatPaperPrice(
                Math.round((listed + shipping.price + estimateSalesTax(listed)) * 100) / 100
              )}: ${formatPaperPrice(listed)} printing, ${formatPaperPrice(
                shipping.price
              )} shipping and ${formatPaperPrice(estimateSalesTax(listed))} tax. Nothing is charged until then.`
            : `Send it over with your art. Gorilla Salem checks it and sends the invoice for ${formatPaperPrice(
                listed
              )} plus tax, with shipping at our cost. Nothing is charged until then.`}
        </p>
      )}
    </div>
  );
}
