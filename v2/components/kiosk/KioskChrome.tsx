"use client";

import type { KioskMode } from "../../lib/kiosk";

import BrandLockup from "../BrandLockup";

type Props = {
  mode: KioskMode;
  staffName: string;
  onStartNew: () => void;
  onOpenStaffGate: () => void;
  onSignOutStaff: () => void;
};

/**
 * Order Desk — the bar across the top of the kiosk.
 *
 * Two jobs, and only two. It says whose session this is, and it gives the one
 * control that matters on a shared machine: start again, now, without hunting
 * for it. "Start a new order" is deliberately the largest thing here — the
 * person who needs it most is a customer who has walked up to someone else's
 * half-finished order and wants it gone.
 *
 * Staff mode is a strip of INK, not a badge or a coloured dot. Anyone glancing
 * at the screen from across the counter can tell which mode it is in, and it
 * cannot be missed by someone who does not distinguish colours.
 */
export default function KioskChrome({
  mode,
  staffName,
  onStartNew,
  onOpenStaffGate,
  onSignOutStaff,
}: Props) {
  const staff = mode === "staff";

  return (
    <header
      className="season-stripe on-black sticky top-0 z-40 border-b-2 border-[var(--ink-black)] bg-[var(--ink-black)] text-[var(--paper)]"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-2 sm:px-8">
        <div className="mr-auto flex flex-wrap items-center gap-x-4">
          <BrandLockup tool={staff ? "Staff" : "Order"} />
          {staff && (
            <p className="text-fine font-semibold">
              Writing up an order{staffName ? ` as ${staffName}` : ""}
            </p>
          )}
        </div>

        {/* 56px, not the 44px floor. This is a touch target on a counter that
            people reach across, often while holding something. */}
        <button
          type="button"
          onClick={onStartNew}
          className="btn btn-main min-h-[56px] text-body"
        >
          Start a new quote
        </button>

        {staff && (
          // The dense staff screen. Same PIN, same sign-in, same order
          // engine — one screen instead of five steps (app/kiosk/pro).
          <a
            href="/kiosk/pro"
            className="btn min-h-[56px] text-fine"
          >
            Pro desk
          </a>
        )}

        {staff ? (
          <button
            type="button"
            onClick={onSignOutStaff}
            className="btn min-h-[56px] text-fine"
          >
            Hand back to customers
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenStaffGate}
            className="btn min-h-[56px] text-fine"
          >
            Staff
          </button>
        )}
      </div>
    </header>
  );
}
