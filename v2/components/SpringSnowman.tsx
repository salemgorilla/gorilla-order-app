"use client";

/**
 * The snowman and the days to spring (Gabe, 2026-12-28: the Snow Day in
 * Salem plan). Shown only while a theme with decor.countdown "spring" is on
 * (lib/theme-calendar.ts); every other day it is display:none, its clock
 * never starts and the snowman is never drawn.
 *
 * He stands where the New Year's ball does (app/globals.css): the bottom
 * right corner on a wide screen, the header on anything narrower.
 *
 * Decorative like the rest of the decor: takes no taps, hidden from screen
 * readers. Visitors who ask for less motion get him finished and still.
 */

import { useEffect, useRef, useState } from "react";
import { SNOWMAN_PIECES, springClock, type SpringClock } from "../lib/spring";

const PIECES: Record<(typeof SNOWMAN_PIECES)[number], React.ReactNode> = {
  mound: <path d="M4 131C10 121 22 123 28 119C38 114 50 115 57 120C64 122 74 122 80 131Z" fill="#fff" stroke="#6f8a98" strokeWidth="1.6" />,
  body: <circle cx="42" cy="101" r="26" fill="#fff" stroke="#6f8a98" strokeWidth="1.6" />,
  middle: <circle cx="42" cy="66" r="19" fill="#fff" stroke="#6f8a98" strokeWidth="1.6" />,
  head: <circle cx="42" cy="38" r="14" fill="#fff" stroke="#6f8a98" strokeWidth="1.6" />,
  face: (
    <g fill="#1b1b1b">
      <circle cx="37" cy="35" r="1.9" />
      <circle cx="47" cy="35" r="1.9" />
      <circle cx="42" cy="67" r="2" />
      <circle cx="42" cy="76" r="2" />
      <circle cx="42" cy="94" r="2.2" />
    </g>
  ),
  arms: (
    <path
      d="M24 63L6 50M11 54L4 56M60 63L78 50M73 54L80 56"
      fill="none"
      stroke="#6b4a2a"
      strokeWidth="2.6"
      strokeLinecap="round"
    />
  ),
  carrot: <path d="M42 39L57 43L42 45Z" fill="#e07a1f" stroke="#9a4c0c" strokeWidth="0.8" strokeLinejoin="round" />,
  scarf: (
    <g fill="#a11a2e" stroke="#6f0f1e" strokeWidth="0.8" strokeLinejoin="round">
      <path d="M50 53L57 72L49 74L44 55Z" />
      <path d="M28 49Q42 57 56 49L58 55Q42 64 26 55Z" />
    </g>
  ),
  hat: (
    <g>
      <rect x="31" y="3" width="22" height="22" fill="#1b1b1b" />
      <rect x="25" y="23" width="34" height="4.5" fill="#1b1b1b" />
      <rect x="31" y="17" width="22" height="5" fill="#21606a" />
    </g>
  ),
};

export function SpringSnowman() {
  const box = useRef<HTMLDivElement>(null);
  const [clock, setClock] = useState<SpringClock | null>(null);

  useEffect(() => {
    if (!box.current || getComputedStyle(box.current).display === "none") return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer = 0;
    const tick = () => {
      const next = springClock(new Date());
      if (still.matches) next.pieces = SNOWMAN_PIECES.length;
      // Same as last second: nothing to draw.
      setClock((was) => (was && was.days === next.days && was.pieces === next.pieces ? was : next));
      timer = window.setTimeout(tick, 1005 - (Date.now() % 1000));
    };
    timer = window.setTimeout(tick, 0);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div ref={box} aria-hidden="true" className="snowman pointer-events-none">
      <svg className="snowman-art" viewBox="0 0 84 132">
        {clock &&
          SNOWMAN_PIECES.slice(0, clock.pieces).map((name) => (
            <g key={name} className="snowman-piece">
              {PIECES[name]}
            </g>
          ))}
      </svg>
      <span className="snowman-clock spec">
        <strong>{!clock ? "\u00a0" : clock.days === 0 ? "Hello," : `${clock.days} ${clock.days === 1 ? "day" : "days"}`}</strong>
        <span>{!clock ? "\u00a0" : clock.days === 0 ? "spring!" : "to spring"}</span>
      </span>
    </div>
  );
}
