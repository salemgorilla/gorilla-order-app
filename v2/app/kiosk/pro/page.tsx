"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";

import Home from "../../page";
import { KioskProvider } from "../../../components/kiosk/KioskProvider";
import IdleReset from "../../../components/kiosk/IdleReset";
import StaffGate from "../../../components/kiosk/StaffGate";
import SessionWatcher from "../../../components/kiosk/SessionWatcher";
import {
  getStaffServerSnapshot,
  getStaffSnapshot,
  setStaff,
  subscribeStaff,
} from "../../../components/kiosk/staffStore";
import { PRO_DESK_DONE_IDLE_MS, PRO_DESK_IDLE_MS } from "../../../lib/kiosk";

/**
 * The Pro Desk — the order desk for staff who know the work.
 *
 * Gabe, 2026-12-07: a version "for a print pro to use with more on the screen
 * and less aesthetic charm", and "more meat for the most usability and less
 * pages". So: one dense screen, every panel at once — product, spec, artwork,
 * customer, price and send — instead of five friendly steps.
 *
 * It is the SAME order flow as the website and the counter kiosk (app/page),
 * laid out differently via the kiosk context's `layout: "pro"`. Not a copy:
 * a copy would price differently the day it drifted. The order goes in as a
 * staff kiosk order, so Printavo records who wrote it up and nothing is
 * emailed a payment link; payment is taken on the confirmation screen's
 * register (components/kiosk/KioskRegister).
 *
 * Staff only. With nobody signed in it shows the PIN gate and nothing else;
 * the PIN is checked on the server (app/api/kiosk-auth) against KIOSK_PIN,
 * the same one the counter kiosk's Staff button uses.
 */
export default function ProDeskPage() {
  const router = useRouter();
  const [sessionId, setSessionId] = useState(0);
  const [finished, setFinished] = useState(false);

  const staffName = useSyncExternalStore(
    subscribeStaff,
    getStaffSnapshot,
    getStaffServerSnapshot
  );

  // A work screen wears the house colours, not today's holiday. The season
  // script sets data-theme on <html> before paint; taking it off here puts
  // the base inks back, and putting it back on the way out restores the
  // theme for the customer screens. Decor and the holiday cursor are hidden
  // by the [data-pro-desk] rules in globals.css.
  useEffect(() => {
    const root = document.documentElement;
    const theme = root.getAttribute("data-theme");
    if (theme) root.removeAttribute("data-theme");
    return () => {
      if (theme) root.setAttribute("data-theme", theme);
    };
  }, []);

  const startNew = useCallback(() => {
    setSessionId((id) => id + 1);
    setFinished(false);
  }, []);

  const signOut = useCallback(() => {
    setStaff("");
    setSessionId((id) => id + 1);
    setFinished(false);
  }, []);

  if (!staffName) {
    return (
      <div className="min-h-screen bg-[var(--shirt-blank)]">
        <StaffGate
          title="Open the Pro Desk"
          onCancel={() => router.push("/kiosk")}
          onSignedIn={(name) => {
            setStaff(name);
            startNew();
          }}
        />
      </div>
    );
  }

  return (
    <div
      className="min-h-screen bg-[var(--shirt-blank)]"
      style={{ ["--pro-chrome-height" as string]: "3.25rem" }}
    >
      <header className="sticky top-0 z-40 h-[3.25rem] border-b border-[var(--rule)] bg-[var(--ink-black)] text-[var(--paper)]">
        <div className="mx-auto flex h-full max-w-[1920px] items-center gap-2 px-3">
          <p className="spec mr-auto truncate text-spec uppercase tracking-eyebrow">
            <span className="font-bold">Pro Desk</span>
            <span className="opacity-70"> · Gorilla Salem · {staffName}</span>
          </p>

          <button
            type="button"
            onClick={startNew}
            className="min-h-[40px] cursor-pointer border-2 border-[var(--gorilla-green)] bg-[var(--gorilla-green)] px-4 text-fine font-bold text-[var(--paper)] transition-colors duration-[120ms] ease-linear hover:bg-[var(--gorilla-green-dark)]"
          >
            New order
          </button>

          <a
            href="/kiosk"
            className="inline-flex min-h-[40px] items-center border border-current px-3 text-fine font-bold transition-colors duration-[120ms] ease-linear hover:bg-[var(--paper)] hover:text-[var(--ink-black)]"
          >
            Counter kiosk
          </a>

          <button
            type="button"
            onClick={signOut}
            className="min-h-[40px] cursor-pointer border border-current px-3 text-fine font-bold transition-colors duration-[120ms] ease-linear hover:bg-[var(--paper)] hover:text-[var(--ink-black)]"
          >
            Sign out
          </button>
        </div>
      </header>

      {/* Longer than the customer kiosk: a pro building a 6-location order
          reads and checks a lot without touching the screen. The order is
          still wiped in the end — this is a shared machine in the front
          office — but the staff sign-in stays for the shift. */}
      <IdleReset
        key={`idle-${sessionId}-${finished}`}
        idleMs={PRO_DESK_IDLE_MS}
        doneIdleMs={PRO_DESK_DONE_IDLE_MS}
        finished={finished}
        onReset={startNew}
      />

      <KioskProvider
        mode="staff"
        staffName={staffName}
        layout="pro"
        endSession={startNew}
      >
        <SessionWatcher key={sessionId} onFinished={() => setFinished(true)}>
          <Home />
        </SessionWatcher>
      </KioskProvider>
    </div>
  );
}
