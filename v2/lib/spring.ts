/**
 * The clock behind the Snow Day snowman (components/SpringSnowman.tsx).
 *
 * Two things, both on the shop's clock: how many days until the calendar's
 * own Spring theme begins (lib/theme-calendar.ts), and how much of the
 * snowman is standing. He goes up a piece at a time over the first part of
 * every minute, stands finished for the rest of it, then starts again.
 */

import { dayOf, parseDay, shopDate } from "./season";
import { THEME_CALENDAR } from "./theme-calendar";

/** The snowman's pieces, in the order they go on. */
export const SNOWMAN_PIECES = ["mound", "body", "middle", "head", "face", "arms", "carrot", "scarf", "hat"] as const;

/** A new piece this often. */
const PIECE_SECONDS = 5;

export interface SpringClock {
  /** Whole days until spring; 0 on the first day of it. */
  days: number;
  /** How many of SNOWMAN_PIECES are on: 1 to all of them. */
  pieces: number;
}

const SPRING = parseDay(THEME_CALENDAR.find((t) => t.id === "spring")?.from ?? "03-20");

export function springClock(now: Date): SpringClock {
  const { year, month, day } = shopDate(now);
  const today = Date.UTC(year, month - 1, day) / 86400000;
  const thisYear = dayOf(SPRING, year);
  const spring = thisYear >= today ? thisYear : dayOf(SPRING, year + 1);
  return {
    days: spring - today,
    pieces: Math.min(SNOWMAN_PIECES.length, 1 + Math.floor(now.getUTCSeconds() / PIECE_SECONDS)),
  };
}
