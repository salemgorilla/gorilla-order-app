"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { KioskMode } from "../../lib/kiosk";
import {
  money,
  RECEIPT_POLL_FOR_MS,
  RECEIPT_POLL_MS,
  type ReceiptStatus,
} from "../../lib/kiosk-receipt";

/**
 * After the pay code: wait for Printavo to show the payment, then offer the
 * receipt three ways. Email it, print it here, or no receipt.
 *
 * Gabe, 2026-12-07: "once the person pays, they can send a receipt to their
 * email, or I can print one out in the office? or they can get no receipt."
 * On the counter kiosk and the Pro Desk alike.
 *
 * "Paid" is Printavo's word, asked every few seconds (lib/kiosk-receipt.ts).
 * Printing uses this machine's own printer through the browser's print
 * dialog; only the receipt prints, nothing else on the screen.
 */
export default function KioskReceipt({
  quoteId,
  quoteNumber,
  mode,
}: {
  quoteId: string;
  quoteNumber: string;
  mode: KioskMode;
}) {
  const [status, setStatus] = useState<ReceiptStatus | null>(null);
  const [watching, setWatching] = useState(true);
  const [choice, setChoice] = useState<"" | "email" | "print" | "none">("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const startedAt = useRef(0);

  const paid = Boolean(status?.paidInFull || status?.paidSome);
  const staff = mode === "staff";

  const call = useCallback(
    async (action: "status" | "email") => {
      const response = await fetch("/api/kiosk-receipt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, quoteId, quoteNumber }),
      });
      const result = (await response.json().catch(() => null)) as
        | (ReceiptStatus & { sentTo?: string })
        | null;
      return { okay: response.ok && Boolean(result?.ok), result };
    },
    [quoteId, quoteNumber]
  );

  const check = useCallback(async () => {
    try {
      const { result } = await call("status");
      if (result?.ok) setStatus(result);
    } catch {
      // A missed check is retried on the next tick.
    }
  }, [call]);

  useEffect(() => {
    if (!watching || paid) return;
    if (!startedAt.current) startedAt.current = Date.now();
    const first = window.setTimeout(() => void check(), 0);
    const timer = window.setInterval(() => {
      if (Date.now() - startedAt.current > RECEIPT_POLL_FOR_MS) {
        setWatching(false);
        return;
      }
      void check();
    }, RECEIPT_POLL_MS);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [watching, paid, check]);

  async function emailIt() {
    setBusy(true);
    setMessage("");
    try {
      const { okay, result } = await call("email");
      if (okay) {
        setChoice("email");
        setMessage(`Receipt sent to ${result?.sentTo || "the email on the order"}.`);
      } else {
        setMessage(result?.message || "The receipt didn't send. Print one instead.");
      }
    } catch {
      setMessage("Couldn't reach the server. Print one instead.");
    } finally {
      setBusy(false);
    }
  }

  function printIt() {
    const root = document.documentElement;
    const done = () => {
      root.classList.remove("printing-receipt");
      window.removeEventListener("afterprint", done);
    };
    root.classList.add("printing-receipt");
    window.addEventListener("afterprint", done);
    window.print();
    setChoice("print");
    setMessage(staff ? "Receipt sent to the printer." : "Your receipt is printing. Grab it at the counter.");
  }

  if (!paid) {
    return (
      <div data-kiosk-receipt className="mt-6 border-t border-[var(--rule)] pt-4">
        <p className="text-fine font-bold text-[var(--ink-black)]">
          {watching ? "Waiting for the payment to go through…" : "Paid already?"}
        </p>
        <p className="mt-1 text-fine text-[var(--ink-muted)]">
          {staff
            ? "Receipt options show here as soon as Printavo has the payment."
            : "Once you've paid, you can get your receipt here."}
        </p>
        {!watching && (
          <button
            type="button"
            onClick={() => {
              startedAt.current = Date.now();
              setWatching(true);
            }}
            className="mt-3 min-h-[48px] cursor-pointer border-2 border-[var(--ink-black)] bg-[var(--paper)] px-5 text-body font-bold text-[var(--ink-black)]"
          >
            Check again
          </button>
        )}
      </div>
    );
  }

  return (
    <div data-kiosk-receipt className="mt-6 border-t border-[var(--rule)] pt-4">
      <p className="text-lede font-bold text-[var(--ink-black)]">
        {status?.paidInFull ? "Paid. Thank you!" : `Deposit paid: ${money(status?.amountPaid)}`}
      </p>
      {!choice && (
        <>
          <p className="mt-1 text-fine text-[var(--ink-muted)]">
            {staff ? "Does the client want a receipt?" : "Would you like a receipt?"}
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            {status?.emailHint && (
              <button
                type="button"
                disabled={busy}
                onClick={emailIt}
                className="min-h-[56px] cursor-pointer border-2 border-[var(--gorilla-green)] bg-[var(--gorilla-green)] px-5 text-body font-bold text-[var(--paper)] disabled:opacity-60"
              >
                Email it to {status.emailHint}
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={printIt}
              className="min-h-[56px] cursor-pointer border-2 border-[var(--ink-black)] bg-[var(--paper)] px-5 text-body font-bold text-[var(--ink-black)] disabled:opacity-60"
            >
              Print a receipt
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setChoice("none");
                setMessage(staff ? "No receipt. All done." : "No receipt. You're all set!");
              }}
              className="min-h-[56px] cursor-pointer border-2 border-[var(--rule)] bg-[var(--paper)] px-5 text-body font-bold text-[var(--ink-muted)] disabled:opacity-60"
            >
              No receipt
            </button>
          </div>
        </>
      )}
      {message && (
        <p role="status" className="mt-3 text-fine font-bold text-[var(--ink-black)]">
          {message}
        </p>
      )}

      {/* Only this prints (globals.css, html.printing-receipt). */}
      <div data-kiosk-receipt-print aria-hidden="true">
        <p style={{ fontWeight: 700, fontSize: 18 }}>Gorilla Printing</p>
        <p>47 Canal Street, Salem, MA · (978) 745-7755</p>
        <hr />
        <p>Receipt for {quoteNumber}{status?.visualId ? ` (Printavo #${status.visualId})` : ""}</p>
        {status?.nickname && <p>{status.nickname}</p>}
        <p>{new Date().toLocaleString("en-US", { timeZone: "America/New_York" })}</p>
        <hr />
        <p>Total: {money(status?.total)}</p>
        <p>Paid: {money(status?.amountPaid)}</p>
        {(status?.amountOutstanding ?? 0) >= 0.005 && (
          <p>Balance due: {money(status?.amountOutstanding)}</p>
        )}
        <hr />
        <p>Thank you!</p>
      </div>
    </div>
  );
}
