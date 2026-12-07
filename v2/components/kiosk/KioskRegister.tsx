"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

import type { KioskMode } from "../../lib/kiosk";
import { isPayableUrl, type KioskRegister as Register } from "../../lib/kiosk-register";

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
  const [checked, setChecked] = useState(false);
  const [qrSvg, setQrSvg] = useState("");

  const payUrl = register && isPayableUrl(register.payUrl) ? register.payUrl : "";
  // An estimate (apparel, a special order) needs a person to look at the
  // price first. In staff mode that person is at the screen.
  const showCode = Boolean(payUrl) && (register?.priced || checked);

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
        // Estimates only, and only ever reached in staff mode (the server
        // sends an unpriced register to nobody else).
        <div className="mt-3">
          <p className="text-lede font-bold text-[var(--ink-black)]">
            Check the price in Printavo first
          </p>
          <p className="mt-1 text-fine text-[var(--ink-muted)]">
            This one is an estimate. Open {quoteNumber} in Printavo, make sure
            the total is right, then show the customer the pay code.
          </p>
          <button
            type="button"
            onClick={() => setChecked(true)}
            className="mt-4 min-h-[56px] cursor-pointer border-2 border-[var(--ink-black)] bg-[var(--ink-black)] px-6 text-body font-bold text-[var(--paper)] transition-colors duration-[120ms] ease-linear hover:bg-[var(--paper)] hover:text-[var(--ink-black)]"
          >
            Price checked — show the pay code
          </button>
        </div>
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
                className="mt-4 w-52 border border-[var(--rule)] bg-white p-3"
                aria-label="Scan to pay for this order"
                // A self-contained SVG the library built from the server's
                // invoice address. No customer input reaches it.
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
            )}
          </div>

          <div className="md:border-l md:border-[var(--rule)] md:pl-6">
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
              className="mt-4 inline-flex min-h-[56px] items-center border-2 border-[var(--gorilla-green)] bg-[var(--gorilla-green)] px-6 text-body font-bold text-[var(--paper)] transition-colors duration-[120ms] ease-linear hover:bg-[var(--gorilla-green-dark)]"
            >
              Open the payment page
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
