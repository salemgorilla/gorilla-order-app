/**
 * The clock behind the New Year's ball (components/NewYearBall.tsx).
 *
 * Gabe, 2026-12-28: "a ball dropping in the corner and a countdown to nye".
 *
 * It counts to midnight in Salem, not on the visitor's own clock, the same
 * midnight the theme calendar uses. New York is always on standard time on
 * 1 January, so that midnight is always 05:00 UTC.
 *
 * The ball drops once a minute, all the way down in time with the seconds,
 * so there is always a ball dropping whenever someone looks. The last drop
 * before midnight is the real one: it lands and stays down.
 */

import { shopDate } from "./season";

export interface NewYearClock {
  /** The year being counted to, or the one that has just begun. */
  year: number;
  /** True through January: the ball is down. */
  landed: boolean;
  days: number;
  /** Hours, minutes and seconds past the whole days, "HH:MM:SS". */
  time: string;
  /** How far down the pole the ball is: 0 at the top, 1 landed. */
  drop: number;
}

const two = (n: number) => String(n).padStart(2, "0");

export function newYearClock(now: Date): NewYearClock {
  const today = shopDate(now);
  if (today.month === 1) return { year: today.year, landed: true, days: 0, time: "00:00:00", drop: 1 };

  const year = today.year + 1;
  const left = Math.max(0, Math.ceil((Date.UTC(year, 0, 1, 5) - now.getTime()) / 1000));
  const seconds = left % 60;
  return {
    year,
    landed: false,
    days: Math.floor(left / 86400),
    time: `${two(Math.floor(left / 3600) % 24)}:${two(Math.floor(left / 60) % 60)}:${two(seconds)}`,
    drop: (59 - ((left + 59) % 60)) / 60,
  };
}
