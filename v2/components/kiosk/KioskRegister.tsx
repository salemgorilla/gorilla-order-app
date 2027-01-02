"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

import type { PriceByHand } from "../../lib/price-by-hand";
import type { KioskMode } from "../../lib/kiosk";
import { isPayableUrl, type KioskRegister as Register } from "../../lib/kiosk-register";
import KioskReceipt from "./KioskReceipt";

type Props = {
  /** From the server. Null when there is nothing payable at the counter. */
  register: Register | null;
  mode: KioskMode;
  quoteNumber: string;
};

/**
 * The register — the last thing on the counter kiosk and the Pro Desk.
 *
 * Two ways to pay, side by side, both onto the SAME page: the quote's
 * Printavo invoice, which takes the card and records the payment against the
 * order (lib/kiosk-register.ts says why it is shown, never emailed).
 *
 *   1. Pay on your phone — a QR code the customer scans.
 *   2. Staff take the card — the same page opened on this screen, for the
 *      member of staff to key the card in.
 *
 * The amount is Printavo's, on that page. Nothing here works one out.
 */
export default function KioskRegister({ register, mode, quoteNumber }: Props) {
  const [approved, setApproved] = useState(false);
  const [qrSvg, setQrSvg] = useState("");

  const payUrl = register && isPayableUrl(register.payUrl) ? register.payUrl : "";
  // Priced self-serve orders pay straight away. Everything else waits for
  // the approver to check Printavo's total and make it an invoice.
  const showCode = Boolean(payUrl) && (register?.priced || approved);

  useEffect(() => {
    if (!showCode) return;
    let cancelled = false;

    // SVG, like the other kiosk codes: crisp at any screen size, and a
    // blurry code is one a phone will not read.
    QRCode.toString(payUrl, {
      type: "svg",
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#111111", light: "#ffffff" },
    })
      .then((svg) => {
        if (!cancelled) setQrSvg(svg);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [payUrl, showCode]);

  // Nothing payable here: a quote the shop prices by hand, or one that did
  // not reach Printavo. Said plainly, so nobody hunts for a pay button.
  if (!register || !payUrl) {
    return (
      <div className="mt-8 border-2 border-[var(--ink-black)] bg-[var(--paper)] p-6 text-left">
        <p className="eyebrow">Register</p>
        <p className="mt-2 text-lede font-bold text-[var(--ink-black)]">
          {mode === "staff"
            ? "No pay code for this one"
            : "A member of staff will confirm your price and take payment"}
        </p>
        <p className="mt-1 text-fine text-[var(--ink-muted)]">
          {mode === "staff"
            ? `Price ${quoteNumber} in Printavo, then take payment there.`
            : "Let us know at the counter that you're done."}
        </p>
      </div>
    );
  }

  return (
    <div
      data-kiosk-register
      className="mt-8 border-2 border-[var(--ink-black)] bg-[var(--paper)] p-6 text-left"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="eyebrow">Register</p>
        <p className="spec text-spec text-[var(--ink-muted)]">{quoteNumber}</p>
      </div>

      {register.deposit && (
        <p className="mt-3 border-l-2 border-[var(--rush-red)] pl-3 text-fine font-bold leading-5 text-[var(--rush-red)]">
          Over $4,999.99: take a 50% deposit now. The balance is due before the
          order ships or is picked up.
        </p>
      )}

      {!showCode ? (
        <InvoiceApproval
          quoteId={register.quoteId || ""}
          quoteNumber={quoteNumber}
          garmentCostMissing={Boolean(register.garmentCostMissing)}
          priceByHand={register.priceByHand}
          onApproved={() => setApproved(true)}
        />
      ) : (
        <div className="mt-4 grid gap-6 md:grid-cols-2">
          <div>
            <p className="text-lede font-bold text-[var(--ink-black)]">
              Pay on your phone
            </p>
            <p className="mt-1 text-fine text-[var(--ink-muted)]">
              Point your camera at the code and pay on the page that opens.
            </p>
            {qrSvg && (
              <div
                className="mt-4 w-52 border-2 border-[var(--ink-black)] bg-[var(--paper)] p-3"
                aria-label="Scan to pay for this order"
                // A self-contained SVG the library built from the server's
                // invoice address. No customer input reaches it.
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
            )}
          </div>

          <div className="md:border-l md:border-[var(--hair)] md:pl-6">
            <p className="text-lede font-bold text-[var(--ink-black)]">
              Or staff take the card here
            </p>
            <p className="mt-1 text-fine text-[var(--ink-muted)]">
              Opens the same payment page on this screen, in a new tab. Close
              that tab when the payment goes through, so the next customer
              doesn&rsquo;t see it.
            </p>
            <a
              href={payUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-main mt-4 min-h-[56px] text-body"
            >
              Open the payment page
            </a>
          </div>
        </div>
      )}

      {showCode && register.quoteId && (
        <KioskReceipt quoteId={register.quoteId} quoteNumber={quoteNumber} mode={mode} />
      )}
    </div>
  );
}

type CheckedQuote = {
  visualId?: string;
  total?: number;
  amountOutstanding?: number;
  status?: string;
  invoiceStatus?: string;
};

/**
 * The approver's step: Printavo's own total, then "make it an invoice".
 *
 * Gabe, 2026-12-07: "I will be approving the cost, so I won't proceed unless
 * its pricing is right." So the figure on this card is READ FROM PRINTAVO,
 * the one the customer's invoice will carry, not the estimate this app
 * worked out, and nothing becomes payable until it is approved. A wrong
 * total is fixed in Printavo, then checked again here.
 *
 * The approval PIN is its own secret (KIOSK_APPROVER_PIN), checked on the
 * server on both calls. It lives in this component's state only, so the
 * session wipe takes it with everything else.
 */
function InvoiceApproval({
  quoteId,
  quoteNumber,
  garmentCostMissing,
  priceByHand,
  onApproved,
}: {
  quoteId: string;
  quoteNumber: string;
  garmentCostMissing: boolean;
  priceByHand?: PriceByHand;
  onApproved: () => void;
}) {
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [quote, setQuote] = useState<CheckedQuote | null>(null);

  async function call(action: "read" | "approve") {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/kiosk-invoice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, quoteId, pin }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.ok) {
        setError(result?.message || "That didn't work. Try again.");
        if (response.status === 401) setPin("");
        return;
      }
      if (action === "read") setQuote(result as CheckedQuote);
      else onApproved();
    } catch {
      setError("Couldn't reach the server. Check the connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const due = quote?.amountOutstanding ?? quote?.total;
  // Nothing has been priced in Printavo yet, so there is nothing to approve.
  const nothingPriced = (garmentCostMissing || Boolean(priceByHand)) && !((quote?.total ?? 0) > 0);

  return (
    <div className="mt-3" data-invoice-approval>
      <p className="text-lede font-bold text-[var(--ink-black)]">
        Approve the price to make it an invoice
      </p>
      <p className="mt-1 text-fine text-[var(--ink-muted)]">
        Checks the total on {quoteNumber} in Printavo. Once you approve it,
        it becomes an invoice and the customer gets the pay code. Nothing is
        emailed.
      </p>

      {garmentCostMissing && (
        <p
          role="alert"
          data-garment-cost-missing
          className="border-4 border-[var(--rush-red)] bg-[var(--paper)] mt-3 p-3 text-fine font-bold leading-5 text-[var(--ink-black)]"
        >
          Garment cost missing. The garment price didn&rsquo;t load, so this
          quote is not priced. Add the garment, printing and screens in
          Printavo first. The printing and screen figures are in its production
          note.
        </p>
      )}

      {priceByHand && (
        <p
          role="alert"
          data-price-by-hand={priceByHand}
          className="border-4 border-[var(--rush-red)] bg-[var(--paper)] mt-3 p-3 text-fine font-bold leading-5 text-[var(--ink-black)]"
        >
          {priceByHand === "tees"
            ? "Price this one by hand: it is 2,000 pieces or more with tees in it, so this quote is not priced. Add the garments, printing and screens in Printavo first. What the website worked out is in its production note."
            : "Embroidery needs a price: the design is over 5,000 stitches, so this quote is not priced. Add the garment, embroidery and digitizing in Printavo first. What was worked out is in its production note."}
        </p>
      )}

      <label
        htmlFor="approver-pin"
        className="mt-4 block text-fine font-bold text-[var(--ink-black)]"
      >
        Approval PIN
      </label>
      <input
        id="approver-pin"
        type="password"
        inputMode="numeric"
        autoComplete="off"
        value={pin}
        onChange={(event) => setPin(event.target.value)}
        className="mt-1 w-full max-w-xs border-2 border-[var(--ink-black)] bg-[var(--paper)] px-3 py-3 text-body"
      />

      {quote && (
        <div className="mt-4 border border-[var(--ink-black)] bg-[var(--paper)] p-4">
          <p className="spec text-spec text-[var(--ink-muted)]">
            Printavo{quote.visualId ? ` #${quote.visualId}` : ""}
            {quote.status ? ` · ${quote.status}` : ""}
          </p>
          <p className="mt-1 text-head font-bold text-[var(--ink-black)]">
            ${(due ?? 0).toFixed(2)}
          </p>
          <p className="text-fine text-[var(--ink-muted)]">
            {quote.total !== undefined && due !== quote.total
              ? `Due now, of a $${quote.total.toFixed(2)} total. `
              : "Total due. "}
            If that&rsquo;s wrong, fix it in Printavo and check again.
          </p>
          <p className="mt-1 text-fine text-[var(--ink-muted)]">
            Approving moves it to the &ldquo;{quote.invoiceStatus || "Invoice"}&rdquo; status in Printavo.
          </p>
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="on-ash mt-3 bg-[var(--ash)] p-3 text-fine font-bold text-[var(--ink-black)]"
        >
          {error}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          disabled={busy || !pin || !quoteId}
          onClick={() => call("read")}
          className="btn min-h-[56px] text-body"
        >
          {quote ? "Check again" : "Check Printavo's total"}
        </button>
        {quote && (
          <button
            type="button"
            disabled={busy || !pin || nothingPriced}
            onClick={() => call("approve")}
            className="btn btn-main min-h-[56px] text-body"
          >
            Approve ${(due ?? 0).toFixed(2)} and make it an invoice
          </button>
        )}
      </div>
      {!quoteId && (
        <p className="mt-3 text-fine text-[var(--ink-muted)]">
          This order has no Printavo quote to approve. Price it in Printavo.
        </p>
      )}
    </div>
  );
}
