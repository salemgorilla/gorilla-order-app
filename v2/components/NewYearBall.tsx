"use client";

/**
 * The ball drop and countdown (Gabe, 2026-12-28). Shown only while a theme
 * with decor.countdown is on (lib/theme-calendar.ts); every other day it is
 * display:none and its clock never starts.
 *
 * Where it sits (app/globals.css): on a wide screen, the bottom right
 * corner, inside the empty margin beside the page so it covers nothing. On
 * anything narrower there is no margin, so it sits in the header instead.
 *
 * Decorative like the rest of the decor: takes no taps, hidden from screen
 * readers (a clock ticking every second would never stop talking). The
 * markup is the same every day and the numbers arrive after load, so the
 * static page and the browser agree and nothing shifts.
 */

import { useEffect, useRef, useState } from "react";
import { newYearClock, type NewYearClock } from "../lib/new-year";

export function NewYearBall() {
  const box = useRef<HTMLDivElement>(null);
  const [clock, setClock] = useState<NewYearClock | null>(null);

  useEffect(() => {
    if (!box.current || getComputedStyle(box.current).display === "none") return;
    let timer = 0;
    const tick = () => {
      setClock(newYearClock(new Date()));
      // Just past the next whole second, so it never drifts or skips.
      timer = window.setTimeout(tick, 1005 - (Date.now() % 1000));
    };
    timer = window.setTimeout(tick, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const top = clock?.landed ? "Happy" : clock && clock.days > 0 ? `${clock.days} ${clock.days === 1 ? "day" : "days"}` : "Tonight";
  return (
    <div
      ref={box}
      aria-hidden="true"
      className="new-year pointer-events-none"
      data-landed={clock?.landed ? "" : undefined}
    >
      <span className="new-year-pole">
        <span
          className="new-year-ball"
          // Back to the top without sliding up the pole.
          data-reset={!clock || clock.drop === 0 ? "" : undefined}
          style={{ "--drop": clock?.drop ?? 0 } as React.CSSProperties}
        />
      </span>
      <span className="new-year-clock spec">
        <span>{clock ? top : "\u00a0"}</span>
        <strong>{!clock ? "--:--:--" : clock.landed ? "New Year" : clock.time}</strong>
        <span>{!clock ? "\u00a0" : clock.landed ? `${clock.year}!` : `to ${clock.year}`}</span>
      </span>
    </div>
  );
}
